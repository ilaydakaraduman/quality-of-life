/**
 * docs/SCORING.md is generated from the rules table (CLAUDE.md hard rule 3, SPEC §5).
 * `npm run docs:scoring` regenerates it; CI fails here if the committed file is out of date.
 */
import { describe, expect, it } from "vitest";
import { RULES } from "@/core/scoring/rules";
import { ADDITIVE_DICTIONARY } from "@/core/scoring/score";
import { renderScoringDoc } from "@/core/scoring/scoring-doc";

describe("docs/SCORING.md", () => {
  it("matches the rules table (run `npm run docs:scoring` after a rule change)", async () => {
    await expect(renderScoringDoc(RULES, ADDITIVE_DICTIONARY)).toMatchFileSnapshot("../../docs/SCORING.md");
  });
});
