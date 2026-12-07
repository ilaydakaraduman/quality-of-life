/**
 * Claim checker, from SPEC §5.7 (rules, thresholds per serving, three verdicts, unknown → can't verify),
 * §5.9 (output shape), CLAUDE.md wording rules, and the author's decisions D35 (calorie-free, unsweetened,
 * dairy-free, organic, 100 % juice, relative claims, amount statements).
 * The test product's serving is 100 g, so per-serving values equal the per-100 g inputs unless stated.
 */
import { describe, expect, it } from "vitest";
import { detectAllergens } from "@/core/ingredients/allergens";
import { makeProduct, type NutrientValues } from "@/core/scoring/__fixtures__/product";
import type { ClaimInput, NormalizedProduct } from "@/core/types";
import { checkClaims, fdaRound, type ClaimResult } from "./check";

type Opts = NonNullable<Parameters<typeof makeProduct>[1]>;
const claim = (claimId: ClaimInput["claimId"], extra: Partial<ClaimInput> = {}): ClaimInput => ({
  claimId, source: "off_label", ...extra,
});
const run = (p: NormalizedProduct) => checkClaims(p, detectAllergens(p));
const check = (c: ClaimInput, values: NutrientValues = {}, opts: Opts = {}): ClaimResult =>
  run(makeProduct(values, { ...opts, claims: [c] }))[0]!;
const verdict = (c: ClaimInput, values: NutrientValues = {}, opts: Opts = {}) => check(c, values, opts).verdict;
const amount = (nutrient: NonNullable<ClaimInput["stated"]>["nutrient"], value: number, unit: "g" | "mg" | "kcal" = "g") =>
  claim("amount", { stated: { nutrient, value, unit } });

describe("output shape (§5.9)", () => {
  it("one result per claim, in input order, with reason and rule source; printed text carried through", () => {
    const rs = run(makeProduct({}, { claims: [claim("sugar_free", { text: "Zero sugar" }), claim("organic")] }));
    expect(rs.map((r) => r.claimId)).toEqual(["sugar_free", "organic"]);
    expect(rs[0]).toMatchObject({ verdict: "consistent", text: "Zero sugar" });
    for (const r of rs) {
      expect(r.reason.length).toBeGreaterThan(0);
      expect(r.ruleSource.length).toBeGreaterThan(0);
    }
  });

  it("no claims → no results", () => {
    expect(run(makeProduct())).toEqual([]);
  });
});

describe("thresholds are per serving (§5.7)", () => {
  it("converts per-100 g values with the serving size", () => {
    // 1 g sugar per 100 g; a 40 g serving has 0.4 g → sugar-free.
    expect(verdict(claim("sugar_free"), { sugarsTotal: 1 }, { serving: 40 })).toBe("consistent");
    expect(verdict(claim("sugar_free"), { sugarsTotal: 1 }, { serving: 60 })).toBe("inconsistent");
  });

  it("uses per-serving values directly", () => {
    expect(verdict(claim("sugar_free"), { sugarsTotal: 0.4 }, { basis: "perServing", serving: 250 })).toBe("consistent");
  });

  it("can't verify without a serving size when values are per 100 g", () => {
    expect(verdict(claim("sugar_free"), { sugarsTotal: 0 }, { serving: null })).toBe("cant_verify");
  });

  it("can't verify when the nutrient is unknown", () => {
    expect(verdict(claim("low_fat"), { totalFat: null })).toBe("cant_verify");
  });
});

describe("sugar claims (§5.7)", () => {
  it.each([
    [0.4, "consistent"],
    [0.5, "inconsistent"],
  ] as const)("sugar-free: %d g sugars per serving → %s (< 0.5 g, 21 CFR 101.60(c))", (sugars, v) => {
    expect(verdict(claim("sugar_free"), { sugarsTotal: sugars })).toBe(v);
  });

  it("sugar-free uses total sugars, not only added sugars", () => {
    expect(verdict(claim("sugar_free"), { sugarsTotal: 5, sugarsAdded: 0 })).toBe("inconsistent");
  });

  it.each([
    ["oats, salt", "consistent"],
    ["oats, cane sugar", "inconsistent"],
    ["oats, dextrose", "inconsistent"],
    ["oats, tapioca syrup", "inconsistent"],
    ["oats, any syrup", "inconsistent"],
    ["oats, fruit juice concentrate", "inconsistent"],
    ["oats, evaporated cane juice", "inconsistent"],
    ["100% pure squeezed orange juice", "consistent"],
  ] as const)("no added sugar: %j → %s", (ingredients, v) => {
    expect(verdict(claim("no_added_sugar"), {}, { ingredients })).toBe(v);
  });

  it("no added sugar names the sugar ingredient", () => {
    expect(check(claim("no_added_sugar"), {}, { ingredients: "oats, honey" }).reason).toMatch(/honey/);
  });

  it("no added sugar can't be verified without an ingredient list", () => {
    expect(verdict(claim("no_added_sugar"), {}, { ingredients: null })).toBe("cant_verify");
  });

  it("reduced sugar is always can't verify (no reference product)", () => {
    expect(verdict(claim("reduced_sugar"), { sugarsTotal: 0 })).toBe("cant_verify");
  });
});

