/**
 * Ingredient-derived facts used by several pipeline steps. Pure: same input → same output.
 */
import { matchAdditives, type AdditiveDictionary, type AdditiveEntry } from "@/core/ingredients/additives";
import type { Lexicon } from "@/core/ingredients/lexicon";
import { findTerms, hasAnyTerm } from "@/core/ingredients/match";
import { flattenIngredients } from "@/core/ingredients/parse";
import type { NormalizedProduct, NovaGroup, ParsedIngredient } from "@/core/types";

export interface IngredientFacts {
  names: string[];
  nonNutritiveSweeteners: string[];
  sugarAlcohols: string[];
  addedSugarTerms: string[];
  juiceTerms: string[];
  isPlainWater: boolean;
  isPlainTeaCoffee: boolean;
  isPlainMilk: boolean;
  isDairyOrSoyMilk: boolean;
  /** Name of the first grain/starch ingredient if it is refined; null if whole or none (D28). */
  refinedGrainFirst: string | null;
  additives: AdditiveEntry[];
}

const onlyFrom = (names: string[], allowed: readonly string[]) =>
  names.length > 0 && names.every((n) => allowed.includes(n));

function isDairyOrSoy(first: ParsedIngredient | undefined, lex: Lexicon): boolean {
  if (!first) return false;
  const all = [first.name, ...flattenIngredients(first.subIngredients)];
  if (hasAnyTerm(all, lex.soyMilk)) return true;
  return hasAnyTerm([first.name], lex.dairyMilkBase) && !hasAnyTerm([first.name], lex.plantWords);
}

/** First ingredient (depth-first) whose name is a grain or starch. */
export function firstGrainNode(list: ParsedIngredient[], lex: Lexicon): ParsedIngredient | null {
  for (const item of list) {
    if (hasAnyTerm([item.name], lex.grainOrStarch)) return item;
    const inner = firstGrainNode(item.subIngredients, lex);
    if (inner !== null) return inner;
  }
  return null;
}

/** The grains inside a node: its grain sub-ingredients (recursively), or the node itself. */
function grainLeaves(node: ParsedIngredient, lex: Lexicon): string[] {
  const subs = node.subIngredients.filter((s) => hasAnyTerm([s.name], lex.grainOrStarch));
  return subs.length === 0 ? [node.name] : subs.flatMap((s) => grainLeaves(s, lex));
}

/**
 * P-REFINED-GRAIN detection (D28). Looks at the first grain/starch ingredient. A blend counts as
 * refined if any grain in it is refined, e.g. "corn flour blend (whole grain yellow corn flour,
 * degerminated yellow corn flour)". Returns the refined grain's name, or null.
 */
export function refinedGrainFirst(parsed: ParsedIngredient[], lex: Lexicon): string | null {
  const node = firstGrainNode(parsed, lex);
  if (node === null) return null;
  return grainLeaves(node, lex).find((g) => !hasAnyTerm([g], lex.wholeGrainMarkers)) ?? null;
}

export function analyzeIngredients(
  parsed: ParsedIngredient[],
  lex: Lexicon,
  dictionary: AdditiveDictionary,
): IngredientFacts {
  const names = flattenIngredients(parsed);
  return {
    names,
    nonNutritiveSweeteners: findTerms(names, lex.nonNutritiveSweeteners),
    sugarAlcohols: findTerms(names, lex.sugarAlcohols),
    addedSugarTerms: findTerms(names, lex.addedSugars),
    juiceTerms: findTerms(names, lex.juiceSugars),
    isPlainWater: onlyFrom(names, lex.plainWater),
    isPlainTeaCoffee: onlyFrom(names, lex.plainTeaCoffee) && !onlyFrom(names, lex.plainWater),
    isPlainMilk: onlyFrom(names, lex.plainDairyMilk) && hasAnyTerm(names, lex.dairyMilkBase),
    isDairyOrSoyMilk: isDairyOrSoy(parsed[0], lex),
    refinedGrainFirst: refinedGrainFirst(parsed, lex),
    additives: matchAdditives(names, dictionary),
  };
}

/**
 * Deterministic NOVA estimate (SPEC §5.5): 4 if any ultra-processing marker; 3 if it
 * contains a culinary ingredient (sugar/salt/oil…) plus ≥ 2 ingredients; otherwise 1.
 */
export function estimateNova(
  parsed: ParsedIngredient[],
  lex: Lexicon,
): { group: NovaGroup; markers: string[] } {
  const names = flattenIngredients(parsed);
  const markers = findTerms(names, lex.novaUltraMarkers);
  if (markers.length > 0) return { group: 4, markers };
  const culinary = findTerms(names, lex.novaCulinary);
  if (culinary.length > 0 && parsed.length >= 2) return { group: 3, markers: culinary };
  return { group: 1, markers: [] };
}

export function productNova(
  product: NormalizedProduct,
  lex: Lexicon,
): { status: "official" | "estimated" | "unknown"; group?: NovaGroup; markers?: string[] } {
  if (product.nova.status === "official") return { status: "official", group: product.nova.group };
  if (product.nova.status === "estimated")
    return { status: "estimated", group: product.nova.group, markers: product.nova.markers };
  if (product.ingredients === null) return { status: "unknown" };
  return { status: "estimated", ...estimateNova(product.ingredients.parsed, lex) };
}

