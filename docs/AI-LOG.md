# AI Interaction Log

Every AI interaction during development is recorded here (course requirement; format from [SPEC §13.2](SPEC.md)). Each entry has a matching screenshot in [`/screenshots`](../screenshots), with a filename starting with the entry ID. Runtime OCR calls made by the app are **not** logged here (see `docs/architecture.md`).

Items marked **[author: …]** must be completed or verified by the author. Screenshot paths are proposed names; verify that each file exists.

## Entry template

```markdown
### AI-NNNN: YYYY-MM-DD: Short title
- **Tool:**
- **Model:**
- **Phase / story:**
- **Prompt:** <verbatim prompt, or a summary + link to the screenshot>
- **Screenshot(s):** `screenshots/AI-NNNN-<slug>.png`
- **Output summary:** what the AI produced
- **Accepted:** what was kept, and why
- **Rejected / changed:** what was modified or discarded, and why
- **Verification:** how the output was checked (tests run, sources compared, manual review)
- **Lesson (optional):** a prompting insight or failure worth citing in README §4–5
```

---

## Entries

### AI-0001: 2026-12-05: Draft product specification
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 0 / spec
- **Prompt:** Role prompt ("You are a senior software architect"), asking for `docs/SPEC.md` for a food health-score PWA: problem statement, personas, user stories with acceptance criteria, MVP vs later scope, scoring rules draft, data sources, NFRs, and open questions. Hard rule: the score is computed by deterministic code, never by an LLM; AI only reads label photos. The prompt invited a challenge to the suggested stack and asked for clarifying questions before finalizing; no code yet.
  Claude asked 4 clarifying questions (project context, scoring basis, where-to-buy approach, account model). Answers: course final project, solo, all 9 features in simple form; custom Nutri-Score-inspired scoring; retailer search links; optional accounts.
- **Screenshot(s):** `screenshots/AI-0001-spec-prompt.png`, `screenshots/AI-0001-clarifying-answers.png` **[author: verify]**
- **Output summary:** `docs/SPEC.md` v0.1: personas, user stories with Given/When/Then criteria, scoring rules v0.1.0 (start at 100, piecewise-linear nutrient penalties/bonuses, NOVA and additive penalties, beverage caps, profile adjustments), claim rules based on FDA 21 CFR, data sources, NFRs, milestones, 12 open questions. Stack challenges: Postgres instead of SQLite (Vercel has no persistent disk); USDA FoodData Central as primary US data source; plus zxing-wasm, Serwist, Dexie, Auth.js, Zod, fast-check, MSW.
- **Accepted:** Overall structure, personas, stories, scoring approach, USDA FDC as primary source, Postgres recommendation (confirmed in AI-0002). **[author: add reasoning]**
- **Rejected / changed:** OCR model default (Claude Opus 5.5) later changed to Sonnet 5.5 for cost (AI-0002). **[author: add anything else changed]**
- **Verification:** **[author: e.g., read the full spec; spot-checked FDA claim thresholds and OFF/FDC limits]**
- **Lesson:** Asking for clarifying questions *before* the draft produced decisions (scope, accounts, where-to-buy) that shaped the whole spec, instead of a generic document.

### AI-0002: 2026-12-05: Answer open questions, finalize spec v1.0
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 0 / spec
- **Prompt:** Answers to open questions: deadline placeholder "[DATE]"; host on Vercel with Prisma + Postgres on Neon; partial Ingredient Score OK if clearly labeled; use Claude Sonnet 5.5 for OCR and note the trade-off; course artifacts (public repo, README, CLAUDE.md, architecture.md, security.md, screenshots of every prompt, `docs/AI-LOG.md`). Use defaults for the rest and list them as decisions; finalize; don't commit.
- **Screenshot(s):** `screenshots/AI-0002-open-question-answers.png` **[author: verify]**
- **Output summary:** Spec v1.0: decisions log D1–D12, Sonnet 5.5 vs Opus 5.5 trade-off (≈ half the cost; possibly more misreads on hard photos, mitigated by validation + user confirmation + `OCR_MODEL` env var), Ingredient Score labeling rules, new §13 course deliverables with the AI-LOG template, public-repo secret safeguards.
- **Accepted:** **[author]**
- **Rejected / changed:** Claude did not invent milestone dates from the "[DATE]" placeholder; it left them pending and flagged the gap. **[author: anything else]**
- **Verification:** **[author]**
- **Lesson:** The AI flagged unfilled placeholders ("[X] weeks", "[DATE]") instead of guessing values. Worth checking prompts for leftover placeholders before sending.

### AI-0003: 2026-12-05: Deadline, README sections, AI tools per SDLC phase
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 0 / spec
- **Prompt:** Deadline Sunday 2026-12-13, fill in milestone dates; README must contain exactly 6 specified sections (update §13.1); add a section proposing which AI tool/model to use for each SDLC phase (planning, requirements, UI design, implementation, testing, documentation) and why.
- **Screenshot(s):** `screenshots/AI-0003-deadline-readme-tools.png` **[author: verify]**
- **Output summary:** §9 day-by-day plan (12-05 → 12-13, feature freeze Sat 12-12 18:00, daily checkpoint rule); §13.1 README with the 6 sections; new §14 mapping tools to phases (Claude Code + Opus 5.5 for planning/requirements/core code, Sonnet 5.5 for routine code/tests/docs, v0 for UI, GitHub Copilot for inline completions, a non-Anthropic model as cross-model reviewer, `/code-review` and `/security-review`). Claude flagged the 9-day schedule as high risk and proposed D13 (smaller fixture, seed, OCR test, and E2E sets, with no features removed).
- **Accepted:** **[author]**
- **Rejected / changed:** **[author]**
- **Verification:** **[author]**
- **Lesson:** **[author: optional]**

### AI-0004: 2026-12-06: Accept D13, add post-deadline backlog
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 0 / spec
- **Prompt:** Accept D13, but keep the original sizes as a backlog: add a "Post-deadline backlog" section listing 30 golden fixtures, 3–8k seed products, 20 OCR test photos, full E2E coverage, and user-submitted missing products. Don't commit.
- **Screenshot(s):** `screenshots/AI-0004-backlog.png` **[author: verify]**
- **Output summary:** New §15 with backlog items B1–B5 (deadline size vs target vs "done when"); D13 marked as accepted by the user.
- **Accepted:** D13 scope reductions, keeping the original sizes in the backlog. **[author: reasoning]**
- **Rejected / changed:** **[author]**
- **Verification:** **[author]**

