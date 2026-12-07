# Architecture

> Derived from [`SPEC.md`](SPEC.md), the single source of truth. Decision IDs (D1–D15, R1–R4) refer to SPEC §11. Status: **planned** (no application code yet).

## 1. System context

```mermaid
flowchart LR
    user(["Shopper<br/>(mobile browser / installed PWA)"])
    app["LabelWise<br/>Next.js PWA on Vercel"]
    db[("PostgreSQL<br/>Neon")]
    fdc["USDA FoodData Central<br/>(primary US nutrition)"]
    off["Open Food Facts<br/>(fallback + NOVA, additives, images)"]
    claude["Anthropic API<br/>Claude Sonnet 5.5 vision<br/>(label OCR only)"]
    google["Google OAuth"]
    retail["Retailer sites<br/>(search links only)"]

    user -->|HTTPS| app
    app --> db
    app -->|GTIN lookup| fdc
    app -->|barcode lookup, taxonomies| off
    app -->|label photo → structured JSON| claude
    app -->|sign-in| google
    user -.->|outbound links| retail
```

## 2. Components

```mermaid
flowchart TB
    subgraph Browser["Browser (client)"]
        ui["UI pages<br/>(React, shadcn/ui)"]
        scanner["Barcode scanner<br/>(zxing-wasm / BarcodeDetector)"]
        img["Image prep<br/>(downscale + EXIF strip)"]
        dexie[("IndexedDB / Dexie<br/>anon profile, history, favorites")]
        sw["Service worker<br/>(Serwist)"]
        corec["core/ (bundled)<br/>scoring for local re-scoring"]
    end

    subgraph Server["Next.js server (Vercel functions)"]
        api["/api route handlers<br/>(Zod validation, auth, rate limits)"]
        sources["server/sources<br/>FDC + OFF clients, merge"]
        ocr["server/ocr<br/>Claude adapter"]
        repo["server/db<br/>repositories + ownership checks"]
        cores["core/<br/>scoring · claims · ingredients · normalize"]
    end

    ui --> scanner
    ui --> img
    ui <--> dexie
    ui --> api
    ui --> corec
    api --> sources
    api --> ocr
    api --> repo
    api --> cores
    repo --> pg[("Neon Postgres")]
    sources --> ext1["FDC / OFF"]
    ocr --> ext2["Anthropic API"]
```

**Boundary rule:** `core/` imports nothing from `server/`, `app/`, `client/`, or any I/O library (ESLint-enforced). It is pure and deterministic, so it can run on the server and in the browser (e.g., re-scoring history when the profile changes).

## 3. Module layout

| Path | Responsibility | May import |
|---|---|---|
| `src/core/normalize` | Units, per-serving → per-100 g/mL, GTIN-13 normalization | nothing outside `core/` |
| `src/core/ingredients` | Ingredient parser; allergen, vegan, additive, sugar, ultra-processing matchers; NOVA classifier | `core/`, `src/data` (static JSON) |
| `src/core/scoring` | Versioned rules tables, canonical pipeline, breakdown lines, confidence | `core/`, `src/data` |
| `src/core/claims` | Claim rules → consistent / inconsistent / cant_verify | `core/`, `src/data` |
| `src/data` | Curated JSON: additives, synonyms, categories, retailer URL templates | — |
| `src/server/sources` | FDC + OFF clients, Zod schemas, field-level merge → `NormalizedProduct` | `core/normalize`, Zod |
| `src/server/ocr` | Claude vision call, structured output schema, sanity checks | Anthropic SDK, Zod |
| `src/server/db` | Prisma client, repositories, ownership checks | Prisma |
| `src/app` | Pages and `/api` route handlers | everything above |
| `src/client` | Dexie store, first-sign-in migration, barcode scanner, image prep | `core/` |
| `scripts/` | Seed import (~1,500 products, D13), category averages, `docs/SCORING.md` generator | all |

