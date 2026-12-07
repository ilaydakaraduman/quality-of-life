/**
 * Golden fixture test (SPEC §5.10). Expected ranges and rationales are human-authored
 * in tests/fixtures/golden/golden-products.json and must never be edited to make code pass
 * (CLAUDE.md hard rule 5). A fixture outside its range is a decision for the author.
 *
 * Calibration uses the full additive dictionary, including provisional "unverified" tiers (D29);
 * production scoring uses verified entries only.
 *
 * Set GOLDEN_REPORT=1 to print a per-fixture results table, or GOLDEN_REPORT=breakdown to also
 * print the points of every rule per fixture (for calibration decisions by the author).
 */
import { afterAll, describe, expect, it } from "vitest";
import { RULES_VERSION } from "@/core/scoring/version";
import { ADDITIVE_DICTIONARY, score } from "@/core/scoring/score";
import { fixtureToProduct, goldenFixtures, goldenRulesVersion } from "./fixture-to-product";

const CALIBRATION = { additives: ADDITIVE_DICTIONARY };

type Row = {
  id: string;
  product: string;
  range: string;
  score: string;
  result: string;
  lines?: { ruleId: string; points: number; status: string }[];
};
const rows: Row[] = [];

describe("golden fixtures", () => {
  it("are authored for the current rules version", () => {
    expect(goldenRulesVersion).toBe(RULES_VERSION);
  });

  it("has 20 approved fixtures", () => {
    expect(goldenFixtures).toHaveLength(20);
    for (const fx of goldenFixtures) expect(fx.candidate.status).toBe("approved");
  });

  for (const fx of goldenFixtures) {
    const { min, max } = fx.expectedScore;
    it(`${fx.id} ${fx.description}: score in ${min}–${max}`, () => {
      const row: Row = {
        id: fx.id,
        product: `${fx.candidate.brand} ${fx.candidate.name}`,
        range: `${min}–${max}`,
        score: "—",
        result: "ERROR",
      };
      rows.push(row);
      const result = score(fixtureToProduct(fx), CALIBRATION);
      expect(result.general, "a Health Score must be computed").not.toBeNull();
      const s = result.general!.score;
      row.lines = (result as unknown as { general: { lines: Row["lines"] } }).general.lines;
      row.score = String(s);
      row.result = s >= min && s <= max ? "pass" : s < min ? "BELOW" : "ABOVE";
      expect(s).toBeGreaterThanOrEqual(min);
      expect(s).toBeLessThanOrEqual(max);
    });

    for (const exp of fx.expectations ?? []) {
      it(`${fx.id} expectation: ${exp.ruleId} ${exp.applies ? "applies" : "does not apply"}`, () => {
        const result = score(fixtureToProduct(fx), CALIBRATION) as unknown as {
          general: { lines: { ruleId: string }[] } | null;
        };
        const ids = result.general?.lines.map((l) => l.ruleId) ?? [];
        const applies = ids.some((id) => id === exp.ruleId || id === `CAP-${exp.ruleId}`);
        expect(applies, exp.reason).toBe(exp.applies);
      });
    }

    for (const exp of fx.claimExpectations ?? []) {
      it(`${fx.id} claim expectation: ${exp.claimId} is ${exp.verdict}`, () => {
        const verdicts = score(fixtureToProduct(fx), CALIBRATION).claims.filter((c) => c.claimId === exp.claimId);
        expect(verdicts.length, exp.reason).toBeGreaterThan(0);
        for (const v of verdicts) expect(v.verdict, exp.reason).toBe(exp.verdict);
      });
    }

    it(`${fx.id}: every approved packaging claim gets a verdict`, () => {
      const r = score(fixtureToProduct(fx), CALIBRATION);
      expect(r.claims).toHaveLength(fx.packagingClaims.claims.length);
    });
  }
});

const COLS = [
  "N-SUGAR", "N-SATFAT", "N-SODIUM", "N-ENERGY", "N-TRANS", "N-SWEETENER",
  "B-FIBER", "B-PROTEIN", "P-NOVA", "P-REFINED-GRAIN", "P-ADDITIVE", "CAP-C-BEV-SWEET", "CAP-C-BEV-SWEETENER", "CAP-C-BEV-OTHER",
];

afterAll(() => {
  const mode = process.env.GOLDEN_REPORT;
  if (mode !== "1" && mode !== "breakdown") return;
  const lines = [
    "| ID | Product | Range | Score | Result |",
    "|---|---|---|---|---|",
    ...rows.map((r) => `| ${r.id} | ${r.product} | ${r.range} | ${r.score} | ${r.result} |`),
  ];
  if (mode === "breakdown") {
    const cell = (r: Row, id: string) => {
      const ls = (r.lines ?? []).filter((l) => l.ruleId === id || (id === "P-ADDITIVE" && ["P-ADDITIVE-CAP", "P-REVOKED"].includes(l.ruleId)));
      if (ls.length === 0) return "";
      const sum = ls.reduce((a, l) => a + l.points, 0);
      const st = ls.every((l) => l.status === "unknown") ? "unk" : ls.every((l) => l.status === "disabled") ? "off" : "";
      return st || (Math.round(sum * 10) / 10).toString();
    };
    lines.push("", `| ID | ${COLS.join(" | ")} | Score | Range |`, `|---|${COLS.map(() => "---").join("|")}|---|---|`);
    for (const r of rows) lines.push(`| ${r.id} | ${COLS.map((c) => cell(r, c)).join(" | ")} | ${r.score} | ${r.range} |`);
  }
  console.log(["", ...lines].join(String.fromCharCode(10)));
});
