import { describe, expect, it } from "vitest";
import { LEXICON } from "@/core/ingredients/lexicon";
import { parseIngredients } from "@/core/ingredients/parse";
import { analyzeIngredients, estimateNova, refinedGrainFirst } from "./analyze";
import { ADDITIVE_DISCLAIMER } from "./types";

const nova = (text: string) => estimateNova(parseIngredients(text), LEXICON);

describe("estimateNova (SPEC §5.5 classifier)", () => {
  it("NOVA 4 when an ultra-processing marker is present", () => {
    expect(nova("flour, maltodextrin, salt")).toEqual({ group: 4, markers: ["maltodextrin"] });
  });
  it("NOVA 3 for a culinary ingredient plus ≥ 2 ingredients", () => {
    expect(nova("peanuts, salt")).toEqual({ group: 3, markers: ["salt"] });
  });
  it("NOVA 1 otherwise (single ingredient, or no culinary ingredient)", () => {
    expect(nova("salt")).toEqual({ group: 1, markers: [] });
    expect(nova("whole grain rolled oats")).toEqual({ group: 1, markers: [] });
    expect(nova("oats, almonds")).toEqual({ group: 1, markers: [] });
  });
});

describe("analyzeIngredients", () => {
  const facts = (text: string) => analyzeIngredients(parseIngredients(text), LEXICON, []);
  it("detects plain water, tea/coffee and milk", () => {
    expect(facts("carbonated water").isPlainWater).toBe(true);
    expect(facts("carbonated water, natural flavors").isPlainWater).toBe(false);
    expect(facts("").isPlainWater).toBe(false);
    expect(facts("brewed tea").isPlainTeaCoffee).toBe(true);
    expect(facts("water").isPlainTeaCoffee).toBe(false);
    expect(facts("milk, vitamin d3").isPlainMilk).toBe(true);
    expect(facts("vitamin d3").isPlainMilk).toBe(false);
  });
  it("finds sugars, juice and sweeteners, keeping fully hydrogenated oil and sugarcane fiber out", () => {
    const f = facts("orange juice, sugarcane fiber, cane sugar, sucralose, erythritol, hydrogenated soybean oil");
    expect(f.addedSugarTerms).toEqual(["sugar"]);
    expect(f.juiceTerms).toEqual(["juice"]);
    expect(f.nonNutritiveSweeteners).toEqual(["sucralose"]);
    expect(f.sugarAlcohols).toEqual(["erythritol"]);
  });
});

describe("refinedGrainFirst (P-REFINED-GRAIN, D28)", () => {
  const refined = (text: string) => refinedGrainFirst(parseIngredients(text), LEXICON);
  it.each([
    ["unbleached enriched flour (wheat flour, niacin, reduced iron), sugar", "wheat flour"],
    ["water, enriched wheat flour (wheat flour, niacin), cheese", "wheat flour"],
    ["potato starch, potato flour, salt", "potato starch"],
    ["veggie straws (potato starch, potato flour, spinach powder), salt", "potato starch"],
    ["white rice, water", "white rice"],
    // a blend counts as refined if any grain in it is refined
    ["corn flour blend (whole grain yellow corn flour, degerminated yellow corn flour), sugar", "degerminated yellow corn flour"],
  ])("%s → refined: %s", (text, grain) => {
    expect(refined(text)).toBe(grain);
  });
  it.each([
    "whole grain rolled oats",
    "whole wheat flour, water, enriched flour",
    "organic whole rolled oats, organic rice flour",
    "corn flour blend (whole grain corn flour, whole grain oat flour), sugar",
    "brown rice, water",
    "potatoes, vegetable oil, salt",
    "oatmilk (filtered water, oat extract), cane sugar",
    "",
  ])("%s → not refined", (text) => {
    expect(refined(text)).toBeNull();
  });
});

describe("additive disclaimer (SPEC §5.5)", () => {
  it("uses the exact spec wording", () => {
    expect(ADDITIVE_DISCLAIMER).toBe(
      "Additive tiers summarize public regulatory and scientific assessments; they are not a medical risk assessment.",
    );
  });
});
