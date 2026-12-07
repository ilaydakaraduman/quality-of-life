/**
 * Packaging claim checker (SPEC §5.7, D35). Deterministic; three verdicts only. Any required value
 * that is unknown (serving size, nutrient, ingredient list) gives "cant_verify". Thresholds are per
 * labeled serving. Wording never accuses: "inconsistent with FDA definition/policy".
 */
import { z } from "zod";
import raw from "@/data/claim-terms.json";
import type { AllergenResult } from "@/core/ingredients/allergens";
import { LEXICON, type Lexicon } from "@/core/ingredients/lexicon";
import { hasAnyTerm } from "@/core/ingredients/match";
import { flattenIngredients } from "@/core/ingredients/parse";
import { firstGrainNode, refinedGrainFirst } from "@/core/scoring/analyze";
import type { ClaimId, ClaimInput, NormalizedProduct, NutrientKey, StatedNutrient } from "@/core/types";

export type ClaimVerdict = "consistent" | "inconsistent" | "cant_verify";

export interface ClaimResult {
  claimId: ClaimId;
  verdict: ClaimVerdict;
  reason: string;
  ruleSource: string;
  note?: string;
  text?: string;
}

const terms = z.array(z.string().min(1)).min(1);
export const claimTermsSchema = z.object({
  artificialColors: terms,
  artificialFlavors: terms,
  syntheticPreservatives: terms,
  artificialSweeteners: terms,
  hfcs: terms,
  genericSyrup: terms,
  glutenGrains: terms,
  glutenFreeOats: terms,
  juice: terms,
});
export type ClaimTerms = z.infer<typeof claimTermsSchema>;
export const CLAIM_TERMS: ClaimTerms = claimTermsSchema.parse(raw);

const HEURISTIC = "App heuristic: there is no formal FDA definition for this claim.";

type Verdict = Omit<ClaimResult, "claimId" | "text">;

interface Ctx {
  product: NormalizedProduct;
  allergens: AllergenResult[];
  lex: Lexicon;
  t: ClaimTerms;
}

// ---------- per-serving values ----------

const UNIT: Record<NutrientKey, "g" | "mg" | "kcal"> = {
  energy: "kcal",
  sugarsTotal: "g",
  sugarsAdded: "g",
  saturatedFat: "g",
  sodium: "mg",
  totalFat: "g",
  transFat: "g",
  totalCarbs: "g",
  fiber: "g",
  protein: "g",
};

const LABEL: Record<NutrientKey, string> = {
  energy: "energy",
  sugarsTotal: "sugars",
  sugarsAdded: "added sugars",
  saturatedFat: "saturated fat",
  sodium: "sodium",
  totalFat: "fat",
  transFat: "trans fat",
  totalCarbs: "carbohydrates",
  fiber: "fiber",
  protein: "protein",
};

type PerServing = { ok: true; value: number } | { ok: false; why: string };

export function perServing(product: NormalizedProduct, key: NutrientKey): PerServing {
  const n = product.nutrients[key];
  if (n === null) return { ok: false, why: `${LABEL[key]} unknown` };
  if (n.basis === "perServing") return { ok: true, value: n.value };
  if (product.servingSize === null) return { ok: false, why: "no serving size" };
  return { ok: true, value: (n.value * product.servingSize.value) / 100 };
}

const fmt = (v: number, key: NutrientKey) => `${Math.round(v * 10) / 10} ${UNIT[key]}`;

const cantVerify = (reason: string, ruleSource: string, note?: string): Verdict => ({
  verdict: "cant_verify",
  reason,
  ruleSource,
  ...(note === undefined ? {} : { note }),
});

// ---------- threshold claims ----------

export interface Threshold {
  key: NutrientKey;
  op: "lt" | "le" | "ge";
  limit: number;
  name: string;
  source: string;
}