### AI-0005: [author: date]: External cross-model review of SPEC.md
- **Tool:** ChatGPT
- **Model:** **[author: exact model/version as shown in ChatGPT]**
- **Phase / story:** Phase 0 / requirements, cross-model reviewer #1 (SPEC §14)
- **Prompt:** **[author: verbatim prompt given to ChatGPT]**
- **Screenshot(s):** `screenshots/AI-0005-chatgpt-review.png` **[author: verify]**
- **Output summary:** Review of SPEC.md identifying gaps in scoring-pipeline consistency, missing-data handling, data contracts, sync design, security, and comparison semantics, plus suggestions judged out of scope. **[author: add anything not listed below]**
- **Accepted** (applied in AI-0006, logged as SPEC D15):
  1. One canonical scoring pipeline (penalties → bonuses → processing/additives → caps → profile → round → clamp); caps and profile adjustments as breakdown lines; lower cap wins; diabetic multipliers on original penalties; +5 limit before clamp.
  2. Missing data is never zero: tri-state allergens, claims, and NOVA; disable B-FVL when the source lacks it.
  3. Flag the total-sugar fallback and lower confidence.
  4. A `NormalizedProduct` contract (required/optional fields, unit, basis, source).
  5. One-time migration on first sign-in instead of sync, de-duplicated by `productId`.
  6. Security: ownership checks, DB unique review constraint, EXIF stripping, no images/health values in logs.
  7. Comparison metric directions.
  8. Split §3 into demo-ready vs full acceptance criteria.
- **Rejected** (SPEC R1–R4), all *out of scope for a 1-week course project*: backup deletion policy; detailed OAuth/session configuration; toxicology rationale for additive tiers (replaced by a "heuristic, not medical risk" disclaimer); Lighthouse measurement conditions.
- **Verification:** Each accepted item was checked against the spec before applying. **[author: confirm/expand]**
- **Lesson:** The independent model caught real defects the primary model introduced in AI-0001. The v0.1 structure clamped *before* applying caps and profile adjustments, which broke the sum invariant, and B-FVL scored "0 if unknown", which treated missing data as zero. Cross-model review earned its place in the process.

### AI-0006: 2026-12-06: Apply accepted review changes, first commit
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 0 / spec
- **Prompt:** Apply only the 8 accepted review changes (listed in AI-0005); log the rejected ones in the decisions table with the reason "out of scope for a 1-week course project"; don't commit. Follow-ups: (a) confirmed two judgment calls Claude flagged; (b) "commit docs/SPEC.md as the first commit with a conventional commit message. Don't push."
- **Screenshot(s):** `screenshots/AI-0006-apply-review.png`, `screenshots/AI-0006-confirm-and-commit.png` **[author: verify]**
- **Output summary:** Rewrote §5.1 as a 7-step canonical pipeline with the sum invariant `score = round(100 + Σ lines)`; added §5.2.1 `NormalizedProduct` TypeScript contract + required/optional table; tri-state unknowns; sugar-fallback flag; confidence high/medium/low separate from data origin; one-time migration (§3, K1); security controls (A3, G1, §8); comparison direction table (H1); §3 three-column split; D15 + R1–R4; backlog B6. Commit `f569e5c` `docs: add product specification for food health score app` (not pushed).
- **Accepted:** All changes. Claude flagged two calls it made beyond the review: (1) "Natural" claims use "Inconsistent (with FDA policy)" since only three verdicts remain; (2) the demo dictionary is reduced to ~50 additives to fit the schedule. The author confirmed both.
- **Rejected / changed:** None. **[author: confirm]**
- **Verification:** Claude grepped the spec for stale terms (e.g., "Contradicted", "Questionable", "sync") after editing. **[author: your own review]**
- **Lesson:** Asking the AI to surface its own judgment calls separately made them easy to approve or reject explicitly.

