/**
 * Unit tests per rule, from SPEC §5.1–§5.9 (numbers taken from the spec tables, v0.4.2).
 */
import { describe, expect, it } from "vitest";
import { entry } from "./__fixtures__/additive";
import { makeProduct, type NutrientValues } from "./__fixtures__/product";
import { roundHalfUp, sumPoints } from "./math";
import { RULES } from "./rules";
import { ADDITIVE_DICTIONARY, DEFAULT_ADDITIVES, bandFor, productionDictionary, score } from "./score";
import type { BreakdownLine, ScoreResult } from "./types";

const lines = (r: ScoreResult) => r.general!.lines;
const lineOf = (r: ScoreResult, id: string) => lines(r).find((l) => l.ruleId === id);
const pts = (r: ScoreResult, id: string) => lineOf(r, id)?.points;
const general = (v: NutrientValues, o?: Parameters<typeof makeProduct>[1]) => score(makeProduct(v, o));
const bev = (v: NutrientValues, ingredients = "water", o: Parameters<typeof makeProduct>[1] = {}) =>
  score(makeProduct(v, { type: "beverage", ingredients, ...o }));

function expectInvariant(r: ScoreResult) {
  expect(r.general!.score).toBe(roundHalfUp(100 + sumPoints(lines(r).map((l) => l.points))));
}

describe("baseline", () => {
  it("a neutral product scores 100 with a line per rule", () => {
    const r = general({});
    expect(r.general!.score).toBe(100);
    expect(r.rulesVersion).toBe("0.4.2");
    expect(lines(r).map((l) => l.ruleId)).toEqual([
      "N-SUGAR", "N-SATFAT", "N-SODIUM", "N-ENERGY", "N-TRANS", "B-FIBER", "B-PROTEIN", "B-FVL", "P-NOVA",
    ]);
  });
});

describe("step 1: general nutrient penalties (§5.4.1)", () => {
  it.each([
    ["N-SUGAR", { sugarsAdded: 5 }, 0],
    ["N-SUGAR", { sugarsAdded: 22.5 }, -18],
    ["N-SUGAR", { sugarsAdded: 45 }, -30],
    ["N-SUGAR", { sugarsAdded: 90 }, -30],
    ["N-SATFAT", { saturatedFat: 1.5 }, 0],
    ["N-SATFAT", { saturatedFat: 5 }, -18],
    ["N-SATFAT", { saturatedFat: 10 }, -30],
    ["N-SODIUM", { sodium: 120 }, 0],
    ["N-SODIUM", { sodium: 600 }, -18],
    ["N-SODIUM", { sodium: 1200 }, -30],
    ["N-ENERGY", { energy: 100 }, 0],
    ["N-ENERGY", { energy: 300 }, -7.5],
    ["N-ENERGY", { energy: 550 }, -15],
  ] as const)("%s %o → %d", (id, v, expected) => {
    expect(pts(general(v), id)).toBe(expected);
  });

  it("N-SUGAR falls back to total sugars, flagged, and lowers confidence", () => {
    const r = general({ sugarsAdded: null, sugarsTotal: 22.5 });
    const l = lineOf(r, "N-SUGAR")!;
    expect(l.points).toBe(-18);
    expect(l.fallback).toBe("sugars_total");
    expect(l.label).toMatch(/added sugars unknown/);
    expect(r.confidence).toEqual({ level: "medium", reasons: ["sugars_total_fallback"] });
  });

  it("N-SUGAR prefers added sugars over total sugars", () => {
    const l = lineOf(general({ sugarsAdded: 0, sugarsTotal: 40 }), "N-SUGAR")!;
    expect(l.points).toBe(0);
    expect(l.fallback).toBeUndefined();
  });

  it("N-TRANS: −15 flat at ≥ 0.2 g, 0 below, unknown when missing", () => {
    expect(pts(general({ transFat: 0.2 }), "N-TRANS")).toBe(-15);
    expect(pts(general({ transFat: 0.19 }), "N-TRANS")).toBe(0);
    const u = lineOf(general({ transFat: null }), "N-TRANS")!;
    expect(u).toMatchObject({ status: "unknown", points: 0 });
  });

  it("records the per-100 input on the line", () => {
    expect(lineOf(general({ sodium: 500 }), "N-SODIUM")!.input).toEqual({
      value: 500, unit: "mg", basis: "per100g", source: "off",
    });
  });
});

