/**
 * NormalizedProduct contract (SPEC §5.2.1).
 * `null` means unknown. `0` means a measured zero. Adapters must never substitute 0 for a missing value.
 */
import { z } from "zod";

export const basisSchema = z.enum(["per100g", "per100ml", "perServing"]);
export const fieldSourceSchema = z.enum(["fdc", "off", "ocr_confirmed", "manual", "derived"]);
export type Basis = z.infer<typeof basisSchema>;
export type FieldSource = z.infer<typeof fieldSourceSchema>;

const nutrient = (unit: "g" | "mg" | "kcal") =>
  z.object({
    value: z.number().finite().nonnegative(),
    unit: z.literal(unit),
    basis: basisSchema,
    source: fieldSourceSchema,
  });

export interface ParsedIngredient {
  /** Normalized (lowercase, trimmed) ingredient name, without its sub-ingredient list. */
  name: string;
  subIngredients: ParsedIngredient[];
}

const parsedIngredientSchema: z.ZodType<ParsedIngredient> = z.lazy(() =>
  z.object({ name: z.string(), subIngredients: z.array(parsedIngredientSchema) }),
);

export const productTypeSchema = z.enum(["general", "beverage", "fats_nuts"]);
export type ProductType = z.infer<typeof productTypeSchema>;

export const novaGroupSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
export type NovaGroup = z.infer<typeof novaGroupSchema>;

/** The 9 major US food allergens (FALCPA + FASTER Act), SPEC C1. */
export const allergenSchema = z.enum([
  "milk",
  "eggs",
  "fish",
  "crustacean_shellfish",
  "tree_nuts",
  "peanuts",
  "wheat",
  "soy",
  "sesame",
]);
export type Allergen = z.infer<typeof allergenSchema>;
export const ALLERGENS: readonly Allergen[] = allergenSchema.options;

export const normalizedProductSchema = z.object({
  productId: z.string().min(1),
  gtin: z.string().nullable(),
  name: z.string(),
  brand: z.string().nullable(),
  categoryId: z.string().nullable(),
  productType: productTypeSchema,
  servingSize: z
    .object({ value: z.number().positive(), unit: z.enum(["g", "ml"]), source: fieldSourceSchema })
    .nullable(),
  nutrients: z.object({
    energy: nutrient("kcal").nullable(),
    sugarsTotal: nutrient("g").nullable(),
    sugarsAdded: nutrient("g").nullable(),
    saturatedFat: nutrient("g").nullable(),
    sodium: nutrient("mg").nullable(),
    totalFat: nutrient("g").nullable(),
    transFat: nutrient("g").nullable(),
    totalCarbs: nutrient("g").nullable(),
    fiber: nutrient("g").nullable(),
    protein: nutrient("g").nullable(),
  }),
  ingredients: z
    .object({ text: z.string(), parsed: z.array(parsedIngredientSchema), source: fieldSourceSchema })
    .nullable(),
  allergenStatement: z
    .object({ contains: z.array(allergenSchema), mayContain: z.array(allergenSchema), source: fieldSourceSchema })
    .nullable(),
  nova: z.discriminatedUnion("status", [
    z.object({ status: z.literal("official"), group: novaGroupSchema, source: z.literal("off") }),
    z.object({
      status: z.literal("estimated"),
      group: novaGroupSchema,
      markers: z.array(z.string()),
      source: z.literal("derived"),
    }),
    z.object({ status: z.literal("unknown") }),
  ]),
  fvlPercent: z.object({ value: z.number().min(0).max(100), source: z.literal("off") }).nullable(),
  claims: z.array(
    z.object({ claimId: z.string(), source: z.enum(["off_label", "ocr_confirmed", "user"]) }),
  ),
});

export type NormalizedProduct = z.infer<typeof normalizedProductSchema>;
export type Nutrient = NonNullable<NormalizedProduct["nutrients"]["energy"]>;
export type NutrientKey = keyof NormalizedProduct["nutrients"];
