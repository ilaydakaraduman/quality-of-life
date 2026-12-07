/**
 * Personal score: pipeline step 5 (SPEC §5.1, §5.6, C2, C3, D16, D37). Pure; runs on the device so
 * health-profile values never reach the server (D16).
 *
 * Start from the unrounded step-4 total (general lines without the general CLAMP). Each PR-* line is
 * computed from the ORIGINAL general line (never from capped or adjusted values); multipliers use the
 * max per nutrient, so profiles don't compound. Then PR-LIMIT (≤ general step-4 total + 5), round, clamp.
 * Hard warnings (allergens, vegan, vegetarian, gluten-free) never change the number; "avoid" hides it.
 */
import type { AllergenResult } from "@/core/ingredients/allergens";
import { checkGlutenFree, checkVegan, checkVegetarian, type DietResult } from "@/core/ingredients/diet";
import { per100 } from "@/core/normalize/per100";
import type { Allergen, NormalizedProduct, Preset, Profile } from "@/core/types";
import { interpolate, round1, roundHalfUp, sumPoints } from "./math";
import type { Rules } from "./rules";
import type { BreakdownLine } from "./types";

export interface Warning {
  kind: "allergen" | "vegan" | "vegetarian" | "gluten";
  severity: "avoid" | "warn" | "info";
  subject: string;
  message: string;
  items: string[];
}

export interface PersonalResult {
  /** null when there is no Health Score (missing required data); warnings are still computed (D37). */
  score: number | null;
  display: "score" | "avoid";
  verdict: "ok" | "warn" | "avoid";
  lines: BreakdownLine[];
  warnings: Warning[];
}

const ALLERGEN_NAME: Record<Allergen, string> = {
  milk: "milk",
  eggs: "eggs",
  fish: "fish",
  crustacean_shellfish: "crustacean shellfish",
  tree_nuts: "tree nuts",
  peanuts: "peanuts",
  wheat: "wheat",
  soy: "soy",
  sesame: "sesame",
};

// ---------- warnings ----------

function allergenWarning(r: AllergenResult): Warning {
  const name = ALLERGEN_NAME[r.allergen];
  const base = { kind: "allergen" as const, subject: r.allergen };
  if (r.state === "detected") return { ...base, severity: "avoid", message: `Avoid: contains ${name}`, items: r.matches };
  if (r.state === "unknown") return { ...base, severity: "warn", message: `Can't confirm ${name}: check the label`, items: r.cautions };
  if (r.mayContain) return { ...base, severity: "warn", message: `May contain ${name}`, items: r.cautions };
  if (r.cautions.length > 0) return { ...base, severity: "warn", message: `Check the label for ${name}`, items: r.cautions };
  return { ...base, severity: "info", message: `No ${name} ingredients found; always check the label`, items: [] };
}

function dietWarning(kind: "vegan" | "vegetarian", r: DietResult): Warning | null {
  switch (r.state) {
    case "violation":
      return { kind, severity: "avoid", subject: kind, message: `Avoid: not ${kind}`, items: r.definite };
    case "ambiguous":
      return { kind, severity: "warn", subject: kind, message: `Possibly not ${kind}`, items: r.ambiguous };
    case "unknown":
      return { kind, severity: "warn", subject: kind, message: `Can't confirm ${kind}: check the label`, items: [] };
    default:
      return null;
  }
}

function warningsFor(product: NormalizedProduct, presets: Set<Preset>, profile: Profile, allergens: AllergenResult[]): Warning[] {
  const selected = new Set(profile.allergens);
  const out: Warning[] = allergens.filter((r) => selected.has(r.allergen)).map(allergenWarning);
  const push = (w: Warning | null) => {
    if (w !== null) out.push(w);
  };
  if (presets.has("vegan")) push(dietWarning("vegan", checkVegan(product, allergens)));
  if (presets.has("vegetarian")) push(dietWarning("vegetarian", checkVegetarian(product)));
  if (presets.has("gluten_free")) {
    const g = checkGlutenFree(product, allergens);
    const base = { kind: "gluten" as const, subject: "gluten_free" };
    if (g.state === "violation") push({ ...base, severity: "avoid", message: "Avoid: contains gluten", items: g.items });
    if (g.state === "oats_claimed_gluten_free")
      push({
        ...base,
        severity: "warn",
        message: "Oats aren't labeled gluten-free in the ingredients (the package claims gluten-free): check the label",
        items: g.items,
      });
    if (g.state === "unknown") push({ ...base, severity: "warn", message: "Can't confirm gluten-free: check the label", items: [] });
  }
  return out;
}

// ---------- step 5 lines ----------

const prLine = (ruleId: string, label: string, points: number, rationaleKey: string): BreakdownLine => ({
  ruleId,
  label,
  step: 5,
  status: "applied",
  points,
  rationaleKey,
});
const prUnknown = (ruleId: string, label: string, rationaleKey: string): BreakdownLine => ({
  ruleId,
  label,
  step: 5,
  status: "unknown",
  points: 0,
  rationaleKey,
});