describe("type-specific overrides (§5.4.3)", () => {
  it.each([
    [{ sugarsAdded: 1 }, 0],
    [{ sugarsAdded: 5 }, -30],
    [{ sugarsAdded: 7.5 }, -45],
    [{ sugarsAdded: 10 }, -60],
    [{ sugarsAdded: 20 }, -60],
  ] as const)("beverage N-SUGAR %o → %d", (v, expected) => {
    expect(pts(bev({ ...v, energy: 0 }), "N-SUGAR")).toBe(expected);
  });

  it("beverage N-ENERGY: 0 at ≤ 5 kcal, −22.5 at ≥ 45 kcal", () => {
    expect(pts(bev({ energy: 5 }), "N-ENERGY")).toBe(0);
    expect(pts(bev({ energy: 25 }), "N-ENERGY")).toBe(-11.3);
    expect(pts(bev({ energy: 45 }), "N-ENERGY")).toBe(-22.5);
  });

  it("N-SWEETENER: −15 for non-nutritive sweeteners in beverages only; sugar alcohols don't count (D24, D30)", () => {
    expect(pts(bev({ energy: 0 }, "carbonated water, aspartame"), "N-SWEETENER")).toBe(-15);
    expect(pts(bev({ energy: 0 }, "water, erythritol"), "N-SWEETENER")).toBe(0);
    expect(pts(general({}, { ingredients: "oats, sucralose" }), "N-SWEETENER")).toBeUndefined();
  });

  it("fats & nuts: N-SATFAT uses the sat/total fat ratio", () => {
    const fn = (sat: number, total: number | null) =>
      score(makeProduct({ saturatedFat: sat, totalFat: total }, { type: "fats_nuts" }));
    expect(pts(fn(10, 100), "N-SATFAT")).toBe(0);
    expect(pts(fn(30, 100), "N-SATFAT")).toBe(-18);
    expect(pts(fn(64, 100), "N-SATFAT")).toBe(-30);
    const unknownTotal = lineOf(fn(5, null), "N-SATFAT")!;
    expect(unknownTotal.points).toBe(-18);
    expect(unknownTotal.label).toMatch(/total fat unknown/);
    expect(pts(fn(5, 0), "N-SATFAT")).toBe(-18);
  });

  it("fats & nuts: full general N-ENERGY penalty (max −15, D28)", () => {
    expect(pts(score(makeProduct({ energy: 900 }, { type: "fats_nuts" })), "N-ENERGY")).toBe(-15);
    expect(pts(score(makeProduct({ energy: 300 }, { type: "fats_nuts" })), "N-ENERGY")).toBe(-7.5);
  });
});

