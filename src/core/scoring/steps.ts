/**
 * Pipeline steps 1–4 (SPEC §5.1). Each function returns breakdown lines only; the
 * orchestrator in score.ts sums them. Unknown inputs give an `unknown` line with 0 points.
 */
import type { AdditiveEntry } from "@/core/ingredients/additives";
import type { Per100 } from "@/core/normalize/per100";
import type { FieldSource, NovaGroup, ProductType } from "@/core/types";
import type { IngredientFacts } from "./analyze";
import { interpolate, round1, sumPoints } from "./math";
import type { Rules } from "./rules";
import type { Banner, BreakdownLine } from "./types";

type Basis = "per100g" | "per100ml";

export interface NutrientInputs {
  sugarsAdded: Per100;
  sugarsTotal: Per100;
  saturatedFat: Per100;
  totalFat: Per100;
  sodium: Per100;
  energy: Per100;
  transFat: Per100;
  fiber: Per100;
  protein: Per100;
}

function input(p: Per100, unit: string, basis: Basis): BreakdownLine["input"] {
  if (p.kind !== "value") return undefined;
  return { value: round1(p.value), unit, basis, source: p.nutrient.source as FieldSource };
}

const line = (l: BreakdownLine): BreakdownLine => ({ ...l, points: round1(l.points) });

// ---------------------------------------------------------------- step 1

export function nutrientPenalties(
  type: ProductType,
  n: NutrientInputs,
  facts: IngredientFacts,
  rules: Rules,
  transSkipped: boolean,
): BreakdownLine[] {
  const basis: Basis = type === "beverage" ? "per100ml" : "per100g";
  const lines: BreakdownLine[] = [];
  const sugarAnchors = type === "beverage" ? rules.beverage.sugar : rules.general.sugar;

  // N-SUGAR: added sugars, falling back to total sugars (flagged). One of them is required.
  if (n.sugarsAdded.kind === "value") {
    lines.push(
      line({
        ruleId: "N-SUGAR",
        label: "Added sugars",
        step: 1,
        status: "applied",
        input: input(n.sugarsAdded, "g", basis),
        points: interpolate(n.sugarsAdded.value, sugarAnchors),
        rationaleKey: "nutrient.sugar",
      }),
    );
  } else if (n.sugarsTotal.kind === "value") {
    lines.push(
      line({
        ruleId: "N-SUGAR",
        label: "Total sugars used: added sugars unknown (may overstate for fruit/dairy)",
        step: 1,
        status: "applied",
        input: input(n.sugarsTotal, "g", basis),
        fallback: "sugars_total",
        points: interpolate(n.sugarsTotal.value, sugarAnchors),
        rationaleKey: "nutrient.sugar.fallback",
      }),
    );
  }

  // N-SATFAT: fats/nuts use the sat-fat / total-fat ratio when total fat is known and > 0.
  if (n.saturatedFat.kind === "value") {
    const sat = n.saturatedFat.value;
    const useRatio = type === "fats_nuts" && n.totalFat.kind === "value" && n.totalFat.value > 0;
    if (useRatio && n.totalFat.kind === "value") {
      const ratio = Math.min(100, (sat / n.totalFat.value) * 100);
      lines.push(
        line({
          ruleId: "N-SATFAT",
          label: "Saturated fat (share of total fat)",
          step: 1,
          status: "applied",
          input: { value: round1(ratio), unit: "%", basis, source: n.saturatedFat.nutrient.source },
          points: interpolate(ratio, rules.fatsNuts.satFatRatioPercent),
          rationaleKey: "nutrient.satfat.ratio",
        }),
      );
    } else {
      lines.push(
        line({
          ruleId: "N-SATFAT",
          label:
            type === "fats_nuts"
              ? "Saturated fat (total fat unknown: general rule used)"
              : "Saturated fat",
          step: 1,
          status: "applied",
          input: input(n.saturatedFat, "g", basis),
          points: interpolate(sat, rules.general.satFat),
          rationaleKey: "nutrient.satfat",
        }),
      );
    }
  }

  if (n.sodium.kind === "value") {
    lines.push(
      line({
        ruleId: "N-SODIUM",
        label: "Sodium",
        step: 1,
        status: "applied",
        input: input(n.sodium, "mg", basis),
        points: interpolate(n.sodium.value, rules.general.sodium),
        rationaleKey: "nutrient.sodium",
      }),
    );
  }

  if (n.energy.kind === "value") {
    const anchors =
      type === "beverage"
        ? rules.beverage.energy
        : type === "fats_nuts"
          ? rules.fatsNuts.energy
          : rules.general.energy;
    lines.push(
      line({
        ruleId: "N-ENERGY",
        label: "Energy",
        step: 1,
        status: "applied",
        input: input(n.energy, "kcal", basis),
        points: interpolate(n.energy.value, anchors),
        rationaleKey: "nutrient.energy",
      }),
    );
  }

  // N-TRANS: skipped when the PHO P-REVOKED line applies (D19).
  if (transSkipped) {
    lines.push({
      ruleId: "N-TRANS",
      label: "Trans fat: skipped (partially hydrogenated oils already penalized)",
      step: 1,
      status: "note",
      points: 0,
      rationaleKey: "nutrient.trans.skipped",
    });
  } else if (n.transFat.kind === "value") {
    lines.push({
      ruleId: "N-TRANS",
      label: "Trans fat",
      step: 1,
      status: "applied",
      input: input(n.transFat, "g", basis),
      points: n.transFat.value >= rules.trans.thresholdG ? rules.trans.points : 0,
      rationaleKey: "nutrient.trans",
    });
  } else {
    lines.push({
      ruleId: "N-TRANS",
      label: "Trans fat: unknown (penalty not applied)",
      step: 1,
      status: "unknown",
      points: 0,
      rationaleKey: "nutrient.trans.unknown",
    });
  }

  // N-SWEETENER: beverages only; sugar alcohols don't count (D24).
  if (type === "beverage") {
    const found = facts.nonNutritiveSweeteners;
    lines.push({
      ruleId: "N-SWEETENER",
      label: found.length > 0 ? `Non-nutritive sweetener (${found.join(", ")})` : "No non-nutritive sweetener",
      step: 1,
      status: "applied",
      points: found.length > 0 ? rules.beverage.sweetenerPenalty : 0,
      rationaleKey: "nutrient.sweetener",
    });
  }

  return lines;
}