### AI-0007: 2026-12-06: Create project context files
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 0 / setup
- **Prompt:** Using `docs/SPEC.md` as the single source of truth, create the project context files with no application code: `CLAUDE.md` (under ~150 lines, summary, folder layout, placeholder commands, 6 hard rules), `docs/architecture.md` (Mermaid diagrams, module layout, data flow, data model, integrations, decisions linked to SPEC IDs, testing strategy, empty traceability table), `docs/security.md` (STRIDE-lite + vulnerability reporting), `docs/AI-LOG.md` (template + AI-0001 to AI-0006), `README.md` skeleton with the 6 required headings, `screenshots/.gitkeep`, and a Next.js `.gitignore` including `.env*`. Follow-up: approve two design choices, record them in SPEC, add this entry, commit.
- **Screenshot(s):** `screenshots/AI-0007-context-files.png`, `screenshots/AI-0007-approve-and-commit.png` **[author: verify]**
- **Output summary:** All files created. CLAUDE.md is 77 lines. architecture.md has 4 Mermaid diagrams (context, components, sequence, ER). security.md has 14 threats (T1–T14) and a Phase 5 checklist, and uses GitHub private vulnerability reporting (no personal email). AI-LOG entries were drafted from the conversation, with `[author: …]` placeholders where only the author knows the reasoning or the ChatGPT details.
- **Accepted:** All files. Claude flagged two design choices beyond the spec: (1) personal score computed client-side so anonymous health profiles never reach the server; (2) `User.migratedAt` as the one-time migration marker. The author approved both; recorded as SPEC D16 and D17.
- **Rejected / changed:** None. **[author: confirm]**
- **Verification:** **[author: e.g., read each file; checked that the Mermaid diagrams render on GitHub]**
- **Lesson:** Claude didn't invent the parts of the log it couldn't know (the ChatGPT prompt and model, the author's reasoning); it left them as explicit placeholders.

### AI-0008: 2026-12-06: Scaffold Phase 0
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 0 / setup
- **Prompt:** Scaffold Phase 0 per SPEC and CLAUDE.md, with the existing GitHub repo (no new repo, no push): Next.js App Router + strict TypeScript + Tailwind + ESLint in the repo root without overwriting docs; CLAUDE.md folder layout with an empty pure `core/`; Vitest with one trivial `core/` test; Playwright with a home-page smoke test; Prisma for Postgres (Neon) with the architecture.md data model + `.env.example`; GitHub Actions CI (install, lint, typecheck, unit tests); real commands in CLAUDE.md. Show the plan first, run checks locally, add this entry, commit.
- **Screenshot(s):** `screenshots/AI-0008-scaffold-phase0.png` **[author: verify]**
- **Output summary:** Next.js 16.5 / React 19.3 / Tailwind 4.3 / ESLint 10 scaffold (generated in a scratch folder, then copied in so existing docs stayed untouched); folder layout with `.gitkeep`s; `src/core/scoring/version.ts` (`RULES_VERSION = "0.1.0"`) + test; ESLint rules making `core/` pure (blocks app/server/client/generated imports, Next/React, Prisma, AI SDKs, network libs, Node I/O, `fetch`, `process`, `Math.random`, `Date.now`, `new Date()`); Vitest 5 with a 95 % branch coverage gate on `core/`; Playwright 1.65 smoke test on desktop + Pixel 7 viewports; Prisma 7.10.1 schema (User with `migratedAt`, Profile, Category, Product, ScanHistory, Favorite, Review with `@@unique([userId, productId])`); `.env.example`; CI workflow; `.nvmrc` (Node 24); CLAUDE.md commands; security.md known-exception entry.
- **Local results:** lint ✅, typecheck ✅, unit tests 1/1 ✅ (core coverage 100 %), Playwright smoke 2/2 ✅, `next build` ✅. CI simulated locally (`npm ci` without `.env`, then lint/typecheck/tests) ✅.
- **Issues found and handled during the step:**
  - Install conflict: Vitest 5 needs `@types/node` ≥ 22; bumped to ^24 to match Node 24.
  - npm 11 blocks dependency install scripts; approved only `prisma` and `@prisma/engines` (pinned) in `package.json` → `allowScripts`.
  - `prisma init` downloaded third-party "agent skills" into `.agents/`, `.claude/skills/`, `.windsurf/`, plus `skills-lock.json` (unrequested; one promoted Prisma's own hosting, conflicting with D2). Claude removed them.
  - `npm audit`: 3 high (ReDoS in `effect`, a dev-only Prisma CLI dependency). The fix would downgrade Prisma; documented as an accepted exception in security.md §4.
  - Claude's first version of the ESLint folder rule was buggy: it also matched `@prisma/client`, then had a JS string-escape mistake (`\.` = any character) so `ab/app/thing` was wrongly blocked. Both were caught by deliberately bad probe files and fixed (`[.]`).
- **Accepted:** **[author]**
- **Rejected / changed:** **[author]**
- **Verification:** Commands above run locally by Claude; lint rules verified with probe files (9/9 violations caught, allowed imports pass). **[author: your own review, e.g., ran `npm run dev` and opened the page]**
- **Lesson:** Generators and CLIs now write AI-agent files (Next.js `AGENTS.md`, Prisma skills). Review what a scaffold adds before committing, since those files steer future AI sessions. Testing a lint rule with deliberately bad code caught two bugs that a passing `npm run lint` would have hidden.

### AI-0009: 2026-12-06: Add .gitattributes, set remote, push, check CI
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 0 / setup
- **Prompt:** "Yes, add .gitattributes with "* text=auto eol=lf" and commit it. Then add the remote https://github.com/ilaydakaraduman/quality-of-life.git as origin and push main. After pushing, check the GitHub Actions CI run with gh (if gh is available) and report whether it passed. If it fails, show me the error before fixing anything."
- **Screenshot(s):** `screenshots/AI-0009-push-and-ci.png` **[author: verify]**
- **Output summary:**
  - Added `.gitattributes` (`* text=auto eol=lf`) and ran `git add --renormalize .`; no other files changed (the index already stored LF). Commit `56b5167`.
  - Added `origin` and pushed `main` (first push; `main` now tracks `origin/main`).
  - `gh` was **not installed** (not on the Bash PATH, and no Windows install found). Since the repo is public, Claude read the CI status from the **public GitHub REST API** without authentication (`/repos/.../actions/runs` and `/runs/{id}/jobs`), using a background polling loop until the run completed.
  - Result: CI run 47676011581 **passed**. Every step succeeded: checkout, setup-node, `npm ci` (incl. `prisma generate`), lint, typecheck, unit tests with the `core/` coverage gate.
- **Accepted:** **[author]**
- **Rejected / changed:** **[author]**
- **Verification:** Job and step conclusions read from the GitHub API; run visible at https://github.com/ilaydakaraduman/quality-of-life/actions/runs/47676011581. **[author: optionally confirm in the Actions tab]**
- **Lesson:** When the requested tool (`gh`) was missing, the AI found a fallback that worked without credentials (the public API) instead of stopping or asking for a token. The fallback only works because the repo is public; a private repo would need `gh auth login` or a token.

### AI-0010: 2026-12-06: First Prisma migration against Neon
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 0 / setup
- **Prompt:** "I created .env with a Neon DATABASE_URL. Do not print or log its value. Run the first Prisma migration (name it "init") against it, confirm the tables exist, and make sure .env is gitignored and not staged. Add the AI-0010 entry, then commit and push."
- **Screenshot(s):** `screenshots/AI-0010-init-migration.png` **[author: verify]**
- **Output summary:**
  - Verified before running: `.env` is matched by `.gitignore` (`.env*`), not tracked, not staged, and contains `DATABASE_URL`. The value was never displayed.
  - Ran `prisma migrate dev --name init` → migration `20261206172906_init` created and applied. Prisma prints the database name/host in its output, so all Prisma output went through a redaction filter.
  - Confirmed: `prisma migrate status` reports "Database schema is up to date"; introspecting the live database (`prisma db pull --print`, read-only) shows all 7 tables (User, Profile, Category, Product, ScanHistory, Favorite, Review), including `User.migratedAt` and the unique (`userId`, `productId`) index on Review.
  - Scanned the migration files for connection details before committing (none found).
- **Accepted:** **[author]**
- **Rejected / changed:** **[author]**
- **Verification:** Migration status + live-database introspection as above. **[author: optionally check the tables in the Neon console]**
- **Lesson:** Asking explicitly for a secret never to be printed led to concrete safeguards (redacted CLI output, checking `.gitignore` before acting, scanning generated files). Without that instruction, Prisma's normal output would have shown the database host in the transcript.

### AI-0011: 2026-12-06: First Vercel deploy, Phase 0 complete
- **Tool:** Claude Code (CLI) for the README/log update; the deploy itself was done by the author in the Vercel dashboard
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 0 / setup (exit criterion: app deployed, CI passing)
- **Prompt:** "Vercel deployed successfully at https://quality-of-life.vercel.app with DATABASE_URL set in Vercel env vars (I skipped Vercel's Prisma Postgres integration and its agent onboarding prompt, since we use Neon). Add the live demo link to README section 1, add an AI-0011 entry for the deploy, then commit and push. Phase 0 is complete."
- **Screenshot(s):** `screenshots/AI-0011-vercel-deploy.png` **[author: verify]**
- **Output summary:**
  - Author: connected the GitHub repo to Vercel, set `DATABASE_URL` in Vercel environment variables (server-only, not committed), and deployed.
  - Author **declined** Vercel's Prisma Postgres integration and its AI agent onboarding prompt: the project uses Neon (SPEC D2), and the integration would have added a second database plus more agent-instruction files.
  - Claude: confirmed the live URL returns HTTP 200 with the `LabelWise` title and heading; added the live demo link to README §1.
  - Phase 0 exit criteria met: empty app deployed, CI passing (runs 47676011581, 47679443503), init migration applied (AI-0010).
- **Accepted:** **[author]**
- **Rejected / changed:** Vercel's Prisma Postgres integration and agent onboarding, which conflict with D2 (Neon). **[author: add reasoning if more]**
- **Verification:** `curl` against the live URL (HTTP 200, title "LabelWise"). **[author: opened the site on a phone?]**
- **Lesson:** A second platform tried to steer the stack through an "AI onboarding" flow (after Prisma's agent skills in AI-0008). Having decisions written down in SPEC (D2) made it easy to say no.

### AI-0012: 2026-12-06: Suggest 20 golden reference products
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 1 / golden fixtures (SPEC §5.10)
- **Prompt:** "Yes, suggest 20 golden reference products spread across the 12 categories, mixing clearly healthy, clearly unhealthy, and tricky cases (e.g. diet soda, "healthy" granola, olive oil, protein bars). For each: name, category, and why it's a useful test case. Do NOT suggest score ranges; I will set them. Present it as a table."
- **Screenshot(s):** `screenshots/AI-0012-golden-products.png` **[author: verify]**
- **Output summary:** Table of 20 generic products (pick one real UPC each) covering all 12 seed categories plus olive oil (category null), with the scoring rules each one exercises. No score ranges were suggested. Claude also surfaced **4 spec gaps** found while choosing products: (1) does sparkling water count as plain water; (2) does natural juice sugar trigger the 60 cap; (3) does the protein exception cover all plant milks; (4) are sugar alcohols sweeteners. Tips: store label snapshots in fixtures (no live API data in tests); include one product with added sugars unknown to cover the fallback.
- **Accepted:** **[author: which products were kept or swapped]**
- **Rejected / changed:** **[author]**
- **Verification:** **[author: your score ranges, set before any scoring code]**
- **Lesson:** Choosing concrete test products exposed four ambiguities in rules that looked complete on paper. Fixture design doubles as spec review.

### AI-0013: 2026-12-06: Additive research review and scoring decisions
- **Tools / models:** ChatGPT deep research (**[author: exact model/mode]**) produced the evidence review; Claude Code + Claude Opus 5.5 analyzed it and applied the decisions.
- **Phase / story:** Phase 1 / scoring rules (SPEC §5.5, §5.11), cross-model research
- **Prompt(s):**
  1. To ChatGPT: **[author: verbatim deep-research prompt]**
  2. To Claude: "Use [docs/research/additives-evidence.md] to update SPEC §5 and the additive dictionary design" with the author's tier/penalty preferences, the dictionary field list, and "list any claims in the research that look unverifiable or possibly wrong… show me the proposed penalty numbers before editing."
  3. To Claude: save the report verbatim to `docs/research/additives-evidence.md` (the file did not exist on the first attempt).
  4. To Claude: the decisions below; bump rulesVersion; checklist; AI-0012/AI-0013; don't commit.
- **Screenshot(s):** `screenshots/AI-0013-chatgpt-research.png`, `screenshots/AI-0013-claude-analysis.png`, `screenshots/AI-0013-decisions.png` **[author: verify]**
- **Output summary:**
  - Claude couldn't find the research file at first, said so, and proposed penalty numbers based only on the author's tier scheme without editing anything.
  - After reading the report, Claude flagged that its §8 **recommends against automatic penalties** for caution/avoid, which conflicts with the author's "score driven by harmful ingredients" preference. It offered options A (penalize all), B (middle ground), and C (report as written).
  - Claude listed **10 claims to verify**: unverifiable dates/studies (EFSA Sept 2026 opinion, IARC 2025 cohort figures, WHO/FAO statement, FDA 2025 reviews, JECFA 2023 wording), possibly wrong items (CSPI ratings for nitrite/aspartame/propylparaben/BHT, BVO compliance date, PHOs labeled "revoked" vs "no longer GRAS", phosphate E-numbers), and vague citations (domain names only).
  - Applied to SPEC (rules **v0.2.0**): additive tiers + `P-ADDITIVE` / `P-ADDITIVE-CAP` / `P-REVOKED` lines, `N-TRANS` skip for PHOs, beverage rule clarifications, new §5.11 dictionary model with separate `cspiRating`, J1 update, output contract additions, new tests, decisions D18–D25 (D9 superseded). Also `RULES_VERSION` 0.2.0 in code + test, CLAUDE.md, architecture.md, and `docs/research/verification-checklist.md`.
- **Decisions (author):** Option B: caution 0 + warning, avoid −8 + evidence-level warning, revoked/no-longer-GRAS −25 outside the −30 cap; PHOs = avoid + `no_longer_gras`, scored via `P-REVOKED` with `N-TRANS` skipped; sparkling water = plain water; 100 % juice → 60 cap (WHO free sugars); plant-milk protein exception dairy/soy only; sugar alcohols caution tier, `N-SWEETENER` beverage-only.
- **Accepted:** **[author]**
- **Rejected / changed:** Departed from the report's §8 by keeping penalties for avoid/revoked; departed from its "limit" tier for sugar alcohols. **[author: reasoning]**
- **Verification:** The 10 claims are **not yet verified**; tracked in `docs/research/verification-checklist.md`. No dictionary entries may use them until checked. **[author]**
- **Lesson:** The deep-research report was well structured but mixed confirmed facts with unverifiable dates and possibly wrong secondary ratings, and its citations were domain names only. Cross-checking with a second model caught these, but only primary sources can settle them. The report's own recommendation also conflicted with the author's preference, which had to be decided explicitly rather than silently merged.

### AI-0014: 2026-12-06: Pick real products for the 20 golden fixtures
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 1 / golden fixtures (SPEC §5.10)
- **Prompt(s):**
  1. The author's 20 expected score ranges with a one-line rationale each: "Store my rationale with each fixture. For each product, pick one real US product with a UPC from Open Food Facts that matches the description and show me name + UPC + key label data for approval. Don't write scoring code yet."
  2. "All 20 picks approved. Apply your label corrections… add the per-100 g label snapshots, mark all fixtures approved, add the AI-0014 entry…, then commit and push. Still no scoring code."
- **Screenshot(s):** `screenshots/AI-0014-fixture-picks.png`, `screenshots/AI-0014-approval.png` **[author: verify]**
- **Output summary:** Claude queried Open Food Facts with throwaway scripts (generic User-Agent, no personal data, paced for rate limits). It showed a table of 20 US products with UPC, per-100 g nutrients and notable ingredients. It saved `tests/fixtures/golden/golden-products.json` with the author's ranges and rationales verbatim, then (after approval) per-100 g/ml label snapshots, category, product type, and notes.
  - **Open Food Facts reliability:** the legacy search endpoint returned **HTTP 503 (Service Temporarily Unavailable)** for many queries, even with 7 → 25 s pauses. Claude switched to the newer search service (`search.openfoodfacts.org`, which ignored the US filter) plus direct product lookups by UPC.
  - **Data errors caught in Open Food Facts records:**
    - Fage Total 0% listed 2.6 g added sugar (label: 0 g; the sugar is lactose).
    - Wonder listed added sugar (11.9) greater than total sugar (8.77), which is impossible.
    - Polar Seltzer and Tropicana OJ had sugar, sodium, fiber (and added sugar for OJ) missing, not zero.
    - Unit errors in rejected candidates: Kroger seltzer sodium "15 g/100 g" and Oatly sodium "41.7 g/100 g" (mg values in a g field).
    - Coca-Cola's ingredient text is missing commas.
    - DiGiorno sodium looked low for the rationale; the author kept the Open Food Facts values.
  - Initial weak candidates were replaced: Fage (no sugar/ingredient data), Wegmans seltzer (no data), and Planet Oat vanilla (no ingredients, little sugar).
- **Decisions (author):** all 20 picks approved; corrections applied for Fage, Wonder, Polar, Tropicana (marked `source: "manual"` with the old value recorded); DiGiorno kept as-is; Silk's added sugar left unknown on purpose, with an explicit expectation that `C-BEV-SWEET` still triggers from "cane sugar" in the ingredient list. That expectation was written into SPEC as clarification D26 (no rules change).
- **Accepted:** **[author]**
- **Rejected / changed:** **[author]**
- **Verification:** Every label correction is from the author's check of the package label. **[author: confirm you checked labels]**
- **Lesson:** Open, crowd-sourced data needs a human check before it becomes test truth: 4 of 20 chosen records had wrong or missing label values, and two rejected candidates had unit errors. Unknown values had to stay unknown unless the label showed otherwise.

### AI-0015: 2026-12-06: Phase 1 scoring engine (test-first) and rules calibration v0.3.0
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 1 / scoring core (SPEC §5.1–§5.11), golden fixtures (§5.10)
- **Prompt(s):**
  1. "Bump rulesVersion to 0.2.1 for D26 and commit. Then build the Phase 1 scoring engine in core/ from SPEC §5, test-first… Never change a fixture range or my rationale to make a test pass. If a product falls outside my range, stop and show me the breakdown…"
  2. "My ranges stay. The rules are too lenient, so make v0.3.0 with these changes: [6 rule changes]… If some fixtures still miss, propose the smallest further tweak instead of applying it…"
  3. "Apply A, B, C, D and the refined-grain rule (-8). Sodium nitrite moves to provisional avoid… Revise my G10 Wonder range to 45-65…"
  4. "Apply option a… Revise my G02 Froot Loops range to 10-30… update the unit tests…, update SPEC (v0.3.0, D28, D29), add AI-0015, and commit locally without pushing."
- **Screenshot(s):** `screenshots/AI-0015-golden-fail.png`, `screenshots/AI-0015-calibration-v030.png`, `screenshots/AI-0015-final-table.png` **[author: verify]**
- **Output summary:**
  - **Test-first:** Claude wrote the golden test (loads `golden-products.json`, asserts each score is in range, plus the G18 `C-BEV-SWEET` expectation) against a stub; all 20 failed (`not implemented`).
  - **Engine** in `src/core/`: `NormalizedProduct` Zod contract, ingredient parser and term matcher, curated term lists (`src/data/ingredient-terms.json`), additive dictionary schema + matcher, versioned rules table, and the canonical pipeline (nutrients → bonuses → NOVA/refined grain/additives → caps → round → clamp) with the sum invariant. 167 tests (unit per rule, fast-check properties, golden), core branch coverage 98.1 %. Pure: no network, clock or randomness (ESLint-enforced).
  - **Calibration round 1 (v0.2.1):** 5/20 in range; every miss was too high (by 5–42 points). Claude checked Lay's by hand against the SPEC tables to show the gap came from the draft thresholds, not from code bugs, and stopped as instructed.
  - **Round 2 (author's v0.3.0 changes):** 11/20. Claude simulated candidate tweaks against all fixtures with a throwaway script (rules injected, engine unchanged) and proposed only tweaks that fixed one fixture without breaking others (A–D), explained why the remaining misses needed a new rule or tier decisions, and flagged two ranges as possibly unreasonable (G10 Wonder vs G09 whole wheat labels almost identical; G13 Diet Coke range below the author's own sweetener cap).
  - **Round 3:** 19/20 (Froot Loops: blend judged whole-grain, dyes at caution). Options a–d proposed, none applied.
  - **Final:** 20/20 after option a and the author's G02 revision.
  - Provisional additive tiers for the fixtures' additives were added to `additives.json` as `verification: "unverified"`; production scoring ignores them (D29). SPEC updated (v0.3.0, D28, D29), verification checklist extended.
- **Decisions (author):** v0.3.0 rule changes; tweaks A–D; refined-grain rule −8 (blends refined if any grain is refined); sodium nitrite provisional avoid (IARC Group 1 for processed meat); BHT and dyes stay caution, consistent with the research; ranges revised after calibration: **G10 Wonder 35–55 → 45–65** and **G02 Froot Loops 5–25 → 10–30**, both recorded in the fixture file (`rangeRevisions`) with old values, date and reason. All other ranges unchanged.
- **Accepted:** **[author]**
- **Rejected / changed:** BHT → avoid and dyes → avoid were proposed as options and rejected (inconsistent with the research). **[author]**
- **Verification:** Golden table re-run after each round; Lay's checked by hand; full suite, lint and typecheck green before commit. Additive tiers remain unverified. **[author]**
- **Lesson:** The draft thresholds from the spec were far too lenient for the author's expectations, and the fixtures exposed it immediately. Two ranges were revised, but only after the breakdown showed why: the labels could not support them (G10), or they assumed points the author chose not to give (G02). Keeping range changes explicit and recorded keeps the fixtures from silently bending to the code.

### AI-0016: 2026-12-06: Rules v0.3.1 (zero-sugar drinks, refined grain)
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 1 / scoring rules calibration (SPEC §5.4.3, §5.5, D30)
- **Prompt(s):**
  1. "I want to revise Diet Coke… Proposal (rules v0.3.1): N-SWEETENER -10 -> -15 and the sweetener-drink cap 45 -> 35. Aspartame stays caution… Revise my G13 range to 20-40… Also: white bread feels too generous at 58. Raise the refined-grain penalty from -8 to -12… Revise my G10 Wonder range to 40-55… If Oreo drops below 5, revise G07 to 1-20… Re-run all 20 fixtures and show me the table before committing; if anything else moves out of range, stop and show me."
  2. "Approved, including the sweetener cap side effect. Do the SPEC v0.3.1 update, D30, architecture.md and AI-0016 in one commit, then push both commits and check CI."
- **Screenshot(s):** `screenshots/AI-0016-v031-table.png` **[author: verify]**
- **Output summary:** Claude applied the three rule changes, bumped `RULES_VERSION` to 0.3.1 and the fixtures' `rulesVersion`, recorded the G13 and G10 range revisions, re-ran all 20 fixtures, and showed the before/after table. Oreo fell to 1 (raw total 0.6), so the author's pre-authorized G07 revision (1–20) was applied and recorded; no other fixture left its range. Claude flagged a side effect for approval: the sweetener cap (35) is now below the sugary-drink cap (40), so a drink with both is capped at 35. Unit tests were updated to the new values (167 passing, core branch coverage 98.1 %). After approval: SPEC v0.3.1 and D30, architecture.md, this entry.
- **Decisions (author):** v0.3.1 rule changes; side effect accepted; aspartame stays caution; range revisions G13 25–45 → 20–40, G10 45–65 → 40–55, G07 5–20 → 1–20, each recorded in the fixture file with old values, date and reason.
- **Accepted:** **[author]**
- **Rejected / changed:** **[author]**
- **Verification:** Golden table re-run before committing; full suite, lint and typecheck green; CI checked after push. **[author]**
- **Lesson:** Ranges are the author's judgment and can change, but each change is now tied to a rules version and a written reason, so the fixtures still act as an independent check rather than drifting with the code. Several fixtures now sit exactly on a range edge (Oreo 1, Coca-Cola 1, Lay's 40, OJ 40), which makes the next rule change likely to need another calibration pass.

### AI-0017: 2026-12-06: Scoring principle, Browse by category (D31), cosmetics backlog (D32)
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 0–1 / spec maintenance (SPEC §3, §4 E2, §5.1, §9, §11, §15)
- **Prompt(s):**
  1. "Add this as a scoring principle to CLAUDE.md and SPEC §5: "Ingredient chemistry matters as much as nutrients…" Commit and push."
  2. "Add "Cosmetics and personal care scoring (Open Beauty Facts, separate rule set)" to the post-deadline backlog in SPEC §15 with a short note on why it's out of MVP scope. Commit with the next change."
  3. "Add a new MVP feature to SPEC: "Browse by category"… Add a user story with acceptance criteria, put it in the demo-ready column, and place it in the schedule where it fits… Record both as decisions, then commit and push."
- **Screenshot(s):** `screenshots/AI-0017-spec-updates.png` **[author: verify]**
- **Output summary:**
  - **Scoring principle:** added verbatim to CLAUDE.md and SPEC §5.1 (commit `b973bde`), with one clarifying sentence: "evaluated" means matched, reported, and given a warning or points, so caution-tier warnings stay consistent with the tier rules. Claude pointed out that the engine didn't follow it yet (unknown additives were silently skipped); see AI-0018.
  - **Browse by category (D31):** feature 10 in the §3 scope table (demo-ready), story E2 with acceptance criteria (12 categories with count and average using E1's 20-product rule; products sorted by general score, ties by name; minimum-score and no-avoid-additive filters in the URL; unscorable products left out and counted; empty state; rules version shown), Phase 3 next to categories + alternatives (reuses D5 category data), seed import in Phase 2 stores score data, D10 cut order item 5, architecture traceability row (commit `fb1b752`).
  - **Cosmetics (D32):** backlog B7, out of MVP scope because cosmetics need a separate rule set (INCI names, skin/inhalation exposure, FDA cosmetics rules), research and fixtures; never mixed with food scores.
  - Claude flagged two consequences: the avoid-additive filter removes nothing until dictionary entries are verified (D29), and the `Product` schema needs score fields in Phase 2.
- **Accepted:** **[author]**
- **Rejected / changed:** **[author]**
- **Verification:** Docs-only changes; diffs reviewed. **[author]**
- **Lesson:** Adding a feature late is cheaper when it reuses existing data (D5 categories, E1 averages) and gets a place in the cut order at the same time.

### AI-0018: 2026-12-06: Unreviewed additives flagged (rules v0.3.2, D33)
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 1 / scoring core (SPEC §5.1 principle, §5.5, §5.9)
- **Prompt(s):** "Yes, also add the unreviewed-additive change. Then add one AI-LOG entry covering the scoring principle, Browse by category (D31) and the cosmetics backlog (D32). Commit and push, and confirm CI passed for the v0.3.1 commit and this one."
- **Screenshot(s):** `screenshots/AI-0018-unreviewed-additives.png` **[author: verify]**
- **Output summary:** New `findUnreviewedAdditives` in `core/ingredients/unreviewed.ts` (curated `additiveLike` term list, sweetener lists, E-number pattern), a 0-point `P-ADDITIVE-UNREVIEWED` note line and an `unreviewedAdditives` result field. Additives covered by the dictionary in use are scored, not flagged. 13 new unit tests (180 total, core branch coverage 98.2 %). All 20 golden scores unchanged; Claude listed what gets flagged per fixture in production and calibration. Rules version bumped to 0.3.2 because the breakdown output changed. SPEC §5.5 / §5.9 / D33 and architecture.md updated.
- **Errors fixed:** the edit script's exact-match check failed on the fixture file (the version string also appears inside `rangeRevisions`), fixed by updating only the top-level `rulesVersion`; one new test caught that terms within one ingredient name weren't reported in text order, fixed in the code.
- **Accepted:** **[author]**
- **Rejected / changed:** **[author]**
- **Verification:** Full suite, lint and typecheck green; golden scores compared before and after; CI checked after push. **[author]**
- **Lesson:** A principle in the spec isn't real until the engine enforces it; a 0-point note made the gap visible without changing any score.

### AI-0019: 2026-12-06: Big 9 allergen detection (Phase 1, part 1 of 3)
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 1 / C3 hard warnings, SPEC §5.6, §5.9 (D34)
- **Prompt(s):** "Next: finish Phase 1 in core/ from SPEC §5, test-first, in three parts. Show me each part's results before starting the next: 1. Allergen detection: the 9 major US allergens from ingredients and "may contain" statements. Unknown must stay unknown, never "safe". … If a rule in the SPEC is ambiguous, ask me instead of guessing. Keep core/ pure. Add AI-LOG entries and commit each part locally; push only after I review."
- **Screenshot(s):** `screenshots/AI-0019-allergens.png` **[author: verify]**
- **Output summary:** Claude asked three questions the SPEC didn't settle (highly refined soybean/peanut oil, coconut, "may contain" phrases in the ingredient text) and applied the author's answers. Tests were written first from C1/C3/§5.6/§5.9 and the decisions (232 tests, including one per curated synonym and false friends such as peanut butter, cocoa butter, almondmilk, eggplant, buckwheat), shown failing against a stub, then `detectAllergens` was implemented in `core/ingredients/allergens.ts` with curated data in `src/data/allergens.json` and a statement extractor (`statements.ts`). `ScoreResult.allergens` lists all nine, also when there is no Health Score. The parser now stops at cross-contact statements, so "May contain peanuts" isn't read as an ingredient (rules v0.3.3; no golden score changed). Results on the 20 golden products agree with the Open Food Facts allergen tags for every Big 9 allergen, except soy from refined oil, which is amber by decision. 418 tests total, core branch coverage 98.5 %.
- **Decisions (author):** refined soybean/peanut oil → not detected + may contain with an amber note; coconut → amber note only (not a tree nut); "may contain" read from both the structured statement and the ingredient text.
- **Errors fixed:** the shell collapsed doubled backslashes in two regex lines written through a heredoc (TypeScript syntax errors), rewritten with the Edit tool; Zod 4 `z.record` with enum keys requires every key, so `refinedOilBases` uses `z.partialRecord`.
- **Accepted:** **[author]**
- **Rejected / changed:** **[author]**
- **Verification:** Full suite, lint and typecheck green; golden products' allergens compared with Open Food Facts tags. **[author]**
- **Lesson:** "Unknown is never safe" needed an explicit rule for empty or unreadable lists, and the parser had to learn where the ingredient list ends, or a "may contain" warning would have become a detected allergen.

### AI-0020: 2026-12-06: Packaging claim checker (Phase 1, part 2 of 3)
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 1 / D1 claim checker, SPEC §5.7, §5.9 (D35)
- **Prompt(s):**
  1. "Part 1 approved, push it. Keep cant_verify. For Part 2 claims: I don't have the packages, so propose the printed claims for each of the 20 fixtures from Open Food Facts label data and front-of-pack info, with the source for each, for my approval… Mark ones you can't source as uncertain. Don't write the claim checker until I approve the list."
  2. "Claim list approved with these edits: keep Tropicana's "100% juice" and "no added sugar" claims, sourced from the Kroger product page… Drop the unsourced Silk "dairy-free" claim. Keep granola "organic" marked uncertain. Approve all your proposed rules as D35… Add the claims to the fixtures with sources and my approval, then write Part 2 test-first. Show me the verdict table, commit locally, don't push."
- **Screenshot(s):** `screenshots/AI-0020-claim-list.png`, `screenshots/AI-0020-verdicts.png` **[author: verify]**
- **Output summary:** Claude fetched Open Food Facts label tags and front-of-pack photos for the 20 fixtures (generic User-Agent, 1–2 s pacing), read the printed claims from the photos, and proposed a claim list with source and certainty for each, flagging what it couldn't source (Tropicana, Silk "dairy-free", granola "organic") and a mismatch with the author's list (Quest says 21 g protein, not 20 g). It also listed the claims with no SPEC rule and proposed rules for them. After approval: 44 claims added to the fixtures (`packagingClaims`, approved by the author, with source URLs and certainty); tests written first from §5.7 and D35 (95 tests, shown failing against a stub), then `checkClaims` in `core/claims/check.ts` with curated term lists in `src/data/claim-terms.json`. `ScoreResult.claims` added; claims never change the score (rules v0.3.4). Golden test checks the author's saltines expectation and that every approved claim gets a verdict. 535 tests total, core branch coverage 98.8 %.
- **Notable results:** Froot Loops "Good source of fiber" is inconsistent with the fixture's label data (2 g fiber per 39 g serving). The author kept this verdict; it depends on the serving size in the Open Food Facts source data (39 g), and the real box may use a different serving; Froot Loops and saltines "whole grain" are inconsistent with the heuristic; organic, natural, gluten-free, relative and net-carb claims are can't verify by rule.
- **Flagged:** SPEC fiber thresholds (2.5 g / 5 g) used the old 25 g fiber DV; the author then switched to FDA's current 28 g DV (2.8 g / 5.6 g) as D36, which changed no golden verdict.
- **Decisions (author):** claim list edits (Tropicana sourced from the Kroger page of a different size/UPC and the brand page; Silk "dairy-free" dropped; granola "organic" uncertain); D35 rules; amount statements checked with FDA rounding; Fage "0 % milkfat" as fat-free; Smucker's "8 g protein" as good source of protein; keep `cant_verify`.
- **Accepted:** **[author]**
- **Rejected / changed:** **[author]**
- **Verification:** Full suite, lint and typecheck green; verdict table reviewed by the author. Tropicana sources were supplied by the author and not fetched by Claude. **[author]**
- **Lesson:** The fixtures had no claim data at all; reading front-of-pack photos gave sourced claims, and the real labels exposed one claim (Froot Loops fiber) that the recorded nutrition data doesn't support.

### AI-0021: 2026-12-06: Personal score and profile warnings (Phase 1, part 3 of 3)
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 1 / C1–C3, SPEC §5.1 step 5, §5.6, §5.9 (D37)
- **Prompt(s):** "Approved. Froot Loops fiber: keep the verdict based on the recorded data… Update the fiber thresholds to FDA's current 28 g Daily Value… Lock all the verdicts above in as fixture expectations. Commit, push, check CI, then go on to Part 3 (personal score), test-first. Ask me before guessing any profile rule."
- **Screenshot(s):** `screenshots/AI-0021-profile-questions.png`, `screenshots/AI-0021-personal-table.png` **[author: verify]**
- **Output summary:** Before writing tests, Claude asked seven questions the SPEC left open (no Health Score, unknown ingredient list, gluten-free oats, honey, vegetarian violations, net carbs without fiber, drinks) and recorded the answers as D37. Tests were written first from §5.1 step 5, §5.6, C1–C3 and D37 (184 tests incl. one per curated diet term and a fast-check property: personal = round(100 + Σ lines), 1..100, ≤ general + 5), shown failing against stubs, then implemented: `core/ingredients/diet.ts` (vegan, vegetarian, gluten-free; data in `src/data/diet-terms.json`) and `core/scoring/personal.ts` (step 5 lines, PR-LIMIT, CLAMP, warnings, verdict). `score(product, { profile })` returns `personal` only for a non-empty profile; the general score is unchanged. Profile factors live in the versioned rules table (rules v0.4.0). 746 tests total, core branch coverage 98.9 %. A table of personal results for the 20 golden products was shown for review.
- **Decisions (author):** the seven D37 answers above.
- **Errors fixed:** a property test passed the generator instead of the generated value (type error caught by `tsc`); unreachable branches simplified and the remaining ones covered by tests.
- **Accepted:** **[author]**
- **Rejected / changed:** **[author]**
- **Verification:** Full suite, lint and typecheck green; personal results on the golden products reviewed by the author. **[author]**
- **Lesson:** The SPEC's profile table looked complete but left seven real decisions open; asking first kept every rule traceable to the author instead of to the implementation.

### AI-0022: 2026-12-06: Diabetic drinks use total sugars (rules v0.4.1, D38)
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 1 / C2 personal score, SPEC §5.6 (D38)
- **Prompt(s):** "Push. Points 2, 3 and 4 are fine as they are. Point 1 needs a rule change: for the diabetic profile, beverages use total sugars (not just added sugars) for the diabetic sugar line, because juice sugar raises blood glucose like added sugar. Record it as a decision, bump the rules version, test-first, never change my fixture ranges for the general score. Show me the new diabetic column for the drinks, commit, push, check CI. Then do the docs/SCORING.md generator."
- **Screenshot(s):** `screenshots/AI-0022-diabetic-drinks.png` **[author: verify]**
- **Output summary:** Claude asked which of two formulas was meant (0.5 × penalty on total sugars vs. the full penalty on total sugars) and what to do when total sugars are unknown; the author chose 0.5 × penalty on total sugars with an added-sugar fallback. Five tests were written first (two failed as expected), then `PR-SUGAR` for drinks was changed and a flag added to the rules table (rules v0.4.1). General scores and fixture ranges unchanged; Tropicana's diabetic score went from 40 to 12, the other drinks were unchanged. 751 tests, core branch coverage 98.9 %.
- **Decisions (author):** D38 and the two clarifications above.
- **Accepted:** **[author]**
- **Rejected / changed:** **[author]**
- **Verification:** Full suite, lint and typecheck green; diabetic column for the golden drinks reviewed; CI checked after push. **[author]**
- **Lesson:** "Use total sugars" had two plausible formulas a factor of three apart for orange juice; one question settled it before any code.

### AI-0023: 2026-12-06: Generated docs/SCORING.md (Phase 1)
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 1 deliverable "generated `docs/SCORING.md`" (SPEC §5, §9, §13; CLAUDE.md hard rule 3)
- **Prompt(s):** "… Then do the docs/SCORING.md generator."
- **Screenshot(s):** `screenshots/AI-0023-scoring-doc.png` **[author: verify]**
- **Output summary:** A pure renderer `core/scoring/scoring-doc.ts` turns the rules table, the claim thresholds and the additive dictionary into Markdown (pipeline, every N/B/P/CAP/PR rule with its anchor values, bands, claim thresholds with CFR sources, dictionary with tier, US status and verification, and the additive disclaimer). `npm run docs:scoring` writes `docs/SCORING.md` through a Vitest file snapshot (`tests/docs/scoring-doc.test.ts`); in CI the same test fails if the committed file is out of date, so a rule change without regenerating the doc can't pass. Supporting changes: the rules table is renamed `RULES` (no version in the name), and the claim thresholds are exported. No scoring change; rules version stays 0.4.1. 759 tests, core branch coverage 98.9 %.
- **Errors fixed:** the cap table first used the cap IDs instead of the breakdown-line IDs (`CAP-C-BEV-…`), caught by checking the IDs against the code before committing; a sed edit corrupted the renderer test file and was repaired with a script.
- **Accepted:** **[author]**
- **Rejected / changed:** **[author]**
- **Verification:** Full suite, lint and typecheck green; generated doc reviewed by the author. **[author]**
- **Lesson:** Making the doc a CI-checked snapshot turns "never edit SCORING.md by hand" from a rule people have to remember into one the build enforces.

### AI-0024: 2026-12-06: Additive dictionary verified against primary sources (rules v0.4.2, D39)
- **Tool:** Claude Code (CLI)
- **Model:** Claude Opus 5.5
- **Phase / story:** Phase 1 / D29 verification gate, SPEC §5.5, §5.11 (D39)
- **Prompt(s):** "Next: verify the additive dictionary so production scoring can use it (D29). For each of the 12 entries, check tier and US status against primary sources only (FDA 21 CFR / GRAS notices / FDA revocations, EFSA opinions, IARC classifications) … Don't mark anything verified until I approve. After approval: write tests first, show me how the 20 fixture scores change, and ask me before touching any fixture range." Follow-ups: the author's five tier decisions; "Mark entries verified only where you read the primary source; where you only read an EFSA abstract, mark that in the source"; "I opened EUR-Lex Regulation 1333/2008 Annex V myself: it lists E110 and E129 and does not list E133."
- **Screenshot(s):** `screenshots/AI-0024-additive-table.png`, `screenshots/AI-0024-fixture-scores.png` **[author: verify]**
- **Output summary:** Claude checked each entry against primary sources and proposed tiers, US status and links in a table, plus 27 new entries for unreviewed additives in the fixtures. Sources were then read, not just searched: 21 CFR sections through eCFR's official API (the website blocks automated fetches), IARC monograph PDFs (nitrite Group 2A, 4-MEI 2B, BHA 2B, BHT 3), FDA pages, and EFSA opinions (marked full text / abstract / summary / press release). EFSA opinions seen only through search summaries (BHA, BHT) were dropped as sources. EU Annex V couldn't be fetched; the author checked it. Tests were written first (45 failed against the old data), then the dictionary was rebuilt (41 entries, all verified). Calibration scores and fixture ranges unchanged; production DiGiorno 27 → 11, so production now matches calibration for all 20 fixtures.
- **Decisions (author):** D39 (caramel color caution with renamed id; nitrite avoid on IARC 2A + USDA rule; Blue 1 safe; annatto caution for children; BHA/BHT under_review; new entries approved; enzymes, konjac, phytosterol esters and potassium benzoate stay unreviewed).
- **Errors fixed:** the research summary's claim that 21 CFR 184.1081 is benzoic acid was wrong (it's propionic acid; benzoic acid is 184.1021), caught by reading the eCFR headings; the checklist's EFSA aspartame date, BHT review year and phosphate E-numbers were corrected. Four existing tests used additives that are now reviewed/verified as their "unreviewed" examples; the author approved swapping the examples, and the verification-gate tests now use a test-built unverified entry via a new `productionDictionary()` helper because no shipped entry is unverified any more.
- **Accepted:** **[author]**
- **Rejected / changed:** **[author]**
- **Verification:** Full suite, lint, typecheck and coverage green; fixture score table reviewed by the author; Annex V checked by the author. **[author]**
- **Lesson:** Search-result summaries are not reading a source. Several "confirmed" facts only became verifiable after fetching the documents themselves, and two secondary claims turned out wrong.