describe("step 2: bonuses (§5.4.2)", () => {
  it.each([
    ["B-FIBER", { fiber: 1 }, 0],
    ["B-FIBER", { fiber: 3 }, 3],
    ["B-FIBER", { fiber: 6 }, 5],
    ["B-PROTEIN", { protein: 2 }, 0],
    ["B-PROTEIN", { protein: 8 }, 2.5],
    ["B-PROTEIN", { protein: 16 }, 4],
  ] as const)("%s %o → %d", (id, v, expected) => {
    expect(pts(general(v), id)).toBe(expected);
  });

  it("unknown fiber / protein → unknown lines, 0 points, confidence lowered", () => {
    const r = general({ fiber: null, protein: null });
    expect(lineOf(r, "B-FIBER")).toMatchObject({ status: "unknown", points: 0 });
    expect(lineOf(r, "B-PROTEIN")).toMatchObject({ status: "unknown", points: 0 });
    expect(r.confidence.level).toBe("low");
  });

  it("B-PROTEIN is disabled when sugar + sat fat + sodium ≤ −25", () => {
    const gated = general({ protein: 16, sugarsAdded: 22.5, sodium: 280 }); // −18 − 6 = −24
    expect(lineOf(gated, "B-PROTEIN")!.status).toBe("applied");
    const off = general({ protein: 16, sugarsAdded: 22.5, sodium: 307 }); // −18 − 7 = −25
    expect(lineOf(off, "B-PROTEIN")).toMatchObject({ status: "disabled", points: 0 });
  });

  it("B-PROTEIN for beverages: dairy and soy milk only (D23)", () => {
    expect(pts(bev({ protein: 8 }, "skim milk"), "B-PROTEIN")).toBe(2.5);
    expect(pts(bev({ protein: 8 }, "soymilk (filtered water, whole soybeans)"), "B-PROTEIN")).toBe(2.5);
    expect(lineOf(bev({ protein: 8 }, "oatmilk (water, oats)"), "B-PROTEIN")!.status).toBe("disabled");
    expect(lineOf(bev({ protein: 8 }, "almond milk"), "B-PROTEIN")!.status).toBe("disabled");
    expect(lineOf(bev({ protein: 8 }, ""), "B-PROTEIN")!.status).toBe("disabled");
  });

  it("fiber and protein bonuses are halved for NOVA 4 products (D28)", () => {
    const r = general({ fiber: 6, protein: 16 }, { nova: { status: "official", group: 4, source: "off" } });
    expect(pts(r, "B-FIBER")).toBe(2.5);
    expect(pts(r, "B-PROTEIN")).toBe(2);
    expect(lineOf(r, "B-FIBER")!.label).toMatch(/halved: NOVA 4/);
    expect(pts(general({ fiber: 6 }, { nova: { status: "official", group: 3, source: "off" } }), "B-FIBER")).toBe(5);
  });

  it("B-FVL applies only when the source gives a percentage", () => {
    expect(lineOf(general({}), "B-FVL")).toMatchObject({ status: "unknown", points: 0 });
    expect(pts(general({}, { fvl: 60 }), "B-FVL")).toBe(5);
    expect(pts(general({}, { fvl: 80 }), "B-FVL")).toBe(10);
  });
});

