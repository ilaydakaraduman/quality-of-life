# CLAUDE.md

Guidance for AI coding assistants working in this repo. **`docs/SPEC.md` is the single source of truth.** If this file and the spec disagree, the spec wins; flag the conflict to the user instead of guessing.

## Project summary

**LabelWise** (working name) is a mobile-friendly PWA that gives US packaged foods a **1–100 health score**.
- Inputs: barcode scan, pasted ingredient list, or label photo (AI OCR + user confirmation).
- The score is **deterministic and explainable**: every point comes from a documented rule in code and appears as a breakdown line (SPEC §5).
- Personal profiles (diabetic, low-sodium, vegan, vegetarian, gluten-free, Big 9 allergens), claim checker, category alternatives, where-to-buy links, reviews, comparison, history/favorites/weekly summary, additive dictionary.
- Solo course project. **Deadline: Sun 2026-12-13.** Feature freeze Sat 12-12 18:00 (SPEC §9).

**Stack:** Next.js (App Router) + TypeScript (strict) · Prisma + PostgreSQL on Neon · Vercel · Auth.js (Google OAuth) · Tailwind + shadcn/ui · Dexie (IndexedDB) · Serwist (PWA) · zxing-wasm · Zod · Vitest + fast-check + MSW + Playwright. Runtime OCR: Claude Sonnet 5.5 (`OCR_MODEL` env var).

## Planned folder layout

```
src/
  app/            # Next.js routes: UI pages + /api route handlers
  core/           # PURE TypeScript. No I/O of any kind (see Hard rules)
    scoring/      # rules tables (versioned), pipeline, breakdown lines
    claims/       # FDA claim rules → consistent / inconsistent / cant_verify
    ingredients/  # parser; allergen, vegan, additive, sugar matchers; NOVA classifier
    normalize/    # units, per-serving → per-100, GTIN normalization
  data/           # curated JSON: additives, synonyms, categories, retailer URL templates
  server/
    sources/      # USDA FDC + Open Food Facts clients (Zod-validated), merge logic
    ocr/          # Claude vision adapter: the ONLY AI touchpoint in the product
    db/           # Prisma client, repositories (ownership checks live here)
  client/         # Dexie store, first-sign-in migration, barcode scanner
scripts/          # seed import, category averages, docs/SCORING.md generator
prisma/           # schema.prisma (data model from docs/architecture.md §5)
tests/
  fixtures/       # golden products + expected score ranges (human-authored)
  e2e/            # Playwright
# Unit tests sit next to the code: src/**/*.test.ts
docs/             # SPEC, architecture, security, AI-LOG, SCORING (generated)
screenshots/      # screenshot of every AI prompt (course requirement)
```

## Commands

Node 24 (`.nvmrc`). Copy `.env.example` → `.env` for local work (gitignored).

| Task | Command |
|---|---|
| Install (also runs `prisma generate`) | `npm install` (CI: `npm ci`) |
| Dev server | `npm run dev` → http://localhost:3000 |
| Production build | `npm run build` |
| Lint (incl. `core/` purity rules) | `npm run lint` |
| Typecheck (Next route types + `tsc`) | `npm run typecheck` |
| Unit + property tests | `npm test` (watch: `npm run test:watch`) |
| Coverage (`core/` ≥ 95 % branches) | `npm run test:coverage` |
| E2E (Playwright, starts dev server) | `npm run test:e2e` (first time: `npx playwright install chromium`) |
| Prisma client / validate schema | `npm run db:generate` / `npm run db:validate` |
| DB migration (dev, needs `DATABASE_URL`) | `npm run db:migrate` (deploy: `npm run db:deploy`) |
| Generate scoring docs (CI fails if `docs/SCORING.md` is stale) | `npm run docs:scoring` |

CI (`.github/workflows/ci.yml`) runs install → lint → typecheck → unit tests with the coverage gate.