// ---------------------------------------------------------------- step 2

export function bonuses(
  type: ProductType,
  n: NutrientInputs,
  fvl: number | null,
  facts: IngredientFacts,
  step1: BreakdownLine[],
  rules: Rules,
  novaGroup: NovaGroup,
): BreakdownLine[] {
  const basis: Basis = type === "beverage" ? "per100ml" : "per100g";
  const lines: BreakdownLine[] = [];
  // D28: fiber and protein bonuses are halved for NOVA 4 (ultra-processed) products.
  const halve = novaGroup === 4;
  const factor = halve ? rules.bonus.nova4Factor : 1;
  const suffix = halve ? " (halved: NOVA 4)" : "";

  lines.push(
    n.fiber.kind === "value"
      ? line({
          ruleId: "B-FIBER",
          label: `Fiber${suffix}`,
          step: 2,
          status: "applied",
          input: input(n.fiber, "g", basis),
          points: interpolate(n.fiber.value, rules.bonus.fiber) * factor,
          rationaleKey: "bonus.fiber",
        })
      : {
          ruleId: "B-FIBER",
          label: "Fiber: unknown (bonus not applied)",
          step: 2,
          status: "unknown",
          points: 0,
          rationaleKey: "bonus.fiber.unknown",
        },
  );

  const gate = sumPoints(
    step1.filter((l) => ["N-SUGAR", "N-SATFAT", "N-SODIUM"].includes(l.ruleId)).map((l) => l.points),
  );
  if (type === "beverage" && !facts.isDairyOrSoyMilk) {
    lines.push({
      ruleId: "B-PROTEIN",
      label: "Protein: not applied to this beverage (dairy and soy milk only)",
      step: 2,
      status: "disabled",
      points: 0,
      rationaleKey: "bonus.protein.beverage",
    });
  } else if (n.protein.kind !== "value") {
    lines.push({
      ruleId: "B-PROTEIN",
      label: "Protein: unknown (bonus not applied)",
      step: 2,
      status: "unknown",
      points: 0,
      rationaleKey: "bonus.protein.unknown",
    });
  } else if (gate <= rules.bonus.proteinGateAtOrBelow) {
    lines.push({
      ruleId: "B-PROTEIN",
      label: "Protein: not applied (sugar, saturated fat and sodium penalties too high)",
      step: 2,
      status: "disabled",
      input: input(n.protein, "g", basis),
      points: 0,
      rationaleKey: "bonus.protein.gated",
    });
  } else {
    lines.push(
      line({
        ruleId: "B-PROTEIN",
        label: `Protein${suffix}`,
        step: 2,
        status: "applied",
        input: input(n.protein, "g", basis),
        points: interpolate(n.protein.value, rules.bonus.protein) * factor,
        rationaleKey: "bonus.protein",
      }),
    );
  }

  lines.push(
    fvl === null
      ? {
          ruleId: "B-FVL",
          label: "Fruit/vegetable/legume/nut share: unknown (bonus not applied)",
          step: 2,
          status: "unknown",
          points: 0,
          rationaleKey: "bonus.fvl.unknown",
        }
      : line({
          ruleId: "B-FVL",
          label: "Fruit/vegetable/legume/nut share",
          step: 2,
          status: "applied",
          input: { value: fvl, unit: "%", basis, source: "off" },
          points: interpolate(fvl, rules.bonus.fvl),
          rationaleKey: "bonus.fvl",
        }),
  );
  return lines;
}