describe("step 3: processing & additives (§5.5)", () => {
  it.each([[1, 0], [2, 0], [3, -15], [4, -20]] as const)("P-NOVA official group %d → %d", (g, p) => {
    expect(pts(general({}, { nova: { status: "official", group: g, source: "off" } }), "P-NOVA")).toBe(p);
  });

  it("P-NOVA estimates from ingredients when unknown, and shows the markers", () => {
    const r = general({}, { nova: { status: "unknown" }, ingredients: "flour, high fructose corn syrup" });
    expect(r.nova).toEqual({ status: "estimated", group: 4, markers: ["high fructose corn syrup"] });
    expect(lineOf(r, "P-NOVA")!.label).toMatch(/estimated: high fructose corn syrup/);
    const pre = general({}, { nova: { status: "estimated", group: 3, markers: [], source: "derived" } });
    expect(lineOf(pre, "P-NOVA")!.label).toBe("Processing: NOVA 3 (estimated)");
  });

  const run = (dict: ReturnType<typeof entry>[], ingredients: string, v: NutrientValues = {}) =>
    score(makeProduct(v, { ingredients }), { additives: dict });

  it("caution and limit tiers never change the score", () => {
    const r = run(
      [entry({ id: "c", names: ["sulfites"], riskTier: "caution" }), entry({ id: "l", names: ["salt"], riskTier: "limit" })],
      "oats, sulfites, salt",
    );
    expect(r.general!.score).toBe(100);
    expect(lines(r).filter((l) => l.ruleId === "P-ADDITIVE").map((l) => l.status)).toEqual(["note", "note"]);
    expect(r.additives.map((a) => [a.additiveId, a.warning])).toEqual([
      ["c", "Test explanation."],
      ["l", undefined],
    ]);
  });

  it("safe tier adds no line", () => {
    const r = run([entry({ id: "s", names: ["citric acid"], riskTier: "safe" })], "water, citric acid");
    expect(lines(r).some((l) => l.ruleId === "P-ADDITIVE")).toBe(false);
    expect(r.additives).toHaveLength(1);
  });

  it("avoid tier: −8 each, total never below −30", () => {
    const dict = ["a", "b", "c", "d", "e"].map((id) => entry({ id, names: [`add${id}`], riskTier: "avoid" }));
    const three = run(dict, "adda, addb, addc");
    expect(lines(three).filter((l) => l.ruleId === "P-ADDITIVE").map((l) => l.points)).toEqual([-8, -8, -8]);
    expect(lineOf(three, "P-ADDITIVE-CAP")).toBeUndefined();
    const five = run(dict, "adda, addb, addc, addd, adde");
    expect(pts(five, "P-ADDITIVE-CAP")).toBe(10);
    const avoidTotal = sumPoints(
      lines(five).filter((l) => l.ruleId.startsWith("P-ADDITIVE")).map((l) => l.points),
    );
    expect(avoidTotal).toBe(-30);
    expect(lineOf(five, "P-ADDITIVE")!.label).toMatch(/evidence: limited/);
  });

  it("P-REVOKED: −25 each, never capped, with banner wording per status", () => {
    const dict = [
      entry({ id: "bvo", names: ["brominated vegetable oil"], riskTier: "revoked", regulatoryStatus: { us: "revoked" } }),
      entry({ id: "pho", names: ["partially hydrogenated oil"], riskTier: "avoid", regulatoryStatus: { us: "no_longer_gras" } }),
      ...["a", "b", "c", "d"].map((id) => entry({ id, names: [`add${id}`], riskTier: "avoid" })),
    ];
    const r = run(dict, "brominated vegetable oil, partially hydrogenated oil, adda, addb, addc, addd", { transFat: 1 });
    expect(lines(r).filter((l) => l.ruleId === "P-REVOKED").map((l) => l.points)).toEqual([-25, -25]);
    expect(pts(r, "P-ADDITIVE-CAP")).toBe(2);
    expect(r.banners).toEqual([
      { kind: "revoked", additiveId: "bvo", message: "brominated vegetable oil: No longer authorized by FDA for use in food" },
      { kind: "no_longer_gras", additiveId: "pho", message: "partially hydrogenated oil: FDA determined this is no longer generally recognized as safe" },
    ]);
    // PHO scores through P-REVOKED, so N-TRANS is skipped (D19)
    expect(lineOf(r, "N-TRANS")).toMatchObject({ status: "note", points: 0 });
  });

  it("N-TRANS is not skipped for revoked additives other than PHOs", () => {
    const r = run(
      [entry({ id: "bvo", names: ["bvo"], riskTier: "revoked", regulatoryStatus: { us: "revoked" } })],
      "water, bvo",
      { transFat: 1 },
    );
    expect(pts(r, "N-TRANS")).toBe(-15);
  });
});

describe("step 3: P-REFINED-GRAIN (D28)", () => {
  it("−12 when the first grain or starch is refined, with the grain named (D30)", () => {
    const r = general({}, { ingredients: "unbleached enriched flour (wheat flour, niacin), sugar" });
    expect(lineOf(r, "P-REFINED-GRAIN")).toMatchObject({ step: 3, status: "applied", points: -12 });
    expect(lineOf(r, "P-REFINED-GRAIN")!.label).toMatch(/wheat flour/);
    expect(r.general!.score).toBe(88);
  });
  it("no line when the first grain is whole, or there is no grain", () => {
    expect(lineOf(general({}, { ingredients: "whole wheat flour, enriched flour" }), "P-REFINED-GRAIN")).toBeUndefined();
    expect(lineOf(general({}, { ingredients: "potatoes, oil, salt" }), "P-REFINED-GRAIN")).toBeUndefined();
  });
});

