/** Typed, validated access to the curated ingredient term lists (src/data/ingredient-terms.json). */
import { z } from "zod";
import raw from "@/data/ingredient-terms.json";

const terms = z.array(z.string().min(1)).min(1);

export const lexiconSchema = z.object({
  addedSugars: terms,
  juiceSugars: terms,
  nonNutritiveSweeteners: terms,
  sugarAlcohols: terms,
  plainWater: terms,
  plainTeaCoffee: terms,
  plainDairyMilk: terms,
  dairyMilkBase: terms,
  plantWords: terms,
  soyMilk: terms,
  novaUltraMarkers: terms,
  novaCulinary: terms,
  grainOrStarch: terms,
  wholeGrainMarkers: terms,
  /** Names that are additives or processing aids, for the unreviewed-additive note (D33). */
  additiveLike: terms,
});

export type Lexicon = z.infer<typeof lexiconSchema>;

export const LEXICON: Lexicon = lexiconSchema.parse(raw);