**Tooling notes:** Next.js 16 and Prisma 7 differ from older versions. Read `AGENTS.md` (Next.js notes) and check `node_modules/next/dist/docs/` before using Next APIs. Prisma config lives in `prisma7.config.ts` (Prisma 7's default name); the generated client is in `src/generated/prisma` (gitignored). npm install scripts are allow-listed in `package.json` → `allowScripts`; approve new ones explicitly, never with `--all`.

## Hard rules

1. **`src/core/` is pure TypeScript.** No network, no LLM/AI SDKs, no database, no filesystem, no randomness (`Math.random`, UUIDs), no clock (`Date.now`, `new Date()`). Same input + same `rulesVersion` → identical output. `core/` must not import from `server/`, `app/`, `client/`, or any I/O package (enforced by an ESLint import rule).
2. **Never treat missing data as zero.** `null` = unknown, `0` = measured zero. Unknown inputs produce a breakdown line with status `unknown` and 0 points, labeled as unknown. Allergens: detected / not detected / unknown. Claims: consistent / inconsistent / can't verify. NOVA: official / estimated / unknown. Don't guess FVL %; disable `B-FVL` instead (SPEC §5.8).
3. **Any scoring rule change bumps `rulesVersion`** and updates the golden fixtures **in the same commit**. `docs/SCORING.md` is generated from the rules table; never edit it by hand.
4. **Never commit secrets.** Only `.env.example` (names, no values) is committed. Real keys live in `.env` (gitignored) and Vercel env settings. Never paste keys into code, tests, logs, or docs.
5. **Tests come from the spec, not from the implementation.** Write tests from SPEC §4 acceptance criteria and §5 rules. Golden fixture expected ranges are human-authored; never adjust a fixture to make failing code pass. Ask the user instead.
6. **Remind the user to add an AI-LOG entry** (`docs/AI-LOG.md`, template in SPEC §13.2) and a screenshot in `screenshots/` after any significant piece of work.

## Other rules (from SPEC)

- **Scoring principle** (SPEC §5.1): "Ingredient chemistry matters as much as nutrients. Additives, sweeteners, colors, preservatives and processing aids must always be evaluated, not just sugar, fat and sodium. When unsure about an additive, flag it for the author instead of ignoring it." Points still follow the tier rules (SPEC §5.5); "evaluated" means matched, reported, and given a warning or points.
- **Canonical scoring pipeline** (SPEC §5.1): base 100 → nutrient penalties → bonuses → processing/additives → caps (lowest wins) → profile adjustments → round → clamp. Caps, `PR-LIMIT`, and `CLAMP` are breakdown lines, so `score = round(100 + Σ lines)` always holds.
- Every input path produces a `NormalizedProduct` (SPEC §5.2.1), validated with Zod before it reaches `core/`.
- OCR output is never scored until the **user confirms** it. AI never computes scores, claims, or explanations.
- **Security** (`docs/security.md`): server-side ownership check on every user resource; review uniqueness via DB constraint; strip EXIF before upload; never log images or health-profile values; render review text as plain text.
- Validate all external data (FDC, OFF, OCR, forms) with Zod.
- Accounts are optional; first sign-in = **one-time migration**, de-duplicated by `productId`. No two-way sync.
- Wording: claim verdicts say "inconsistent with FDA definition/policy", never accuse. Additive tiers carry the disclaimer "…not a medical risk assessment" (SPEC §5.5). Additive points depend only on `riskTier` + `regulatoryStatus` (SPEC §5.5, §5.11); CSPI ratings are shown separately and never affect points.
- Conventional commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`). One feature branch per phase; don't push or merge without the user's go-ahead.

## Scope discipline

- Build the **"Demo-ready by deadline"** column of SPEC §3. Anything in the "post-deadline" column or §15 backlog is out of scope unless the user says otherwise.
- If behind schedule, follow the cut order in SPEC D10. Never cut the scoring core or course documents.
