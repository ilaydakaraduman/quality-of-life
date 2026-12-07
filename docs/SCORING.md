# LabelWise scoring rules

> **Generated** from the rules table (`src/core/scoring/rules.ts`) by `npm run docs:scoring`. Do not edit by hand (CLAUDE.md hard rule 3). The decisions behind each value are in `docs/SPEC.md` §5 and §11.

**Rules version:** `0.4.2`

## Pipeline

Every step that changes the score emits a breakdown line, so `score = round(100 + Σ lines)` always holds (SPEC §5.1).

0. Start at 100.
1. Nutrient penalties (`N-*`).
2. Bonuses (`B-*`).
3. Processing and additives (`P-*`).
4. Caps (`CAP-*`): the lowest applicable cap wins; other applicable caps are 0-point notes.
5. Profile adjustments (`PR-*`, personal score only), then `PR-LIMIT`.
6. Round half up.
7. Clamp to 1–100 (`CLAMP`).

Values between anchor points are interpolated linearly. Unknown inputs give a 0-point `unknown` line; missing data is never treated as zero.

## Step 1: nutrient penalties (per 100 g)

| Rule | Input | Points |
|---|---|---|
| `N-SUGAR` | added sugars (total sugars if added is unknown) | 0 at ≤ 5 g · −18 at 22.5 g · −30 at ≥ 45 g |
| `N-SATFAT` | saturated fat | 0 at ≤ 1.5 g · −18 at 5 g · −30 at ≥ 10 g |
| `N-SODIUM` | sodium | 0 at ≤ 120 mg · −18 at 600 mg · −30 at ≥ 1200 mg |
| `N-ENERGY` | energy | 0 at ≤ 100 kcal · −7.5 at 300 kcal · −15 at ≥ 550 kcal |
| `N-TRANS` | trans fat | −15 at ≥ 0.2 g (skipped when a no-longer-GRAS additive applies: pho) |

### Beverages (per 100 mL)

| Rule | Input | Points |
|---|---|---|
| `N-SUGAR` | added sugars (total if unknown) | 0 at ≤ 1 g · −30 at 5 g · −60 at ≥ 10 g |
| `N-ENERGY` | energy | 0 at ≤ 5 kcal · −22.5 at ≥ 45 kcal |
| `N-SWEETENER` | any non-nutritive sweetener | −15 |

### Fats, oils, nuts and seeds

| Rule | Input | Points |
|---|---|---|
| `N-SATFAT` | saturated fat as % of total fat | 0 at ≤ 10 % · −18 at 30 % · −30 at ≥ 64 % |
| `N-ENERGY` | energy per 100 g | 0 at ≤ 100 kcal · −7.5 at 300 kcal · −15 at ≥ 550 kcal |

## Step 2: bonuses (per 100 g)

| Rule | Input | Points |
|---|---|---|
| `B-FIBER` | fiber | 0 at ≤ 1 g · +3 at 3 g · +5 at ≥ 6 g |
| `B-PROTEIN` | protein | 0 at ≤ 2 g · +2.5 at 8 g · +4 at ≥ 16 g; not applied when step 1 totals ≤ −25 |
| `B-FVL` | fruit, vegetable and legume % | 0 at ≤ 40 % · +5 at 60 % · +10 at ≥ 80 %; only when the source provides it |

NOVA 4 products get fiber and protein bonuses × 0.5.

## Step 3: processing and additives

| Rule | Applies when | Points |
|---|---|---|
| `P-NOVA` | NOVA group 1 / 2 / 3 / 4 | 0 / 0 / −15 / −20 |
| `P-REFINED-GRAIN` | the first grain or starch is refined (a blend counts as refined if any grain in it is) | −12 |
| _safe tier_ | additive with no significant concern | 0, no line |
| _caution tier_ | unresolved, mixed or population-specific concerns | 0 + warning |
| _limit tier_ | harmful mainly in excess (handled through nutrients) | 0 + note |
| `P-ADDITIVE` | each avoid-tier additive | −8 |
| `P-ADDITIVE-CAP` | avoid-tier total below the cap | brings the total back to −30 |
| `P-REVOKED` | revoked or no longer GRAS (outside the cap) | −25 |
| `P-ADDITIVE-UNREVIEWED` | additive-like ingredient with no dictionary entry | 0, note listing them |

