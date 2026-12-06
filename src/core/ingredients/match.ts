/**
 * Term matching over parsed ingredient names. Whole-word, case-insensitive, with an
 * optional plural "s"/"es", so "natural flavor" matches "natural flavors" and "sugar"
 * does not match "sugarcane fiber". Matching inside a name (not equality) also catches
 * terms in malformed lists that lack commas.
 */
const cache = new Map<string, RegExp>();

function termRegex(term: string): RegExp {
  let re = cache.get(term);
  if (!re) {
    const escaped = term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:e?s)?(?![a-z0-9])`);
    cache.set(term, re);
  }
  return re;
}

export function nameHasTerm(name: string, term: string): boolean {
  return termRegex(term).test(name.toLowerCase());
}

/** Terms from `terms` found in any of `names` (in the order of `terms`, de-duplicated). */
export function findTerms(names: readonly string[], terms: readonly string[]): string[] {
  return terms.filter((t) => names.some((n) => nameHasTerm(n, t)));
}

export function hasAnyTerm(names: readonly string[], terms: readonly string[]): boolean {
  return terms.some((t) => names.some((n) => nameHasTerm(n, t)));
}
