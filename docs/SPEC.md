# Food Health Score App: Product Specification

| | |
|---|---|
| **Status** | Final v1.0 (approved scope; scoring numbers subject to calibration per §5.10) |
| **Author** | Nisa Ilayda Karaduman (with AI assistance, see §12) |
| **Date** | 2026-12-05 |
| **Context** | Solo course final project. Graded on SDLC process, responsible AI usage, and a working demo |
| **Working name** | LabelWise (placeholder, see D11) |
| **Deadline** | Sunday 2026-12-13 (see §9) |

---

## 1. Problem Statement

US grocery shoppers can't easily judge how healthy a packaged food is. The Nutrition Facts panel shows numbers but doesn't interpret them. Ingredient lists use unfamiliar names ("mono- and diglycerides", "Red 40"). Front-of-pack claims such as "natural" or "no added sugar" can be misleading or flatly contradicted by the back of the box. Existing score apps tend to give a single opaque number. Users can't see why a product scored the way it did, and the score doesn't account for their own needs (diabetes, allergies, veganism).

**This product** gives any packaged food a **1–100 health score**. The score is:

- **Deterministic.** Computed by documented, versioned rules in code. No LLM is involved in scoring.
- **Explainable.** Every point added or removed is traced to a specific nutrient, ingredient, or rule.
- **Personal.** A user's profile adjusts the score and raises hard warnings (allergens, non-vegan).
- **Actionable.** It flags misleading claims and suggests better alternatives in the same category.

### Goals
1. A user gets an explained score within seconds of scanning a barcode.
2. Every score is reproducible: same inputs + same rules version give the same score and the same breakdown.
3. The scoring engine is the most rigorously tested part of the system.

### Non-goals (for this project)
- Medical advice, diagnosis, or meal planning.
- Real-time store inventory or prices.
- Non-US markets, non-English UI, metric-first labeling.
- Monetization, scaling beyond demo traffic, content moderation.

---

## 2. User Personas

| Persona | Description | Primary needs | Key features |
|---|---|---|---|
| **Maya, 34, health-conscious parent** | Shops weekly at Target/Kroger and buys snacks for two kids. Skeptical of marketing. | Fast verdict in the aisle; spot misleading "natural"/"no sugar" claims; find a better option | Barcode scan, claim checker, alternatives, comparison |
| **Robert, 58, managing type 2 diabetes** | Recently diagnosed, told to watch sugar and carbs. Not tech-savvy. | Score that reflects his condition; plain-language explanations; large readable UI | Diabetic profile, explainable score, additive dictionary |
| **Priya, 22, vegan college student, sesame allergy** | Budget-conscious, shops at Walmart/Aldi. Reads every label. | Instant allergen/vegan red flags; see "may contain" warnings; check unfamiliar additives | Allergy + vegan profile, additive dictionary, photo/paste input for store brands not in databases |
| **Dev, 27, fitness tracker** | Tracks protein and wants to improve habits over time. | History, weekly trends, side-by-side comparison of protein bars | History & favorites, weekly summary, comparison, reviews |

---

## 3. Scope: Demo-ready by Deadline vs Full Acceptance Criteria

The course requires **all 9 features in the MVP, in simple form**. Feature 10 (Browse by category) was added on 2026-12-06 on top of the required nine (D31). The scoring engine is the one area built deep. Each feature has two levels:
- **Demo-ready by deadline (Sun 2026-12-13):** what is built, deployed, and demonstrated at submission.
- **Full acceptance criteria (post-deadline):** the remaining gap to satisfy every criterion in §4. These items join the backlog (§15).

| # | Feature | Demo-ready by deadline | Full acceptance criteria (post-deadline gap) | Future ideas (beyond this spec) |
|---|---|---|---|---|
| 0 | **Input methods** | Barcode scan (camera + manual UPC entry), paste ingredients (+ optional manual nutrition entry), label photo → OCR → **user confirms** | Measured p95 latency targets (A1), HEIC uploads, tuned rate limits, camera scanning verified on a real iPhone | Multi-photo capture (front + back), offline scan queue |
| 1 | **Explainable score** | **Complete (not reduced):** canonical pipeline (§5.1), every line type incl. caps, clamp, profile, unknown states; sum invariant property-tested | Rationale text for every rule; sort/visual polish | "What-if" sliders |
| 2 | **Personal profiles** | All presets + Big 9 allergens; Avoid / warn / unknown states; stored locally | Full synonym lists with ≥ 1 unit test per synonym (demo: most common synonyms per allergen) | Custom thresholds, pregnancy, kidney disease, keto |
| 3 | **Claim checker** | All ~12 claim rules in the engine (§5.7); claims taken from OFF label tags or user selection | Claims read from the OCR'd front label; source citation shown on every verdict | FDA "healthy" claim (2024 rule) |
| 4 | **Categories & alternatives** | 12 categories, ~1,500 seed products (D13), averages + top 3 alternatives excluding profile conflicts | ≥ 100 products per category (backlog B2) | Better taxonomy, "similar taste" matching |
| 5 | **Where to buy** | **Complete:** retailer search links | — | Store availability, prices, map |
| 6 | **Reviews & comments** | Signed-in post, list, delete own; one review per user per product (DB constraint) | Edit own review, pagination, optional profanity filter | Moderation, helpful-votes, photo reviews |
| 7 | **Comparison** | 2 products side by side, per-100 g metrics with "better" direction highlighting (H1) | 3 products, per-serving toggle, 375 px layout polish | Share link |
| 8 | **History, favorites, weekly summary** | History, favorites, weekly summary as text stats | Weekly charts, offline viewing of history/favorites | Email digest, goals, streaks |
| 9 | **Additive dictionary** | ~50 most common US additives with E-code ↔ US name mapping, search, cited sources | Full additive list from the OFF taxonomy, every entry with cited sources | Community suggestions, per-country status |
| 10 | **Browse by category** _(added, D31)_ | Page listing the 12 categories (D5); each category lists its seed-catalog products sorted by general score (highest first), with filters for minimum score and "no avoid-tier additives", and the category average | Pagination, more sort options (e.g., sugar, sodium), filter by personal profile | Saved filters, "best in category" badges |
| S | **Submit missing product** _(stretch)_ | Not built: a confirmed OCR result is scored ad hoc only | Backlog B5 | Contribution back to Open Food Facts |

### Account model (decided)
**Accounts are optional.** Scanning, scoring, profile, history, and favorites work anonymously and are stored **on the device** (IndexedDB). Signing in unlocks **reviews** and moves the user to server-side storage via a **one-time migration** (no two-way sync):
1. On **first** sign-in only, local history, favorites, and (with explicit consent) the health profile are uploaded once, **de-duplicated by `productId`** (for history, the most recent entry per product is kept).
2. After migration, the server is the single source of truth while signed in; the local store is cleared (an offline read cache of history may remain).
3. Later sign-ins, other devices, and sign-out never merge or copy data in either direction.

---

## 4. User Stories & Acceptance Criteria

Format: _As a [persona], I want [goal] so that [benefit]._ Acceptance criteria are written as testable Given/When/Then statements. Each story ID maps to tests (Vitest unit/integration and/or Playwright E2E).

### Epic A: Input

**A1. Barcode scan.** _As Maya, I want to scan a barcode with my phone camera so that I get a score without typing._
- Given camera permission is granted, when a UPC-A/EAN-13 barcode is in frame, then it is detected and a lookup starts automatically. No shutter button needed.
- Given camera permission is denied or unsupported, then a manual UPC entry field is shown.
- Given the product is found, then the score page renders within **2 s (p95)** when the product is in the local cache and **4 s (p95)** on a cold external lookup.
- Given the product is not found in any source, then the user is offered "Take a photo of the label" or "Paste ingredients".
- UPC-A codes are normalized to 13-digit GTIN for lookup (leading-zero handling is unit tested).

**A2. Paste ingredients.** _As Priya, I want to paste an ingredient list so that I can check store-brand products not in any database._
- Given a pasted list, when submitted, then ingredients are parsed into a list (handles commas, nested parentheses, "contains 2% or less of", "and/or").
- Then allergen, vegan, additive, and processing checks run, and an **Ingredient Score** is shown, clearly labeled as partial (see §5.8).
- The user is offered optional manual entry of the Nutrition Facts fields to unlock the full Health Score.
- Input over 5,000 characters is rejected with a message.

**A3. Label photo (AI OCR).** _As Priya, I want to photograph a label so that I don't have to type it._
- Given a photo (camera or upload, JPEG/PNG/HEIC, ≤10 MB), the client downscales it and **strips EXIF metadata (incl. GPS location)** before upload. The server sends it to Claude vision and receives **structured JSON**: ingredients text, nutrition facts fields, serving size, claims seen, allergen statement.
- Then a **review screen** shows the extracted values in editable fields, with any low-confidence or missing fields highlighted. **No score is computed until the user confirms.**
- Given the image is not a food label or is unreadable, then an error explains the problem and suggests retaking the photo. Nothing is fabricated.
- Images are not stored after extraction and **never written to logs**.
- OCR requests are rate-limited (e.g., 10/hour per anonymous device, 30/hour per account).
- The score is computed from the confirmed values by the same deterministic engine as every other input.

### Epic B: Score & Explanation

**B1. View score.** _As Maya, I want a single 1–100 score with a color band so that I can decide quickly._
- The score is an integer from 1 to 100, shown with a band: 80–100 Excellent, 60–79 Good, 40–59 Fair, 20–39 Poor, 1–19 Very Poor.
- The color band is never the only signal: the band name is shown as text (accessibility).
- The data source and confidence are shown (e.g., "USDA FoodData Central", "Open Food Facts", "Your photo, confirmed by you").

**B2. Explain score.** _As Robert, I want to see exactly what raised or lowered the score so that I understand it._
- The breakdown lists every applied rule: label, input value with unit, threshold context, and point delta (e.g., "Added sugars 18 g/100 g → −14").
- **Invariant:** `round(100 + sum of all lines)` equals the displayed score. Caps, the profile limit, and the clamp each appear as their own lines (§5.1). Property-tested.
- Unknown inputs appear as labeled "unknown" lines with 0 points, never as a zero value.
- If total sugars were used instead of added sugars, the sugar line says so.
- Bonuses and penalties are visually distinct and sorted by absolute impact.
- Each rule links to a short plain-language rationale.
- The rules version (e.g., `scoring v0.4.2`) is displayed and stored with history entries.

**B3. Insufficient data.** _As any user, I want to be told when a score can't be computed reliably._
- Given any required nutrient (energy, sugars, saturated fat, sodium) is missing, then no Health Score is shown. Instead the app shows "Not enough data" plus whatever partial checks are possible, and offers photo/manual entry.

### Epic C: Personal Profiles

**C1. Set up profile.** _As Robert, I want to choose "diabetic" so that scores reflect my needs._
- The user can select any combination of presets (diabetic, low-sodium, vegan, vegetarian, gluten-free) and allergens (milk, eggs, fish, crustacean shellfish, tree nuts, peanuts, wheat, soy, sesame).
- The profile is saved locally without an account. It is uploaded only during the one-time migration on first sign-in, and only with consent (§3 Account model).
- First-time setup shows a disclaimer: "Not medical advice; consult your clinician."