> Additive tiers summarize public regulatory and scientific assessments; they are not a medical risk assessment.

## Step 4: caps (beverages)

| Rule | Applies when | Score capped at |
|---|---|---|
| `CAP-C-BEV-SWEET` | added sugars, sugar ingredients or fruit juice | 40 |
| `CAP-C-BEV-SWEETENER` | non-nutritive sweetener or sugar alcohol | 35 |
| `CAP-C-BEV-OTHER` | any other drink except plain water, tea, coffee or milk | 85 |

## Bands

| Score | Band |
|---|---|
| 80–100 | Excellent |
| 60–79 | Good |
| 40–59 | Fair |
| 20–39 | Poor |
| 1–19 | Very Poor |

## Step 5: profile adjustments (personal score)

Each line is computed from the original general line, never from capped or adjusted values; profiles don't compound.

| Rule | Profile | Points |
|---|---|---|
| `PR-SUGAR` | diabetic | 0.5 × `N-SUGAR`; drinks: 0.5 × the drink sugar penalty on total sugars |
| `PR-NETCARB` | diabetic | net carbs (total carbs − fiber; total carbs if fiber is unknown) per 100 g or 100 mL: 0 at ≤ 10 g · −10 at ≥ 50 g |
| `PR-FIBER` | diabetic | 0.25 × `B-FIBER` |
| `PR-SODIUM` | low-sodium | 0.5 × `N-SODIUM` |
| `PR-LIMIT` | any | personal ≤ general step-4 total + 5 |

Vegan, vegetarian, gluten-free and allergen profiles don't change the number; they add Avoid or amber warnings (SPEC §5.6).

## Claim thresholds

Claims never affect the score. Verdicts: consistent / inconsistent / can't verify.

| Claim | Rule | Source |
|---|---|---|
| Sugar-free | < 0.5 g per serving | 21 CFR 101.60(c)(1) |
| Fat-free | < 0.5 g per serving | 21 CFR 101.62(b)(1) |
| Low fat | ≤ 3 g per serving | 21 CFR 101.62(b)(2) |
| Sodium-free | < 5 mg per serving | 21 CFR 101.61(b)(1) |
| Very low sodium | ≤ 35 mg per serving | 21 CFR 101.61(b)(2) |
| Low sodium | ≤ 140 mg per serving | 21 CFR 101.61(b)(4) |
| High fiber | ≥ 5.6 g per serving | 21 CFR 101.54(b) (20 % DV of 28 g, D36) |
| Good source of fiber | ≥ 2.8 g per serving | 21 CFR 101.54(c) (10 % DV of 28 g, D36) |
| High protein | ≥ 10 g per serving | 21 CFR 101.54(b) (20 % DV of 50 g) |
| Good source of protein | ≥ 5 g per serving | 21 CFR 101.54(c) (10 % DV of 50 g) |
| Calorie-free | < 5 kcal per serving | 21 CFR 101.60(b)(1) (D35) |

Other claims (no added sugar, natural, gluten-free, whole grain, unsweetened, dairy-free, organic, 100 % juice, relative claims, amount statements) are ingredient or label checks described in SPEC §5.7.

## Additive dictionary

Production scoring uses **verified** entries only; unverified entries are used for calibration of the golden fixtures (D29).

