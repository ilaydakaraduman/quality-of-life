/**
 * Renders docs/SCORING.md from the versioned rules table (SPEC §5, CLAUDE.md hard rule 3), so the
 * docs and the code cannot drift apart. Pure: returns a string; the file is written by
 * `npm run docs:scoring` (a Vitest file snapshot that CI also checks).
 */
import { CLAIM_THRESHOLDS, type Threshold } from "@/core/claims/check";
import type { AdditiveDictionary } from "@/core/ingredients/additives";
import type { Anchors, Rules } from "./rules";
import { ADDITIVE_DISCLAIMER } from "./types";

const num = (n: number): string => (n < 0 ? `−${Math.abs(n)}` : `${n}`);
const pts = (n: number): string => (n > 0 ? `+${n}` : num(n));

/** "0 at ≤ 5 g · −18 at 22.5 g · −30 at ≥ 45 g" (linear in between). */
export function anchorsText(a: Anchors, unit: string, sign: (n: number) => string = num): string {
  return a
    .map(([x, y], i) => {
      const at = i === 0 ? "≤ " : i === a.length - 1 ? "≥ " : "";
      return `${sign(y)} at ${at}${x}${unit}`;
    })
    .join(" · ");
}

const OP = { lt: "<", le: "≤", ge: "≥" } as const;
const thresholdText = (t: Threshold): string => {
  const unit = t.key === "sodium" ? " mg" : t.key === "energy" ? " kcal" : " g";
  return `${OP[t.op]} ${t.limit}${unit} per serving`;
};

const table = (head: string[], rows: string[][]): string[] => [
  `| ${head.join(" | ")} |`,
  `|${head.map(() => "---").join("|")}|`,
  ...rows.map((r) => `| ${r.join(" | ")} |`),
];

