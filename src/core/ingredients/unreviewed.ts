/**
 * Unreviewed additives (SPEC §5.1 scoring principle, §5.5, D33): ingredients that look like
 * additives, sweeteners, colors, preservatives or processing aids but are not covered by the
 * additive dictionary in use. They are flagged for the author, never silently skipped, and never
 * change the score.
 */
import type { AdditiveDictionary } from "./additives";
import type { Lexicon } from "./lexicon";
import { nameHasTerm } from "./match";

/** E-numbers such as "E471", "e 330", "E150d", "(INS 471)". */
const E_NUMBER = /(?:^|[^a-z0-9])(?:e|ins)\s?(\d{3,4}[a-z]?)(?![a-z0-9])/;

function coveredBy(text: string, dictionary: AdditiveDictionary): boolean {
  return dictionary.some((entry) =>
    [...entry.names, ...(entry.eCode ? [entry.eCode] : [])].some(
      (n) => nameHasTerm(text, n) || nameHasTerm(n, text),
    ),
  );
}

/** Drop terms contained in a longer matched term ("guar" inside "guar gum"). */
function longestOnly(terms: string[]): string[] {
  return terms.filter((t) => !terms.some((o) => o !== t && o.length > t.length && nameHasTerm(o, t)));
}

/**
 * Unique additive names (in ingredient order) that the dictionary doesn't cover. A curated term is
 * reported by its term (clearer for malformed lists without commas); an E-number by its ingredient name.
 */
export function findUnreviewedAdditives(
  names: readonly string[],
  lex: Lexicon,
  dictionary: AdditiveDictionary,
): string[] {
  const sweeteners = [...lex.nonNutritiveSweeteners, ...lex.sugarAlcohols];
  const candidates = [...lex.additiveLike, ...sweeteners];
  const found: string[] = [];
  for (const name of names) {
    const terms = longestOnly(candidates.filter((t) => nameHasTerm(name, t))).sort(
      (x, y) => name.indexOf(x) - name.indexOf(y),
    );
    for (const t of terms) if (!coveredBy(t, dictionary)) found.push(t);
    if (terms.length === 0 && E_NUMBER.test(name) && !coveredBy(name, dictionary)) found.push(name);
  }
  return [...new Set(found)];
}