export const CLAIM_THRESHOLDS: Partial<Record<ClaimId, Threshold>> = {
  sugar_free: { key: "sugarsTotal", op: "lt", limit: 0.5, name: "Sugar-free", source: "21 CFR 101.60(c)(1)" },
  fat_free: { key: "totalFat", op: "lt", limit: 0.5, name: "Fat-free", source: "21 CFR 101.62(b)(1)" },
  low_fat: { key: "totalFat", op: "le", limit: 3, name: "Low fat", source: "21 CFR 101.62(b)(2)" },
  sodium_free: { key: "sodium", op: "lt", limit: 5, name: "Sodium-free", source: "21 CFR 101.61(b)(1)" },
  very_low_sodium: { key: "sodium", op: "le", limit: 35, name: "Very low sodium", source: "21 CFR 101.61(b)(2)" },
  low_sodium: { key: "sodium", op: "le", limit: 140, name: "Low sodium", source: "21 CFR 101.61(b)(4)" },
  high_fiber: { key: "fiber", op: "ge", limit: 5.6, name: "High fiber", source: "21 CFR 101.54(b) (20 % DV of 28 g, D36)" },
  good_source_fiber: { key: "fiber", op: "ge", limit: 2.8, name: "Good source of fiber", source: "21 CFR 101.54(c) (10 % DV of 28 g, D36)" },
  high_protein: { key: "protein", op: "ge", limit: 10, name: "High protein", source: "21 CFR 101.54(b) (20 % DV of 50 g)" },
  good_source_protein: {
    key: "protein",
    op: "ge",
    limit: 5,
    name: "Good source of protein",
    source: "21 CFR 101.54(c) (10 % DV of 50 g)",
  },
  calorie_free: { key: "energy", op: "lt", limit: 5, name: "Calorie-free", source: "21 CFR 101.60(b)(1) (D35)" },
};

const OP_TEXT = { lt: "less than", le: "at most", ge: "at least" } as const;

function threshold(ctx: Ctx, th: Threshold): Verdict {
  const v = perServing(ctx.product, th.key);
  if (!v.ok) return cantVerify(`Can't verify: ${v.why}.`, th.source);
  const pass = th.op === "lt" ? v.value < th.limit : th.op === "le" ? v.value <= th.limit : v.value >= th.limit;
  const actual = `${fmt(v.value, th.key)} ${LABEL[th.key]} per serving`;
  const rule = `${th.name} requires ${OP_TEXT[th.op]} ${th.limit} ${UNIT[th.key]} per serving`;
  return pass
    ? { verdict: "consistent", reason: `${actual}; ${rule}.`, ruleSource: th.source }
    : { verdict: "inconsistent", reason: `Inconsistent with FDA definition: ${actual}; ${rule}.`, ruleSource: th.source };
}

// ---------- ingredient claims ----------

function ingredientNames(product: NormalizedProduct): string[] | null {
  if (product.ingredients === null || product.ingredients.parsed.length === 0) return null;
  return flattenIngredients(product.ingredients.parsed);
}

const matching = (names: readonly string[], list: readonly string[]) => names.filter((n) => hasAnyTerm([n], list));
const NO_LIST = "Can't verify: no ingredient list.";

function noneOf(ctx: Ctx, list: readonly string[], what: string, source: string, wording = "FDA definition"): Verdict {
  const names = ingredientNames(ctx.product);
  if (names === null) return cantVerify(NO_LIST, source);
  const hits = matching(names, list);
  return hits.length === 0
    ? { verdict: "consistent", reason: `No ${what} found in the ingredients.`, ruleSource: source }
    : { verdict: "inconsistent", reason: `Inconsistent with ${wording}: contains ${hits.join(", ")}.`, ruleSource: source };
}

function natural(ctx: Ctx): Verdict {
  const source = "FDA policy on \"natural\" (no formal definition)";
  const names = ingredientNames(ctx.product);
  if (names === null) return cantVerify(NO_LIST, source);
  const hits = matching(names, [
    ...ctx.t.artificialColors,
    ...ctx.t.artificialFlavors,
    ...ctx.t.syntheticPreservatives,
    ...ctx.t.hfcs,
  ]);
  return hits.length > 0
    ? { verdict: "inconsistent", reason: `Inconsistent with FDA policy: contains ${hits.join(", ")}.`, ruleSource: source }
    : cantVerify("Can't verify: FDA has no formal definition of \"natural\"; nothing artificial was found.", source);
}