// ---------------------------------------------------------------- step 3

export function novaLine(
  nova: { status: "official" | "estimated"; group: NovaGroup; markers?: string[] },
  rules: Rules,
): BreakdownLine {
  const how =
    nova.status === "official"
      ? "official"
      : `estimated${nova.markers && nova.markers.length > 0 ? `: ${nova.markers.join(", ")}` : ""}`;
  return {
    ruleId: "P-NOVA",
    label: `Processing: NOVA ${nova.group} (${how})`,
    step: 3,
    status: "applied",
    points: rules.nova[nova.group],
    rationaleKey: `processing.nova.${nova.status}`,
  };
}

/** P-REFINED-GRAIN (D28): the first grain/starch ingredient is refined. Line only when it applies. */
export function refinedGrainLines(facts: IngredientFacts, rules: Rules): BreakdownLine[] {
  if (facts.refinedGrainFirst === null) return [];
  return [
    {
      ruleId: "P-REFINED-GRAIN",
      label: `Refined grain or starch is the main grain (${facts.refinedGrainFirst})`,
      step: 3,
      status: "applied",
      points: rules.refinedGrain,
      rationaleKey: "processing.refined_grain",
    },
  ];
}

/** P-ADDITIVE-UNREVIEWED (D33): one 0-point note listing additives with no dictionary entry. */
export function unreviewedLine(names: string[]): BreakdownLine[] {
  if (names.length === 0) return [];
  return [
    {
      ruleId: "P-ADDITIVE-UNREVIEWED",
      label: `Not yet reviewed (no points): ${names.join(", ")}`,
      step: 3,
      status: "note",
      points: 0,
      rationaleKey: "additive.unreviewed",
    },
  ];
}

export const isRevoked = (e: AdditiveEntry) =>
  e.riskTier === "revoked" || e.regulatoryStatus.us === "revoked" || e.regulatoryStatus.us === "no_longer_gras";

export function bannerFor(e: AdditiveEntry): Banner {
  const noLongerGras = e.regulatoryStatus.us === "no_longer_gras";
  return {
    kind: noLongerGras ? "no_longer_gras" : "revoked",
    additiveId: e.id,
    message: noLongerGras
      ? `${e.names[0]}: FDA determined this is no longer generally recognized as safe`
      : `${e.names[0]}: No longer authorized by FDA for use in food`,
  };
}

