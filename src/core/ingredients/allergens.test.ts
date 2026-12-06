/**
 * Big 9 allergen detection, from SPEC C1/C3 (states, "Contains:" and "may contain" statements,
 * curated synonyms with ≥ 1 test each), §5.6 (unknown is never safe), §5.9 (output shape),
 * and the author's decisions D34 (refined oils, coconut, statements in the ingredient text).
 */
import { describe, expect, it } from "vitest";
import raw from "@/data/allergens.json";
import { makeProduct } from "@/core/scoring/__fixtures__/product";
import { ALLERGENS, type Allergen, type NormalizedProduct } from "@/core/types";
import { detectAllergens, type AllergenResult } from "./allergens";

const detect = (ingredients: string | null, statement?: NormalizedProduct["allergenStatement"]) =>
  detectAllergens(makeProduct({}, { ingredients, allergenStatement: statement }));
const of = (rs: AllergenResult[], a: Allergen) => rs.find((r) => r.allergen === a)!;
const detected = (rs: AllergenResult[]) => rs.filter((r) => r.state === "detected").map((r) => r.allergen);
const mayContain = (rs: AllergenResult[]) => rs.filter((r) => r.mayContain).map((r) => r.allergen);

describe("output shape (§5.9)", () => {
  it("returns one result per Big 9 allergen, in a fixed order", () => {
    const rs = detect("water");
    expect(rs.map((r) => r.allergen)).toEqual([
      "milk", "eggs", "fish", "crustacean_shellfish", "tree_nuts", "peanuts", "wheat", "soy", "sesame",
    ]);
    expect(ALLERGENS).toHaveLength(9);
  });
});

describe("three states (C3)", () => {
  it("detected when an ingredient is a synonym, naming the ingredient", () => {
    expect(of(detect("chickpeas, tahini, lemon juice"), "sesame")).toMatchObject({
      state: "detected", matches: ["tahini"], mayContain: false,
    });
  });

  it("not detected requires a full ingredient list", () => {
    const rs = detect("water, sugar, salt");
    expect(rs.every((r) => r.state === "not_detected")).toBe(true);
  });

  it("unknown when there is no ingredient list: never treated as safe", () => {
    const rs = detect(null);
    expect(rs.every((r) => r.state === "unknown")).toBe(true);
    expect(rs.some((r) => r.state === "not_detected")).toBe(false);
  });

  it("unknown when the ingredient list is empty or unreadable", () => {
    expect(detect("").every((r) => r.state === "unknown")).toBe(true);
    expect(detect("  .  ").every((r) => r.state === "unknown")).toBe(true);
  });

  it("matches sub-ingredients inside brackets", () => {
    expect(detected(detect("chocolate chips (sugar, cocoa butter, milk fat)"))).toEqual(["milk"]);
  });
});

describe("Contains: statement (C3)", () => {
  it("structured statement marks allergens detected even if no ingredient matches", () => {
    const rs = detect("seasoning", { contains: ["milk", "soy"], mayContain: [], source: "off" });
    expect(detected(rs)).toEqual(["milk", "soy"]);
    expect(of(rs, "milk").matches).toContain("Contains statement");
  });

  it("a Contains: statement in the ingredient text counts too", () => {
    expect(detected(detect("sugar, cocoa. Contains: wheat; soy."))).toEqual(["wheat", "soy"]);
  });

  it("with no ingredient list, statement allergens are detected and the rest stay unknown", () => {
    const rs = detect(null, { contains: ["peanuts"], mayContain: [], source: "off" });
    expect(of(rs, "peanuts").state).toBe("detected");
    expect(of(rs, "sesame").state).toBe("unknown");
  });

  it("'contains 2% or less of:' is an ingredient group label, not an allergen statement", () => {
    const rs = detect("flour blend (rice flour), contains 2% or less of: salt, whey");
    expect(detected(rs)).toEqual(["milk"]);
  });
});

