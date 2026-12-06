# Security

> Derived from [`SPEC.md`](SPEC.md) (§8 Security/Privacy, D15). Status: **planned**; controls are verified during Phase 5 (Claude Code `/security-review` + cross-model review, SPEC §14).

## 1. Scope & assets

| Asset | Why it matters |
|---|---|
| **Health profile** (presets such as diabetic, allergens) | Sensitive personal health information |
| User account data (email, history, favorites, reviews) | Personal data; integrity of user content |
| API keys (Anthropic, FDC, Google OAuth secret, DB URL) | Cost abuse, data access |
| Label photos | May contain location (EXIF) or incidental personal content |
| Score integrity | Users rely on scores and allergen warnings |

**Trust boundaries:** browser ↔ Next.js server; server ↔ Neon; server ↔ external APIs (FDC, OFF, Anthropic, Google). All client input is untrusted. All external API output (including OCR) is untrusted until Zod-validated.

**Out of scope** (SPEC R1, R2): backup deletion policy, detailed OAuth/session configuration beyond Auth.js secure defaults.

## 2. STRIDE-lite threat model

| # | STRIDE | Threat | Control | SPEC ref |
|---|---|---|---|---|
| T1 | **Spoofing / Elevation** | User reads, edits, or deletes another user's history, favorites, profile, or review by changing an ID in the request (IDOR) | **Server-side ownership check on every user resource:** queries are scoped by the session user ID (`where: { userId: session.user.id }`), never by a client-supplied user ID. Missing or foreign records return 404. Integration test per endpoint | §8, D15 |
| T2 | **Tampering** | Duplicate reviews to inflate a product's rating (race conditions, scripted requests) | **DB unique constraint on (`userId`, `productId`)** in `Review`; app code handles the constraint error as "already reviewed" | G1, D15 |
| T3 | **Tampering** | Stored XSS via review text | Review text rendered as **plain text** (React escaping; no `dangerouslySetInnerHTML`, no Markdown/HTML rendering); Zod length limits (10–1,000 chars) | G1, §8 |
| T4 | **Tampering** | Malicious or malformed data from FDC/OFF/OCR breaks scoring or the UI | Zod validation at every boundary; `NormalizedProduct` contract; OCR sanity checks; **user confirmation before OCR data is scored** | §5.2.1, A3 |
| T5 | **Information disclosure** | Photo EXIF leaks the user's location (GPS) or device info | **EXIF stripped client-side before upload** (re-encode via canvas); server rejects files over 10 MB / non-image types | A3, D15 |
| T6 | **Information disclosure** | Health-profile values or images end up in logs, error trackers, or analytics | **Logs never contain images or health-profile values** (presets, allergens): log only request IDs, user IDs, error codes. No third-party analytics. Personal score computed client-side for anonymous users. Images never stored | §8, D15 |
| T7 | **Information disclosure** | Health profile uploaded without consent | Profile uploaded only during the one-time first-sign-in migration, **with explicit consent**; declining keeps it local only | §3, K1 |
| T8 | **Information disclosure** | Secrets committed to the public repo or exposed to the browser | `.env*` gitignored, only `.env.example` committed; GitHub secret scanning + push protection; keys only in server env (never `NEXT_PUBLIC_*`); keys stored in Vercel env settings | §8, §13 |
| T9 | **Denial of service / cost** | **OCR cost abuse**: scripted uploads run up Anthropic charges | **Rate limits** (10/hour per anonymous device, 30/hour per account); **daily global spend cap** with graceful "photo scanning temporarily unavailable"; $10 project cap; client-side downscaling; image size limit; token usage logged (counts only) | A3, §8, D7 |
| T10 | **Denial of service** | Flooding review or lookup endpoints; exhausting FDC/OFF quotas | Rate limiting on review and OCR endpoints; product cache (TTL 30 days); 5 s timeouts, 1 retry | §8 |
| T11 | **Spoofing** | Session hijacking / CSRF on state-changing requests | Auth.js secure defaults: HTTP-only, Secure, SameSite cookies; built-in CSRF protection; HTTPS only (Vercel) | D3, R2 |
| T12 | **Repudiation** | User disputes having posted or deleted a review | Reviews keep `createdAt`/`updatedAt`; server logs record user ID + action + timestamp (no content) | §8 |
| T13 | **Tampering** (supply chain) | Vulnerable or malicious npm dependency | `npm audit` in CI; Dependabot alerts; lockfile committed | §8 |
| T14 | **Integrity** (safety) | Missing data shown as "safe" (e.g., no allergen warning when ingredients are unknown) | Missing data is never zero: allergen state **unknown** shows a "Can't confirm" warning; claims with missing data are **can't verify** | §5.8 |

## 3. Security checklist (Phase 5)

- [ ] Every `/api` handler touching user data uses a session-scoped repository method (T1)
- [ ] `Review` unique constraint present in the Prisma schema and migration (T2)
- [ ] No `dangerouslySetInnerHTML` in the codebase (T3)
- [ ] All external responses parsed with Zod (T4)
- [ ] EXIF stripping verified with a GPS-tagged test image (T5)
- [ ] Grep logs/logging calls for profile fields and image data (T6)
- [ ] Secret scanning + push protection enabled; no secrets in git history (T8)
- [ ] OCR rate limit and spend cap tested (T9)
- [ ] `npm audit` clean or exceptions documented (T13)
- [ ] Claude Code `/security-review` run and findings resolved; cross-model review of this document logged in AI-LOG

## 4. Known exceptions

| Date | Item | Assessment | Revisit |
|---|---|---|---|
| 2026-12-06 | `npm audit`: 3 high, all from `effect` ≤ 3.22.0 (ReDoS in `Schema.TemplateLiteral`, GHSA-7589-6fvf-x4pw), pulled in by `prisma` 7.10.1 → `@prisma/config` | Dev-time CLI dependency only: not in the deployed app bundle and never processes user input. The suggested fix (`npm audit fix --force`) downgrades to Prisma 6, a breaking change. **Accepted** | When Prisma releases a version with patched `effect`; re-check in Phase 5 |

## 5. Reporting a vulnerability

Please **do not open a public issue** for security problems.

1. Use GitHub's **private vulnerability reporting**: the repository's **Security** tab → **Report a vulnerability**.
2. Include a description, steps to reproduce, affected URL/endpoint, and impact.
3. You can expect an acknowledgement within **3 days**. This is a solo course project, so fixes are best-effort.
4. Please don't access other users' data, run automated scans against the live demo, or run up API costs while testing.

Accepted reports are credited in the release notes unless you prefer to stay anonymous.
