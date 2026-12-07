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

/** Packaging claims the checker knows (SPEC §5.7, D35). */
export const claimIdSchema = z.enum([
  "sugar_free",
  "no_added_sugar",
  "reduced_sugar",
  "fat_free",
  "low_fat",
  "sodium_free",
  "very_low_sodium",
  "low_sodium",
  "high_fiber",
  "good_source_fiber",
  "high_protein",
  "good_source_protein",
  "gluten_free",
  "natural",
  "no_artificial_colors",
  "no_artificial_flavors",
  "no_artificial_preservatives",
  "no_artificial_sweeteners",
  "whole_grain",
  "calorie_free",
  "unsweetened",
  "dairy_free",
  "organic",
  "juice_100",
  "relative",
  "amount",
]);
export type ClaimId = z.infer<typeof claimIdSchema>;

/** Nutrients an amount statement can name ("1 g sugar", "21 g protein"); netCarbs/wholeGrain can't be checked. */
export const statedNutrientSchema = z.enum([
  "energy",
  "sugarsTotal",
  "sugarsAdded",
  "saturatedFat",
  "sodium",
  "totalFat",
  "transFat",
  "totalCarbs",
  "fiber",
  "protein",
  "netCarbs",
  "wholeGrain",
]);
export type StatedNutrient = z.infer<typeof statedNutrientSchema>;

export const claimInputSchema = z
  .object({
    claimId: claimIdSchema,
    source: z.enum(["off_label", "ocr_confirmed", "user"]),
    /** Printed wording, shown with the verdict. */
    text: z.string().optional(),
    /** Required for "amount" claims: the stated amount per serving. */
    stated: z.object({ nutrient: statedNutrientSchema, value: z.number().min(0), unit: z.enum(["g", "mg", "kcal"]) }).optional(),
  })
  .refine((c) => (c.claimId === "amount") === (c.stated !== undefined), {
    message: "amount claims need a stated value; other claims must not have one",
  });
export type ClaimInput = z.infer<typeof claimInputSchema>;

/** Personal profile (SPEC C1). Stored on the device; the personal score is computed client-side (D16). */
export const presetSchema = z.enum(["diabetic", "low_sodium", "vegan", "vegetarian", "gluten_free"]);
export type Preset = z.infer<typeof presetSchema>;
export const profileSchema = z.object({ presets: z.array(presetSchema), allergens: z.array(allergenSchema) });
export type Profile = z.infer<typeof profileSchema>;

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
  claims: z.array(claimInputSchema),
});

export type NormalizedProduct = z.infer<typeof normalizedProductSchema>;
export type Nutrient = NonNullable<NormalizedProduct["nutrients"]["energy"]>;
export type NutrientKey = keyof NormalizedProduct["nutrients"];