describe("fat, sodium, fiber, protein thresholds (§5.7)", () => {
  it.each([
    ["fat_free", { totalFat: 0.4 }, "consistent"],
    ["fat_free", { totalFat: 0.5 }, "inconsistent"],
    ["low_fat", { totalFat: 3 }, "consistent"],
    ["low_fat", { totalFat: 3.1 }, "inconsistent"],
    ["sodium_free", { sodium: 4.9 }, "consistent"],
    ["sodium_free", { sodium: 5 }, "inconsistent"],
    ["very_low_sodium", { sodium: 35 }, "consistent"],
    ["very_low_sodium", { sodium: 36 }, "inconsistent"],
    ["low_sodium", { sodium: 140 }, "consistent"],
    ["low_sodium", { sodium: 141 }, "inconsistent"],
    // Fiber thresholds use FDA's current 28 g Daily Value (D36): 20 % = 5.6 g, 10 % = 2.8 g.
    ["high_fiber", { fiber: 5.6 }, "consistent"],
    ["high_fiber", { fiber: 5.5 }, "inconsistent"],
    ["good_source_fiber", { fiber: 2.8 }, "consistent"],
    ["good_source_fiber", { fiber: 2.7 }, "inconsistent"],
    ["high_protein", { protein: 10 }, "consistent"],
    ["high_protein", { protein: 9.9 }, "inconsistent"],
    ["good_source_protein", { protein: 5 }, "consistent"],
    ["good_source_protein", { protein: 4.9 }, "inconsistent"],
  ] as const)("%s with %j → %s", (id, values, v) => {
    expect(verdict(claim(id), values)).toBe(v);
  });

  it("a 'good source' claim is consistent above the 'high' threshold too (the threshold is a minimum)", () => {
    expect(verdict(claim("good_source_fiber"), { fiber: 8 })).toBe("consistent");
  });
});

describe("gluten-free (§5.7)", () => {
  it("is always can't verify (< 20 ppm can't be measured from a label)", () => {
    const r = check(claim("gluten_free"), {}, { ingredients: "rice, salt" });
    expect(r.verdict).toBe("cant_verify");
    expect(r.note).toBeUndefined();
  });

  it("names a gluten-grain ingredient in a prominent note, still can't verify", () => {
    const r = check(claim("gluten_free"), {}, { ingredients: "rice, malted barley flour" });
    expect(r.verdict).toBe("cant_verify");
    expect(r.note).toMatch(/malted barley flour/);
  });

  it("oats count unless labeled gluten-free", () => {
    expect(check(claim("gluten_free"), {}, { ingredients: "whole grain oats" }).note).toMatch(/oats/);
    expect(check(claim("gluten_free"), {}, { ingredients: "gluten-free oats" }).note).toBeUndefined();
  });
});

describe("natural (§5.7: FDA policy, never consistent)", () => {
  it.each([
    "sugar, artificial flavor",
    "water, red 40",
    "water, sodium benzoate",
    "water, high fructose corn syrup",
  ])("%j → inconsistent with FDA policy", (ingredients) => {
    const r = check(claim("natural"), {}, { ingredients });
    expect(r.verdict).toBe("inconsistent");
    expect(r.reason).toMatch(/FDA policy/);
  });

  it("otherwise can't verify (no formal FDA definition)", () => {
    expect(verdict(claim("natural"), {}, { ingredients: "carbonated water, natural flavors" })).toBe("cant_verify");
  });
});

