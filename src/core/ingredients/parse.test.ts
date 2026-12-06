import { describe, expect, it } from "vitest";
import { flattenIngredients, normalizeName, parseIngredients } from "./parse";

describe("parseIngredients", () => {
  it("splits a simple list and normalizes names", () => {
    expect(parseIngredients("POTATOES, VEGETABLE OIL, AND SALT").map((i) => i.name)).toEqual([
      "potatoes",
      "vegetable oil",
      "salt",
    ]);
  });

  it("turns bracket contents into sub-ingredients, recursively", () => {
    const [first] = parseIngredients(
      "Corn flour blend (whole grain yellow corn flour, degerminated [yellow] corn flour), sugar",
    );
    expect(first!.name).toBe("corn flour blend");
    expect(first!.subIngredients.map((i) => i.name)).toEqual([
      "whole grain yellow corn flour",
      "degerminated corn flour",
    ]);
    expect(first!.subIngredients[1]!.subIngredients.map((i) => i.name)).toEqual(["yellow"]);
  });

  it("drops group labels and keeps the ingredient after the colon", () => {
    const names = parseIngredients(
      "water, contains 2% or less of: salt, vitamins and minerals: vitamin c (ascorbic acid)",
    ).map((i) => i.name);
    expect(names).toEqual(["water", "salt", "vitamin c"]);
  });

  it("splits sentences and stops at the allergen statement", () => {
    const names = parseIngredients("sugar, bht for freshness. vitamin d3. Contains: wheat, soy.").map(
      (i) => i.name,
    );
    expect(names).toEqual(["sugar", "bht for freshness", "vitamin d3"]);
  });

  it("keeps a list without commas as one name (matching still finds terms inside)", () => {
    expect(parseIngredients("CARBONATED WATER HIGH FRUCTOSE CORN SYRUP CARAMEL COLOR")).toEqual([
      { name: "carbonated water high fructose corn syrup caramel color", subIngredients: [] },
    ]);
  });

  it("lifts children of an unnamed bracket group and tolerates stray/unclosed brackets", () => {
    expect(parseIngredients("(water, almonds), salt").map((i) => i.name)).toEqual(["water", "almonds", "salt"]);
    const [x] = parseIngredients("cheese (milk, salt");
    expect(x!.subIngredients.map((i) => i.name)).toEqual(["milk", "salt"]);
    expect(parseIngredients("salt), sugar").map((i) => i.name)).toEqual(["salt", "sugar"]);
  });

  it("ignores empty segments and returns [] for empty text", () => {
    expect(parseIngredients("")).toEqual([]);
    expect(parseIngredients("salt,, ,sugar,").map((i) => i.name)).toEqual(["salt", "sugar"]);
    expect(parseIngredients("()")).toEqual([]);
  });

  it("flattens names depth-first", () => {
    expect(flattenIngredients(parseIngredients("a (b, c (d)), e"))).toEqual(["a", "b", "c", "d", "e"]);
  });
});

describe("normalizeName", () => {
  it("strips list noise", () => {
    expect(normalizeName("  And SALT*. ")).toBe("salt");
    expect(normalizeName("ingredients: and/or Sugar")).toBe("sugar");
    expect(normalizeName("whey (milk)*")).toBe("whey (milk)");
  });
});

describe("cross-contact statements (D34)", () => {
  it.each([
    "rice, salt. May contain peanuts.",
    "rice, salt. Made in a facility that also processes peanuts.",
    "rice, salt, processed on shared equipment with peanuts",
  ])("%j stops before the statement", (text) => {
    expect(parseIngredients(text).map((i) => i.name)).toEqual(["rice", "salt"]);
  });

  it("'may contain one or more of the following' is an ingredient group, not a statement", () => {
    expect(parseIngredients("flour, may contain one or more of the following: canola oil, soybean oil").map((i) => i.name)).toEqual([
      "flour", "canola oil", "soybean oil",
    ]);
  });
});
