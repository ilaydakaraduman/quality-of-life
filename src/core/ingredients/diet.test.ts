/**
 * Vegan / vegetarian / gluten-free checks, from SPEC C3 (definite → Avoid, ambiguous → "Possibly not vegan",
 * listed ingredients), §5.6 (gluten grains, oats not labeled gluten-free) and the author's decisions D37
 * (honey definite for vegans; carmine and rennet definite for vegetarians; no ingredient list → unknown;
 * plain oats with a gluten-free package claim → amber).
 */
import { describe, expect, it } from "vitest";
import raw from "@/data/diet-terms.json";
import { makeProduct } from "@/core/scoring/__fixtures__/product";
import type { ClaimInput } from "@/core/types";
import { detectAllergens } from "./allergens";
import { checkGlutenFree, checkVegan, checkVegetarian } from "./diet";

const product = (ingredients: string | null, claims: ClaimInput[] = []) => makeProduct({}, { ingredients, claims });
const vegan = (ingredients: string | null) => {
  const p = product(ingredients);
  return checkVegan(p, detectAllergens(p));
};
const vegetarian = (ingredients: string | null) => checkVegetarian(product(ingredients));
const gluten = (ingredients: string | null, claims: ClaimInput[] = []) => {
  const p = product(ingredients, claims);
  return checkGlutenFree(p, detectAllergens(p));
};

describe("vegan (C3, D37)", () => {
  it.each([
    ["gelatin", "gelatin"],
    ["carmine", "carmine"],
    ["whey", "whey"],
    ["whole egg", "whole egg"],
    ["honey", "honey"],
    ["beef", "beef"],
    ["shellac", "shellac"],
  ])("%j is a definite violation, listed", (ing, listed) => {
    const r = vegan(`sugar, ${ing}`);
    expect(r.state).toBe("violation");
    expect(r.definite).toContain(listed);
  });

  it.each(["natural flavors", "mono- and diglycerides", "sugar", "vitamin d3"])("%j is ambiguous: Possibly not vegan", (ing) => {
    const r = vegan(`rice, ${ing}`);
    expect(r.state).toBe("ambiguous");
    expect(r.ambiguous).toContain(ing);
  });

  it("definite wins over ambiguous; both lists are kept", () => {
    const r = vegan("sugar, gelatin, natural flavors");
    expect(r).toMatchObject({ state: "violation", definite: ["gelatin"] });
    expect(r.ambiguous).toEqual(["sugar", "natural flavors"]);
  });

  it("plant foods are ok, including plant milks", () => {
    expect(vegan("oatmilk (filtered water, oats), sunflower oil, salt").state).toBe("ok");
    expect(vegan("almondmilk (filtered water, almonds)").state).toBe("ok");
  });

  it("milk from a Contains statement counts", () => {
    const p = makeProduct({}, { ingredients: "seasoning", allergenStatement: { contains: ["milk"], mayContain: [], source: "off" } });
    expect(checkVegan(p, detectAllergens(p)).state).toBe("violation");
  });

  it("no ingredient list → unknown (never ok)", () => {
    expect(vegan(null)).toMatchObject({ state: "unknown", definite: [], ambiguous: [] });
  });
});

describe("vegetarian (§5.6, D37)", () => {
  it.each(["pepperoni (pork, beef)", "chicken broth", "gelatin", "lard", "anchovies", "carmine", "rennet", "animal rennet"])(
    "%j is a definite violation",
    (ing) => {
      expect(vegetarian(`flour, ${ing}`).state).toBe("violation");
    },
  );

  it.each(["milk", "cheese (milk, salt, cultures, microbial rennet)", "eggs", "honey"])("%j is allowed", (ing) => {
    expect(vegetarian(`flour, ${ing}`).state).toBe("ok");
  });

  it.each(["enzymes", "natural flavors", "mono- and diglycerides"])("%j is ambiguous", (ing) => {
    expect(vegetarian(`flour, ${ing}`)).toMatchObject({ state: "ambiguous", ambiguous: [ing] });
  });

  it("vegetable rennet is not a violation", () => {
    expect(vegetarian("milk, vegetable rennet").state).toBe("ok");
  });

  it("no ingredient list → unknown", () => {
    expect(vegetarian(null).state).toBe("unknown");
  });
});

