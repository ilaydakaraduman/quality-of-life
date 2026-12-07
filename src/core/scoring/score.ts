/**
 * Canonical scoring pipeline (SPEC §5.1), general score:
 * base 100 → nutrient penalties → bonuses → processing/additives → caps → round → clamp.
 * Pure and deterministic: no network, clock, randomness or I/O. `score = round(100 + Σ lines)`.
 */
import { additiveDictionarySchema, type AdditiveDictionary } from "@/core/ingredients/additives";
import { LEXICON, type Lexicon } from "@/core/ingredients/lexicon";
import { findUnreviewedAdditives } from "@/core/ingredients/unreviewed";
import { detectAllergens } from "@/core/ingredients/allergens";
import { checkClaims } from "@/core/claims/check";
import { per100 } from "@/core/normalize/per100";
import { normalizedProductSchema, profileSchema, type NormalizedProduct, type Profile } from "@/core/types";
import additivesData from "@/data/additives.json";
import { analyzeIngredients, productNova } from "./analyze";
import { roundHalfUp, sumPoints } from "./math";
import { personalResult } from "./personal";
import { RULES, type Band, type Rules } from "./rules";
import {
  additiveLines,
  applicableCaps,
  bannerFor,
  bonuses,
  capLines,
  isRevoked,
  novaLine,
  refinedGrainLines,
  unreviewedLine,
  nutrientPenalties,
  type NutrientInputs,
} from "./steps";
import type { AdditiveResult, BreakdownLine, ScoreResult } from "./types";

/** The shipped dictionary, validated once at load (§5.10 data test). */
export const ADDITIVE_DICTIONARY: AdditiveDictionary = additiveDictionarySchema.parse(additivesData);

/** Production scoring uses verified entries only; unverified ones are calibration-only (D29). */
export const productionDictionary = (dictionary: AdditiveDictionary): AdditiveDictionary =>
  dictionary.filter((e) => e.verification === "verified");

export const DEFAULT_ADDITIVES: AdditiveDictionary = productionDictionary(ADDITIVE_DICTIONARY);

export interface ScoreOptions {
  rules?: Rules;
  /** Defaults to DEFAULT_ADDITIVES (verified entries only). */
  additives?: AdditiveDictionary;
  lexicon?: Lexicon;
  /** Personal profile (C1). Omitted or empty → no personal result. */
  profile?: Profile;
}

export function bandFor(score: number, rules: Rules): Band {
  return rules.bands.find((b) => score >= b.min)!.band;
}