export function additiveLines(entries: AdditiveEntry[], rules: Rules): BreakdownLine[] {
  const lines: BreakdownLine[] = [];
  const avoid: BreakdownLine[] = [];
  for (const e of entries) {
    const name = e.names[0];
    if (isRevoked(e)) {
      lines.push({
        ruleId: "P-REVOKED",
        label: bannerFor(e).message,
        step: 3,
        status: "applied",
        points: rules.additive.revokedEach,
        rationaleKey: `additive.${e.regulatoryStatus.us}`,
      });
    } else if (e.riskTier === "avoid") {
      const l: BreakdownLine = {
        ruleId: "P-ADDITIVE",
        label: `${name}: avoid tier (evidence: ${e.evidenceLevel})`,
        step: 3,
        status: "applied",
        points: rules.additive.avoidEach,
        rationaleKey: "additive.avoid",
      };
      avoid.push(l);
      lines.push(l);
    } else if (e.riskTier === "caution" || e.riskTier === "limit") {
      lines.push({
        ruleId: "P-ADDITIVE",
        label:
          e.riskTier === "caution"
            ? `${name}: caution (${e.explanation})`
            : `${name}: counted through nutrient amounts`,
        step: 3,
        status: "note",
        points: 0,
        rationaleKey: `additive.${e.riskTier}`,
      });
    }
  }
  const avoidTotal = sumPoints(avoid.map((l) => l.points));
  if (avoidTotal < rules.additive.avoidCapTotal) {
    lines.push({
      ruleId: "P-ADDITIVE-CAP",
      label: `Avoid-tier additives capped at ${rules.additive.avoidCapTotal}`,
      step: 3,
      status: "applied",
      points: round1(rules.additive.avoidCapTotal - avoidTotal),
      rationaleKey: "additive.cap",
    });
  }
  return lines;
}

// ---------------------------------------------------------------- step 4

export interface CapCandidate {
  id: "C-BEV-SWEET" | "C-BEV-SWEETENER" | "C-BEV-OTHER";
  cap: number;
  reason: string;
}

export function applicableCaps(
  type: ProductType,
  sugarsAddedPer100: number | null,
  facts: IngredientFacts,
  rules: Rules,
): CapCandidate[] {
  if (type !== "beverage" || facts.isPlainWater) return []; // plain water: exempt (D21)
  const caps: CapCandidate[] = [];
  // Sugary drink (D22, D26): added sugars on the label, or an added-sugar / juice ingredient.
  const sugarReasons = [
    ...(sugarsAddedPer100 !== null && sugarsAddedPer100 > 0 ? ["added sugars on label"] : []),
    ...facts.addedSugarTerms,
    ...facts.juiceTerms,
  ];
  if (sugarReasons.length > 0) {
    caps.push({ id: "C-BEV-SWEET", cap: rules.caps.beverageSugar, reason: sugarReasons.join(", ") });
  }
  // Sweetener drink (D28): non-nutritive sweetener or sugar alcohol.
  const sweetenerReasons = [...facts.nonNutritiveSweeteners, ...facts.sugarAlcohols];
  if (sweetenerReasons.length > 0) {
    caps.push({ id: "C-BEV-SWEETENER", cap: rules.caps.beverageSweetener, reason: sweetenerReasons.join(", ") });
  }
  if (!facts.isPlainTeaCoffee && !facts.isPlainMilk) {
    caps.push({ id: "C-BEV-OTHER", cap: rules.caps.beverageOther, reason: "beverage" });
  }
  return caps;
}

const CAP_LABEL: Record<CapCandidate["id"], string> = {
  "C-BEV-SWEET": "Sugary beverage",
  "C-BEV-SWEETENER": "Sweetener beverage",
  "C-BEV-OTHER": "Beverage",
};

/** Lowest cap wins; it emits a negative line if the running total exceeds it, else a note. */
export function capLines(caps: CapCandidate[], runningTotal: number): BreakdownLine[] {
  if (caps.length === 0) return [];
  const sorted = [...caps].sort((a, b) => a.cap - b.cap);
  return sorted.map((c, i) => {
    const binding = i === 0 && runningTotal > c.cap;
    return {
      ruleId: `CAP-${c.id}`,
      label: `${CAP_LABEL[c.id]}: score capped at ${c.cap} (${c.reason})`,
      step: 4,
      status: binding ? "applied" : "note",
      points: binding ? round1(c.cap - runningTotal) : 0,
      rationaleKey: `cap.${c.id}`,
    } satisfies BreakdownLine;
  });
}