/** PR line = factor × the original general line; unknown when that line is unknown or disabled. */
function scaled(base: BreakdownLine[], from: string, ruleId: string, factor: number, label: string, key: string): BreakdownLine[] {
  const orig = base.find((l) => l.ruleId === from && l.status === "applied");
  return orig === undefined
    ? [prUnknown(ruleId, `${label}: unknown (${from} not applied)`, key)]
    : [prLine(ruleId, label, round1(factor * orig.points), key)];
}

function netCarbLine(product: NormalizedProduct, rules: Rules): BreakdownLine {
  const key = "profile.diabetic.netcarb";
  const carbs = per100(product.nutrients.totalCarbs, product.servingSize);
  if (carbs.kind !== "value") return prUnknown("PR-NETCARB", "Diabetic: net carbs unknown (total carbohydrates unknown)", key);
  const fiber = per100(product.nutrients.fiber, product.servingSize);
  const unit = product.productType === "beverage" ? "100 mL" : "100 g";
  const net = fiber.kind === "value" ? Math.max(0, carbs.value - fiber.value) : carbs.value;
  const shown = `${round1(net)} g per ${unit}`;
  const label =
    fiber.kind === "value"
      ? `Diabetic: net carbs ${shown}`
      : `Diabetic: net carbs ${shown} (estimate: fiber unknown, total carbs used)`;
  return prLine("PR-NETCARB", label, round1(interpolate(net, rules.profile.diabeticNetCarb)), key);
}

/**
 * PR-SUGAR = factor × the sugar penalty. Drinks use TOTAL sugars (juice sugar raises blood glucose like
 * added sugar, D38); if total sugars are unknown, the added-sugar line is used and labeled.
 */
function diabeticSugarLine(product: NormalizedProduct, base: BreakdownLine[], rules: Rules): BreakdownLine[] {
  const p = rules.profile;
  const key = "profile.diabetic.sugar";
  if (product.productType === "beverage" && p.diabeticBeverageTotalSugars) {
    const total = per100(product.nutrients.sugarsTotal, product.servingSize);
    if (total.kind === "value") {
      const penalty = round1(interpolate(total.value, rules.beverage.sugar));
      return [
        prLine(
          "PR-SUGAR",
          `Diabetic: total sugars count 1.5× (${round1(total.value)} g per 100 mL)`,
          round1(p.diabeticSugarFactor * penalty),
          key,
        ),
      ];
    }
    return scaled(base, "N-SUGAR", "PR-SUGAR", p.diabeticSugarFactor, "Diabetic: sugar counts 1.5× (total sugars unknown; added sugars used)", key);
  }
  return scaled(base, "N-SUGAR", "PR-SUGAR", p.diabeticSugarFactor, "Diabetic: sugar counts 1.5×", key);
}

function profileLines(product: NormalizedProduct, presets: Set<Preset>, base: BreakdownLine[], rules: Rules): BreakdownLine[] {
  const p = rules.profile;
  const lines: BreakdownLine[] = [];
  // Multipliers per nutrient: the max over the selected presets (§5.6), applied once.
  if (presets.has("diabetic")) {
    lines.push(...diabeticSugarLine(product, base, rules));
    lines.push(netCarbLine(product, rules));
    lines.push(...scaled(base, "B-FIBER", "PR-FIBER", p.diabeticFiberFactor, "Diabetic: fiber counts 1.25×", "profile.diabetic.fiber"));
  }
  if (presets.has("low_sodium")) {
    lines.push(...scaled(base, "N-SODIUM", "PR-SODIUM", p.lowSodiumFactor, "Low-sodium: sodium counts 1.5×", "profile.low_sodium"));
  }
  return lines;
}

export function personalResult(
  product: NormalizedProduct,
  profile: Profile,
  general: { lines: BreakdownLine[] } | null,
  allergens: AllergenResult[],
  rules: Rules,
): PersonalResult {
  const presets = new Set(profile.presets);
  const warnings = warningsFor(product, presets, profile, allergens);
  const verdict = warnings.some((w) => w.severity === "avoid") ? "avoid" : warnings.some((w) => w.severity === "warn") ? "warn" : "ok";
  const display = verdict === "avoid" ? "avoid" : "score";
  if (general === null) return { score: null, display, verdict, lines: [], warnings };

  // Step 5 starts from the unrounded step-4 total: general lines without the general CLAMP.
  const base = general.lines.filter((l) => l.ruleId !== "CLAMP");
  const step4 = sumPoints(base.map((l) => l.points));
  const lines = [...base, ...profileLines(product, presets, base, rules)];

  const limit = step4 + rules.profile.limitAboveGeneral;
  const total = sumPoints(lines.map((l) => l.points));
  if (total > limit) {
    lines.push(prLine("PR-LIMIT", `Personal score limited to general + ${rules.profile.limitAboveGeneral}`, round1(limit - total), "profile.limit"));
  }

  const rounded = roundHalfUp(100 + sumPoints(lines.map((l) => l.points)));
  const clamped = Math.min(100, Math.max(1, rounded));
  if (clamped !== rounded) {
    lines.push({ ruleId: "CLAMP", label: "Score kept within 1–100", step: 7, status: "applied", points: clamped - rounded, rationaleKey: "clamp" });
  }
  return { score: clamped, display, verdict, lines, warnings };
}

/** Readable allergen name for UI labels. */
export const allergenName = (a: Allergen): string => ALLERGEN_NAME[a];