describe("step 4: caps (§5.5)", () => {
  it("plain still or sparkling water is exempt from beverage caps (D21)", () => {
    expect(bev({ energy: 0 }, "carbonated water").general!.score).toBe(100);
    expect(lines(bev({ energy: 0 }, "water")).some((l) => l.ruleId.startsWith("CAP-"))).toBe(false);
  });

  it("C-BEV-OTHER caps other beverages at 85", () => {
    const r = bev({ energy: 0 }, "water, natural flavor");
    expect(r.general!.score).toBe(85);
    expect(lineOf(r, "CAP-C-BEV-OTHER")).toMatchObject({ status: "applied", points: -15 });
  });

  it("unsweetened tea, black coffee and plain milk are exempt from C-BEV-OTHER", () => {
    expect(bev({ energy: 0 }, "brewed tea").general!.score).toBe(100);
    expect(bev({ energy: 0 }, "brewed coffee").general!.score).toBe(100);
    expect(bev({ energy: 0 }, "skim milk, vitamin d3").general!.score).toBe(100);
  });

  it.each([
    ["added sugars on the label", { sugarsAdded: 0.5 }, "water, natural flavor"],
    ["an added-sugar ingredient (D26)", { sugarsAdded: null, sugarsTotal: 0.5 }, "oatmilk (water, oat extract), cane sugar"],
    ["fruit juice sugars (D22)", { sugarsAdded: 0 }, "100% orange juice"],
  ] as const)("C-BEV-SWEET (sugary drink, cap 40) triggers from %s, and the lower cap wins", (_, v, ing) => {
    const r = bev({ energy: 0, ...v }, ing);
    expect(r.general!.score).toBe(40);
    expect(lineOf(r, "CAP-C-BEV-SWEET")!.status).toBe("applied");
    expect(lineOf(r, "CAP-C-BEV-OTHER")).toMatchObject({ status: "note", points: 0 });
    expectInvariant(r);
  });

  it.each([
    ["a non-nutritive sweetener", "carbonated water, sucralose"],
    ["a sugar alcohol", "water, erythritol"],
  ] as const)("C-BEV-SWEETENER (cap 35) triggers from %s (D28, D30)", (_, ing) => {
    const r = bev({ energy: 0 }, ing);
    expect(r.general!.score).toBe(35);
    expect(lineOf(r, "CAP-C-BEV-SWEETENER")!.status).toBe("applied");
    expect(lineOf(r, "CAP-C-BEV-SWEET")).toBeUndefined();
  });

  it("a drink with both sugar and sweetener gets the lower (sweetener) cap; the other is a note", () => {
    const r = bev({ energy: 0 }, "water, sugar, sucralose");
    expect(r.general!.score).toBe(35);
    expect(lineOf(r, "CAP-C-BEV-SWEETENER")!.status).toBe("applied");
    expect(lineOf(r, "CAP-C-BEV-SWEET")).toMatchObject({ status: "note", points: 0 });
  });

  it("lactose in plain dairy milk does not trigger C-BEV-SWEET", () => {
    const r = bev({ energy: 0, sugarsTotal: 5, sugarsAdded: 0 }, "milk");
    expect(lineOf(r, "CAP-C-BEV-SWEET")).toBeUndefined();
  });

  it("a cap below the running total is a 0-point note", () => {
    const r = bev({ energy: 5, sugarsAdded: 10 }, "water, sugar", {
      nova: { status: "official", group: 3, source: "off" },
    }); // 100 − 60 − 15 = 25 < 40
    expect(lineOf(r, "CAP-C-BEV-SWEET")).toMatchObject({ status: "note", points: 0 });
    expect(r.general!.score).toBe(25);
  });

  it("caps never apply to non-beverages", () => {
    expect(lines(general({ sugarsAdded: 1 }, { ingredients: "sugar" })).some((l) => l.ruleId.startsWith("CAP-"))).toBe(false);
  });
});