**C2. Personalized score.** _As Robert, I want to see both the general score and my personal score._
- Given an active profile, then the score page shows "**Your score: N**" and "General score: M". Profile adjustments appear as separate, labeled lines in the breakdown.
- The personal score never exceeds general + 5 (`PR-LIMIT`, §5.1 step 5). In practice only the diabetic fiber adjustment can raise it.

**C3. Hard warnings.** _As Priya, I want a clear warning when a product contains my allergen or isn't vegan._
- Given the product contains a selected allergen (from ingredients or the "Contains:" statement), then a red **"Avoid: contains sesame"** banner replaces the personal score number.
- Given "may contain"/"processed in a facility with" mentions the allergen, then an amber warning is shown and the score is still displayed.
- Given an ingredient is ambiguous for vegans (e.g., "natural flavors", "mono- and diglycerides", "sugar"), then the app shows "Possibly not vegan" with the specific ingredients listed. Definite animal ingredients (e.g., gelatin, carmine/E120, whey) trigger "Not vegan".
- Each allergen has one of three states: **detected**, **not detected**, or **unknown**. "Not detected" requires a full ingredient list and shows "No sesame ingredients found; always check the label". **Unknown** (no ingredient list, or unreadable) is never treated as safe: it shows an amber "Can't confirm: check the label" warning for every selected allergen.
- Allergen and vegan detection is a deterministic lookup against a curated synonym list (e.g., "casein" → milk, "tahini" → sesame), with ≥1 unit test per synonym.
- "Contains:" and "may contain" statements count whether they come from the structured allergen statement or from the ingredient text ("May contain peanuts", "processed in a facility with…", "made on shared equipment with…"). "May contain one or more of the following" lists ingredients, not cross-contact (D34).
- Highly refined soybean and peanut oil (exempt from FDA allergen labeling) give **not detected + may contain** with an amber note, not "detected". Coconut is not a tree nut (FDA 2025 guidance) but gives an amber note for tree-nut allergies (D34).

### Epic D: Claim Checker

**D1. Flag contradictions.** _As Maya, I want misleading claims flagged so that marketing doesn't fool me._
- For each detected claim, the app shows one of three verdicts: ✅ **Consistent**, ❌ **Inconsistent** (with the reason and the offending value or ingredient), or ❔ **Can't verify**.
- Missing data always gives **Can't verify**, never a pass.
- **Gluten-free is always Can't verify** (the < 20 ppm threshold can't be measured from a label). If a gluten-grain ingredient is found, the verdict stays Can't verify but carries a prominent note naming that ingredient.
- For "Natural"-type claims (no FDA definition), an Inconsistent verdict says "inconsistent with FDA policy on 'natural'" and cites the specific artificial ingredient.
- Each verdict cites the rule source (e.g., "FDA 21 CFR 101.60(c): sugar-free means < 0.5 g sugars per serving").

### Epic E: Categories & Alternatives

**E1. Category comparison.** _As Maya, I want to know how a product compares to similar ones._
- Each product maps to one app category (derived from the source category via a mapping table).
- The score page shows "Category average: N" and whether the product is above or below it.
- Given the score is below the category average, then up to 3 alternatives from the same category with higher scores are shown. Alternatives that conflict with the user's profile (allergens/vegan) are excluded.
- Given the category has fewer than 20 scored products, then no average is shown ("Not enough data for this category").

