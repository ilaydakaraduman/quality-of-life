/** Property-based tests (SPEC §5.10) with fast-check. */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { entry } from "./__fixtures__/additive";
import { makeProduct } from "./__fixtures__/product";
import { roundHalfUp, sumPoints } from "./math";
import { score } from "./score";

const amount = (max: number) => fc.option(fc.double({ min: 0, max, noNaN: true }), { nil: null, freq: 5 });
const nutrientsArb = fc.record({
  energy: fc.double({ min: 0, max: 900, noNaN: true }),
  sugarsAdded: amount(100),
  sugarsTotal: fc.double({ min: 0, max: 100, noNaN: true }),
  saturatedFat: fc.double({ min: 0, max: 100, noNaN: true }),
  sodium: fc.double({ min: 0, max: 5000, noNaN: true }),
  totalFat: amount(100),
  transFat: amount(10),
  fiber: amount(50),
  protein: amount(90),
});
const typeArb = fc.constantFrom("general" as const, "beverage" as const, "fats_nuts" as const);
const ingredientsArb = fc.constantFrom(
  "water",
  "carbonated water, aspartame",
  "oats, sugar, salt",
  "water, cane sugar, gellan gum",
  "flour, partially hydrogenated soybean oil, red 40, bha, bvo",
  "skim milk",
);
const novaArb = fc.constantFrom(1, 2, 3, 4).map((g) => ({ status: "official" as const, group: g as 1 | 2 | 3 | 4, source: "off" as const }));
const dict = [
  entry({ id: "pho", names: ["partially hydrogenated"], riskTier: "avoid", regulatoryStatus: { us: "no_longer_gras" } }),
  entry({ id: "e129", names: ["red 40"], riskTier: "avoid" }),
  entry({ id: "bha", names: ["bha"], riskTier: "avoid" }),
  entry({ id: "bvo", names: ["bvo"], riskTier: "revoked", regulatoryStatus: { us: "revoked" } }),
];

const productArb = fc
  .tuple(nutrientsArb, typeArb, ingredientsArb, novaArb, fc.option(fc.double({ min: 0, max: 100, noNaN: true }), { nil: null }))
  .map(([v, type, ingredients, nova, fvl]) => makeProduct(v, { type, ingredients, nova, fvl }));

describe("scoring properties", () => {
  it("score is an integer in 1..100 and equals round(100 + Σ lines)", () => {
    fc.assert(
      fc.property(productArb, (p) => {
        const r = score(p, { additives: dict });
        const g = r.general!;
        expect(Number.isInteger(g.score)).toBe(true);
        expect(g.score).toBeGreaterThanOrEqual(1);
        expect(g.score).toBeLessThanOrEqual(100);
        expect(g.score).toBe(roundHalfUp(100 + sumPoints(g.lines.map((l) => l.points))));
      }),
      { numRuns: 500 },
    );
  });

  it("is deterministic", () => {
    fc.assert(
      fc.property(productArb, (p) => {
        expect(score(p, { additives: dict })).toEqual(score(p, { additives: dict }));
      }),
    );
  });

  it("avoid-tier total is never below −30 and P-REVOKED is never capped", () => {
    fc.assert(
      fc.property(productArb, (p) => {
        const ls = score(p, { additives: dict }).general!.lines;
        const avoid = sumPoints(ls.filter((l) => l.ruleId.startsWith("P-ADDITIVE")).map((l) => l.points));
        expect(avoid).toBeGreaterThanOrEqual(-30);
        for (const l of ls.filter((x) => x.ruleId === "P-REVOKED")) expect(l.points).toBe(-25);
      }),
    );
  });

  it("unknown/disabled/note lines are always 0 points", () => {
    fc.assert(
      fc.property(productArb, (p) => {
        for (const l of score(p, { additives: dict }).general!.lines)
          if (l.status !== "applied") expect(l.points).toBe(0);
      }),
    );
  });

  const monotone = (key: "sugarsAdded" | "saturatedFat" | "sodium" | "fiber", dir: 1 | -1) =>
    fc.property(
      nutrientsArb,
      typeArb,
      fc.double({ min: 0, max: 100, noNaN: true }),
      fc.double({ min: 0, max: 100, noNaN: true }),
      (v, type, a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        const s = (x: number) => score(makeProduct({ ...v, [key]: x }, { type, ingredients: "oats, salt" })).general!.score;
        if (dir === 1) expect(s(hi)).toBeLessThanOrEqual(s(lo));
        else expect(s(hi)).toBeGreaterThanOrEqual(s(lo));
      },
    );

  it("more sugar, saturated fat or sodium never raises the score", () => {
    fc.assert(monotone("sugarsAdded", 1));
    fc.assert(monotone("saturatedFat", 1));
    fc.assert(monotone("sodium", 1));
  });

  it("more fiber never lowers the score", () => {
    fc.assert(monotone("fiber", -1));
  });
});