describe("steps 6–7: round half up, clamp (§5.1)", () => {
  it("clamps to 1 and emits a CLAMP line", () => {
    const dict = ["a", "b", "c"].map((id) =>
      entry({ id, names: [`rev${id}`], riskTier: "revoked", regulatoryStatus: { us: "revoked" } }),
    );
    const r = score(
      makeProduct(
        { sugarsAdded: 45, saturatedFat: 10, sodium: 1200, energy: 600, transFat: 1 },
        { ingredients: "reva, revb, revc", nova: { status: "official", group: 4, source: "off" } },
      ),
      { additives: dict },
    );
    expect(r.general!.score).toBe(1);
    const clamp = lineOf(r, "CLAMP")!;
    expect(clamp.step).toBe(7);
    expect(Number.isInteger(clamp.points)).toBe(true);
    expectInvariant(r);
  });

  it("rounds the 1-decimal total half up", () => {
    // N-SUGAR at 9.375 g = −4.5 → 95.5 → 96
    const r = general({ sugarsAdded: 9.375 });
    expect(pts(r, "N-SUGAR")).toBe(-4.5);
    expect(r.general!.score).toBe(96);
  });
});

describe("bands (B1)", () => {
  it.each([[100, "Excellent"], [80, "Excellent"], [79, "Good"], [60, "Good"], [59, "Fair"], [40, "Fair"], [39, "Poor"], [20, "Poor"], [19, "Very Poor"], [1, "Very Poor"]] as const)(
    "%d → %s",
    (s, band) => expect(bandFor(s, RULES)).toBe(band),
  );
});

describe("required data, confidence, origin (§5.8)", () => {
  it.each([
    ["energy", { energy: null }],
    ["saturatedFat", { saturatedFat: null }],
    ["sodium", { sodium: null }],
    ["sugars", { sugarsAdded: null, sugarsTotal: null }],
  ] as const)("missing %s → no Health Score", (field, v) => {
    const r = general(v);
    expect(r.general).toBeNull();
    expect(r.missing).toEqual([field]);
  });

  it("missing ingredients → no Health Score and NOVA unknown", () => {
    const r = general({}, { ingredients: null, nova: { status: "unknown" } });
    expect(r.general).toBeNull();
    expect(r.missing).toEqual(["ingredients"]);
    expect(r.nova).toEqual({ status: "unknown" });
  });

  it("per-serving values are converted to per 100 using the serving size; no serving → no score", () => {
    const r = general({ sodium: 150 }, { basis: "perServing", serving: 25 }); // 600 mg / 100 g
    expect(pts(r, "N-SODIUM")).toBe(-18);
    const none = general({ sodium: 150 }, { basis: "perServing", serving: null });
    expect(none.general).toBeNull();
    expect(none.missing).toContain("servingSize");
  });

  it("confidence: 0 reasons high, ≥ 2 low; origin follows field sources", () => {
    expect(general({}).confidence).toEqual({ level: "high", reasons: [] });
    expect(general({ transFat: null, fiber: null }).confidence.level).toBe("low");
    expect(general({}).origin).toBe("database");
    expect(general({}, { source: "manual" }).origin).toBe("user_provided");
  });

  it("rejects products that break the contract (Zod at the core boundary)", () => {
    const bad = makeProduct({});
    (bad.nutrients.sodium as { value: number }).value = -1;
    expect(() => score(bad)).toThrow();
  });
});

describe("determinism", () => {
  it("same input → identical output", () => {
    const p = makeProduct({ sugarsAdded: 12.3, sodium: 432, fiber: 2.2 }, { ingredients: "oats, sugar, salt" });
    expect(score(p)).toEqual(score(structuredClone(p)));
  });
  it("every line keeps at most one decimal", () => {
    const r = general({ sugarsAdded: 7.77, saturatedFat: 3.33, sodium: 333, energy: 222, fiber: 2.22, protein: 5.55 });
    for (const l of lines(r) as BreakdownLine[]) expect(Math.round(l.points * 10)).toBeCloseTo(l.points * 10, 9);
  });
});

