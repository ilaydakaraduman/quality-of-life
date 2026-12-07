/**
 * Personal score, from SPEC §5.1 step 5 (start from the unrounded step-4 total; adjustments from the original
 * general lines; +5 limit; round; clamp), §5.6 (profile table, combining rule), C1–C3 (presets, "Your score",
 * Avoid banner replaces the number, amber warnings, three allergen states), and the author's decisions D37
 * (no Health Score → no number but warnings; unknown list → "Can't confirm"; net carbs fall back to total
 * carbs when fiber is unknown; drinks use the same net-carb numbers per 100 mL).
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { makeProduct, type NutrientValues } from "./__fixtures__/product";
import { roundHalfUp, sumPoints } from "./math";
import { RULES_V0_4_0 } from "./rules";
import { score } from "./score";
import type { Allergen, ClaimInput, Preset, Profile, NormalizedProduct } from "@/core/types";
import type { ScoreResult } from "./types";

type Opts = NonNullable<Parameters<typeof makeProduct>[1]>;
const profile = (presets: Preset[] = [], allergens: Allergen[] = []): Profile => ({ presets, allergens });
const run = (v: NutrientValues, o: Opts, p: Profile, rules = RULES_V0_4_0) => score(makeProduct(v, o), { profile: p, rules });
const personal = (r: ScoreResult) => r.personal!;
const line = (r: ScoreResult, id: string) => personal(r).lines.find((l) => l.ruleId === id);
const generalLine = (r: ScoreResult, id: string) => r.general!.lines.find((l) => l.ruleId === id)!;
const invariant = (r: ScoreResult) =>
  expect(personal(r).score).toBe(roundHalfUp(100 + sumPoints(personal(r).lines.map((l) => l.points))));
const diabetic = profile(["diabetic"]);

describe("when there is a personal result (C2)", () => {
  it("none without a profile or with an empty one", () => {
    expect(score(makeProduct()).personal).toBeUndefined();
    expect(score(makeProduct(), { profile: profile() }).personal).toBeUndefined();
  });

  it("a profile never changes the general score", () => {
    const v = { sugarsAdded: 22.5, sodium: 600, totalCarbs: 40 };
    const general = score(makeProduct(v)).general;
    expect(run(v, {}, profile(["diabetic", "low_sodium"])).general).toEqual(general);
  });

  it("personal lines = general lines (without the general CLAMP) + profile lines", () => {
    const r = run({ sugarsAdded: 22.5 }, {}, diabetic);
    const ids = personal(r).lines.map((l) => l.ruleId);
    expect(ids.slice(0, r.general!.lines.length)).toEqual(r.general!.lines.map((l) => l.ruleId));
    expect(ids.slice(r.general!.lines.length)).toEqual(["PR-SUGAR", "PR-NETCARB", "PR-FIBER"]);
    invariant(r);
  });
});

describe("diabetic (§5.6)", () => {
  it("PR-SUGAR = 0.5 × the original N-SUGAR points (sugar × 1.5)", () => {
    const r = run({ sugarsAdded: 22.5 }, {}, diabetic);
    expect(generalLine(r, "N-SUGAR").points).toBe(-18);
    expect(line(r, "PR-SUGAR")).toMatchObject({ step: 5, status: "applied", points: -9 });
    expect(personal(r).score).toBe(r.general!.score - 9);
  });

  it.each([
    [{ totalCarbs: 10, fiber: 0 }, 0],
    [{ totalCarbs: 30, fiber: 0 }, -5],
    [{ totalCarbs: 60, fiber: 10 }, -10],
    [{ totalCarbs: 90, fiber: 0 }, -10],
  ] as const)("PR-NETCARB: net carbs (total − fiber) %j → %d (0 at ≤ 10 g, −10 at ≥ 50 g per 100 g)", (v, pts) => {
    expect(line(run(v, {}, diabetic), "PR-NETCARB")!.points).toBe(pts);
  });

  it("PR-NETCARB uses total carbs when fiber is unknown, labeled as an estimate (D37)", () => {
    const l = line(run({ totalCarbs: 30, fiber: null }, {}, diabetic), "PR-NETCARB")!;
    expect(l).toMatchObject({ status: "applied", points: -5 });
    expect(l.label).toMatch(/estimate/i);
  });

  it("PR-NETCARB is unknown (0 points) when total carbs are unknown (§5.2)", () => {
    expect(line(run({ totalCarbs: null }, {}, diabetic), "PR-NETCARB")).toMatchObject({ status: "unknown", points: 0 });
  });

  it("drinks use the same net-carb numbers per 100 mL (D37)", () => {
    const r = run({ totalCarbs: 30, energy: 0 }, { type: "beverage", ingredients: "water" }, diabetic);
    expect(line(r, "PR-NETCARB")!.points).toBe(-5);
  });

  it("PR-FIBER = 0.25 × the original B-FIBER points, kept to 1 decimal", () => {
    const r = run({ fiber: 6 }, {}, diabetic);
    expect(generalLine(r, "B-FIBER").points).toBe(5);
    expect(line(r, "PR-FIBER")!.points).toBe(1.3);
    invariant(r);
  });

  it("PR-FIBER is unknown when B-FIBER is unknown", () => {
    expect(line(run({ fiber: null }, {}, diabetic), "PR-FIBER")).toMatchObject({ status: "unknown", points: 0 });
  });
});

describe("diabetic drinks use total sugars (D38)", () => {
  const drink = (v: NutrientValues, ingredients = "water, orange juice") =>
    run({ energy: 0, ...v }, { type: "beverage", ingredients }, diabetic);

  it("PR-SUGAR = 0.5 × the drink sugar penalty on TOTAL sugars (juice sugar counts)", () => {
    const r = drink({ sugarsTotal: 7.5, sugarsAdded: 0 });
    expect(generalLine(r, "N-SUGAR").points).toBe(0); // general score still uses added sugars
    expect(line(r, "PR-SUGAR")).toMatchObject({ status: "applied", points: -22.5 }); // 0.5 × −45
    expect(line(r, "PR-SUGAR")!.label).toMatch(/total sugars/i);
    invariant(r);
  });

  it("when added = total, the line is the same as before", () => {
    expect(line(drink({ sugarsTotal: 7.5, sugarsAdded: 7.5 }, "water, sugar"), "PR-SUGAR")!.points).toBe(-22.5);
  });

  it("falls back to the added-sugar line, labeled, when total sugars are unknown", () => {
    const l = line(drink({ sugarsTotal: null, sugarsAdded: 7.5 }, "water, sugar"), "PR-SUGAR")!;
    expect(l).toMatchObject({ status: "applied", points: -22.5 });
    expect(l.label).toMatch(/total sugars unknown; added sugars used/i);
  });

  it("non-drinks keep 0.5 × N-SUGAR (added sugars)", () => {
    const r = run({ sugarsTotal: 30, sugarsAdded: 5 }, {}, diabetic);
    expect(generalLine(r, "N-SUGAR").points).toBe(0);
    expect(line(r, "PR-SUGAR")!.points).toBe(0);
  });

  it("the general score of a drink never changes", () => {
    const v = { sugarsTotal: 9.17, sugarsAdded: 0, energy: 46 };
    const o = { type: "beverage" as const, ingredients: "100% pure squeezed orange juice" };
    expect(run(v, o, diabetic).general).toEqual(score(makeProduct(v, o)).general);
  });
});

describe("low-sodium (§5.6)", () => {
  it("PR-SODIUM = 0.5 × the original N-SODIUM points", () => {
    const r = run({ sodium: 600 }, {}, profile(["low_sodium"]));
    expect(generalLine(r, "N-SODIUM").points).toBe(-18);
    expect(line(r, "PR-SODIUM")).toMatchObject({ step: 5, points: -9 });
    expect(line(r, "PR-SUGAR")).toBeUndefined();
  });
});

describe("combining profiles (§5.6)", () => {
  it("diabetic + low-sodium don't compound: each line comes from the original general line", () => {
    const r = run({ sugarsAdded: 22.5, sodium: 600 }, {}, profile(["diabetic", "low_sodium"]));
    expect(line(r, "PR-SUGAR")!.points).toBe(-9);
    expect(line(r, "PR-SODIUM")!.points).toBe(-9);
    expect(personal(r).score).toBe(r.general!.score - 18);
    invariant(r);
  });

  it("a preset listed twice adds its lines once", () => {
    const r = run({ sugarsAdded: 22.5 }, {}, profile(["diabetic", "diabetic"]));
    expect(personal(r).lines.filter((l) => l.ruleId === "PR-SUGAR")).toHaveLength(1);
  });
});

describe("step 5 starts from the unrounded step-4 total (§5.1)", () => {
  it("a capped drink: adjustments add to the capped total, computed from the uncapped N-SUGAR line", () => {
    const r = run({ sugarsAdded: 3, sugarsTotal: 3, energy: 5 }, { type: "beverage", ingredients: "water, sugar" }, diabetic);
    expect(generalLine(r, "N-SUGAR").points).toBe(-15);
    expect(r.general!.score).toBe(40); // sugary-drink cap
    expect(line(r, "PR-SUGAR")!.points).toBe(-7.5);
    expect(personal(r).score).toBe(33); // round(40 − 7.5)
    invariant(r);
  });
});

describe("PR-LIMIT and CLAMP (§5.1, C2)", () => {
  it("PR-LIMIT brings the personal total down to exactly general step-4 total + 5", () => {
    const rules = { ...RULES_V0_4_0, profile: { ...RULES_V0_4_0.profile, diabeticFiberFactor: 2 } };
    const r = run({ fiber: 6, energy: 0 }, {}, diabetic, rules); // step-4 total 105, PR-FIBER +10
    expect(line(r, "PR-FIBER")!.points).toBe(10);
    expect(line(r, "PR-LIMIT")).toMatchObject({ step: 5, points: -5 });
    expect(line(r, "CLAMP")).toMatchObject({ step: 7, points: -10 });
    expect(personal(r).score).toBe(100);
    invariant(r);
  });

  it("no PR-LIMIT line when the limit isn't reached", () => {
    expect(line(run({ fiber: 6 }, {}, diabetic), "PR-LIMIT")).toBeUndefined();
  });

  it("CLAMP lifts a personal total below 1; the general CLAMP isn't carried over", () => {
    const v = { sugarsAdded: 45, saturatedFat: 10, sodium: 1200, energy: 550 };
    const r = run(v, {}, diabetic);
    expect(r.general!.score).toBe(1);
    expect(personal(r).lines.filter((l) => l.ruleId === "CLAMP")).toHaveLength(1);
    expect(personal(r).score).toBe(1);
    invariant(r);
  });
});

describe("no Health Score (D37)", () => {
  it("no personal number, but warnings are still computed", () => {
    const r = run({ sodium: null }, { ingredients: "wheat flour, sesame seeds" }, profile(["diabetic"], ["sesame"]));
    expect(r.general).toBeNull();
    expect(personal(r)).toMatchObject({ score: null, lines: [], verdict: "avoid", display: "avoid" });
    expect(personal(r).warnings[0]).toMatchObject({ severity: "avoid", message: "Avoid: contains sesame" });
  });
});

describe("allergen warnings (C3, §5.6)", () => {
  const allergy = (ingredients: string | null, a: Allergen, statement?: NormalizedProduct["allergenStatement"]) =>
    run({}, { ingredients, allergenStatement: statement }, profile([], [a]));

  it("detected → Avoid banner replaces the number; the score is still computed", () => {
    const r = allergy("chickpeas, tahini", "sesame");
    expect(personal(r)).toMatchObject({ verdict: "avoid", display: "avoid" });
    expect(personal(r).score).toBe(r.general!.score);
    expect(personal(r).warnings).toEqual([
      { kind: "allergen", severity: "avoid", subject: "sesame", message: "Avoid: contains sesame", items: ["tahini"] },
    ]);
  });

  it("may contain → amber warning, the score is displayed", () => {
    const r = allergy("rice, salt. May contain peanuts.", "peanuts");
    expect(personal(r)).toMatchObject({ verdict: "warn", display: "score" });
    expect(personal(r).warnings[0]).toMatchObject({ severity: "warn", message: "May contain peanuts" });
  });

  it("highly refined soybean oil → amber may-contain warning carrying the note (D34)", () => {
    const w = personal(allergy("potatoes, soybean oil", "soy")).warnings[0]!;
    expect(w).toMatchObject({ severity: "warn", message: "May contain soy" });
    expect(w.items.join(" ")).toMatch(/highly refined/i);
  });

  it("coconut caution for tree nuts → amber warning (D34)", () => {
    const w = personal(allergy("sugar, coconut", "tree_nuts")).warnings[0]!;
    expect(w).toMatchObject({ severity: "warn", subject: "tree_nuts" });
    expect(w.items.join(" ")).toMatch(/coconut/i);
  });

  it("unknown → amber 'Can't confirm' warning, never treated as safe", () => {
    const r = allergy(null, "sesame");
    expect(personal(r).verdict).toBe("warn");
    expect(personal(r).warnings[0]).toMatchObject({ severity: "warn", message: "Can't confirm sesame: check the label" });
  });

  it("not detected → no warning, only the 'check the label' note", () => {
    const r = allergy("rice, salt", "sesame");
    expect(personal(r).verdict).toBe("ok");
    expect(personal(r).warnings).toEqual([
      { kind: "allergen", severity: "info", subject: "sesame", message: "No sesame ingredients found; always check the label", items: [] },
    ]);
  });

  it("uses readable names for multi-word allergens", () => {
    expect(personal(allergy("shrimp", "crustacean_shellfish")).warnings[0]!.message).toBe("Avoid: contains crustacean shellfish");
  });

  it("only the selected allergens produce warnings", () => {
    const r = run({}, { ingredients: "milk, wheat flour" }, profile([], ["sesame"]));
    expect(personal(r).warnings.map((w) => w.subject)).toEqual(["sesame"]);
  });
});

describe("vegan / vegetarian / gluten-free warnings (C3, §5.6, D37)", () => {
  it("vegan definite → Avoid: not vegan, listing the ingredients", () => {
    const r = run({}, { ingredients: "sugar, gelatin" }, profile(["vegan"]));
    expect(personal(r)).toMatchObject({ verdict: "avoid", display: "avoid" });
    expect(personal(r).warnings[0]).toMatchObject({ kind: "vegan", severity: "avoid", message: "Avoid: not vegan", items: ["gelatin"] });
  });

  it("vegan ambiguous → Possibly not vegan, with the specific ingredients", () => {
    const r = run({}, { ingredients: "rice, natural flavors" }, profile(["vegan"]));
    expect(personal(r).warnings[0]).toMatchObject({ severity: "warn", message: "Possibly not vegan", items: ["natural flavors"] });
    expect(personal(r).display).toBe("score");
  });

  it("vegan with no ingredient list → Can't confirm", () => {
    expect(personal(run({}, { ingredients: null }, profile(["vegan"]))).warnings[0]).toMatchObject({
      severity: "warn",
      message: "Can't confirm vegan: check the label",
    });
  });

  it("vegetarian definite → Avoid: not vegetarian", () => {
    expect(personal(run({}, { ingredients: "flour, pepperoni" }, profile(["vegetarian"]))).warnings[0]).toMatchObject({
      kind: "vegetarian",
      severity: "avoid",
      message: "Avoid: not vegetarian",
      items: ["pepperoni"],
    });
  });

  it("vegan and vegetarian ok → no warning", () => {
    expect(personal(run({}, { ingredients: "rice, salt" }, profile(["vegan", "vegetarian"]))).warnings).toEqual([]);
  });

  it("gluten-free violation → Avoid: contains gluten", () => {
    expect(personal(run({}, { ingredients: "rice, malted barley flour" }, profile(["gluten_free"]))).warnings[0]).toMatchObject({
      kind: "gluten",
      severity: "avoid",
      message: "Avoid: contains gluten",
      items: ["malted barley flour"],
    });
  });

  it("plain oats with a gluten-free package claim → amber (D37)", () => {
    const claims: ClaimInput[] = [{ claimId: "gluten_free", source: "off_label" }];
    const w = personal(run({}, { ingredients: "whole grain oats", claims }, profile(["gluten_free"]))).warnings[0]!;
    expect(w).toMatchObject({ kind: "gluten", severity: "warn", items: ["whole grain oats"] });
  });

  it("gluten-free with no ingredient list → Can't confirm", () => {
    expect(personal(run({}, { ingredients: null }, profile(["gluten_free"]))).warnings[0]).toMatchObject({
      severity: "warn",
      message: "Can't confirm gluten-free: check the label",
    });
  });

  it("diabetic and low-sodium add no warnings", () => {
    expect(personal(run({}, {}, profile(["diabetic", "low_sodium"]))).warnings).toEqual([]);
  });

  it("verdict is the most severe warning; avoid hides the number", () => {
    const r = run({}, { ingredients: "wheat flour, natural flavors" }, profile(["vegan", "gluten_free"], ["sesame"]));
    expect(personal(r).warnings.map((w) => w.severity)).toEqual(["info", "warn", "avoid"]);
    expect(personal(r)).toMatchObject({ verdict: "avoid", display: "avoid" });
  });
});

describe("properties (§5.10)", () => {
  const nutrients = fc.record({
    energy: fc.double({ min: 0, max: 900, noNaN: true }),
    sugarsAdded: fc.double({ min: 0, max: 100, noNaN: true }),
    saturatedFat: fc.double({ min: 0, max: 100, noNaN: true }),
    sodium: fc.double({ min: 0, max: 5000, noNaN: true }),
    totalCarbs: fc.option(fc.double({ min: 0, max: 100, noNaN: true }), { nil: null }),
    fiber: fc.option(fc.double({ min: 0, max: 50, noNaN: true }), { nil: null }),
  });
  const presets = fc.subarray(["diabetic", "low_sodium", "vegan", "vegetarian", "gluten_free"] as Preset[], { minLength: 1 });
  const type = fc.constantFrom("general" as const, "beverage" as const);

  it("personal = round(100 + Σ lines), within 1..100, and ≤ general + 5", () => {
    fc.assert(
      fc.property(nutrients, presets, type, (v, ps, t) => {
        const r = run(v, { type: t, ingredients: t === "beverage" ? "water, sugar" : "oats, sugar, salt" }, profile(ps));
        const p = personal(r);
        expect(p.score).toBe(roundHalfUp(100 + sumPoints(p.lines.map((l) => l.points))));
        expect(p.score!).toBeGreaterThanOrEqual(1);
        expect(p.score!).toBeLessThanOrEqual(100);
        expect(p.score!).toBeLessThanOrEqual(r.general!.score + 5);
      }),
    );
  });
});

describe("allergenName (UI labels)", () => {
  it("gives readable names", async () => {
    const { allergenName } = await import("./personal");
    expect(allergenName("tree_nuts")).toBe("tree nuts");
    expect(allergenName("crustacean_shellfish")).toBe("crustacean shellfish");
  });
});