## 4. Data flow: scan → lookup → normalize → score

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant C as Client
    participant A as /api/products/[gtin]
    participant DB as Postgres cache
    participant F as USDA FDC
    participant O as Open Food Facts
    participant K as core/

    U->>C: Scan barcode (or enter UPC)
    C->>C: Normalize UPC-A → GTIN-13
    C->>A: GET product
    A->>DB: Lookup (TTL 30 days)
    alt cache miss
        A->>F: GTIN search
        A->>O: Barcode lookup
        A->>A: Merge (FDC nutrients/ingredients, OFF NOVA/additives/images/claims)
        A->>A: Zod-validate → NormalizedProduct (null = unknown)
        A->>DB: Store
    end
    A->>K: score(product, rules) → general ScoreResult
    A-->>C: NormalizedProduct + general result
    C->>K: score(product, localProfile) → personal result
    C->>U: Score, breakdown, warnings, claims, alternatives
```

The personal score is computed **on the client** from the locally stored profile, so health-profile values don't need to reach the server for anonymous users.

**Other input paths** end in the same `NormalizedProduct` → `score()` call:
- **Paste:** client parses ingredients (+ optional manual nutrition) → `productId = "adhoc:<sha256>"`. If nutrition is missing, the result is the partial **Ingredient Score** (D4).
- **Photo:** client downscales + strips EXIF → `/api/ocr` (rate-limited) → Claude Sonnet 5.5 structured JSON → Zod + sanity checks → **user review/confirm screen** → `NormalizedProduct` with `source: "ocr_confirmed"` → score. Images are never stored or logged.

## 5. Data model (draft)

```mermaid
erDiagram
    User ||--o| Profile : has
    User ||--o{ ScanHistory : owns
    User ||--o{ Favorite : owns
    User ||--o{ Review : writes
    Product ||--o{ Review : receives
    Product }o--|| Category : "belongs to"
    Product ||--o{ ScanHistory : "scanned as"
    Product ||--o{ Favorite : "starred as"

    User { string id PK; string email; datetime createdAt; datetime migratedAt }
    Profile { string userId PK,FK; string[] presets; string[] allergens }
    Product { string productId PK; string gtin; string name; string brand; string categoryId FK; json normalized; string source; datetime fetchedAt }
    Category { string id PK; string name; string type; float avgScore; int count }
    ScanHistory { string id PK; string userId FK; string productId FK; json adhocSnapshot; int generalScore; int personalScore; string rulesVersion; datetime scannedAt }
    Favorite { string userId PK,FK; string productId PK,FK; datetime createdAt }
    Review { string id PK; string userId FK; string productId FK; int rating; string text; datetime createdAt; datetime updatedAt }
```

- `Review` has a **unique constraint on (`userId`, `productId`)** (D15).
- `User.migratedAt` marks the one-time local → server migration; when set, no further migration runs (D15, SPEC §3).
- `Profile` exists only if the user consented to upload it during migration.
- The additive dictionary is static data in `src/data`, not a table.
- Anonymous data uses the same shapes in IndexedDB (without `userId`).

## 6. External integrations

| Integration | Purpose | Auth | Limits / handling | Ref |
|---|---|---|---|---|
| USDA FoodData Central | Primary US nutrition, ingredients, category | API key (server env) | ~1,000 req/hr; 5 s timeout, 1 retry; cached | SPEC §6 |
| Open Food Facts API v2 | Fallback lookup, NOVA, additive/allergen/label tags, images, taxonomies | None; generic User-Agent, no personal data | ~100 req/min reads; ODbL attribution | SPEC §6 |
| Anthropic API (Claude Sonnet 5.5) | Label photo → structured JSON | API key (server env) | Per-device/account rate limit; daily spend cap; $10 project cap | D7 |
| Google OAuth (Auth.js) | Optional sign-in | OAuth client (server env) | Auth.js defaults (R2) | D3 |
| Neon Postgres | Persistence | Connection string (server env) | Free tier; separate dev/test branches | D2 |
| Retailers | Search deep links | — | Outbound links only, `rel="noopener noreferrer"` | SPEC F1 |

## 7. Key decisions

| Decision | Summary | SPEC ID |
|---|---|---|
| Hosting & DB | Vercel + Prisma + Postgres on Neon (SQLite rejected: no persistent disk on Vercel) | D2 |
| Sign-in | Google OAuth only via Auth.js | D3 |
| Partial score | Ingredients-only input → clearly labeled partial Ingredient Score | D4 |
| OCR model | Claude Sonnet 5.5, structured output, user confirmation, `OCR_MODEL` env var | D7 |
| Account deletion | Deletes all server-side data incl. reviews | D8 |
| Additive scoring & dictionary | safe/caution 0 (+warning), limit via nutrients, avoid −8 (cap −30), revoked/no-longer-GRAS −25 uncapped; dictionary with separate CSPI rating and primary sources | D18–D20, R3 |
| Beverage & sweetener rules | Sparkling water = plain water; 100 % juice capped at 60; protein exception dairy/soy only; sugar alcohols caution | D21–D24 |
| Rules version | 0.4.2 (calibrated) | D25, D27, D28, D30, D33, D34, D35, D36, D37, D38, D39 |
| Unverified additive entries are calibration-only | Production scoring uses verified entries only | D29 |
| Scope sizing | 20 fixtures, ~1,500 seed products, 10 OCR photos, 5 E2E flows | D13 |
| AI tools per phase | Multiple tools with distinct roles | D14 |
| Canonical pipeline, unknown states, NormalizedProduct, one-time migration, security items, comparison directions | Accepted from external review | D15 |
| Deterministic `core/` | No AI, I/O, randomness, or clock in scoring | SPEC §5 hard rule, §12 |

## 8. Testing strategy

| Layer | Tooling | What | Target |
|---|---|---|---|
| Unit | Vitest | Every rule, interpolation boundary, claim rule, allergen synonym, GTIN normalization | — |
| Property | fast-check | Score in 1..100; determinism; `score = round(100 + Σ lines)` incl. caps/limit/clamp; lower cap wins; monotonicity; personal ≤ general + 5 | — |
| Golden fixtures | Vitest | 20 real products with human-authored expected ranges (D13), written before the engine | All in range |
| Integration | Vitest + MSW | FDC/OFF/Claude adapters, merge, Zod validation, repositories with ownership checks | No real network in CI |
| E2E | Playwright + axe | 5 core flows: scan, paste, photo, profile warning, review (D13) | Pass in CI |
| Coverage | Vitest (v8) | `core/` branch coverage | ≥ 95 % (CI gate) |

Tests are written from SPEC §4 acceptance criteria and §5 rules, not from the implementation (see CLAUDE.md).

### Story-to-test traceability

| Story | Description | Unit / property | Integration | E2E | Status |
|---|---|---|---|---|---|
| A1 | Barcode scan | | | | |
| A2 | Paste ingredients | | | | |
| A3 | Label photo (OCR) | | | | |
| B1 | View score | | | | |
| B2 | Explain score | | | | |
| B3 | Insufficient data | | | | |
| C1 | Set up profile | | | | |
| C2 | Personalized score | | | | |
| C3 | Hard warnings | | | | |
| D1 | Claim checker | | | | |
| E1 | Category comparison | | | | |
| E2 | Browse by category (D31) | | | | |
| F1 | Retailer links | | | | |
| G1 | Write review | | | | |
| G2 | Read reviews | | | | |
| H1 | Compare products | | | | |
| I1 | History | | | | |
| I2 | Favorites | | | | |
| I3 | Weekly summary | | | | |
| J1 | Additive dictionary | | | | |
| K1 | Optional sign-in & migration | | | | |
