/** Test-only builder for NormalizedProduct values (not production code). */
import { parseIngredients } from "@/core/ingredients/parse";
import type { NormalizedProduct, NutrientKey, ProductType } from "@/core/types";

const UNITS: Record<NutrientKey, "g" | "mg" | "kcal"> = {
  energy: "kcal",
  sugarsTotal: "g",
  sugarsAdded: "g",
  saturatedFat: "g",
  sodium: "mg",
  totalFat: "g",
  transFat: "g",
  totalCarbs: "g",
  fiber: "g",
  protein: "g",
};

export type NutrientValues = Partial<Record<NutrientKey, number | null>>;

/** A neutral product: every rule scores 0, NOVA 1 → score 100 unless overridden. */
export function makeProduct(
  values: NutrientValues = {},
  opts: {
    type?: ProductType;
    ingredients?: string | null;
    nova?: NormalizedProduct["nova"];
    basis?: "per100g" | "per100ml" | "perServing";
    serving?: number | null;
    fvl?: number | null;
    source?: "off" | "manual";
    allergenStatement?: NormalizedProduct["allergenStatement"];
    claims?: NormalizedProduct["claims"];
  } = {},
): NormalizedProduct {
  const type = opts.type ?? "general";
  const basis = opts.basis ?? (type === "beverage" ? "per100ml" : "per100g");
  const defaults: Record<NutrientKey, number | null> = {
    energy: 50,
    sugarsTotal: 0,
    sugarsAdded: 0,
    saturatedFat: 0,
    sodium: 0,
    totalFat: 0,
    transFat: 0,
    totalCarbs: 0,
    fiber: 0,
    protein: 0,
  };
  const merged = { ...defaults, ...values };
  const nutrients = Object.fromEntries(
    (Object.keys(UNITS) as NutrientKey[]).map((k) => {
      const v = merged[k];
      return [k, v === null || v === undefined ? null : { value: v, unit: UNITS[k], basis, source: opts.source ?? "off" }];
    }),
  ) as NormalizedProduct["nutrients"];
  const text = opts.ingredients === undefined ? "whole grain oats" : opts.ingredients;
  return {
    productId: "test",
    gtin: null,
    name: "Test product",
    brand: null,
    categoryId: null,
    productType: type,
    servingSize:
      opts.serving === null
        ? null
        : { value: opts.serving ?? 100, unit: type === "beverage" ? "ml" : "g", source: "off" },
    nutrients,
    ingredients: text === null ? null : { text, parsed: parseIngredients(text), source: "off" },
    allergenStatement: opts.allergenStatement ?? null,
    nova: opts.nova ?? { status: "official", group: 1, source: "off" },
    fvlPercent: opts.fvl === undefined || opts.fvl === null ? null : { value: opts.fvl, source: "off" },
    claims: opts.claims ?? [],
  };
}