describe("may contain / cross-contact (C3, D34: structured field and ingredient text)", () => {
  it("structured mayContain sets the flag without making the allergen detected", () => {
    const rs = detect("oats, sugar", { contains: [], mayContain: ["tree_nuts"], source: "off" });
    expect(of(rs, "tree_nuts")).toMatchObject({ state: "not_detected", mayContain: true });
  });

  it.each([
    ["sugar, cocoa. May contain peanuts and tree nuts.", ["tree_nuts", "peanuts"]],
    ["sugar, cocoa. May also contain milk.", ["milk"]],
    ["oats. Processed in a facility that also processes wheat and sesame.", ["wheat", "sesame"]],
    ["oats. Manufactured in a facility with eggs.", ["eggs"]],
    ["oats. Made on shared equipment with soy.", ["soy"]],
    ["oats. Produced in a plant that handles fish and shellfish.", ["fish", "crustacean_shellfish"]],
  ] as const)("text statement %j → amber for %j", (text, expected) => {
    const rs = detect(text);
    expect(mayContain(rs)).toEqual(expected);
    expect(detected(rs)).toEqual([]);
  });

  it("a cross-contact statement is not parsed as ingredients (peanuts stay not detected)", () => {
    expect(of(detect("rice, salt. May contain peanuts."), "peanuts").state).toBe("not_detected");
  });

  it("'may contain one or more of the following' lists ingredients, not cross-contact", () => {
    const rs = detect("flour, may contain one or more of the following: sesame oil, canola oil");
    expect(of(rs, "sesame")).toMatchObject({ state: "detected", mayContain: false });
  });

  it("an allergen can be detected and also in a may-contain statement", () => {
    const rs = detect("milk chocolate. May contain milk.");
    expect(of(rs, "milk")).toMatchObject({ state: "detected", mayContain: true });
  });

  it("unknown state keeps a may-contain flag from the structured statement", () => {
    const rs = detect(null, { contains: [], mayContain: ["sesame"], source: "off" });
    expect(of(rs, "sesame")).toMatchObject({ state: "unknown", mayContain: true });
  });
});

describe("highly refined soybean and peanut oil (D34: amber, not detected)", () => {
  it.each([
    ["soybean oil", "soy"],
    ["hydrogenated soybean oil", "soy"],
    ["vegetable oil (soybean and/or sunflower oil)", "soy"],
    ["soybean and/or canola oil", "soy"],
    ["hydrogenated vegetable oil (coconut, soybean and/or cottonseed)", "soy"],
    ["peanut oil", "peanuts"],
  ] as const)("%j → %s not detected, may contain, with a caution note", (ingredients, a) => {
    const r = of(detect(`potatoes, ${ingredients}, salt`), a);
    expect(r).toMatchObject({ state: "not_detected", mayContain: true });
    expect(r.cautions.join(" ")).toMatch(/highly refined/i);
  });

  it("other soy ingredients next to soybean oil are still detected", () => {
    const r = of(detect("soybean oil, soy lecithin"), "soy");
    expect(r).toMatchObject({ state: "detected", matches: ["soy lecithin"], mayContain: true });
  });

  it("peanuts roasted in peanut oil are detected", () => {
    expect(of(detect("peanuts roasted in peanut oil"), "peanuts").state).toBe("detected");
  });

  it("sesame oil is not exempt: detected", () => {
    expect(of(detect("rice, sesame oil"), "sesame").state).toBe("detected");
  });
});

describe("coconut (D34: amber note for tree nuts, not detected)", () => {
  it.each(["coconut", "coconut oil", "toasted coconut", "coconut milk"])("%j", (ing) => {
    const r = of(detect(`sugar, ${ing}`), "tree_nuts");
    expect(r).toMatchObject({ state: "not_detected", mayContain: false });
    expect(r.cautions.join(" ")).toMatch(/coconut/i);
  });

  it("coconut milk is not dairy milk", () => {
    expect(of(detect("coconut milk, water"), "milk").state).toBe("not_detected");
  });
});

describe("false friends are not detected", () => {
  it.each([
    ["peanut butter", "milk"],
    ["cocoa butter", "milk"],
    ["almondmilk (filtered water, almonds)", "milk"],
    ["oatmilk (filtered water, oats)", "milk"],
    ["soymilk", "milk"],
    ["cream of tartar", "milk"],
    ["non-dairy creamer base", "milk"],
    ["eggplant", "eggs"],
    ["buckwheat flour", "wheat"],
    ["rice flour", "wheat"],
    ["nutmeg", "tree_nuts"],
    ["shellfish-free broth flavor", "fish"],
    ["lactic acid", "milk"],
  ] as const)("%j is not %s", (ing, a) => {
    expect(of(detect(`water, ${ing}`), a).state).toBe("not_detected");
  });
});

describe("curated synonyms: ≥ 1 test per synonym (C3)", () => {
  const data = raw.allergens as Record<Allergen, { terms: string[] }>;
  const cases = (Object.keys(data) as Allergen[]).flatMap((a) => data[a].terms.map((t) => [t, a] as const));

  it("SPEC examples: casein → milk, tahini → sesame", () => {
    expect(of(detect("casein"), "milk").state).toBe("detected");
    expect(of(detect("tahini"), "sesame").state).toBe("detected");
  });

  it.each(cases)("%j → %s detected", (term, a) => {
    expect(of(detect(`water, ${term}, salt`), a).state).toBe("detected");
  });
});