function glutenFree(ctx: Ctx): Verdict {
  const source = "21 CFR 101.91 (< 20 ppm gluten)";
  const reason = "Can't verify: gluten-free means under 20 ppm gluten, which can't be measured from a label.";
  const names = ingredientNames(ctx.product);
  const grains = names === null ? [] : matching(names, ctx.t.glutenGrains).filter((n) => !hasAnyTerm([n], ctx.t.glutenFreeOats));
  return cantVerify(reason, source, grains.length > 0 ? `Contains a gluten grain: ${grains.join(", ")}.` : undefined);
}

function wholeGrain(ctx: Ctx): Verdict {
  const source = "App heuristic: first grain ingredient is whole (SPEC §5.7)";
  const note = "App heuristic, not an FDA rule: checks whether the first grain ingredient is whole grain.";
  const parsed = ctx.product.ingredients?.parsed ?? [];
  if (parsed.length === 0) return cantVerify(NO_LIST, source, note);
  if (firstGrainNode(parsed, ctx.lex) === null) return cantVerify("Can't verify: no grain ingredient found.", source, note);
  const refined = refinedGrainFirst(parsed, ctx.lex);
  return refined === null
    ? { verdict: "consistent", reason: "The first grain ingredient is whole grain.", ruleSource: source, note }
    : {
        verdict: "inconsistent",
        reason: `Inconsistent with the whole-grain heuristic: the first grain ingredient (${refined}) is refined.`,
        ruleSource: source,
        note,
      };
}

function unsweetened(ctx: Ctx): Verdict {
  const v = noneOf(
    ctx,
    [...ctx.lex.addedSugars, ...ctx.t.genericSyrup, ...ctx.lex.juiceSugars, ...ctx.lex.nonNutritiveSweeteners, ...ctx.lex.sugarAlcohols],
    "sweeteners",
    "App heuristic: no sweetening ingredient (D35)",
    "the unsweetened heuristic",
  );
  return { ...v, note: HEURISTIC };
}

function dairyFree(ctx: Ctx): Verdict {
  const source = "App heuristic: milk allergen detection (D35)";
  const milk = ctx.allergens.find((a) => a.allergen === "milk");
  const mayNote = milk?.mayContain ? " The label also has a \"may contain milk\" statement." : "";
  const note = `${HEURISTIC}${mayNote}`;
  if (milk === undefined || milk.state === "unknown") return cantVerify("Can't verify: milk ingredients unknown.", source, note);
  return milk.state === "detected"
    ? {
        verdict: "inconsistent",
        reason: `Inconsistent with the dairy-free heuristic: contains ${milk.matches.join(", ")}.`,
        ruleSource: source,
        note,
      }
    : { verdict: "consistent", reason: "No milk ingredients found.", ruleSource: source, note };
}

function juice100(ctx: Ctx): Verdict {
  const source = "21 CFR 101.30 (percentage juice declaration) (D35)";
  const parsed = ctx.product.ingredients?.parsed ?? [];
  if (parsed.length === 0) return cantVerify(NO_LIST, source);
  const other = parsed
    .map((i) => i.name)
    .filter((n) => !hasAnyTerm([n], ctx.t.juice) && !hasAnyTerm([n], ctx.lex.plainWater));
  return other.length === 0
    ? { verdict: "consistent", reason: "Ingredients are only juice and water.", ruleSource: source }
    : {
        verdict: "inconsistent",
        reason: `Inconsistent with FDA definition: contains non-juice ingredients (${other.join(", ")}).`,
        ruleSource: source,
      };
}

// ---------- amount statements ----------

/** FDA label rounding, 21 CFR 101.9(c). */
export function fdaRound(key: NutrientKey, v: number): number {
  const step = (s: number) => Math.floor(v / s + 0.5) * s;
  switch (key) {
    case "energy":
      return v < 5 ? 0 : v <= 50 ? step(5) : step(10);
    case "sodium":
      return v < 5 ? 0 : v <= 140 ? step(5) : step(10);
    case "totalFat":
    case "saturatedFat":
    case "transFat":
      return v < 0.5 ? 0 : v < 5 ? step(0.5) : step(1);
    default:
      return v < 0.5 ? 0 : step(1);
  }
}

