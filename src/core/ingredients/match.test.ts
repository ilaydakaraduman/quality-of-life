import { describe, expect, it } from "vitest";
import { findTerms, hasAnyTerm, nameHasTerm } from "./match";

describe("nameHasTerm", () => {
  it("matches whole words, case-insensitively, with optional plural", () => {
    expect(nameHasTerm("Natural Flavors", "natural flavor")).toBe(true);
    expect(nameHasTerm("organic milled cane sugar", "sugar")).toBe(true);
    expect(nameHasTerm("molasses", "molasses")).toBe(true);
  });
  it("does not match inside other words", () => {
    expect(nameHasTerm("sugarcane fiber", "sugar")).toBe(false);
    expect(nameHasTerm("pear", "pea")).toBe(false);
  });
  it("tells fully hydrogenated oil apart from partially hydrogenated oil", () => {
    expect(nameHasTerm("hydrogenated soybean oil", "partially hydrogenated")).toBe(false);
    expect(nameHasTerm("partially hydrogenated soybean oil", "partially hydrogenated")).toBe(true);
  });
  it("escapes regex characters and spans whitespace", () => {
    expect(nameHasTerm("acesulfame-k", "acesulfame-k")).toBe(true);
    expect(nameHasTerm("refiner's  syrup", "refiner's syrup")).toBe(true);
    expect(nameHasTerm("a+b", "a+b")).toBe(true);
  });
});

describe("findTerms / hasAnyTerm", () => {
  it("returns found terms in term order, once", () => {
    expect(findTerms(["sugar", "brown sugar", "salt"], ["salt", "sugar", "honey"])).toEqual(["salt", "sugar"]);
    expect(hasAnyTerm(["water"], ["sugar"])).toBe(false);
    expect(hasAnyTerm(["water", "sugars"], ["sugar"])).toBe(true);
  });
});