| ID | Names | Tier | US status | Verification |
|---|---|---|---|---|
| `e320` | E320, bha, butylated hydroxyanisole | avoid | under review | verified |
| `caramel_color` | caramel color, caramel colour, caramel coloring, e150a, e150b, e150c, e150d | caution | permitted | verified |
| `e321` | E321, bht, butylated hydroxytoluene | caution | under review | verified |
| `e250` | E250, sodium nitrite | avoid | permitted | verified |
| `e951` | E951, aspartame | caution | permitted | verified |
| `e955` | E955, sucralose | caution | permitted | verified |
| `e129` | E129, red 40, red no. 40, fd&c red no. 40, allura red | caution | permitted | verified |
| `e110` | E110, yellow 6, yellow no. 6, fd&c yellow no. 6, sunset yellow | caution | permitted | verified |
| `e133` | E133, blue 1, blue no. 1, fd&c blue no. 1, brilliant blue | safe | permitted | verified |
| `e968` | E968, erythritol | caution | permitted | verified |
| `hfcs` | high fructose corn syrup | limit | permitted | verified |
| `phosphates` | E338, phosphoric acid, dipotassium phosphate, monocalcium phosphate, calcium phosphate, tricalcium phosphate, sodium phosphate | limit | permitted | verified |
| `lecithin` | E322, lecithin | safe | permitted | verified |
| `ascorbic_acid` | E300, ascorbic acid | safe | permitted | verified |
| `sodium_bicarbonate` | E500, sodium bicarbonate, baking soda, bicarbonate of soda | safe | permitted | verified |
| `modified_starch` | modified food starch, modified corn starch, modified starch, food starch-modified, modified tapioca starch | safe | permitted | verified |
| `annatto` | E160b, annatto, annatto extract, annatto color | caution | permitted | verified |
| `sodium_ascorbate` | E301, sodium ascorbate | safe | permitted | verified |
| `calcium_propionate` | E282, calcium propionate | safe | permitted | verified |
| `mono_diglycerides` | E471, mono- and diglycerides, mono - and diglycerides, monoglycerides, diglycerides, monoglyceride, diglyceride | safe | permitted | verified |
| `datem` | E472e, datem, diacetyl tartaric acid esters of mono- and diglycerides | safe | permitted | verified |
| `citric_acid` | E330, citric acid | safe | permitted | verified |
| `gellan_gum` | E418, gellan gum | safe | permitted | verified |
| `ssl` | E481, sodium stearoyl lactylate | safe | permitted | verified |
| `calcium_peroxide` | calcium peroxide | safe | permitted | verified |
| `calcium_iodate` | calcium iodate | safe | permitted | verified |
| `ammonium_sulfate` | E517, ammonium sulfate | safe | permitted | verified |
| `calcium_sulfate` | E516, calcium sulfate | safe | permitted | verified |
| `lactic_acid` | E270, lactic acid | safe | permitted | verified |
| `paprika_oleoresin` | E160c, paprika oleoresin, oleoresin of paprika, paprika extract | safe | permitted | verified |
| `beta_carotene` | E160a, beta carotene, beta-carotene | safe | permitted | verified |
| `l_cysteine` | E920, l-cysteine, cysteine | safe | permitted | verified |
| `guar_gum` | E412, guar gum, guar | safe | permitted | verified |
| `turmeric` | E100, turmeric, turmeric extract, turmeric oleoresin | safe | permitted | verified |
| `tocopherols` | E306, tocopherols, mixed tocopherols, tocopherol | safe | permitted | verified |
| `xanthan_gum` | E415, xanthan gum | safe | permitted | verified |
| `potassium_chloride` | E508, potassium chloride | safe | permitted | verified |
| `sorbic_acid` | E200, sorbic acid | safe | permitted | verified |
| `potassium_bicarbonate` | E501, potassium bicarbonate | safe | permitted | verified |
| `locust_bean_gum` | E410, locust bean gum, carob bean gum | safe | permitted | verified |
| `potassium_citrate` | E332, potassium citrate | safe | permitted | verified |