**E2. Browse by category** _(D31)_. _As Maya, I want to browse a category and see its best products first so that I can choose without scanning everything._
- A categories page lists the 12 categories (D5), each with its number of scored products and its category average (same value and same "fewer than 20 scored products → Not enough data for this category" rule as E1).
- Selecting a category lists its seed-catalog products sorted by **general score, highest first** (ties broken by product name), each showing name, brand, score, and band (text, not color only). Selecting a product opens its score page.
- Given a minimum score is set (1–100), then only products with a general score ≥ that value are listed.
- Given "No avoid-tier additives" is on, then products with any `P-ADDITIVE` (avoid tier) or `P-REVOKED` line are excluded. The filter uses **verified** dictionary entries only (D29) and is labeled "Based on reviewed additive data".
- Products without a Health Score (required data missing, B3) are not ranked; the page shows how many were left out.
- Filters are reflected in the URL so the filtered view can be shared or reloaded. If no product matches, the page says so and offers to clear the filters.
- The list uses the general score only (the personal score isn't used for sorting), and shows the rules version it was computed with.

### Epic F: Where to Buy

**F1. Retailer links.** _As Maya, I want links to buy the product online or check local stores._
- The score page shows search links for 4–5 US retailers, built from the product name + brand (and the UPC where the retailer supports it).
- Links open in a new tab with `rel="noopener noreferrer"`.
- A disclaimer says availability isn't verified. No affiliate tracking.

### Epic G: Reviews

**G1. Write review.** _As Dev, I want to rate and review a product._
- Given the user is signed in, they can post 1–5 stars + text (10–1,000 chars). One review per user per product, **enforced by a database unique constraint** on (`userId`, `productId`), not only in application code. Users can edit or delete their own; the server verifies ownership on every edit/delete.
- Given the user is signed out, then a "Sign in to review" prompt is shown.
- Review text is rendered as plain text (no HTML) to prevent XSS. Server-side validation with Zod.

**G2. Read reviews.** _As Maya, I want to see what others think._
- The score page shows the average rating, count, and the 10 most recent reviews, with pagination.
- **User ratings never affect the health score.** They are displayed separately.

### Epic H: Comparison

**H1. Compare products.** _As Dev, I want to compare 2–3 protein bars side by side._
- The user can add products to a compare tray from the score page, history, or favorites (max 3).
- The comparison shows score, personal score, band, key nutrients per 100 g and per serving, top 3 penalties/bonuses, warnings, and claim verdicts.
- The better value in each row is highlighted using a fixed direction per metric:

  | Higher is better | Lower is better | Not ranked (shown only) |
  |---|---|---|
  | Health score, personal score, protein, fiber, FVL % | Calories, sugars (added or total), saturated fat, trans fat, sodium, additive count, NOVA group | Total fat, carbohydrates, serving size, user rating |

- An unknown value is never highlighted as better or worse; it is shown as "unknown". Ties are not highlighted.
- Works on a 375 px-wide screen (horizontally scrollable or stacked).

### Epic I: History, Favorites, Weekly Summary

**I1. History.** _As Dev, I want my scans saved automatically._
- Every successful score is saved with a timestamp, product, scores, and rules version. Newest first. Individual items or all history can be deleted.
- History is viewable offline.

**I2. Favorites.** _As Maya, I want to star products I buy often._ Toggle on the score page; favorites list page.

**I3. Weekly summary.** _As Dev, I want a weekly summary of what I scanned._
- The summary page for the current/previous ISO week (Mon–Sun, user's local time) shows: number of scans, average score, best and worst product, change vs prior week, and the most frequent penalty reason.
- Given fewer than 3 scans that week, then it says so instead of showing misleading stats.

### Epic J: Additive Dictionary

**J1. Look up additive.** _As Priya, I want to know what "E471" or "Red 40" means._
- Searchable by E-code, US name, or synonym (e.g., "Red 40", "Allura Red AC", "E129", "FD&C Red No. 40").
- Each entry shows the fields of §5.11: risk tier, evidence level, US regulatory status (with dates where relevant), affected population, health concern, plain-language explanation (≤ 80 words), and source links. It also shows function (e.g., emulsifier) and vegan status.
- The CSPI rating, if present, is shown in a separate, clearly labeled "CSPI (consumer advocacy group) rating" row, never merged with FDA/EFSA status.
- Revoked / no-longer-GRAS entries show the strong banner text (§5.5).
- Every tier is shown with the disclaimer "Additive tiers summarize public regulatory and scientific assessments; they are not a medical risk assessment." (§5.5).
- Additives on a product's score page link to their dictionary entry.

### Epic K: Accounts

**K1. Optional sign-in.** _As Dev, I want to sign in so that my history is kept in my account._
- Sign-in via Google OAuth (D3).
- Given it is the user's **first** sign-in, then local history and favorites are migrated once, de-duplicated by `productId`. The user is asked before the health profile is uploaded; declining keeps it local only.
- Given a later sign-in (or a second device), then no local data is merged. There is no two-way sync.
- "Delete my account" removes all server-side data, including the user's reviews (D8). Local device data is cleared on request.

---

## 5. Scoring Rules: v0.4.2 (calibrated, D28, D30, D33, D34, D35, D36, D37, D38, D39)

> **Hard rule:** The score is computed by a pure, deterministic TypeScript function with no network, LLM, randomness, or clock access:
> `score(product: NormalizedProduct, profile?: Profile, rules = RULES) → ScoreResult`
> All thresholds below live in a versioned rules table in code. `docs/SCORING.md` is generated from that table so docs and code cannot drift apart.
>
> v0.3.x numbers were calibrated against the 20 golden fixtures (§5.10, D28, D30): all fixtures are in range.

### 5.1 Approach
A custom system inspired by Nutri-Score (2023 revision), adapted for the US:
- uses **added sugars** from the US Nutrition Facts panel when available,
- uses thresholds aligned with UK FSA traffic-light "low/high" values and FDA claim definitions,
- adds explicit **processing (NOVA)** and **additive** components, which Nutri-Score lacks.

**Scoring principle:** Ingredient chemistry matters as much as nutrients. Additives, sweeteners, colors, preservatives and processing aids must always be evaluated, not just sugar, fat and sodium. When unsure about an additive, flag it for the author instead of ignoring it. Every additive in the ingredient list is evaluated against the dictionary (§5.11) and appears in the result with its tier; points still follow the tier rules (§5.5), so caution-tier additives produce warnings rather than points. An additive the dictionary doesn't cover, or whose tier is uncertain, is flagged for the author rather than silently skipped.

#### Canonical scoring pipeline

There is exactly **one** pipeline. Every step that changes the score emits its own breakdown line. Internal values keep 1 decimal until the round step.

| Step | What happens | Breakdown lines |
|---|---|---|
| 0. Base | Start at 100 | — |
| 1. Nutrient penalties | `N-*` rules (§5.4.1, §5.4.3) | One line per rule |
| 2. Bonuses | `B-*` rules (§5.4.2), including protein gating based on step 1 | One line per rule |
| 3. Processing & additives | `P-NOVA` (product-level), `P-REFINED-GRAIN` (§5.5), then additives by tier (§5.5): `P-ADDITIVE` per avoid-tier additive, `P-ADDITIVE-CAP` if their total exceeds −30, `P-REVOKED` per revoked / no-longer-GRAS ingredient (never capped). Caution and limit tiers add 0-point warning/note lines | One line per rule / additive |
| 4. Caps | Collect every applicable cap; the **lowest cap wins**. If the running total exceeds it, emit `CAP-<id>` with `points = cap − running total` (negative). Other applicable caps appear as 0-point notes | `CAP-*` line (+ notes) |
| — | **General score:** go to step 6 with the step-4 total | |
| 5. Profile adjustments _(personal score only)_ | Start from the **unrounded step-4 total**. Each adjustment is computed from the **original general penalty/bonus lines** of steps 1–2 (e.g., diabetic sugar × 1.5 adds `0.5 × N-SUGAR`), never from capped or already-adjusted values. Then the **+5 limit**: if the total exceeds general step-4 total + 5, emit `PR-LIMIT` bringing it down to exactly +5 | `PR-*` lines, `PR-LIMIT` |
| 6. Round | Round half up to an integer | — |
| 7. Clamp | Clamp to 1..100. If clamping changes the value, emit `CLAMP` with `points = clamped − rounded` | `CLAMP` line |

**Sum invariant (property-tested):** for both the general and personal score, `displayed score = round(100 + Σ points of all lines)`. Because caps, the +5 limit, and the clamp are lines themselves, the invariant holds in every case. (The `CLAMP` line is an integer, so it doesn't interfere with rounding.)

**Unknown inputs:** a rule whose input is unknown emits a line with status `unknown` and 0 points. It is shown as "Fiber: unknown (bonus not applied)", never as "Fiber 0 g". Missing data is never treated as zero (§5.8).

Starting at 100 and subtracting makes each line item read naturally ("−14 for sugar"). Required-data checks (§5.8) stop missing data from inflating scores.

### 5.2 Normalization
- All nutrient rules use **per 100 g** (solids) or **per 100 mL** (beverages). US labels are per serving, so values are converted using the serving size in grams/mL. If the serving size is missing, the product is treated as missing required data.
- The beverage density assumption is 1 g/mL unless stated otherwise.
- Sodium is in mg. Energy is in kcal.
- **Interpolation:** points are piecewise-linear between the anchor points in the tables below. Values below the first anchor score 0; values above the last anchor score the max. Internal math keeps 1 decimal; only the final score is rounded (half up). Linear interpolation avoids cliff effects: 9.9 g and 10.1 g of sugar score almost the same.

#### 5.2.1 `NormalizedProduct` contract

Every input path (barcode lookup, paste, photo, manual entry) produces this one shape before scoring. It is validated with Zod at the `core/` boundary. **`null` means unknown. `0` means a measured zero.** Adapters must never substitute 0 for a missing value.

```ts
type Basis = "per100g" | "per100ml" | "perServing";
type FieldSource = "fdc" | "off" | "ocr_confirmed" | "manual" | "derived";

interface Nutrient {
  value: number;                 // ≥ 0
  unit: "g" | "mg" | "kcal";     // fixed per field, see table
  basis: Basis;                  // as found in the source; core converts to per-100
  source: FieldSource;
}

interface NormalizedProduct {
  productId: string;             // GTIN-13, or "adhoc:<sha256 of normalized inputs>" for paste/photo
  gtin: string | null;
  name: string;
  brand: string | null;
  categoryId: string | null;     // app category; null → no category average/alternatives
  productType: "general" | "beverage" | "fats_nuts";
  servingSize: { value: number; unit: "g" | "ml"; source: FieldSource } | null;
  nutrients: {
    energy: Nutrient | null;       // kcal
    sugarsTotal: Nutrient | null;  // g
    sugarsAdded: Nutrient | null;  // g
    saturatedFat: Nutrient | null; // g
    sodium: Nutrient | null;       // mg
    totalFat: Nutrient | null;     // g
    transFat: Nutrient | null;     // g
    totalCarbs: Nutrient | null;   // g
    fiber: Nutrient | null;        // g
    protein: Nutrient | null;      // g
  };
  ingredients: { text: string; parsed: ParsedIngredient[]; source: FieldSource } | null;
  allergenStatement: { contains: Allergen[]; mayContain: Allergen[]; source: FieldSource } | null;
  nova:
    | { status: "official"; group: 1 | 2 | 3 | 4; source: "off" }
    | { status: "estimated"; group: 1 | 2 | 3 | 4; markers: string[]; source: "derived" }
    | { status: "unknown" };
  fvlPercent: { value: number; source: "off" } | null; // only from a source; never guessed
  claims: { claimId: ClaimId; source: "off_label" | "ocr_confirmed" | "user"; text?: string; stated?: { nutrient: NutrientKey | "netCarbs" | "wholeGrain"; value: number; unit: "g" | "mg" | "kcal" } }[];  // stated only for amount statements (D35)
}
```

| Field | Unit | Required for Health Score | If missing |
|---|---|---|---|
| `energy`, `saturatedFat`, `sodium` | kcal, g, mg | **Yes** | No Health Score (B3) |
| `sugarsAdded` **or** `sugarsTotal` | g | **Yes** (at least one) | No Health Score. Total-only triggers the fallback flag (§5.4.1) |
| `servingSize` | g / ml | **Yes**, if any nutrient basis is `perServing` | No Health Score |
| `ingredients` | — | **Yes** | Ingredient-dependent checks become unknown; no Health Score |
| `transFat`, `fiber`, `protein` | g | No | Rule line with status `unknown`, 0 points; confidence lowered |
| `totalFat` | g | No (yes for `fats_nuts` sat-fat ratio) | `fats_nuts`: falls back to the general `N-SATFAT` rule + unknown note |
| `totalCarbs` | g | No (diabetic `PR-NETCARB`) | `PR-NETCARB` status `unknown` |
| `fvlPercent` | % | No | `B-FVL` disabled (status `unknown`) |
| `nova` | — | No | Derived from ingredients if present (`estimated`), else `unknown` |
| `allergenStatement`, `claims` | — | No | Allergen state from ingredients only; no claims checked |

### 5.3 Product type
Determined from the mapped category:
- **General food** (default)
- **Beverage** (category in the beverages tree, or liquid with serving in mL). Water, unsweetened tea, and black coffee are a special case (§5.5).
- **Fats, oils, nuts & seeds**: uses modified saturated-fat and energy rules (§5.4.3).

### 5.4 Nutrient components

#### 5.4.1 General food: penalties (per 100 g)

| Rule ID | Nutrient | 0 pts at ≤ | Anchor | Max pts at ≥ | Max | Notes |
|---|---|---|---|---|---|---|
| `N-SUGAR` | Added sugars (fallback: total sugars) | 5 g | 22.5 g → −18 | 45 g | −30 | **Fallback is flagged:** if total sugars are used, the line is labeled "Total sugars used: added sugars unknown (may overstate for fruit/dairy)", carries `fallback: "sugars_total"`, and lowers confidence one level (§5.8) |
| `N-SATFAT` | Saturated fat | 1.5 g | 5 g → −18 | 10 g | −30 | |
| `N-SODIUM` | Sodium | 120 mg | 600 mg → −18 | 1,200 mg | −30 | |
| `N-ENERGY` | Energy | 100 kcal | 300 kcal → −7.5 | 550 kcal | −15 | |
| `N-TRANS` | Trans fat | — | — | ≥ 0.2 g | −15 flat | **Skipped** (0-point note line) when a `P-REVOKED` line for partially hydrogenated oils applies, so the same harm isn't counted twice (D19) |

v0.3.0 scaled every v0.2 nutrient penalty by 1.5, with a maximum of −30 per rule (beverage `N-SUGAR` is the one exception, §5.4.3) (D28). The sum of the table maxima (−120) describes the table; it is **not an enforced limit**.

#### 5.4.2 General food: bonuses (per 100 g)

| Rule ID | Nutrient | 0 pts at ≤ | Anchor | Max pts at ≥ | Max | Notes |
|---|---|---|---|---|---|---|
| `B-FIBER` | Dietary fiber | 1 g | 3 g → +3 | 6 g | +5 | **Halved for NOVA 4** products (D28) |
| `B-PROTEIN` | Protein | 2 g | 8 g → +2.5 | 16 g | +4 | **Halved for NOVA 4** products (D28). **Disabled** if `N-SUGAR`+`N-SATFAT`+`N-SODIUM` ≤ −25 (anti-gaming, mirrors Nutri-Score's protein rule) |
| `B-FVL` | Fruit/vegetable/legume/nut % | 40 % | 60 % → +5 | 80 % | +10 | Only if the source provides the percentage. Otherwise **disabled** (status `unknown`); never estimated from ingredient positions |

The sum of the bonus maxima (+19) describes the table; it is **not an enforced limit** (D28).

#### 5.4.3 Type-specific overrides
- **Beverages (per 100 mL):** `N-SUGAR` 0 at ≤ 1 g, −30 at 5 g, max **−60** at ≥ 10 g (exempt from the −30 per-rule maximum, D28). `N-ENERGY` 0 at ≤ 5 kcal, max −22.5 at ≥ 45 kcal. **`N-SWEETENER`:** −15 (D30) if any non-nutritive sweetener is present (aspartame, sucralose, acesulfame-K, stevia glycosides, etc.). **Beverages only**; sugar alcohols (sorbitol, maltitol, erythritol, xylitol) do not trigger it (D24). `B-PROTEIN` is disabled for beverages, except **dairy milk and soy milk only**; other plant milks (oat, almond, rice, etc.) get no protein bonus (D23).
- **Fats, oils, nuts & seeds:** `N-SATFAT` uses the ratio sat fat / total fat: 0 at ≤ 10 %, −18 at 30 %, max −30 at ≥ 64 %. `N-ENERGY` uses the full general rule (the v0.2 halving was removed, D28).

### 5.5 Processing, additives, caps

| Rule ID | Rule | Points |
|---|---|---|
| `P-NOVA` | NOVA group 1 / 2 / 3 / 4 (product-level processing; separate from additive tiers) | 0 / 0 / −15 / −20 |
| `P-REFINED-GRAIN` | The first grain or starch ingredient is refined (no "whole" marker; e.g. enriched/wheat flour, potato starch, white rice). A blend counts as refined if **any** grain in it is refined (e.g. "degerminated" corn flour). Line only when it applies (D28) | **−12** (D30) |
| _(safe tier)_ | Additive with no significant identified concern | 0, no line |
| _(caution tier)_ | Additive with unresolved, mixed, or population-specific concerns (incl. **sugar alcohols**, D24) | **0 points** + warning line naming the affected population (e.g., "Sulfites: may trigger asthma symptoms in sensitive people") |
| _(limit tier)_ | Ingredient harmful mainly in excess (added sugars, salt, phosphates) | **0 additive points**: already handled through nutrient amounts (`N-SUGAR`, `N-SODIUM`). Shown as a 0-point note |
| `P-ADDITIVE` | Per **avoid**-tier additive | **−8** each + warning showing the evidence level |
| `P-ADDITIVE-CAP` | Avoid-tier total exceeds **−30** | Line bringing the avoid total back to −30 |
| `P-ADDITIVE-UNREVIEWED` | Ingredient that looks like an additive, sweetener, color, preservative or processing aid (curated term list or an E-number) but has **no entry in the dictionary in use**. Production uses verified entries only (D29), so additives with unverified entries are also flagged | **0 points**: one note line listing them ("Not yet reviewed (no points): …") and the `unreviewedAdditives` list in the result, so they are flagged for the author instead of ignored (§5.1 principle, D33) |
| `P-REVOKED` | Ingredient **revoked by FDA** (`regulatoryStatus: "revoked"`, e.g., BVO, Red No. 3) **or no longer GRAS** (`"no_longer_gras"`, e.g., partially hydrogenated oils) | **−25** each, **outside the −30 cap** (always applied in full) + strong red banner |
| `C-BEV-SWEET` | Sugary drink: beverage containing added sugars or **sugars from fruit juice** (100 % juice, juice concentrate; WHO counts these as free sugars, D22). Lactose in plain dairy milk does not count. Detected from `sugarsAdded` > 0 **or** from an added-sugar/juice ingredient in the list (e.g., "cane sugar"), so it also applies when `sugarsAdded` is unknown (D26) | Score **capped at 40** (D28) |
| `C-BEV-SWEETENER` | Sweetener drink: beverage containing a non-nutritive sweetener or a sugar alcohol | Score **capped at 35** (D28, D30). Lower than the sugary-drink cap, so a drink with both sugar and a sweetener is capped at 35 |
| `C-BEV-OTHER` | Any beverage that is not plain water / unsweetened tea / black coffee / plain milk | Capped at 85 |
| _(water)_ | Plain water, **still or carbonated** (unflavored, no additives; incl. sparkling water / seltzer, D21) | No special rule: it has no penalties and is exempt from beverage caps, so it scores 100 through the normal pipeline |

- **Caps are applied at pipeline step 4** (§5.1). When several apply (e.g., `C-BEV-SWEETENER` 35, `C-BEV-SWEET` 40 and `C-BEV-OTHER` 85), **the lower cap wins**.
- **NOVA status:** `official` = Open Food Facts `nova_group`; `estimated` = our deterministic classifier; `unknown` = no ingredient list (then no Health Score is computed anyway). The breakdown always shows the status. The classifier: NOVA 4 if any "ultra-processing marker" from a curated list is in the ingredients (e.g., high-fructose corn syrup, hydrolyzed protein, maltodextrin, modified starch, flavor enhancers, emulsifiers, artificial colors/sweeteners). NOVA 3 if it contains added sugar/salt/oil plus ≥ 2 ingredients. Otherwise NOVA 1. The breakdown shows which source and which markers were used.
- **Additive tiers** come from the additive dictionary (§5.11). Production scoring uses **verified** entries only; `unverified` entries are calibration-only (D29). **Points depend only on `riskTier` and `regulatoryStatus`**; `evidenceLevel` and `cspiRating` are displayed but never change points. Evidence basis: `docs/research/additives-evidence.md`, but only for claims confirmed against primary sources (see `docs/research/verification-checklist.md`).
- **Revoked vs no longer GRAS:** both trigger `P-REVOKED`. The banner wording differs: "No longer authorized by FDA for use in food" (revoked) vs "FDA determined this is no longer generally recognized as safe" (no longer GRAS). PHOs have `riskTier: "avoid"` and `regulatoryStatus: "no_longer_gras"`; they score through `P-REVOKED` (not `P-ADDITIVE`), and `N-TRANS` is skipped (D19).
- **Ingredient Score (§5.8)** uses the same additive points.
- **Disclaimer (shown in the dictionary, on every additive line in the breakdown, and in `docs/SCORING.md`):** "Additive tiers summarize public regulatory and scientific assessments; they are not a medical risk assessment." (Detailed toxicology rationale was rejected as out of scope, R3.)

### 5.6 Profile adjustments (pipeline step 5; each a separate `PR-*` line)

| Profile | Adjustment |
|---|---|
| **Diabetic** | `PR-SUGAR` = 0.5 × original `N-SUGAR` points (i.e., sugar × 1.5). **Drinks:** `PR-SUGAR` = 0.5 × the drink sugar penalty computed on **total sugars** (juice sugar raises blood glucose like added sugar); if total sugars are unknown, the added-sugar line is used and labeled (D38). `PR-NETCARB`: net carbs (total carbs − fiber) 0 at ≤ 10 g, max −10 at ≥ 50 g per 100 g (per 100 mL for drinks, same numbers, D37). If fiber is unknown, total carbs are used and the line is labeled an estimate; if total carbs are unknown, the line is `unknown` (D37). `PR-FIBER` = 0.25 × original `B-FIBER` points. Then `PR-LIMIT` enforces personal ≤ general + 5, before round and clamp |
| **Low-sodium** | `PR-SODIUM` = 0.5 × original `N-SODIUM` points |
| **Vegan / Vegetarian** | No numeric change. Definite violation → **Avoid** banner; ambiguous → "Possibly not vegan/vegetarian" warning listing the ingredients; no ingredient list → amber "Can't confirm" (D37). Vegan definite: meat, fish, shellfish, gelatin, animal fats, carmine, rennet, milk, eggs, **honey** and other bee/insect products. Vegetarian definite: meat, fish, shellfish, gelatin, animal fats, **carmine, rennet** (microbial/vegetable rennet allowed); ambiguous: natural flavors, mono- and diglycerides, enzymes, L-cysteine (D37). Lists in `src/data/diet-terms.json` |
| **Gluten-free** | Wheat/barley/rye/malt/triticale (incl. spelt, semolina, durum, farro, bulgur, couscous, seitan, a "Contains: wheat" statement), or oats not labeled gluten-free → **Avoid**. Oats count as labeled only by ingredient wording ("gluten-free oats"); plain oats on a product with a gluten-free package claim → amber warning instead of Avoid. No ingredient list → amber "Can't confirm" (D37) |
| **Allergens (Big 9)** | Detected → **Avoid**; "may contain" (incl. highly refined soybean/peanut oil, D34) → amber warning; caution note (coconut for tree nuts, D34) → amber warning; **unknown** → amber "Can't confirm" warning; not detected → no warning (with "check the label" note) |

When profiles combine, multipliers use the **max** per nutrient, never the product, and are always applied to the original general line (diabetic + low-sodium doesn't compound). "Avoid" overrides the personal number but the general score stays visible.

### 5.7 Claim checker rules (deterministic)
Thresholds are per **serving / RACC**, as FDA defines them. Three verdicts only: **Consistent / Inconsistent / Can't verify**. Any required value that is unknown (e.g., no serving size, no ingredient list) gives **Can't verify**. "Threshold check" rows are Inconsistent when the threshold is not met; thresholds are minimums for "good source" / "high" claims and maximums for "free" / "low" claims. The labeled serving is used (the RACC isn't in the data). Claims never affect the score.


| Claim | Rule (source) | Verdict logic |
|---|---|---|
| Sugar-free / zero sugar | < 0.5 g sugars per serving (21 CFR 101.60(c)) | Inconsistent if ≥ 0.5 g |
| No added sugar | No sugar or sugar-containing ingredient added (101.60(c)(2)) | Inconsistent if ingredients contain any of ~60 sugar synonyms (cane juice, dextrose, syrup, fruit juice concentrate…) |
| Reduced/less sugar | ≥ 25 % less than reference | Can't verify (no reference product) |
| Fat-free / Low fat | < 0.5 g / ≤ 3 g fat per serving (101.62) | Threshold check |
| Sodium-free / Very low / Low sodium | < 5 mg / ≤ 35 mg / ≤ 140 mg per serving (101.61) | Threshold check |
| High fiber / Good source of fiber | ≥ 5.6 g / ≥ 2.8 g per serving: 20 % / 10 % of FDA's current 28 g Daily Value (101.54, D36) | Threshold check |
| High protein / Good source | ≥ 10 g / 5–9.9 g per serving (20 % / 10 % DV of 50 g) | Threshold check |
| Gluten-free | < 20 ppm (101.91), which can't be measured from a label | **Always Can't verify.** If a gluten-grain ingredient is present, a prominent note names it |
| Natural / All natural | No formal FDA definition; FDA policy: nothing artificial or synthetic added | Inconsistent ("with FDA policy") if artificial colors, flavors, synthetic preservatives, or HFCS present; otherwise Can't verify |
| No artificial colors / flavors / preservatives | Ingredient check against artificial lists | Inconsistent on match |
| No artificial sweeteners | Ingredient check | Inconsistent on match |
| Whole grain | First ingredient is a whole grain (app heuristic, documented as such) | Inconsistent if the first grain ingredient is refined; otherwise Consistent (heuristic noted) |
| Calorie-free / zero calories _(D35)_ | < 5 kcal per serving (21 CFR 101.60(b)) | Threshold check |
| Unsweetened _(D35, app heuristic)_ | No formal FDA definition | Inconsistent if any sweetening ingredient is present (added sugars, syrups, juice, non-nutritive sweeteners, sugar alcohols); otherwise Consistent (heuristic noted) |
| Dairy-free _(D35, app heuristic)_ | No formal FDA definition | Inconsistent if milk is **detected** (allergen detection, D34); Can't verify if milk is unknown; otherwise Consistent (heuristic noted; a "may contain milk" statement is mentioned) |
| Organic _(D35)_ | USDA National Organic Program (7 CFR 205) | **Always Can't verify** (certification can't be checked from label data) |
| 100 % juice _(D35)_ | Percentage juice declaration (21 CFR 101.30) | Consistent if every top-level ingredient is juice, juice concentrate or water; otherwise Inconsistent |
| Relative claims (e.g., "30 % less fat") _(D35)_ | Need a reference product (21 CFR 101.13(j)) | **Always Can't verify** |
| Amount statements (e.g., "1 g sugar", "21 g protein") _(D35)_ | Stated amount vs. the label's per-serving value, rounded per 21 CFR 101.9(c) (fat to 0.5 g below 5 g; sodium to 5 mg up to 140 mg, then 10 mg; calories to 5 kcal up to 50, then 10; other grams to 1 g; below the smallest increment = 0) | Consistent if equal; otherwise Inconsistent. "Net carbs" and whole-grain grams: Can't verify |

### 5.8 Data completeness & confidence
- **Required for a Health Score:** energy, sugars (total or added), saturated fat, sodium, serving size (if per-serving data), ingredient list.
- **Ingredients-only input (pasted text, no nutrition):** shows an **Ingredient Score** on a separate scale and color, labeled "Partial: based on ingredients only". `Ingredient Score = clamp(1,100, 100 + P-NOVA×2 + P-ADDITIVE×2 + B-FVL)` (draft). It is never mixed into averages or comparisons with full Health Scores. _(Decision D4.)_ Labeling requirements: the word "Partial" and "ingredients only" appear next to the number, it uses a distinct visual style (outlined badge, not the filled color band), and a call-to-action offers adding nutrition facts to get the full Health Score.
- **Missing data is never zero.** Each optional input that is `null` makes its rule emit an `unknown` line (0 points, explicitly labeled). Tri-state outputs:
  - **Allergens:** detected / not detected / unknown (per allergen).
  - **Claims:** consistent / inconsistent / can't verify.
  - **NOVA:** official / estimated / unknown.
  - **`B-FVL`:** applied only when the source provides the percentage; otherwise disabled.
- **Confidence level** (`high` / `medium` / `low`), computed from downgrade reasons: sugar fallback to total sugars; `fiber`, `protein`, or `transFat` unknown; NOVA estimated is **not** a downgrade but is labeled. 0 reasons → high, 1 → medium, ≥ 2 → low.
- **Data origin** is shown separately from confidence: database (FDC/OFF) or user-provided (OCR confirmed / manual entry).

### 5.9 Output contract
```ts
ScoreResult {
  rulesVersion: "0.4.2";
  productType: "general" | "beverage" | "fats_nuts";
  general: { score: number /*1..100*/; band: Band; lines: BreakdownLine[] };   // incl. CAP-* and CLAMP lines
  personal?: {
    score: number | null;                // computed even when "avoid" (incl. PR-*, PR-LIMIT, CLAMP lines); null when there is no Health Score, but warnings are still computed (D37)
    display: "score" | "avoid";          // "avoid" hides the number behind the banner
    verdict: "ok" | "warn" | "avoid";
    lines: BreakdownLine[];              // general lines + profile lines
    warnings: Warning[];
  };  // only with a non-empty profile; computed on the device (D16)
  // Warning { kind: "allergen" | "vegan" | "vegetarian" | "gluten"; severity: "avoid" | "warn" | "info"; subject: string; message: string; items: string[] }
  allergens: { allergen: Allergen; state: "detected" | "not_detected" | "unknown"; mayContain: boolean; matches: string[]; cautions: string[] }[];  // all 9, even without a Health Score (D34)
  nova: { status: "official" | "estimated" | "unknown"; group?: 1 | 2 | 3 | 4 };
  claims: { claimId: ClaimId; verdict: "consistent" | "inconsistent" | "cant_verify"; reason: string; ruleSource: string; note?: string; text?: string }[];  // text = printed wording
  additives: { additiveId: string; riskTier: RiskTier; regulatoryStatus: RegulatoryStatus; evidenceLevel: EvidenceLevel; warning?: string }[];
  banners: { kind: "revoked" | "no_longer_gras"; additiveId: string; message: string }[];
  unreviewedAdditives: string[];         // additive-like ingredients with no dictionary entry: flagged, 0 points (D33)
  confidence: { level: "high" | "medium" | "low"; reasons: string[] };
  origin: "database" | "user_provided";
  missing: string[];
}
BreakdownLine {
  ruleId: string;                        // N-*, B-*, P-NOVA, P-REFINED-GRAIN, P-ADDITIVE, P-ADDITIVE-CAP, P-ADDITIVE-UNREVIEWED, P-REVOKED, CAP-*, PR-*, PR-LIMIT, CLAMP
  label: string;
  step: 1 | 2 | 3 | 4 | 5 | 7;           // pipeline step (§5.1)
  status: "applied" | "unknown" | "disabled" | "note";
  input?: { value: number; unit: string; basis: "per100g" | "per100ml" | "perServing"; source: FieldSource };
  fallback?: "sugars_total";
  points: number;                        // 0 for unknown / disabled / note
  rationaleKey: string;
}
```

### 5.10 Testing & calibration of the engine
- **Golden fixtures:** 20 real reference products (D13) (water, plain oats, Greek yogurt, cola, diet cola, potato chips, granola bar, protein bar, olive oil, almonds, white bread, breakfast cereal, frozen pizza, …), each with an **expected score range** agreed _before_ tuning. Rules are tuned until all fixtures pass, then frozen (current version: v0.4.2, D39). Calibration scores the fixtures with the full dictionary, including `unverified` entries (D29). A fixture range may be revised only by the author, with the old range, date, rules version and reason recorded in the fixture (`rangeRevisions`). Any later rule change bumps the version and updates fixtures in the same PR.
- **Property-based tests (fast-check):** score always in 1..100; deterministic; `score = round(100 + Σ lines)` for general and personal scores, including capped, limited, and clamped cases; lower cap wins; unknown inputs never change the score versus a rule-disabled run; monotonicity (more sugar/sat fat/sodium never raises the score; more fiber never lowers it, holding the rest constant); profile score ≤ general + 5.
- **Unit tests** per rule, per interpolation boundary, per claim rule, per allergen synonym, and for UPC normalization. Additive-specific: caution/limit tiers never change the score; avoid total never below −30; `P-REVOKED` is never capped; `N-TRANS` is skipped when the PHO `P-REVOKED` line applies.
- **Dictionary data test:** every entry validates against the §5.11 schema, and every `avoid` or `revoked`/`no_longer_gras` entry has at least one **primary** source (FDA, EFSA, JECFA, WHO/IARC). A CSPI reference alone fails the test. Every source of a `verified` entry has an `accessed` date.
- **Coverage target:** ≥ 95 % branch coverage for `scoring/`, `claims/`, and `ingredients/` packages (enforced in CI).

### 5.11 Additive dictionary data model (D20)

One record per additive in `src/data/additives.json`, validated with Zod. Used both for scoring (§5.5) and for the dictionary pages (J1).

```ts
type RiskTier = "safe" | "caution" | "limit" | "avoid" | "revoked";
type EvidenceLevel = "strong" | "moderate" | "limited" | "uncertain";
type RegulatoryStatus = "permitted" | "restricted" | "under_review" | "revoked" | "no_longer_gras";

interface AdditiveEntry {
  id: string;                              // e.g. "e129"
  verification: "verified" | "unverified"; // unverified = provisional, calibration-only (D29)
  eCode: string | null;                    // US-only ingredients may have none
  names: string[];                         // label names + synonyms: "Red 40", "Allura Red AC", "FD&C Red No. 40"
  riskTier: RiskTier;                      // "revoked" for BVO / Red No. 3; PHOs are "avoid" + no_longer_gras
  evidenceLevel: EvidenceLevel;
  regulatoryStatus: {
    us: RegulatoryStatus;
    usEffectiveDate?: string;              // ISO date, from the FDA primary source
    usComplianceDate?: string;             // e.g. Red No. 3 food deadline
    eu?: "authorized" | "restricted" | "not_authorized";
  };
  cspiRating?: "safe" | "cut_back" | "caution" | "certain_people_should_avoid" | "avoid";
                                           // consumer-group rating, shown separately and labeled as CSPI's;
                                           // never presented as an FDA/EFSA finding; never affects points
  affectedPopulation: ("general" | "sensitive_individuals" | "specific_groups")[];
  affectedGroups?: string[];               // e.g. ["people with asthma"], ["people with PKU"]
  healthConcern: ("cardiovascular" | "cancer" | "digestive" | "allergic" | "other")[];
  explanation: string;                     // plain language, ≤ 80 words; preserves disagreements between authorities
  sourceReferences: {
    publisher: "FDA" | "EFSA" | "JECFA" | "WHO" | "IARC" | "CSPI" | "other";
    title: string;
    url: string;                           // a real URL, not a domain name
    accessed?: string;                     // ISO date the author checked it; required once verified
  }[];
}
```

**Rules:**
- **Points come only from `riskTier` + `regulatoryStatus`** (§5.5).
- **Disagreements are preserved, not averaged.** If authorities disagree (e.g., titanium dioxide: EFSA vs FDA/JECFA), the `explanation` says so and the tier follows the documented reasoning.
- **Entries need confirmed sources:** an entry is marked `verified` only after its claims pass `docs/research/verification-checklist.md`; until then it is `unverified` and ignored by production scoring (D29). Every `avoid`/`revoked`/`no_longer_gras` entry needs a primary source (enforced by test, §5.10).
- Explanations may be AI-drafted from cited sources but are **human-verified** (§12).

---

## 6. Data Sources

| Source | Used for | Access & limits | License / obligations |
|---|---|---|---|
| **USDA FoodData Central (FDC), Branded Foods** | **Primary US nutrition data**: GTIN/UPC lookup, label nutrients (incl. added sugars), ingredients, branded category | Free API key (api.data.gov), ~1,000 req/hr. Bulk download for seeding | Public domain (CC0); citation requested |
| **Open Food Facts (OFF) API v2** | Fallback product lookup, NOVA group, additive tags, allergen tags, label/claim tags, product images, fruit/veg estimate; **taxonomies** (additives, allergens, ingredients, categories) | No key. **Custom User-Agent required** (generic app name + contact email TBD; no personal data). Rate limits roughly 100 req/min product reads, 10 req/min search; respect them via the cache | Database: **ODbL** (attribution + share-alike for derived databases); images: CC BY-SA. Attribution shown in footer and on product pages |
| **Claude vision (Anthropic API)** | **Label photo → structured JSON only.** Never used for scoring, claims, or explanations | Server-side only, key never sent to client. Model: **`claude-sonnet-5-5`** (D7; set via `OCR_MODEL` env var), low effort, structured outputs (JSON schema via Zod), refusal handling via server-side fallback | Paid per token ($2 / $10 per M input/output tokens), est. ≈ $0.005–0.015 per photo. $10 project cap (D7) |
| **Curated in-repo data** (JSON/TS, version-controlled) | Additive dictionary (explanations, tiers, US-name ↔ E-code map), allergen synonyms, vegan-ambiguous list, sugar synonyms, ultra-processing markers, category mapping, retailer URL templates | — | Each entry cites its sources: FDA (Substances Added to Food inventory, 21 CFR), EFSA opinions, IARC |
| **Seed catalog** (derived) | Category averages + alternatives: import ~1,500 products across the 12 categories (D13) from FDC bulk (enriched with OFF where the UPC matches), scored with the same engine | Import script, re-runnable | Must preserve OFF attribution for OFF-derived fields |

**Lookup flow:** local DB cache (TTL 30 days) → FDC by GTIN → OFF by barcode → merge with field-level precedence (FDC for nutrients/ingredients, OFF for NOVA/additive tags/images/claims) → normalize → validate with Zod → score.

---

## 7. Proposed Architecture & Stack (with challenges)

| Concern | Suggested | Recommendation | Why |
|---|---|---|---|
| Framework | Next.js + TS | ✅ **Keep** (App Router, Route Handlers for API) | One codebase for PWA + API; good DX; deploys easily |
| Hosting | — | **Vercel** (D2) | Native Next.js support, preview deploy per PR |
| DB | SQLite + Prisma | **Changed:** Prisma + **PostgreSQL on Neon free tier** (D2) | Vercel's serverless functions have no persistent filesystem, so a SQLite file would be lost between invocations. Neon gives free Postgres with separate dev/test branches, and `prisma migrate deploy` runs in CI |
| Primary data | OFF | ⚠️ **Add USDA FDC as primary** for US, keep OFF as fallback + enrichment | OFF's US coverage is patchy. FDC has ~400k+ US branded items with UPCs and added sugars |
| OCR | Claude vision | ✅ **Keep**, with structured outputs and a mandatory user-confirmation step | Far better than Tesseract.js on nutrition tables and curved packaging. Confirmation keeps AI output out of scoring until a human approves it |
| Barcode | — | **zxing-wasm** (or `@zxing/browser`), using the native `BarcodeDetector` when available | `BarcodeDetector` isn't supported on iOS Safari. Camera requires HTTPS |
| PWA | — | **Serwist** (successor to next-pwa) | Service worker, offline history, installability |
| Local storage | — | **IndexedDB via Dexie** | Anonymous profile/history/favorites; one-time migration on first sign-in (no two-way sync) |
| Auth | — | **Auth.js (NextAuth v5)** with Google OAuth only (D3) | Avoids running email infrastructure for magic links |
| Validation | — | **Zod** at every boundary (external APIs, OCR output, forms, route handlers) | External data is messy; shared types |
| UI | — | **Tailwind CSS + shadcn/ui**; Recharts for weekly summary | Accessible primitives, fast to build |
| Testing | Vitest + Playwright | ✅ **Keep**, add **fast-check** (property tests) and **MSW** (mock FDC/OFF/Claude) | Deterministic, offline tests; no paid API calls in CI |
| CI/CD | — | **GitHub Actions**: lint, typecheck, unit + coverage gate, Playwright E2E; Vercel preview deploys per PR | Demonstrates the SDLC process for grading |

**Module layout (proposed):**
```
src/
  app/                 # Next.js routes (UI + /api route handlers)
  core/                # PURE, framework-free, 100% unit-testable
    scoring/           # rules tables, engine, explanations
    claims/            # claim rules
    ingredients/       # parser, allergen/vegan/additive/sugar matchers, NOVA classifier
    normalize/         # units, per-serving→per-100g, GTIN
  data/                # curated JSON: additives, synonyms, categories, retailers
  server/
    sources/           # FDC, OFF clients (Zod-validated), merge logic
    ocr/               # Claude vision adapter (the only AI touchpoint)
    db/                # Prisma client, repositories
  client/              # Dexie store, first-sign-in migration, barcode scanner
scripts/               # seed import, category averages, docs/SCORING.md generator
```
`core/` must not import from `server/`, `app/`, or any network/AI module. This is enforced with an ESLint import rule, which mechanically guarantees the "no LLM in scoring" rule.

**Core data model (draft):** `Product` (gtin, name, brand, categoryId, source, nutrients JSON, ingredientsText, novaGroup, additives[], allergens[], labels[], fetchedAt), `Category` (id, name, type, avgScore, count), `User`, `Profile` (userId, presets[], allergens[]), `ScanHistory` (userId, productId | adhocSnapshot, generalScore, personalScore, rulesVersion, scannedAt), `Favorite`, `Review` (userId, productId, rating, text, timestamps; unique userId+productId), `Additive` (static, from data files).

---

## 8. Non-Functional Requirements

| Area | Requirement |
|---|---|
| **Performance** | Score computation < 50 ms. Barcode → score p95 < 2 s (cached) / 4 s (cold). OCR → review screen p95 < 12 s with a progress indicator. Lighthouse mobile performance ≥ 85 (indicative target; measurement conditions not specified, R4) |
| **Mobile / PWA** | Installable; works on iOS Safari 17+ and Chrome Android (last 2 versions); usable at 360 px width; touch targets ≥ 44 px |
| **Offline** | App shell, history, favorites, and previously viewed products work offline. Scanning new products requires network (clear message) |
| **Accessibility** | WCAG 2.2 AA: color never the sole signal, keyboard navigable, labeled controls, contrast ≥ 4.5:1, screen-reader-friendly breakdown. Automated axe checks in Playwright |
| **Privacy** | Health profile is local-first. No third-party analytics/ads. Images discarded after OCR. Full data export + delete. No personal data sent to OFF/FDC (generic User-Agent). Privacy page explains what is stored where |
| **Security** | API keys server-side only (env vars); **server-side ownership check on every user resource** (history, favorites, profile, reviews): the session user ID must match the record's `userId`, never a client-supplied ID; one review per user per product enforced by a DB unique constraint; **EXIF stripped from photos client-side before upload**; **logs never contain images or health-profile values** (presets, allergens), only IDs and error codes; Zod validation on all inputs; review text rendered as plain text; CSRF protection via Auth.js; rate limiting on OCR and review endpoints; upload size/type limits; dependency audit in CI |
| **AI cost control** | OCR rate limits (A3), daily global spend cap with graceful "photo scanning temporarily unavailable" fallback, client-side image downscaling, logged token usage |
| **Reliability** | If FDC/OFF are down, serve from cache or explain clearly. All external calls have timeouts (5 s) and are retried once. No unhandled errors reach the UI |
| **Determinism / auditability** | Every stored score records `rulesVersion`. Same input + version gives an identical result (tested) |
| **Legal / disclaimers** | "Not medical advice" on profile setup and score pages. OFF/FDC attribution. Claim verdicts phrased as "inconsistent with FDA definition", not accusations |
| **Maintainability** | TypeScript strict mode; ESLint + Prettier; rule tables as data; generated scoring docs; conventional commits; architecture decisions recorded in `docs/architecture.md` |
| **Testing** | Core coverage ≥ 95 % branches; every user story has ≥ 1 automated test (traceability table in `docs/architecture.md`, §Testing); CI must pass before merge |

---

## 9. Milestones

**Window:** Sat 2026-12-05 → **Sun 2026-12-13 (deadline)**, 9 calendar days. This is a very compressed schedule for 10 features solo (9 required + Browse by category, D31), so the plan uses **daily checkpoints** and the schedule-driven scope reductions in D13.

| Phase | Dates | Days | Deliverables | Exit criteria |
|---|---|---|---|---|
| 0. Spec & setup | Sat 12-05 → **Sun 12-06** | 2 | Approved spec; public repo; README skeleton (6 sections), CLAUDE.md, architecture.md, security.md, AI-LOG.md, `/screenshots`; Next.js + Prisma + Neon skeleton; CI green; first Vercel deploy; wireframes (§14) | Empty app deployed, CI passing |
| 1. Scoring core | Mon 12-07 → **Tue 12-08** | 2 | `core/` engine + claims + ingredient parser + curated data (additives, synonyms); golden fixtures + property tests; generated `docs/SCORING.md` | All fixtures in range, ≥ 95 % branch coverage on `core/` |
| 2. Data & input | **Wed 12-09** | 1 | FDC/OFF clients, cache, barcode scanner, paste flow, OCR flow with review screen; seed import script run (stores each product's general score, rules version, and avoid-additive flag for E1/E2) | Scan, paste, and photo each reach a score page |
| 3. Product features | Thu 12-10 → **Fri 12-11** | 2 | Profiles, score/explanation UI, categories + alternatives + **browse by category** (same category data, D5/D31), comparison, where-to-buy, dictionary, history/favorites/summary | Features 1–5, 7–10 demoable on the deployed URL |
| 4. Accounts & reviews | **Sat 12-12** (until 18:00) | ½ | Auth, one-time migration, reviews (feature 6). **Feature freeze Sat 18:00** | Sign-in → review → visible to others |
| 5. Hardening & docs | Sat 12-12 evening → **Sun 12-13** | 1½ | E2E for core flows, accessibility pass, security review, final README (all 6 sections), AI-LOG + screenshots complete, demo script | All course deliverables (§13) complete and pushed before the submission time |

**Daily checkpoint rule:** at the end of each day, compare progress to the table. If a phase is more than half a day behind, apply the next item in the D10 cut order **before** starting the next phase. The scoring core (Phase 1) and the course documents (Phase 5) are never cut.

---

## 10. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Scoring weights feel "wrong" on real products | Credibility | Golden-fixture calibration before freezing the rules version; document rationale |
| Incomplete/incorrect source data | Wrong scores | Required-field checks, confidence label, source shown, user can correct via photo/manual |
| OCR misreads (e.g., 0.5 g vs 5 g) | Wrong scores | Mandatory confirmation screen; sanity checks (e.g., sugars ≤ carbs, macros ≤ serving weight) flag suspicious values |
| Scope (10 features, solo, 9 days) | **High:** missed deadline | Scoring core first; each feature has a defined "simple form"; D13 reductions; daily checkpoints; cut order agreed in advance (D10); feature freeze Sat 12-12 18:00 |
| Sonnet 5.5 misreads hard labels more often than Opus would | More user corrections | Confirmation screen + sanity checks; `OCR_MODEL` env var allows switching models without code changes |
| Secrets leaked in the public repo | Security / cost | `.env` gitignored, `.env.example` only, GitHub secret scanning + push protection enabled, keys only in Vercel env settings |
| iOS camera/barcode quirks | Demo failure | Manual UPC fallback; test on a real iPhone early |
| Health claims liability perception | Ethics/grade | Disclaimers, cautious wording, cite FDA sources |

---

## 11. Decisions Log & Remaining Open Items

### 11.1 Decisions

| # | Topic | Decision | Source |
|---|---|---|---|
| D1 | Deadline | Sunday 2026-12-13; work window starts Sat 2026-12-05 (§9) | User |
| D2 | Hosting & DB | Vercel + Prisma + PostgreSQL on Neon free tier | User |
| D3 | Sign-in | Google OAuth only, via Auth.js | Recommended default |
| D4 | Ingredients-only input | Separate **Ingredient Score**, clearly labeled "Partial: ingredients only" (§5.8) | User |
| D5 | Seed categories | Breakfast cereals, granola/protein bars, chips & crisps, cookies, yogurt, bread, soft drinks, juices, frozen meals, nut butters, crackers, plant milks | Recommended default |
| D6 | Personal vs general score | Personal score may exceed the general score by at most +5 (diabetic fiber bonus only) | Recommended default |
| D7 | OCR model & budget | **Claude Sonnet 5.5** (`claude-sonnet-5-5`), low effort, structured outputs; $10 total project API cap, plus a daily spend cap in production. See trade-off below | User (model), default (budget) |
| D8 | Account deletion | Deletes all server-side data, including the user's reviews | Recommended default |
| D9 | Additive risk tiers | ~~Keep high/moderate/low tiers with penalties~~ **Superseded by D18–D20** | Recommended default |
| D10 | Cut order if late | (1) weekly summary charts → text-only stats; (2) comparison of 3 → 2; (3) review editing → delete & repost; (4) offline mode → history only; (5) browse-by-category filters → plain sorted list (D31) | Recommended default |
| D11 | Name | Placeholder "LabelWise" until branding is chosen | Recommended default |
| D12 | Course artifacts | Public GitHub repo, README, CLAUDE.md, `docs/architecture.md`, `docs/security.md`, `/screenshots` of every prompt, `docs/AI-LOG.md` (§13). README has exactly 6 required sections (§13.1). No UML or sprint logs | User |
| D13 | Schedule-driven scope sizing | Because of the 9-day window: golden fixtures **20** (not 30); seed catalog **~1,500 products** across the 12 categories (not 3–8k); OCR test set **10 photos** (not 20); E2E tests cover the 5 core flows only (scan, paste, photo, profile warning, review). No feature is removed. Original sizes move to the post-deadline backlog (§15) | User (accepted) |
| D14 | AI tools per SDLC phase | Multiple tools/models with distinct roles, as in §14 | Recommended default (course requirement) |
| D15 | External review (ChatGPT, cross-model reviewer #1) | Accepted: canonical pipeline (§5.1); explicit unknown states (§5.8); sugar fallback flag; `NormalizedProduct` contract (§5.2.1); one-time migration instead of sync (§3); ownership checks, DB unique review constraint, EXIF stripping, no images/health values in logs (§8); comparison metric directions (H1); demo-ready vs full split (§3) | User |
| D16 | Personal score computed client-side | `core/` runs in the browser and computes the personal score from the locally stored profile, so anonymous users' health-profile values never reach the server (see `docs/architecture.md` §4) | User (approved) |
| D17 | Migration marker | `User.migratedAt` records that the one-time first-sign-in migration ran; once set, no further migration runs (see `docs/architecture.md` §5) | User (approved) |
| D18 | Additive scoring (Option B) | safe 0; caution **0 + warning**; limit 0 (handled via nutrients); avoid **−8** each + warning with evidence level; avoid total capped at **−30**; revoked / no longer GRAS **−25** each, outside the cap, + strong banner. Points depend only on tier + regulatory status. Basis: `docs/research/additives-evidence.md` (§8 recommends warnings over automatic penalties; author kept penalties for avoid/revoked) | User |
| D19 | Partially hydrogenated oils | PHOs = `riskTier: "avoid"` + `regulatoryStatus: "no_longer_gras"` (not "revoked": FDA's 2015 action was a GRAS determination). They score via `P-REVOKED` (−25); `N-TRANS` is skipped when it applies, to avoid counting the same harm twice. Banner: "FDA determined this is no longer generally recognized as safe" | User (confirmed −25 outside cap) |
| D20 | Additive dictionary model | Fields: riskTier, evidenceLevel, regulatoryStatus (incl. `under_review`, `no_longer_gras`, dates), separate `cspiRating`, affectedPopulation, healthConcern, explanation, sourceReferences with real URLs (§5.11). Avoid/revoked entries need a primary source; entries are filled only after the verification checklist | User |
| D21 | Sparkling water | Unflavored carbonated water counts as plain water: no beverage cap | User |
| D22 | 100 % juice | Juice sugars count as free sugars (WHO), so 100 % juice triggers `C-BEV-SWEET` (60 cap) | User |
| D23 | Plant-milk protein exception | `B-PROTEIN` for beverages stays dairy and soy milk only | User |
| D24 | Sugar alcohols | Caution-tier additives (0 points + digestive warning); `N-SWEETENER` stays beverage-only. Note: the research report lists sorbitol/maltitol as "limit"; the author chose caution so they get a visible warning | User |
| D25 | Rules version | Bumped **0.1.0 → 0.2.0** for D18, D19, D21–D24 (no golden fixtures exist yet, so none to update) | User |
| D26 | `C-BEV-SWEET` detection | The cap triggers from the nutrient value **or** from the ingredient list, so an unknown `sugarsAdded` doesn't bypass it. Clarifies the existing "beverage containing added sugars" wording; versioned as a rule change (D27). Golden fixture G18 (Silk vanilla oat milk, added sugars unknown) asserts it | User |
| D27 | Rules version | Bumped **0.2.0 → 0.2.1** for D26; golden fixtures updated to 0.2.1 in the same commit | User |
| D28 | Rules v0.3.0 (calibration) | Calibrated against the 20 golden fixtures (all in range): nutrient penalties × 1.5 with max −30 per rule, except beverage `N-SUGAR` (max −60); `N-TRANS` −15; fiber max +5, protein max +4, both halved for NOVA 4; NOVA 3 −15, NOVA 4 −20; new `P-REFINED-GRAIN` −8 (blends count as refined if any grain is refined); sugary-drink cap 40, new sweetener-drink cap 45; fats & nuts use the full energy penalty. The table maxima (−80/+28 in v0.2) are descriptions, not enforced limits. Author revised two fixture ranges after calibration, recorded in the fixtures: G10 Wonder 35–55 → 45–65 (label nutrients nearly match whole wheat; refined flour is the main difference) and G02 Froot Loops 5–25 → 10–30 (dyes stay caution: warnings, not points) | User |
| D29 | Unverified (provisional) additive entries | `additives.json` entries carry `verification`. Provisional tiers for the additives in the 20 fixtures were added as `unverified` for calibration only; production scoring ignores them until verified (§5.11). Provisional avoid: BHA, caramel color, sodium nitrite (author decision, based on IARC Group 1 for processed meat). Caution: BHT, Red 40, Yellow 6, Blue 1, aspartame, sucralose, erythritol. Limit: HFCS, phosphates | User |
| D30 | Rules v0.3.1 (zero-sugar drinks, refined grain) | `N-SWEETENER` −10 → −15; sweetener-drink cap 45 → 35; `P-REFINED-GRAIN` −8 → −12 (whole wheat unaffected). Accepted side effect: the sweetener cap is now below the sugary-drink cap (40), so a drink with both sugar and a sweetener is capped at 35 (lowest cap wins). Aspartame stays caution (warning only), consistent with the research. All 20 golden fixtures in range. Author range revisions, recorded in the fixtures: G13 Diet Coke 25–45 → 20–40 ("diet drinks shouldn't look moderately healthy"), G10 Wonder 45–65 → 40–55 ("should clearly trail whole wheat"), G07 Oreo 5–20 → 1–20 (pre-authorized if Oreo fell below 5; it scores 1) | User |
| D31 | New MVP feature: Browse by category (feature 10, story E2) | Categories page listing the 12 categories (D5); per category, seed-catalog products sorted by general score (highest first), filters for minimum score and no avoid-tier additives (verified entries only, D29), and the category average (same rule as E1). Demo-ready scope; scheduled in Phase 3 next to categories + alternatives because it reuses the same category data and averages. The Phase 2 seed import stores each product's general score, rules version, and avoid-additive flag (schema change in Phase 2). Added to the D10 cut order as item 5 (filters → plain sorted list) | User |
| D32 | Cosmetics scoring is post-deadline | Cosmetics and personal care scoring (Open Beauty Facts) goes to backlog B7: it needs a separate rule set (INCI names, skin/inhalation exposure, FDA cosmetics rules), its own research and fixtures, and must never be mixed with food scores | User |
| D33 | Unreviewed additives are flagged (rules v0.3.2) | Implements the §5.1 scoring principle: ingredients that look like additives, sweeteners, colors, preservatives or processing aids (curated `additiveLike` list in `ingredient-terms.json`, sweetener lists, or an E-number) but have no entry in the dictionary in use get one 0-point `P-ADDITIVE-UNREVIEWED` note line and appear in `unreviewedAdditives`, so the author can add them to the dictionary. No point values changed; all 20 golden fixture scores unchanged. Version bumped because the breakdown output changed (hard rule 3). Matching is term-based, so unusual names may still be missed | User |
| D34 | Allergen detection rules (rules v0.3.3) | Big 9 from curated synonyms (`src/data/allergens.json`), sub-ingredients included; "Contains:" and cross-contact statements read from the structured statement **and** the ingredient text. Highly refined **soybean and peanut oil** (FDA labeling exemption) → not detected + may contain, amber note; other allergen oils (e.g. sesame oil) stay detected. **Coconut** is not a tree nut (FDA Edition 5, 2025) → amber note only. No ingredient list (or an empty one) → every allergen unknown, except allergens named in a Contains statement. The parser now stops at cross-contact statements so they aren't scored as ingredients (version bump; no fixture score changed) | User |
| D35 | Claim checker rules and golden claims (rules v0.3.4) | New claim rules: calorie-free (< 5 kcal/serving), unsweetened and dairy-free (labeled app heuristics), organic (always can't verify), 100 % juice, relative claims (always can't verify), amount statements checked against the per-serving label value with FDA rounding. Fage "0 % milkfat" is checked as fat-free; Smucker's "8 g protein" as good source of protein. "No added sugar" uses the added-sugar synonyms plus "syrup", not plain juice. The 20 golden fixtures carry 44 author-approved printed claims, each with a source (Open Food Facts front photo, label tag or product name; Tropicana from the Kroger page of a different size/UPC and the Tropicana brand page) and a certainty; Silk "dairy-free" dropped (no source), granola "organic" uncertain. Author expectation: saltines' whole-grain claim is inconsistent | User |
| D36 | Fiber claim thresholds use the current Daily Value (rules v0.3.5) | "Good source of fiber" ≥ 2.8 g and "high fiber" ≥ 5.6 g per serving (10 % / 20 % of FDA's 28 g fiber DV, 2016 Nutrition Facts rule), replacing 2.5 g / 5 g from the old 25 g DV. No golden verdict changed (Quaker 4 g, whole wheat 3 g consistent; Froot Loops 2 g inconsistent). All 44 golden claim verdicts are locked as author-approved fixture expectations | User |
| D37 | Personal score and profile rules (rules v0.4.0) | Step 5 implemented as specified (PR-SUGAR, PR-NETCARB, PR-FIBER, PR-SODIUM, PR-LIMIT, CLAMP; computed from the original general lines; multipliers use the max per nutrient). Author answers to open rules: no Health Score → no personal number, but warnings are still shown; no ingredient list → amber "Can't confirm" for vegan, vegetarian and gluten-free; oats are "labeled gluten-free" only by ingredient wording, and plain oats with a gluten-free package claim get an amber warning instead of Avoid; honey is definitely not vegan; carmine and rennet are definitely not vegetarian; net carbs use total carbs when fiber is unknown (labeled an estimate); drinks use the same net-carb numbers per 100 mL. Warnings: allergens (detected → Avoid; unknown → "Can't confirm"; may contain / caution → amber; not detected → "check the label" note), vegan, vegetarian, gluten-free; the most severe sets the verdict, and "avoid" hides the number. The general score is unchanged | User |
| D38 | Diabetic drinks use total sugars (rules v0.4.1) | For the diabetic profile, drinks' `PR-SUGAR` = 0.5 × the beverage sugar penalty on total sugars instead of 0.5 × `N-SUGAR` (added sugars), because juice sugar raises blood glucose like added sugar. Fallback when total sugars are unknown: the added-sugar line, labeled. The general score is unchanged (all 20 fixture ranges untouched). Effect on the golden drinks: Tropicana 40 → 12 for diabetics; Coca-Cola, Diet Coke, Polar, Silk and Almond Breeze unchanged | User |
| D39 | Additive dictionary verified (rules v0.4.2) | All 12 D29 calibration entries checked against primary sources and marked `verified` (21 CFR via eCFR, FDA, IARC monographs, EFSA opinions; EFSA sources say whether the full text, abstract, summary or press release was read; EU Annex V checked by the author). Author decisions: caramel color → **caution** (only classes III/IV contain 4-MEI, IARC 2B; US labels don't state the class; id renamed `caramel_color`); sodium nitrite stays **avoid**, now based on IARC Group 2A for ingested nitrite under nitrosating conditions, plus the USDA rule (9 CFR 424.22); Blue 1 → **safe** (not on the EU warning list; the FDA phase-out is policy, not a safety finding); BHA and BHT → `under_review` (FDA reassessments, Feb and May 2026); Red 40 and Yellow 6 stay caution, now based on the EU Annex V children's warning. 27 new verified entries (26 safe, annatto caution for children) for the unreviewed additives in the fixtures with a confirmed 21 CFR section. Enzymes, konjac, phytosterol esters, potassium benzoate, stevia and "artificial flavor" stay unreviewed. Calibration scores and all fixture ranges unchanged; production DiGiorno 27 → 11 (now equals calibration for all 20) | User |

**Rejected review suggestions** (all: *out of scope for a 1-week course project*):

| # | Suggestion | Reason | Mitigation kept |
|---|---|---|---|
| R1 | Backup deletion policy | Out of scope for a 1-week course project | Account deletion removes live data (D8) |
| R2 | Detailed OAuth/session configuration | Out of scope for a 1-week course project | Auth.js secure defaults |
| R3 | Toxicology rationale for each additive tier | Out of scope for a 1-week course project | Disclaimer "…not a medical risk assessment" (§5.5, J1); evidence summarized in `docs/research/` |
| R4 | Lighthouse measurement conditions | Out of scope for a 1-week course project | Lighthouse target stays indicative (§8) |

**D7 trade-off: Sonnet 5.5 vs Opus 5.5 for label OCR.**
- *Cost:* Sonnet 5.5 is $2 / $10 per million input/output tokens vs $4 / $20 for Opus 5.5, so OCR costs about **half** as much (≈ $0.005–0.015 vs ≈ $0.01–0.03 per photo). A $10 budget covers roughly 700–2,000 photos.
- *Quality:* Opus is the more capable model. On hard inputs (glare, curved packaging, tiny print, cropped tables) Sonnet may produce somewhat more misreads or omissions. Clean, flat label photos are expected to read well on either model.
- *Why this is acceptable:* OCR output never reaches the scoring engine without (a) Zod schema validation, (b) sanity checks (e.g., sugars ≤ carbs, macros ≤ serving weight), and (c) **explicit user confirmation**. A misread costs the user a correction, not a wrong score.
- *Reversibility:* the model is set by the `OCR_MODEL` env var. If testing on the 10 label photos (D13) in the OCR test set shows unacceptable error rates, switching to Opus needs no code change, only budget.

### 11.2 Still open

None. (Previous items O1 deadline and O2 README sections are resolved by D1 and D12.)

---

## 12. Responsible AI Usage

**In the product (runtime):**
- AI is used **only** for converting a label photo into structured data. Its output is schema-validated, sanity-checked, and **must be confirmed by the user** before it reaches the deterministic engine.
- The scoring engine, claim checker, allergen/vegan detection, and explanations are pure code. This is enforced architecturally: `core/` has no network or AI imports (lint rule).
- The UI states where AI was involved ("Read from your photo by AI, confirmed by you").

**In development (process):**
- Several AI tools and models are used, each with a defined role per SDLC phase (§14). All AI-generated content is reviewed by the author. Additive explanations and risk tiers are AI-drafted from cited sources and then **human-verified against those sources**.
- **Every** AI interaction is logged in `docs/AI-LOG.md` and screenshotted into `/screenshots` (format in §13.2).
- `CLAUDE.md` gives AI coding assistants the project rules, above all: never put LLM calls in `core/`, never commit secrets, and every rule change bumps `rulesVersion` and updates the fixtures.

---

## 13. Course Deliverables & Repository Artifacts

The repository is **public on GitHub**. Nothing secret is ever committed: `.env` is gitignored, `.env.example` lists variable names only, and GitHub secret scanning + push protection are enabled.

### 13.1 Required files

| Artifact | Contents | Created in phase |
|---|---|---|
| `README.md` | **Exactly these 6 sections, in order** (D12): <br>**1. Project Overview**: name, purpose, main features; plus subsections *Setup & Run* (prerequisites, env vars from `.env.example`, `npm` commands, tests), *Live demo link*, *Data attribution* (USDA FDC, Open Food Facts ODbL/CC BY-SA), *Disclaimer* (not medical advice). <br>**2. Architecture Summary**: overview diagram (Mermaid), main technologies, key design decisions (deterministic `core/` with no AI, Postgres on Neon, local-first profiles, user-confirmed OCR); links to architecture.md. <br>**3. AI Models and Tools Used**: table of each tool/model and its role, taken from §14, plus the runtime OCR model. <br>**4. AI Engineering Analysis**: what AI did well, where it struggled or failed, trade-offs, prompting strategies that worked and didn't. Every claim cites AI-LOG entry IDs as evidence. <br>**5. Engineering Reflection**: how I'd have approached it without AI, what AI helped with, what AI made harder, lessons learned. <br>**6. Supporting Documentation and Context Files**: links to `docs/architecture.md`, `docs/security.md`, `CLAUDE.md`, `docs/SPEC.md`, `docs/SCORING.md`, `docs/AI-LOG.md`, `/screenshots`. <br>Anything else (e.g., app screenshots, license) goes in an **Appendix** after section 6 | 0 (skeleton) → 5 (final) |
| `CLAUDE.md` | Instructions for AI coding assistants: project overview, commands (dev/test/lint), module boundaries (`core/` is pure, with no AI or network), coding conventions, testing expectations, "never commit secrets", rules-versioning rule, logging reminder for AI-LOG | 0 |
| `docs/architecture.md` | System context and component diagram (Mermaid), module layout, data flow (scan → lookup → normalize → score), data model, external integrations, key decisions with rationale (from §7 and §11), testing strategy + story-to-test traceability table | 0 → updated each phase |
| `docs/security.md` | Threat model (STRIDE-lite) covering: secrets management, input validation, XSS in reviews, auth/session handling, rate limiting & AI cost abuse, image upload handling, privacy of health data (local-first, migration consent, deletion), server-side ownership checks, EXIF stripping, logging restrictions (§8), dependency scanning, how to report vulnerabilities | 0 → reviewed in 5 |
| `docs/SPEC.md` | This document | 0 |
| `docs/SCORING.md` | **Generated** from the rules table; never edited by hand | 1 |
| `docs/AI-LOG.md` | One entry per AI interaction (§13.2) | Continuous |
| `/screenshots/` | Screenshot of every prompt given to an AI tool, named to match AI-LOG entries | Continuous |

### 13.2 AI-LOG entry format

Each entry in `docs/AI-LOG.md`:

```markdown
### AI-0001: 2026-12-05: Draft product specification
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 0 / spec
- **Prompt:** <verbatim prompt, or a summary + link to the screenshot>
- **Screenshot(s):** `screenshots/AI-0001-spec-prompt.png`
- **Output summary:** what the AI produced
- **Accepted:** what was kept, and why
- **Rejected / changed:** what was modified or discarded, and why
- **Verification:** how the output was checked (tests run, sources compared, manual review)
- **Lesson (optional):** a prompting insight or failure worth citing in README §4–5
```

**Conventions:** IDs are sequential (`AI-0001`, `AI-0002`, …). Screenshot filenames start with the matching ID. Runtime OCR calls made by the app are **not** logged here; they are product behavior and are documented in `docs/architecture.md`. Follow-up messages in the same conversation can share one entry, listing each prompt with its own screenshot.

---

## 14. AI Tools & Models per SDLC Phase

The course requires more than one AI tool/model with clear roles. Principles:
1. **One primary tool per phase**, chosen for fit. Others are used only in a stated secondary role.
2. **Match the model to the task:** the most capable model where mistakes are costly (architecture, scoring engine, security), a faster/cheaper model for routine code.
3. **Cross-model review:** at two checkpoints, an AI from a *different vendor* reviews work produced by the primary tool. This counters a single model's blind spots and gives evidence for README §4.
4. **The human owns the score:** scoring thresholds and the golden-fixture expected ranges are set by the author. AI may propose them but never finalizes them, and fixtures are written *before* AI generates the engine, so tests can't be fitted to the code.
5. Every interaction is logged (§13.2), including the exact model version, which is especially important for non-Anthropic tools whose versions change.

| SDLC phase | Primary tool / model | Secondary tool / model | Why this choice |
|---|---|---|---|
| **Planning** (architecture, stack, risks) | **Claude Code + Claude Opus 5.5** (this session) | — | Strongest reasoning model for architectural trade-offs; reads and writes repo files directly, so the plan lives in `docs/` from day one |
| **Requirements** (stories, acceptance criteria, scoring rules) | **Claude Code + Claude Opus 5.5** | **Non-Anthropic chat model** (ChatGPT or Gemini, whichever is available) as **cross-model reviewer #1** of SPEC.md | Drafting needs the full repo context. An independent model critiques gaps, ambiguous criteria, and unrealistic scope without sharing the author model's assumptions |
| **UI design** (wireframes, components) | **v0 by Vercel** | Claude (chat) for UX copy + accessibility critique of screens | v0 generates React + Tailwind + shadcn/ui, which matches the stack exactly, so generated components drop into `src/app` with little rework. Claude reviews copy tone and WCAG issues |
| **Implementation** | **Claude Code + Claude Sonnet 5.5** for routine work (UI pages, API routes, data clients, Prisma) | **Claude Code + Claude Opus 5.5** for `core/` (scoring, claims, ingredient parser) and auth; **GitHub Copilot** for inline completions in the editor | Sonnet 5.5 is faster and cheaper for high-volume code. Opus 5.5 for the code where correctness matters most. Copilot handles small keystroke-level completions, which a CLI agent isn't suited to |
| **Testing** | **Claude Code + Claude Sonnet 5.5** to generate unit, property (fast-check), and Playwright tests from acceptance criteria | Human-authored golden fixtures; **Claude Code `/code-review`** on each PR; **Playwright codegen** (non-AI) to record E2E flows | Tests are generated from the *spec* (not the implementation) to keep them independent. Code review catches bugs the generating session missed |
| **Security** (part of testing/docs) | **Claude Code `/security-review`** before feature freeze | Non-Anthropic model as **cross-model reviewer #2** of `docs/security.md` | Built-in security review targets the actual diff; independent model checks the threat model for omissions |
| **Documentation** | **Claude Code + Claude Sonnet 5.5** drafts architecture.md, security.md, README §1–3, §6 | **Author writes README §4–5** (analysis and reflection) from AI-LOG; Claude Opus 5.5 may only edit for clarity | Docs generated with repo context stay accurate. The reflection sections must be the author's own judgment, backed by logged evidence |
| **Runtime (in the product)** | **Claude Sonnet 5.5** via Anthropic API: label photo → structured JSON only (D7) | — | Not a dev tool; listed so README §3 is complete. Never used for scoring |

**Fallback:** if a secondary tool is unavailable (account, quota), substitute the closest equivalent and log it. The roles stay the same.

---

## 15. Post-deadline Backlog

Work deliberately deferred past the 2026-12-13 deadline. Items B1–B4 restore the original sizes reduced by D13. B5 is the stretch goal from §3. B6 collects the post-deadline gaps listed per feature in §3. B7 is a new product category. Nothing here is required for submission. Items are listed in suggested order.

| # | Item | Deadline version (D13) | Backlog target | Done when |
|---|---|---|---|---|
| B1 | **Golden fixtures** | 20 reference products | **30** reference products, adding more categories and edge cases (e.g., cheese, sweetened plant milk, diet soda variants, high-protein candy bar) | 30 fixtures with expected ranges set by the author before re-tuning; any rule change bumps `rulesVersion` |
| B2 | **Seed catalog** | ~1,500 products | **3,000–8,000** products across the 12 categories, from FDC bulk + OFF enrichment | Every category has ≥ 100 scored products; category averages recomputed; OFF attribution preserved |
| B3 | **OCR test set** | 10 label photos | **20** photos, including hard cases (glare, curved packaging, small print, partial crops) | Per-field accuracy measured for `claude-sonnet-5-5`; result recorded in architecture.md and used to confirm or revisit D7 |
| B4 | **Full E2E coverage** | 5 core flows | **Every user story in §4** has ≥ 1 Playwright test, including the axe accessibility checks | Traceability table in architecture.md shows no story without an E2E test |
| B5 | **User-submitted missing products** (stretch goal, §3 row S) | Not built: confirmed OCR results are scored ad hoc only | Signed-in users can save a confirmed product to the shared catalog; submissions get a "user-submitted" confidence label and a simple review queue; optional contribution back to Open Food Facts | A submitted product is findable by barcode by other users, clearly labeled as user-submitted |
| B6 | **Full acceptance criteria gaps** | "Demo-ready by deadline" column of §3 | Everything in the "Full acceptance criteria (post-deadline gap)" column of §3 | Every §4 acceptance criterion passes |
| B7 | **Cosmetics and personal care scoring** (Open Beauty Facts, separate rule set) | Not built: food only. Out of MVP scope because cosmetics need a separate rule set (no Nutrition Facts panel, INCI ingredient names, skin-contact and inhalation exposure instead of ingestion, a different regulator: FDA cosmetics / MoCRA instead of food rules) with its own research, dictionary, and golden fixtures, which doesn't fit the 9-day window | Barcode lookup via Open Beauty Facts; a separate `core/` rule set and versioned rules table, never mixed with food scores | Own golden fixtures pass; cosmetics scores are labeled and never compared with or averaged into food scores |

---

## Appendix A: Glossary
- **GTIN/UPC/EAN:** product barcode numbers; UPC-A (12 digits, US) is normalized to GTIN-13.
- **NOVA:** 4-group food processing classification (1 = unprocessed … 4 = ultra-processed).
- **RACC:** Reference Amount Customarily Consumed, the FDA's basis for per-serving claims.
- **E-number:** EU additive code (e.g., E129). US labels use names ("Red 40"); the dictionary maps both.
- **Nutri-Score:** European front-of-pack nutrition score (A–E), the inspiration for §5.4.