export function renderScoringDoc(rules: Rules, dictionary: AdditiveDictionary): string {
  const r = rules;
  const out: string[] = [
    "# LabelWise scoring rules",
    "",
    `> **Generated** from the rules table (\`src/core/scoring/rules.ts\`) by \`npm run docs:scoring\`. Do not edit by hand (CLAUDE.md hard rule 3). The decisions behind each value are in \`docs/SPEC.md\` §5 and §11.`,
    "",
    `**Rules version:** \`${r.version}\``,
    "",
    "## Pipeline",
    "",
    "Every step that changes the score emits a breakdown line, so `score = round(100 + Σ lines)` always holds (SPEC §5.1).",
    "",
    "0. Start at 100.",
    "1. Nutrient penalties (`N-*`).",
    "2. Bonuses (`B-*`).",
    "3. Processing and additives (`P-*`).",
    "4. Caps (`CAP-*`): the lowest applicable cap wins; other applicable caps are 0-point notes.",
    "5. Profile adjustments (`PR-*`, personal score only), then `PR-LIMIT`.",
    "6. Round half up.",
    "7. Clamp to 1–100 (`CLAMP`).",
    "",
    "Values between anchor points are interpolated linearly. Unknown inputs give a 0-point `unknown` line; missing data is never treated as zero.",
    "",
    "## Step 1: nutrient penalties (per 100 g)",
    "",
    ...table(
      ["Rule", "Input", "Points"],
      [
        ["`N-SUGAR`", "added sugars (total sugars if added is unknown)", anchorsText(r.general.sugar, " g")],
        ["`N-SATFAT`", "saturated fat", anchorsText(r.general.satFat, " g")],
        ["`N-SODIUM`", "sodium", anchorsText(r.general.sodium, " mg")],
        ["`N-ENERGY`", "energy", anchorsText(r.general.energy, " kcal")],
        [
          "`N-TRANS`",
          "trans fat",
          `${num(r.trans.points)} at ≥ ${r.trans.thresholdG} g (skipped when a no-longer-GRAS additive applies: ${r.trans.skipWhenRevokedAdditiveIds.join(", ")})`,
        ],
      ],
    ),
    "",
    "### Beverages (per 100 mL)",
    "",
    ...table(
      ["Rule", "Input", "Points"],
      [
        ["`N-SUGAR`", "added sugars (total if unknown)", anchorsText(r.beverage.sugar, " g")],
        ["`N-ENERGY`", "energy", anchorsText(r.beverage.energy, " kcal")],
        ["`N-SWEETENER`", "any non-nutritive sweetener", num(r.beverage.sweetenerPenalty)],
      ],
    ),
    "",
    "### Fats, oils, nuts and seeds",
    "",
    ...table(
      ["Rule", "Input", "Points"],
      [
        ["`N-SATFAT`", "saturated fat as % of total fat", anchorsText(r.fatsNuts.satFatRatioPercent, " %")],
        ["`N-ENERGY`", "energy per 100 g", anchorsText(r.fatsNuts.energy, " kcal")],
      ],
    ),
    "",
    "## Step 2: bonuses (per 100 g)",
    "",
    ...table(
      ["Rule", "Input", "Points"],
      [
        ["`B-FIBER`", "fiber", anchorsText(r.bonus.fiber, " g", pts)],
        ["`B-PROTEIN`", "protein", `${anchorsText(r.bonus.protein, " g", pts)}; not applied when step 1 totals ≤ ${num(r.bonus.proteinGateAtOrBelow)}`],
        ["`B-FVL`", "fruit, vegetable and legume %", `${anchorsText(r.bonus.fvl, " %", pts)}; only when the source provides it`],
      ],
    ),
    "",
    `NOVA 4 products get fiber and protein bonuses × ${r.bonus.nova4Factor}.`,
    "",
    "## Step 3: processing and additives",
    "",
    ...table(
      ["Rule", "Applies when", "Points"],
      [
        ["`P-NOVA`", "NOVA group 1 / 2 / 3 / 4", ([1, 2, 3, 4] as const).map((g) => num(r.nova[g])).join(" / ")],
        ["`P-REFINED-GRAIN`", "the first grain or starch is refined (a blend counts as refined if any grain in it is)", num(r.refinedGrain)],
        ["_safe tier_", "additive with no significant concern", "0, no line"],
        ["_caution tier_", "unresolved, mixed or population-specific concerns", "0 + warning"],
        ["_limit tier_", "harmful mainly in excess (handled through nutrients)", "0 + note"],
        ["`P-ADDITIVE`", "each avoid-tier additive", num(r.additive.avoidEach)],
        ["`P-ADDITIVE-CAP`", "avoid-tier total below the cap", `brings the total back to ${num(r.additive.avoidCapTotal)}`],
        ["`P-REVOKED`", "revoked or no longer GRAS (outside the cap)", num(r.additive.revokedEach)],
        ["`P-ADDITIVE-UNREVIEWED`", "additive-like ingredient with no dictionary entry", "0, note listing them"],
      ],
    ),
    "",
    `> ${ADDITIVE_DISCLAIMER}`,
    "",
    "## Step 4: caps (beverages)",
    "",
    ...table(
      ["Rule", "Applies when", "Score capped at"],
      [
        ["`CAP-C-BEV-SWEET`", "added sugars, sugar ingredients or fruit juice", `${r.caps.beverageSugar}`],
        ["`CAP-C-BEV-SWEETENER`", "non-nutritive sweetener or sugar alcohol", `${r.caps.beverageSweetener}`],
        ["`CAP-C-BEV-OTHER`", "any other drink except plain water, tea, coffee or milk", `${r.caps.beverageOther}`],
      ],
    ),
    "",
    "## Bands",
    "",
    ...table(
      ["Score", "Band"],
      r.bands.map((b, i) => {
        const prev = r.bands[i - 1];
        return [prev === undefined ? `${b.min}–100` : `${b.min}–${prev.min - 1}`, b.band];
      }),
    ),
    "",
    "## Step 5: profile adjustments (personal score)",
    "",
    "Each line is computed from the original general line, never from capped or adjusted values; profiles don't compound.",
    "",
    ...table(
      ["Rule", "Profile", "Points"],
      [
        [
          "`PR-SUGAR`",
          "diabetic",
          `${r.profile.diabeticSugarFactor} × \`N-SUGAR\`${r.profile.diabeticBeverageTotalSugars ? "; drinks: " + r.profile.diabeticSugarFactor + " × the drink sugar penalty on total sugars" : ""}`,
        ],
        ["`PR-NETCARB`", "diabetic", `net carbs (total carbs − fiber; total carbs if fiber is unknown) per 100 g or 100 mL: ${anchorsText(r.profile.diabeticNetCarb, " g")}`],
        ["`PR-FIBER`", "diabetic", `${r.profile.diabeticFiberFactor} × \`B-FIBER\``],
        ["`PR-SODIUM`", "low-sodium", `${r.profile.lowSodiumFactor} × \`N-SODIUM\``],
        ["`PR-LIMIT`", "any", `personal ≤ general step-4 total + ${r.profile.limitAboveGeneral}`],
      ],
    ),
    "",
    "Vegan, vegetarian, gluten-free and allergen profiles don't change the number; they add Avoid or amber warnings (SPEC §5.6).",
    "",
    "## Claim thresholds",
    "",
    "Claims never affect the score. Verdicts: consistent / inconsistent / can't verify.",
    "",
    ...table(
      ["Claim", "Rule", "Source"],
      Object.values(CLAIM_THRESHOLDS).map((t) => [t.name, thresholdText(t), t.source]),
    ),
    "",
    "Other claims (no added sugar, natural, gluten-free, whole grain, unsweetened, dairy-free, organic, 100 % juice, relative claims, amount statements) are ingredient or label checks described in SPEC §5.7.",
    "",
    "## Additive dictionary",
    "",
    "Production scoring uses **verified** entries only; unverified entries are used for calibration of the golden fixtures (D29).",
    "",
    ...(dictionary.length === 0
      ? ["_No entries._"]
      : table(
          ["ID", "Names", "Tier", "US status", "Verification"],
          dictionary.map((e) => [
            `\`${e.id}\``,
            [e.eCode, ...e.names].filter((x) => x !== null).join(", "),
            e.riskTier,
            e.regulatoryStatus.us.replaceAll("_", " "),
            e.verification,
          ]),
        )),
    "",
  ];
  return out.join("\n");
}