describe("no artificial … claims (§5.7)", () => {
  it.each([
    ["no_artificial_colors", "sugar, yellow 5", "inconsistent"],
    ["no_artificial_colors", "sugar, beet juice color", "consistent"],
    ["no_artificial_flavors", "sugar, artificial flavor", "inconsistent"],
    ["no_artificial_flavors", "sugar, natural flavor", "consistent"],
    ["no_artificial_preservatives", "flour, calcium propionate", "inconsistent"],
    ["no_artificial_preservatives", "flour, mixed tocopherols", "consistent"],
    ["no_artificial_sweeteners", "water, sucralose", "inconsistent"],
    ["no_artificial_sweeteners", "water, stevia leaf extract", "consistent"],
  ] as const)("%s: %j → %s", (id, ingredients, v) => {
    expect(verdict(claim(id), {}, { ingredients })).toBe(v);
  });

  it("can't verify without an ingredient list", () => {
    expect(verdict(claim("no_artificial_colors"), {}, { ingredients: null })).toBe("cant_verify");
  });
});

describe("whole grain (§5.7 app heuristic)", () => {
  it("inconsistent when the first grain ingredient is refined, with the heuristic noted", () => {
    const r = check(claim("whole_grain"), {}, { ingredients: "unbleached enriched flour (wheat flour, niacin), whole grain wheat flour, salt" });
    expect(r.verdict).toBe("inconsistent");
    expect(r.note).toMatch(/heuristic/i);
  });

  it("consistent when the first grain is whole", () => {
    expect(verdict(claim("whole_grain"), {}, { ingredients: "whole wheat flour, water, enriched flour" })).toBe("consistent");
  });

  it("a blend with any refined grain counts as refined (D28)", () => {
    expect(
      verdict(claim("whole_grain"), {}, { ingredients: "corn flour blend (whole grain yellow corn flour, degerminated yellow corn flour), sugar" }),
    ).toBe("inconsistent");
  });

  it("can't verify when there is no grain or no ingredient list", () => {
    expect(verdict(claim("whole_grain"), {}, { ingredients: "water, salt" })).toBe("cant_verify");
    expect(verdict(claim("whole_grain"), {}, { ingredients: null })).toBe("cant_verify");
  });
});

describe("D35: calorie-free (21 CFR 101.60(b))", () => {
  it.each([
    [4.9, "consistent"],
    [5, "inconsistent"],
  ] as const)("%d kcal per serving → %s", (kcal, v) => {
    expect(verdict(claim("calorie_free"), { energy: kcal })).toBe(v);
  });

  it("per serving: 1 kcal/100 mL in a 355 mL can is 3.6 kcal → consistent", () => {
    expect(verdict(claim("calorie_free"), { energy: 1 }, { type: "beverage", serving: 355 })).toBe("consistent");
  });
});

describe("D35: unsweetened (labeled app heuristic)", () => {
  it.each([
    ["almondmilk (filtered water, almonds), calcium carbonate", "consistent"],
    ["water, almonds, cane sugar", "inconsistent"],
    ["water, apple juice concentrate", "inconsistent"],
    ["water, sucralose", "inconsistent"],
    ["water, erythritol", "inconsistent"],
    ["water, stevia", "inconsistent"],
  ] as const)("%j → %s", (ingredients, v) => {
    const r = check(claim("unsweetened"), {}, { ingredients });
    expect(r.verdict).toBe(v);
    expect(r.note).toMatch(/heuristic/i);
  });
});

describe("D35: dairy-free (labeled app heuristic, uses allergen detection)", () => {
  it("inconsistent when milk is detected, naming the ingredient", () => {
    const r = check(claim("dairy_free"), {}, { ingredients: "oats, sodium caseinate" });
    expect(r.verdict).toBe("inconsistent");
    expect(r.reason).toMatch(/sodium caseinate/);
  });

  it("consistent when milk is not detected, with the heuristic noted", () => {
    const r = check(claim("dairy_free"), {}, { ingredients: "oatmilk (water, oats), sunflower oil" });
    expect(r.verdict).toBe("consistent");
    expect(r.note).toMatch(/heuristic/i);
  });

  it("can't verify when milk is unknown", () => {
    expect(verdict(claim("dairy_free"), {}, { ingredients: null })).toBe("cant_verify");
  });

  it("a 'may contain milk' statement is mentioned in the note", () => {
    expect(check(claim("dairy_free"), {}, { ingredients: "oats, salt. May contain milk." }).note).toMatch(/may contain/i);
  });
});

describe("D35: organic and relative claims are always can't verify", () => {
  it("organic (USDA certification can't be checked from label data)", () => {
    const r = check(claim("organic"), {}, { ingredients: "organic oats" });
    expect(r.verdict).toBe("cant_verify");
    expect(r.reason).toMatch(/USDA/);
  });

  it("relative claims ('30% less fat') need a reference product", () => {
    expect(verdict(claim("relative", { text: "30% less fat than the leading potato chip" }), {})).toBe("cant_verify");
  });
});