describe("step 3: P-ADDITIVE-UNREVIEWED (§5.1 principle, D33)", () => {
  it("adds one 0-point note naming additives with no dictionary entry; the score doesn't change", () => {
    const plain = general({}, { ingredients: "oats, salt" });
    const r = general({}, { ingredients: "oats, salt, konjac gum, potassium benzoate" });
    expect(lineOf(r, "P-ADDITIVE-UNREVIEWED")).toMatchObject({ step: 3, status: "note", points: 0, rationaleKey: "additive.unreviewed" });
    expect(lineOf(r, "P-ADDITIVE-UNREVIEWED")!.label).toBe("Not yet reviewed (no points): konjac gum, potassium benzoate");
    expect(r.unreviewedAdditives).toEqual(["konjac gum", "potassium benzoate"]);
    expect(r.general!.score).toBe(plain.general!.score);
    expectInvariant(r);
  });

  it("no line and an empty list when nothing is unreviewed", () => {
    const r = general({}, { ingredients: "oats, salt" });
    expect(lineOf(r, "P-ADDITIVE-UNREVIEWED")).toBeUndefined();
    expect(r.unreviewedAdditives).toEqual([]);
  });

  it("an additive covered by the dictionary in use is scored, not flagged", () => {
    const additives = [entry({ id: "e320", names: ["bha"], riskTier: "avoid" })];
    const r = score(makeProduct({}, { ingredients: "oats, bha, xanthan gum" }), { additives });
    expect(pts(r, "P-ADDITIVE")).toBe(-8);
    expect(r.unreviewedAdditives).toEqual(["xanthan gum"]);
  });

  it("production (verified entries only) flags additives whose entries are still unverified", () => {
    const additives = productionDictionary([entry({ id: "e320", names: ["bha"], riskTier: "avoid", verification: "unverified" })]);
    const r = score(makeProduct({}, { ingredients: "oats, bha" }), { additives });
    expect(r.unreviewedAdditives).toContain("bha");
  });

  it("flags additives even when required data is missing (no Health Score)", () => {
    const r = score(makeProduct({ sodium: null }, { ingredients: "oats, konjac gum" }));
    expect(r.general).toBeNull();
    expect(r.unreviewedAdditives).toEqual(["konjac gum"]);
  });
});

describe("allergens in the result (§5.9, C3)", () => {
  it("lists all nine allergens, even when there is no Health Score", () => {
    const r = score(makeProduct({ sodium: null }, { ingredients: "wheat flour, sesame seeds" }));
    expect(r.general).toBeNull();
    expect(r.allergens.filter((a) => a.state === "detected").map((a) => a.allergen)).toEqual(["wheat", "sesame"]);
    expect(r.allergens).toHaveLength(9);
  });

  it("allergens never change the general score", () => {
    expect(general({}, { ingredients: "oats, milk" }).general!.score).toBe(general({}, { ingredients: "oats" }).general!.score);
  });
});

describe("claims in the result (§5.7, §5.9)", () => {
  it("returns one verdict per claim and never changes the score", () => {
    const base = makeProduct({ sodium: 500 }, { ingredients: "oats, salt" });
    const withClaim = { ...base, claims: [{ claimId: "low_sodium" as const, source: "off_label" as const }] };
    const r = score(withClaim);
    expect(r.claims).toMatchObject([{ claimId: "low_sodium", verdict: "inconsistent" }]);
    expect(r.general!.score).toBe(score(base).general!.score);
  });
});

describe("verification gate (D29)", () => {
  it("production scoring ignores unverified (calibration-only) dictionary entries", () => {
    expect(DEFAULT_ADDITIVES).toEqual(productionDictionary(ADDITIVE_DICTIONARY));
    const all = [entry({ id: "e320", names: ["bha"], riskTier: "avoid", verification: "unverified" })];
    const p = makeProduct({}, { ingredients: "flour, bha" });
    expect(lineOf(score(p, { additives: productionDictionary(all) }), "P-ADDITIVE")).toBeUndefined();
    expect(pts(score(p, { additives: all }), "P-ADDITIVE")).toBe(-8);
  });
});
