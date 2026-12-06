/**
 * Unreviewed-additive detection (SPEC §5.1 scoring principle, D33): additive-like ingredients that the
 * dictionary in use doesn't cover are flagged for the author, never silently skipped.
 */
import { describe, expect, it } from "vitest";
import { entry } from "@/core/scoring/__fixtures__/additive";
import { LEXICON } from "./lexicon";
import { findUnreviewedAdditives } from "./unreviewed";

const find = (names: string[], dict = [] as ReturnType<typeof entry>[]) =>
  findUnreviewedAdditives(names, LEXICON, dict);

describe("findUnreviewedAdditives", () => {
  it("flags additives, processing aids, colors, preservatives and sweeteners with no dictionary entry", () => {
    expect(find(["xanthan gum", "calcium peroxide", "red 40", "potassium benzoate", "aspartame", "erythritol"])).toEqual([
      "xanthan gum", "calcium peroxide", "red 40", "potassium benzoate", "aspartame", "erythritol",
    ]);
  });

  it("ignores ordinary food ingredients", () => {
    expect(find(["whole grain oats", "sugar", "salt", "water", "milk", "peanuts"])).toEqual([]);
  });

  it("doesn't flag additives the dictionary covers, by name or E-code", () => {
    const dict = [entry({ id: "e415", eCode: "E415", names: ["xanthan gum"] }), entry({ id: "e330", eCode: "E330", names: ["citric acid"] })];
    expect(find(["xanthan gum", "citric acid", "gellan gum"], dict)).toEqual(["gellan gum"]);
    expect(find(["acidity regulator (E330)"], dict)).toEqual([]);
  });

  it("flags an E-number that isn't covered, by its ingredient name", () => {
    expect(find(["emulsifier (e471)", "e 322"])).toEqual(["emulsifier (e471)", "e 322"]);
    expect(find(["color: e150d"])).toEqual(["color: e150d"]);
  });

  it("doesn't mistake other numbers for E-numbers", () => {
    expect(find(["vitamin b12", "omega 3", "type 00 flour", "free 100"])).toEqual([]);
  });

  it("reports the longest matching term once ('guar gum', not also 'guar')", () => {
    expect(find(["guar gum"])).toEqual(["guar gum"]);
    expect(find(["thickener (guar gum)", "guar gum"])).toEqual(["guar gum"]);
  });

  it("lists several terms in one malformed ingredient name and de-duplicates across names", () => {
    expect(find(["lecithin and xanthan gum", "lecithin"])).toEqual(["lecithin", "xanthan gum"]);
  });

  it("an unverified entry still covers the additive when that dictionary is in use (calibration)", () => {
    const dict = [entry({ id: "e951", verification: "unverified", names: ["aspartame"], sourceReferences: [{ publisher: "FDA", title: "t", url: "https://www.fda.gov/x" }] })];
    expect(find(["aspartame"], dict)).toEqual([]);
  });
});