describe("D35: 100 % juice", () => {
  it.each([
    ["100% pure squeezed pasteurized orange juice", "consistent"],
    ["water, orange juice concentrate", "consistent"],
    ["filtered water, apple juice concentrate, grape juice concentrate", "consistent"],
    ["water, orange juice concentrate, sugar", "inconsistent"],
    ["orange juice, natural flavors", "inconsistent"],
  ] as const)("%j → %s", (ingredients, v) => {
    expect(verdict(claim("juice_100"), {}, { ingredients, type: "beverage" })).toBe(v);
  });

  it("can't verify without an ingredient list", () => {
    expect(verdict(claim("juice_100"), {}, { ingredients: null, type: "beverage" })).toBe("cant_verify");
  });
});

describe("D35: amount statements checked against the per-serving label value (FDA rounding, 21 CFR 101.9(c))", () => {
  it.each([
    [amount("protein", 21), { protein: 35 }, 60, "consistent"], // 21.0 g
    [amount("protein", 20), { protein: 35 }, 60, "inconsistent"],
    [amount("sugarsTotal", 1), { sugarsTotal: 1.667 }, 60, "consistent"], // 1.0 g
    [amount("sugarsTotal", 0), { sugarsTotal: 0.4 }, 100, "consistent"], // < 0.5 g rounds to 0
    [amount("protein", 8), { protein: 25 }, 32, "consistent"],
    [amount("protein", 8), { protein: 26.6 }, 32, "inconsistent"], // 8.51 g rounds to 9 g
  ] as const)("%j with %j per 100 g, serving %d g → %s", (c, values, serving, v) => {
    expect(verdict(c, values, { serving })).toBe(v);
  });

  it("rounds fat to 0.5 g below 5 g, sodium to 5 mg up to 140 mg, energy to 5 kcal up to 50 kcal", () => {
    expect(verdict(amount("totalFat", 2.5), { totalFat: 2.6 })).toBe("consistent");
    expect(verdict(amount("sodium", 95, "mg"), { sodium: 96 })).toBe("consistent");
    expect(verdict(amount("sodium", 300, "mg"), { sodium: 304 })).toBe("consistent");
    expect(verdict(amount("energy", 45, "kcal"), { energy: 46 })).toBe("consistent");
    expect(verdict(amount("energy", 120, "kcal"), { energy: 124 })).toBe("consistent");
  });

  it("the reason shows the label value", () => {
    expect(check(amount("protein", 20), { protein: 35 }, { serving: 60 }).reason).toMatch(/21 g/);
  });

  it("net carbs and whole-grain amounts can't be verified", () => {
    expect(verdict(amount("netCarbs", 4), { totalCarbs: 20, fiber: 10 })).toBe("cant_verify");
    expect(verdict(amount("wholeGrain", 5), {})).toBe("cant_verify");
  });

  it("can't verify when the nutrient is unknown", () => {
    expect(verdict(amount("protein", 5), { protein: null })).toBe("cant_verify");
  });
});

describe("wording (CLAUDE.md)", () => {
  it("FDA-rule verdicts say 'inconsistent with FDA definition', never accuse", () => {
    const r = check(claim("low_sodium"), { sodium: 500 });
    expect(r.reason).toMatch(/inconsistent with (the )?FDA definition/i);
    expect(r.reason).not.toMatch(/\b(false|lie|lying|misleading|fake)\b/i);
  });
});

describe("edge cases", () => {
  it("natural and gluten-free with no ingredient list are can't verify (no note)", () => {
    expect(verdict(claim("natural"), {}, { ingredients: null })).toBe("cant_verify");
    expect(check(claim("gluten_free"), {}, { ingredients: null })).toMatchObject({ verdict: "cant_verify" });
    expect(check(claim("gluten_free"), {}, { ingredients: null }).note).toBeUndefined();
  });

  it("FDA rounding (21 CFR 101.9(c)) below the smallest increment and for larger fat amounts", () => {
    expect(fdaRound("energy", 4.9)).toBe(0);
    expect(fdaRound("sodium", 4.9)).toBe(0);
    expect(fdaRound("totalFat", 0.4)).toBe(0);
    expect(fdaRound("totalFat", 7.4)).toBe(7);
    expect(fdaRound("protein", 0.4)).toBe(0);
  });

  it("an amount statement in the wrong unit can't be verified", () => {
    expect(verdict(amount("sodium", 95, "g"), { sodium: 96 })).toBe("cant_verify");
  });
});
