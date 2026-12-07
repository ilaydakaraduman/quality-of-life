/**
 * Versioned scoring rules table (SPEC §5.4, §5.5). Every threshold lives here so that
 * docs/SCORING.md can be generated from it. Changing any value bumps RULES_VERSION and
 * updates the golden fixtures in the same commit (CLAUDE.md hard rule 3).
 */
import { RULES_VERSION } from "./version";

/** Piecewise-linear anchors: [input, points], ascending input (SPEC §5.2 interpolation). */
export type Anchors = readonly (readonly [number, number])[];

export interface Rules {
  version: string;
  general: { sugar: Anchors; satFat: Anchors; sodium: Anchors; energy: Anchors };
  beverage: { sugar: Anchors; energy: Anchors; sweetenerPenalty: number };
  fatsNuts: { satFatRatioPercent: Anchors; energy: Anchors };
  trans: { thresholdG: number; points: number; skipWhenRevokedAdditiveIds: readonly string[] };
  bonus: {
    fiber: Anchors;
    protein: Anchors;
    fvl: Anchors;
    proteinGateAtOrBelow: number;
    /** Fiber and protein bonuses are multiplied by this for NOVA 4 products (D28). */
    nova4Factor: number;
  };
  nova: Readonly<Record<1 | 2 | 3 | 4, number>>;
  /** First grain/starch ingredient is refined (D28). */
  refinedGrain: number;
  additive: { avoidEach: number; avoidCapTotal: number; revokedEach: number };
  caps: { beverageSugar: number; beverageSweetener: number; beverageOther: number };
  bands: readonly { min: number; band: Band }[];
  /** Profile adjustments, pipeline step 5 (§5.6). Factors apply to the original general line. */
  profile: {
    diabeticSugarFactor: number;
    /** Drinks: PR-SUGAR uses the sugar penalty on total sugars, not only added sugars (D38). */
    diabeticBeverageTotalSugars: boolean;
    diabeticNetCarb: Anchors;
    diabeticFiberFactor: number;
    lowSodiumFactor: number;
    limitAboveGeneral: number;
  };
}

export type Band = "Excellent" | "Good" | "Fair" | "Poor" | "Very Poor";

/**
 * v0.3.0 (D28): nutrient penalties × 1.5 (each rule max −30), fiber max +5, protein max +4,
 * fiber/protein halved for NOVA 4, NOVA 3 −15, NOVA 4 −20, refined-grain −8, sugary-drink cap 40,
 * sweetener-drink cap 45, full energy penalty for fats & nuts, drink sugar up to −60.
 * v0.3.1 (D30): N-SWEETENER −15, sweetener-drink cap 35, refined grain −12.
 * v0.3.2 (D33): adds the 0-point P-ADDITIVE-UNREVIEWED note; no point values changed.
 * v0.3.3 (D34): the ingredient parser stops at cross-contact statements ("May contain …"); no point values changed.
 * v0.3.4 (D35): adds the claim checker (claims never affect the score); no point values changed.
 * v0.3.5 (D36): fiber claim thresholds from the 28 g Daily Value; no point values changed.
 * v0.4.0 (D37): personal score (profile adjustments, step 5); the general score is unchanged.
 * v0.4.1 (D38): diabetic PR-SUGAR for drinks uses total sugars; the general score is unchanged.
 * v0.4.2 (D39): additive dictionary verified against primary sources; production now scores it (rules table unchanged).
 */
export const RULES: Rules = {
  version: RULES_VERSION,
  general: {
    sugar: [[5, 0], [22.5, -18], [45, -30]],
    satFat: [[1.5, 0], [5, -18], [10, -30]],
    sodium: [[120, 0], [600, -18], [1200, -30]],
    energy: [[100, 0], [300, -7.5], [550, -15]],
  },
  beverage: {
    // × 1.5 of v0.2: −30 at 5 g, −60 at 10 g (exempt from the −30 per-rule maximum, D28).
    sugar: [[1, 0], [5, -30], [10, -60]],
    energy: [[5, 0], [45, -22.5]],
    sweetenerPenalty: -15, // v0.3.1 (D30)
  },
  fatsNuts: {
    satFatRatioPercent: [[10, 0], [30, -18], [64, -30]],
    // Full general energy penalty (the v0.2 halving was removed in v0.3.0, D28).
    energy: [[100, 0], [300, -7.5], [550, -15]],
  },
  trans: { thresholdG: 0.2, points: -15, skipWhenRevokedAdditiveIds: ["pho"] },
  bonus: {
    fiber: [[1, 0], [3, 3], [6, 5]],
    protein: [[2, 0], [8, 2.5], [16, 4]],
    fvl: [[40, 0], [60, 5], [80, 10]],
    proteinGateAtOrBelow: -25,
    nova4Factor: 0.5,
  },
  nova: { 1: 0, 2: 0, 3: -15, 4: -20 },
  refinedGrain: -12, // v0.3.1 (D30)
  additive: { avoidEach: -8, avoidCapTotal: -30, revokedEach: -25 },
  caps: { beverageSugar: 40, beverageSweetener: 35, beverageOther: 85 },
  bands: [
    { min: 80, band: "Excellent" },
    { min: 60, band: "Good" },
    { min: 40, band: "Fair" },
    { min: 20, band: "Poor" },
    { min: 1, band: "Very Poor" },
  ],
  profile: {
    diabeticSugarFactor: 0.5, // PR-SUGAR = 0.5 × N-SUGAR (sugar × 1.5)
    diabeticBeverageTotalSugars: true, // drinks: 0.5 × penalty on total sugars (D38)
    diabeticNetCarb: [
      [10, 0],
      [50, -10],
    ], // PR-NETCARB per 100 g (100 mL for drinks, D37)
    diabeticFiberFactor: 0.25, // PR-FIBER = 0.25 × B-FIBER
    lowSodiumFactor: 0.5, // PR-SODIUM = 0.5 × N-SODIUM
    limitAboveGeneral: 5, // PR-LIMIT: personal ≤ general step-4 total + 5
  },
};
