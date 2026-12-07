/**
 * Vegan / vegetarian / gluten-free checks (SPEC C3, §5.6, D37). Deterministic lookups against curated
 * lists; milk and eggs come from allergen detection. No usable ingredient list → "unknown" (never ok).
 */
import { z } from "zod";
import claimTerms from "@/data/claim-terms.json";
import raw from "@/data/diet-terms.json";
import type { NormalizedProduct } from "@/core/types";
import type { AllergenResult } from "./allergens";
import { hasAnyTerm } from "./match";
import { flattenIngredients } from "./parse";

export type DietState = "violation" | "ambiguous" | "ok" | "unknown";
export interface DietResult {
  state: DietState;
  definite: string[];
  ambiguous: string[];
}
export type GlutenState = "violation" | "oats_claimed_gluten_free" | "ok" | "unknown";
export interface GlutenResult {
  state: GlutenState;
  items: string[];
}

const terms = z.array(z.string().min(1)).min(1);
export const dietTermsSchema = z.object({
  meatFish: terms,
  meatFishExclude: terms,
  veganOnly: terms,
  veganAmbiguous: terms,
  vegetarianAmbiguous: terms,
});
export type DietTerms = z.infer<typeof dietTermsSchema>;
export const DIET_TERMS: DietTerms = dietTermsSchema.parse(raw);

const GLUTEN_GRAINS = z.array(z.string().min(1)).parse(claimTerms.glutenGrains);
const OAT_TERMS = ["oat", "oats", "oat flour", "oatmeal"];
const NON_OAT_GRAINS = GLUTEN_GRAINS.filter((t) => !OAT_TERMS.includes(t));
const GLUTEN_FREE_WORDS = ["gluten-free", "gluten free"];

const unique = (xs: string[]) => [...new Set(xs)];

function names(product: NormalizedProduct): string[] | null {
  const parsed = product.ingredients?.parsed ?? [];
  return parsed.length === 0 ? null : unique(flattenIngredients(parsed));
}

/** Remove excluded phrases ("microbial rennet", "coconut meat") before matching. */
function strip(name: string, exclude: readonly string[]): string {
  return exclude.reduce((s, e) => s.split(e).join(" "), name.toLowerCase());
}

function diet(list: string[] | null, definiteTerms: string[], extraDefinite: string[], ambiguousTerms: string[], t: DietTerms): DietResult {
  if (list === null && extraDefinite.length === 0) return { state: "unknown", definite: [], ambiguous: [] };
  const all = list ?? [];
  const definite = unique([
    ...all.filter((n) => hasAnyTerm([strip(n, t.meatFishExclude)], definiteTerms)),
    ...extraDefinite,
  ]);
  const ambiguous = all.filter((n) => !definite.includes(n) && hasAnyTerm([n], ambiguousTerms));
  const state: DietState = definite.length > 0 ? "violation" : list === null ? "unknown" : ambiguous.length > 0 ? "ambiguous" : "ok";
  return { state, definite, ambiguous };
}

const detected = (allergens: AllergenResult[], a: AllergenResult["allergen"]) =>
  allergens.find((r) => r.allergen === a && r.state === "detected")?.matches ?? [];

export function checkVegan(product: NormalizedProduct, allergens: AllergenResult[], t: DietTerms = DIET_TERMS): DietResult {
  const animal = [...detected(allergens, "milk"), ...detected(allergens, "eggs")];
  return diet(names(product), [...t.meatFish, ...t.veganOnly], animal, t.veganAmbiguous, t);
}

export function checkVegetarian(product: NormalizedProduct, t: DietTerms = DIET_TERMS): DietResult {
  return diet(names(product), t.meatFish, [], t.vegetarianAmbiguous, t);
}

export function checkGlutenFree(product: NormalizedProduct, allergens: AllergenResult[]): GlutenResult {
  const list = names(product);
  const wheat = detected(allergens, "wheat");
  if (list === null) return wheat.length > 0 ? { state: "violation", items: wheat } : { state: "unknown", items: [] };
  const grains = list.filter((n) => hasAnyTerm([n], NON_OAT_GRAINS));
  const plainOats = list.filter(
    (n) => !grains.includes(n) && hasAnyTerm([n], OAT_TERMS) && !hasAnyTerm([n], GLUTEN_FREE_WORDS),
  );
  const items = unique([...grains, ...wheat, ...plainOats]);
  if (grains.length > 0 || wheat.length > 0) return { state: "violation", items };
  if (plainOats.length === 0) return { state: "ok", items: [] };
  const claimed = product.claims.some((c) => c.claimId === "gluten_free");
  return { state: claimed ? "oats_claimed_gluten_free" : "violation", items: plainOats };
}