export function score(input: NormalizedProduct, options: ScoreOptions = {}): ScoreResult {
  const rules = options.rules ?? RULES;
  const lex = options.lexicon ?? LEXICON;
  const dictionary = options.additives ?? DEFAULT_ADDITIVES;
  const product = normalizedProductSchema.parse(input); // Zod at the core boundary (§5.2.1)
  const { nutrients: raw, servingSize, productType: type } = product;

  const n: NutrientInputs = {
    sugarsAdded: per100(raw.sugarsAdded, servingSize),
    sugarsTotal: per100(raw.sugarsTotal, servingSize),
    saturatedFat: per100(raw.saturatedFat, servingSize),
    totalFat: per100(raw.totalFat, servingSize),
    sodium: per100(raw.sodium, servingSize),
    energy: per100(raw.energy, servingSize),
    transFat: per100(raw.transFat, servingSize),
    fiber: per100(raw.fiber, servingSize),
    protein: per100(raw.protein, servingSize),
  };

  // Required data (§5.8). Missing → no Health Score.
  const missing: string[] = [];
  if (n.energy.kind !== "value") missing.push("energy");
  if (n.saturatedFat.kind !== "value") missing.push("saturatedFat");
  if (n.sodium.kind !== "value") missing.push("sodium");
  if (n.sugarsAdded.kind !== "value" && n.sugarsTotal.kind !== "value") missing.push("sugars");
  if (Object.values(n).some((p) => p.kind === "missing_serving")) missing.push("servingSize");
  if (product.ingredients === null) missing.push("ingredients");

  const nova = productNova(product, lex);
  const facts = analyzeIngredients(product.ingredients?.parsed ?? [], lex, dictionary);
  const additives: AdditiveResult[] = facts.additives.map((e) => ({
    additiveId: e.id,
    riskTier: e.riskTier,
    regulatoryStatus: e.regulatoryStatus.us,
    evidenceLevel: e.evidenceLevel,
    ...(e.riskTier === "caution" || e.riskTier === "avoid" ? { warning: e.explanation } : {}),
  }));
  const banners = facts.additives.filter(isRevoked).map(bannerFor);
  const allergens = detectAllergens(product);
  const unreviewedAdditives = findUnreviewedAdditives(facts.names, lex, dictionary);

  const reasons: string[] = [];
  if (n.sugarsAdded.kind !== "value" && n.sugarsTotal.kind === "value") reasons.push("sugars_total_fallback");
  if (raw.fiber === null) reasons.push("fiber_unknown");
  if (raw.protein === null) reasons.push("protein_unknown");
  if (raw.transFat === null) reasons.push("trans_fat_unknown");
  const confidence = {
    level: reasons.length === 0 ? "high" : reasons.length === 1 ? "medium" : "low",
    reasons,
  } as const;
  const userSources = new Set(["ocr_confirmed", "manual"]);
  const origin = Object.values(raw).some((v) => v !== null && userSources.has(v.source))
    ? "user_provided"
    : "database";

  const base = {
    rulesVersion: rules.version,
    productType: type,
    nova,
    additives,
    allergens,
    claims: checkClaims(product, allergens, lex),
    banners,
    unreviewedAdditives,
    confidence,
    origin,
    missing,
  } as const;
  const profile = options.profile === undefined ? null : profileSchema.parse(options.profile);
  const personalFor = (general: { lines: BreakdownLine[] } | null) =>
    profile !== null && (profile.presets.length > 0 || profile.allergens.length > 0)
      ? { personal: personalResult(product, profile, general, allergens, rules) }
      : {};
  if (missing.length > 0 || nova.status === "unknown") return { ...base, general: null, ...personalFor(null) };
  const novaStatus: "official" | "estimated" = nova.status;

  // Steps 1–3
  const transSkipped = facts.additives.some(
    (e) => isRevoked(e) && rules.trans.skipWhenRevokedAdditiveIds.includes(e.id),
  );
  const step1 = nutrientPenalties(type, n, facts, rules, transSkipped);
  const step2 = bonuses(type, n, product.fvlPercent?.value ?? null, facts, step1, rules, nova.group!);
  const step3 = [
    novaLine({ status: novaStatus, group: nova.group!, markers: nova.markers }, rules),
    ...refinedGrainLines(facts, rules),
    ...additiveLines(facts.additives, rules),
    ...unreviewedLine(unreviewedAdditives),
  ];
  const lines: BreakdownLine[] = [...step1, ...step2, ...step3];

  // Step 4: caps (lowest wins)
  const addedPer100 = n.sugarsAdded.kind === "value" ? n.sugarsAdded.value : null;
  const running = 100 + sumPoints(lines.map((l) => l.points));
  lines.push(...capLines(applicableCaps(type, addedPer100, facts, rules), running));

  // Steps 6–7: round half up, clamp 1..100
  const rounded = roundHalfUp(100 + sumPoints(lines.map((l) => l.points)));
  const clamped = Math.min(100, Math.max(1, rounded));
  if (clamped !== rounded) {
    lines.push({
      ruleId: "CLAMP",
      label: `Score kept within 1–100`,
      step: 7,
      status: "applied",
      points: clamped - rounded,
      rationaleKey: "clamp",
    });
  }

  return {
    ...base,
    general: { score: clamped, band: bandFor(clamped, rules), lines },
    ...personalFor({ lines }),
  };
}