const UNCHECKABLE: Partial<Record<StatedNutrient, string>> = {
  netCarbs: "\"net carbs\" has no FDA definition and sugar alcohols aren't listed separately",
  wholeGrain: "whole-grain grams aren't on the Nutrition Facts label",
};

function amountStatement(ctx: Ctx, c: ClaimInput): Verdict {
  const source = "21 CFR 101.13(i), rounding per 101.9(c) (D35)";
  const stated = c.stated!;
  const why = UNCHECKABLE[stated.nutrient];
  if (why !== undefined) return cantVerify(`Can't verify: ${why}.`, source);
  const key = stated.nutrient as NutrientKey;
  if (UNIT[key] !== stated.unit) return cantVerify(`Can't verify: stated unit ${stated.unit} doesn't match ${UNIT[key]}.`, source);
  const v = perServing(ctx.product, key);
  if (!v.ok) return cantVerify(`Can't verify: ${v.why}.`, source);
  const label = fdaRound(key, v.value);
  const shown = `${label} ${UNIT[key]} ${LABEL[key]} per serving on the label`;
  return label === stated.value
    ? { verdict: "consistent", reason: `Matches the label: ${shown}.`, ruleSource: source }
    : {
        verdict: "inconsistent",
        reason: `Inconsistent with the label: states ${stated.value} ${stated.unit}, label shows ${shown}.`,
        ruleSource: source,
      };
}

// ---------- dispatch ----------

function evaluate(ctx: Ctx, c: ClaimInput): Verdict {
  const th = CLAIM_THRESHOLDS[c.claimId];
  if (th !== undefined) return threshold(ctx, th);
  switch (c.claimId) {
    case "no_added_sugar":
      return noneOf(ctx, [...ctx.lex.addedSugars, ...ctx.t.genericSyrup], "added sugars", "21 CFR 101.60(c)(2)");
    case "reduced_sugar":
      return cantVerify("Can't verify: needs a reference product (at least 25 % less sugar).", "21 CFR 101.60(c)(5)");
    case "relative":
      return cantVerify("Can't verify: relative claims need a reference product.", "21 CFR 101.13(j) (D35)");
    case "organic":
      return cantVerify("Can't verify: USDA organic certification can't be checked from label data.", "USDA National Organic Program, 7 CFR 205 (D35)");
    case "gluten_free":
      return glutenFree(ctx);
    case "natural":
      return natural(ctx);
    case "no_artificial_colors":
      return noneOf(ctx, ctx.t.artificialColors, "artificial colors", "Ingredient check (SPEC §5.7)");
    case "no_artificial_flavors":
      return noneOf(ctx, ctx.t.artificialFlavors, "artificial flavors", "Ingredient check (SPEC §5.7)");
    case "no_artificial_preservatives":
      return noneOf(ctx, ctx.t.syntheticPreservatives, "synthetic preservatives", "Ingredient check (SPEC §5.7)");
    case "no_artificial_sweeteners":
      return noneOf(ctx, ctx.t.artificialSweeteners, "artificial sweeteners", "Ingredient check (SPEC §5.7)");
    case "whole_grain":
      return wholeGrain(ctx);
    case "unsweetened":
      return unsweetened(ctx);
    case "dairy_free":
      return dairyFree(ctx);
    case "juice_100":
      return juice100(ctx);
    default:
      return amountStatement(ctx, c);
  }
}

export function checkClaims(
  product: NormalizedProduct,
  allergens: AllergenResult[],
  lex: Lexicon = LEXICON,
  t: ClaimTerms = CLAIM_TERMS,
): ClaimResult[] {
  const ctx: Ctx = { product, allergens, lex, t };
  return product.claims.map((c) => ({
    claimId: c.claimId,
    ...evaluate(ctx, c),
    ...(c.text === undefined ? {} : { text: c.text }),
  }));
}
