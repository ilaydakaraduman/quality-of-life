# To verify before the additive dictionary is filled

Claims from [`additives-evidence.md`](additives-evidence.md) (ChatGPT deep-research review, saved 2026-12-06) that could not be verified or may be wrong. **None of these may be used in `src/data/additives.json` until checked against a primary source** (SPEC §5.11, D20). Record the primary-source URL and the result for each.

Status: `[ ]` open · `[x]` confirmed as written · `[~]` corrected (note what changed) · `[-]` dropped (couldn't confirm)

## A. Could not be verified

| # | Status | Claim in the report | Where | What to check | Primary source to find | Result / URL |
|---|---|---|---|---|---|---|
| 1 | [~] | EFSA assessment of aspartame and acesulfame-K dated **September 10, 2026**: Ace-K ADI **15 mg/kg bw/day**; aspartame ADI 40 mg/kg "reconfirmed in 2026" | §3 Caution #2, sources; "Important scientific disagreements" | Does the opinion exist, its date, and the exact ADIs | EFSA Journal entry (doi.org/10.2903/j.efsa.…) | Corrected (2026-12-06): the 2026 EFSA opinion is the re-evaluation of the salt aspartame-acesulfame (E 962), doi 10.2903/j.efsa.2026.10259; it keeps the ADIs 40 (E 951) and 15 (E 950) mg/kg bw/day. The "September 10" date was not confirmed. Plain-language summary read: https://www.efsa.europa.eu/en/plain-language-summary/re-evaluation-salt-aspartame-acesulfame-e-962-food-additive |
| 2 | [ ] | **IARC 2025** cohort: "almost 430,000 participants from nine European countries, followed for almost 16 years"; UPF associated with all-cause mortality | §6.1 table | Participant count, countries, follow-up, outcomes | The IARC press release + the journal paper | |
| 3 | [ ] | A **"WHO/FAO joint statement"** on ultra-processed foods and health outcomes, and **"WHO's 2025 announcement"** of a UPF guideline | §6.1, §6.3 | Whether these documents exist as described, titles, dates | WHO IRIS (iris.who.int) / WHO news release | |
| 4 | [~] | FDA "initiated a post-market scientific safety assessment" of **BHT in 2025**; FDA's "more recent" **azodicarbonamide** assessment; propylparaben "considered as part of" FDA assessments | §3 Caution #3, #7; §5 Avoid #6 | Whether FDA announced these reviews, when, and their status | FDA "List of Select Chemicals in the Food Supply Under FDA Review" / FDA announcements | Corrected (2026-12-06): FDA launched the BHT and ADA reassessments in **May 2026** (not 2025), comments closed July 13, 2026: https://www.fda.gov/news-events/press-announcements/fda-finalizes-food-chemical-safety-post-market-assessment-program-launches-reassessment-bht-ada . BHA reassessment Feb 2026. Propylparaben not checked (not in the dictionary) |
| 5 | [ ] | **JECFA 2023** on titanium dioxide: "did not represent a health hazard at assessed dietary exposure levels" | §5 Avoid #2 | Exact JECFA wording and ADI status | JECFA meeting report / WHO technical report series | |

## B. Possibly wrong or incomplete

| # | Status | Claim in the report | Where | What to check | Primary source to find | Result / URL |
|---|---|---|---|---|---|---|
| 6 | [ ] | **CSPI ratings**: sodium nitrite, aspartame, and propylparaben listed under "Caution"; BHT "Caution" | §3 Caution table; §7 | Current CSPI Chemical Cuisine rating for each (believed "Avoid" for nitrite, aspartame, propylparaben). Affects `cspiRating` only, never points | cspi.org Chemical Cuisine entry per additive (page URL) | |
| 7 | [ ] | **BVO** "not authorized since August 2, 2024" | §5 Avoid #8 | Effective date vs **compliance date** (believed to be one year later, August 2, 2025) | FDA final rule (Federal Register, July 2024) + FDA BVO page | |
| 8 | [ ] | **PHOs** grouped with revoked substances; "further regulatory actions completed in December 2023"; final compliance date January 1, 2021 | §5 Avoid #9 | That the 2015 action was a GRAS determination (not a revocation; SPEC D19 uses `no_longer_gras`); the December 2023 action; compliance dates | FDA "Trans Fat" / PHO declaratory order (2015) + Federal Register (Dec 2023) | |
| 9 | [~] | Phosphate additives "**E338–E343, E450–E452**" | §4 Limit #8 | The exact E-number list covered | EFSA 2019 phosphates re-evaluation | Corrected (2026-12-06): EFSA 2019 covers **E 338–341, E 343, E 450–452** (not E 342); group ADI 40 mg P/kg bw/day; not applicable to people with moderate to severe renal impairment. Abstract read: https://pmc.ncbi.nlm.nih.gov/articles/PMC7009158/ |

## C. Sources too vague to use

| # | Status | Issue | What to do | Result |
|---|---|---|---|---|
| 10 | [~] | Citations are domain names only (`cspi.org+1`, `FDA+2`, `EFSA`, `who.int+1`, `IARC+3`), with no URLs, titles, or dates | Find the actual page for every claim used. `sourceReferences` requires a real URL + access date (SPEC §5.11) | Done for every entry in `additives.json` (D39): real URLs with access dates; claims not traceable to a primary source were dropped |

## Likely correct, but still need a primary-source URL in the dictionary

- IARC Group 2B: aspartame (2023) and potassium bromate
- JECFA aspartame ADI 40 mg/kg bw/day (2023)
- FDA sulfite declaration at ≥ 10 ppm
- Titanium dioxide ≤ 1 % by food weight (21 CFR 73.575)
- Potassium bromate listed under 21 CFR 172.730
- Red No. 3 revoked January 2025; food compliance deadline January 15, 2027
- EFSA 2019 phosphate group ADI 40 mg/kg bw/day (as phosphorus)
- WHO: free sugars < 10 % of energy; sodium < 2,000 mg/day

## Design notes from the report (already decided, not claims)

- §8 recommends warnings instead of automatic penalties for caution/avoid. **Decision D18:** caution → warning only (follows the report); avoid → −8 and revoked → −25 (author's choice, departs from the report).
- The report lists sorbitol/maltitol as "limit". **Decision D24:** sugar alcohols are caution tier.

## Provisional calibration entries (D29)

**Resolved 2026-12-06 (D39):** all entries below were checked against primary sources and marked `verified`; see SPEC D39 for the author's tier decisions (caramel color → caution, Blue 1 → safe, nitrite basis → IARC 2A, BHA/BHT → under_review). Kept for history.

`src/data/additives.json` holds provisional, **unverified** entries for the additives found in the 20 golden fixtures, used only for calibration (production scoring ignores them). Before marking any entry `verified`: confirm its tier, check every source URL, and add an `accessed` date.

| Entry | Provisional tier | Basis to verify |
|---|---|---|
| BHA (E320) | avoid | Report §5 Avoid #3; IARC classification; 21 CFR 172.110 |
| Caramel color (E150d) | avoid | Report §5 Avoid #7 (classes III/IV, 4-MEI); IARC classification of 4-MEI; 21 CFR 73.85. US labels don't state the class |
| Sodium nitrite (E250) | avoid | Author decision: IARC Group 1 for processed meat (covers the food, not the additive); report lists it as caution; 21 CFR 172.175 |
| BHT, aspartame | caution | Report §3 Caution (BHT's 2025 FDA review is checklist item 4) |
| Red 40, Yellow 6, Blue 1, sucralose | caution | Not covered by the report; set by analogy (Yellow 5 / Ace-K) |
| Erythritol | caution | D24 |
| HFCS, phosphates | limit | Report §4 Limit (phosphate E-numbers are checklist item 9) |
