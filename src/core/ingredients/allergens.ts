/**
 * Big 9 allergen detection (SPEC C3, §5.6, §5.9, D34): deterministic lookup against the curated
 * synonym lists in src/data/allergens.json.
 *
 * - detected: an ingredient (or sub-ingredient) is a synonym, or a "Contains:" statement names it
 *   (structured `allergenStatement` or a statement in the ingredient text).
 * - not_detected: only with a full (non-empty) ingredient list.
 * - unknown: no usable ingredient list. Never treated as safe.
 * - mayContain: a cross-contact statement (structured or in the text), or a highly refined
 *   soybean/peanut oil (exempt from FDA allergen labeling; author decision D34).
 * - cautions: amber notes that don't change the state (refined oil; coconut for tree nuts, D34).
 */
import { z } from "zod";
import raw from "@/data/allergens.json";
import { ALLERGENS, allergenSchema, type Allergen, type NormalizedProduct, type ParsedIngredient } from "@/core/types";
import { nameHasTerm } from "./match";
import { extractStatements } from "./statements";

export type AllergenState = "detected" | "not_detected" | "unknown";

export interface AllergenResult {
  allergen: Allergen;
  state: AllergenState;
  /** Cross-contact statement, or a highly refined oil of this allergen (D34): amber warning. */
  mayContain: boolean;
  /** Ingredient names (or "Contains statement") that made it detected. */
  matches: string[];
  /** Amber notes that don't change the state (refined oil, coconut for tree nuts; D34). */
  cautions: string[];
}

const termList = z.array(z.string().min(1));
export const allergenDataSchema = z.object({
  allergens: z.record(allergenSchema, z.object({ terms: termList.min(1), exclude: termList })),
  refinedOilBases: z.partialRecord(allergenSchema, termList.min(1)),
  coconut: termList.min(1),
});
export type AllergenData = z.infer<typeof allergenDataSchema>;

export const ALLERGEN_DATA: AllergenData = allergenDataSchema.parse(raw);

export const CONTAINS_STATEMENT = "Contains statement";
const ESC = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");

function stripTerms(name: string, terms: readonly string[]): string {
  return terms.reduce(
    (s, t) => s.replace(new RegExp(`(^|[^a-z0-9])${ESC(t)}(?:e?s)?(?![a-z0-9])`, "g"), "$1 "),
    name.toLowerCase(),
  );
}

/** Remove "<base> oil" (also "<base> and/or <other> oil"), the highly refined oil form. */
function stripRefinedOil(name: string, bases: readonly string[]): string {
  return bases.reduce(
    (s, b) =>
      s.replace(
        new RegExp(`(^|[^a-z0-9])${ESC(b)}(?=(?:\\s+(?:and\\/or|and|or)\\s+[a-z-]+)*\\s+oils?(?![a-z0-9]))`, "g"),
        "$1 ",
      ),
    name,
  );
}

const hasAny = (text: string, terms: readonly string[]) => terms.some((t) => nameHasTerm(text, t));

interface Walk {
  matches: string[];
  refined: string[];
  coconut: string[];
}

function walk(list: readonly ParsedIngredient[], a: Allergen, data: AllergenData, parentOil: boolean, acc: Walk): void {
  const { terms, exclude } = data.allergens[a];
  const bases = data.refinedOilBases[a] ?? [];
  for (const item of list) {
    const isOil = nameHasTerm(item.name, "oil");
    // A sub-ingredient of an oil ("vegetable oil (soybean and/or cottonseed)") is that oil.
    const asOil = parentOil && !isOil ? `${item.name} oil` : item.name;
    const cleaned = stripTerms(asOil, exclude);
    const withoutOil = stripRefinedOil(cleaned, bases);
    if (hasAny(withoutOil, terms)) acc.matches.push(item.name);
    else if (bases.length > 0 && hasAny(cleaned, terms)) acc.refined.push(item.name);
    if (a === "tree_nuts" && hasAny(item.name, data.coconut)) acc.coconut.push(item.name);
    walk(item.subIngredients, a, data, parentOil || isOil, acc);
  }
}

function statementNames(texts: readonly string[], a: Allergen, data: AllergenData): boolean {
  const { terms, exclude } = data.allergens[a];
  return texts.some((t) => hasAny(stripTerms(t, exclude), terms));
}

const unique = (xs: string[]) => [...new Set(xs)];

export function detectAllergens(product: NormalizedProduct, data: AllergenData = ALLERGEN_DATA): AllergenResult[] {
  const ingredients = product.ingredients;
  const fullList = ingredients !== null && ingredients.parsed.length > 0;
  const texts = ingredients === null ? { contains: [], crossContact: [] } : extractStatements(ingredients.text);
  const statement = product.allergenStatement;

  return ALLERGENS.map((a): AllergenResult => {
    const acc: Walk = { matches: [], refined: [], coconut: [] };
    if (fullList) walk(ingredients.parsed, a, data, false, acc);
    const inContains = (statement?.contains.includes(a) ?? false) || statementNames(texts.contains, a, data);
    const matches = unique([...acc.matches, ...(inContains ? [CONTAINS_STATEMENT] : [])]);
    const refined = unique(acc.refined);
    const coconut = unique(acc.coconut);
    const cautions = [
      ...refined.map(
        (n) => `Contains ${n}. Highly refined oils are exempt from FDA allergen labeling, but check the label if you're unsure.`,
      ),
      ...coconut.map(
        (n) => `Contains ${n}. FDA no longer lists coconut as a tree nut, but some people with tree-nut allergies react to it.`,
      ),
    ];
    const mayContain =
      (statement?.mayContain.includes(a) ?? false) || statementNames(texts.crossContact, a, data) || refined.length > 0;
    const state: AllergenState = matches.length > 0 ? "detected" : fullList ? "not_detected" : "unknown";
    return { allergen: a, state, mayContain, matches, cautions };
  });
}
