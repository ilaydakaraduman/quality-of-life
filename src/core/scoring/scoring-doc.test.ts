/** Renderer for docs/SCORING.md (CLAUDE.md hard rule 3): every rule value comes from the rules table. */
import { describe, expect, it } from "vitest";
import { entry } from "./__fixtures__/additive";
import { RULES } from "./rules";
import { anchorsText, renderScoringDoc } from "./scoring-doc";

describe("renderScoringDoc", () => {
  it("states that it is generated and shows the rules version", () => {
    const doc = renderScoringDoc(RULES, []);
    expect(doc).toMatch(/Generated/);
    expect(doc).toContain(`\`${RULES.version}\``);
  });

  it("is deterministic", () => {
    expect(renderScoringDoc(RULES, [])).toBe(renderScoringDoc(RULES, []));
  });

  it("formats anchors with ≤ / ≥ at the ends and a real minus sign", () => {
    expect(anchorsText([[5, 0], [22.5, -18], [45, -30]], " g")).toBe("0 at ≤ 5 g · −18 at 22.5 g · −30 at ≥ 45 g");
  });

  it("follows the rules table: a changed value shows up in the doc", () => {
    const changed = { ...RULES, refinedGrain: -99, caps: { ...RULES.caps, beverageSweetener: 7 } };
    const doc = renderScoringDoc(changed, []);
    expect(doc).toContain("| `P-REFINED-GRAIN` |");
    expect(doc).toContain("−99");
    expect(doc).toMatch(/`CAP-C-BEV-SWEETENER` \| [^|]+ \| 7 \|/);
  });

  it("includes the additive disclaimer, claim thresholds and profile rules", () => {
    const doc = renderScoringDoc(RULES, []);
    expect(doc).toContain("not a medical risk assessment");
    expect(doc).toContain("Good source of fiber | ≥ 2.8 g per serving");
    expect(doc).toContain("Low sodium | ≤ 140 mg per serving");
    expect(doc).toContain("Calorie-free | < 5 kcal per serving");
    expect(doc).toContain("`PR-LIMIT`");
    expect(doc).toContain("_No entries._");
  });

  it("lists dictionary entries with tier, status and verification", () => {
    const doc = renderScoringDoc(RULES, [
      entry({ id: "e320", eCode: "E320", names: ["bha"], riskTier: "avoid", regulatoryStatus: { us: "no_longer_gras" }, verification: "unverified" }),
    ]);
    expect(doc).toContain("| `e320` | E320, bha | avoid | no longer gras | unverified |");
  });

  it("omits the drinks clause when diabetic drinks don't use total sugars", () => {
    const doc = renderScoringDoc({ ...RULES, profile: { ...RULES.profile, diabeticBeverageTotalSugars: false } }, []);
    expect(doc).not.toContain("drink sugar penalty on total sugars");
  });
});