describe("gluten-free (§5.6, D37)", () => {
  it.each(["wheat flour", "malted barley flour", "rye flour", "malt extract", "triticale", "spelt flour", "semolina"])(
    "%j → violation, listed",
    (ing) => {
      const r = gluten(`rice, ${ing}`);
      expect(r.state).toBe("violation");
      expect(r.items).toContain(ing);
    },
  );

  it("wheat from a Contains statement counts", () => {
    const p = makeProduct({}, { ingredients: "seasoning", allergenStatement: { contains: ["wheat"], mayContain: [], source: "off" } });
    expect(checkGlutenFree(p, detectAllergens(p)).state).toBe("violation");
  });

  it("oats not labeled gluten-free → violation", () => {
    expect(gluten("whole grain oats")).toMatchObject({ state: "violation", items: ["whole grain oats"] });
  });

  it("oats labeled gluten-free in the ingredients are ok", () => {
    expect(gluten("gluten-free whole grain oats").state).toBe("ok");
    expect(gluten("certified gluten free oats, salt").state).toBe("ok");
  });

  it("plain oats with a gluten-free package claim → amber (D37)", () => {
    expect(gluten("whole grain oats", [{ claimId: "gluten_free", source: "off_label" }])).toMatchObject({
      state: "oats_claimed_gluten_free",
      items: ["whole grain oats"],
    });
  });

  it("a gluten grain other than oats is a violation even with a gluten-free claim", () => {
    expect(gluten("oats, barley", [{ claimId: "gluten_free", source: "off_label" }]).state).toBe("violation");
  });

  it.each(["buckwheat flour", "maltodextrin", "rice flour", "corn starch"])("%j is not a gluten grain", (ing) => {
    expect(gluten(`water, ${ing}`).state).toBe("ok");
  });

  it("no ingredient list → unknown", () => {
    expect(gluten(null)).toMatchObject({ state: "unknown", items: [] });
  });
});

describe("curated diet terms: ≥ 1 test per term (C3)", () => {
  it.each(raw.meatFish)("%j → not vegetarian, not vegan", (t) => {
    expect(vegetarian(`water, ${t}`).state).toBe("violation");
    expect(vegan(`water, ${t}`).state).toBe("violation");
  });

  it.each(raw.veganOnly)("%j → not vegan, but vegetarian", (t) => {
    expect(vegan(`water, ${t}`).state).toBe("violation");
    expect(vegetarian(`water, ${t}`).state).toBe("ok");
  });

  it.each(raw.veganAmbiguous)("%j → possibly not vegan", (t) => {
    expect(vegan(`water, ${t}`).state).toBe("ambiguous");
  });

  it.each(raw.vegetarianAmbiguous)("%j → possibly not vegetarian", (t) => {
    expect(vegetarian(`water, ${t}`).state).toBe("ambiguous");
  });
});

describe("no ingredient list but a Contains statement", () => {
  it("vegan: milk in the Contains statement is a violation", () => {
    const p = makeProduct({}, { ingredients: null, allergenStatement: { contains: ["milk"], mayContain: [], source: "off" } });
    expect(checkVegan(p, detectAllergens(p))).toMatchObject({ state: "violation", definite: ["Contains statement"] });
  });

  it("gluten-free: wheat in the Contains statement is a violation", () => {
    const p = makeProduct({}, { ingredients: null, allergenStatement: { contains: ["wheat"], mayContain: [], source: "off" } });
    expect(checkGlutenFree(p, detectAllergens(p)).state).toBe("violation");
  });

  it("gluten-free: an oat ingredient next to barley lists both", () => {
    expect(gluten("oats, barley").items).toEqual(["barley", "oats"]);
  });
});
