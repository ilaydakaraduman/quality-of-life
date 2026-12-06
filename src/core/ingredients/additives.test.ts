import { describe, expect, it } from "vitest";
import realDictionary from "@/data/additives.json";
import { entry } from "@/core/scoring/__fixtures__/additive";
import { additiveDictionarySchema, matchAdditives } from "./additives";

const cspiOnly = [{ publisher: "CSPI" as const, title: "t", url: "https://cspi.org/x", accessed: "2026-12-06" }];

describe("additive dictionary data test (SPEC §5.10, §5.11)", () => {
  it("the shipped dictionary validates", () => {
    expect(additiveDictionarySchema.safeParse(realDictionary).success).toBe(true);
  });
  it("accepts a CSPI-only source for caution/safe entries", () => {
    expect(additiveDictionarySchema.safeParse([entry({ sourceReferences: cspiOnly })]).success).toBe(true);
  });
  it.each([
    ["avoid tier", { riskTier: "avoid" as const }],
    ["revoked tier", { riskTier: "revoked" as const }],
    ["revoked status", { regulatoryStatus: { us: "revoked" as const } }],
    ["no-longer-GRAS status", { regulatoryStatus: { us: "no_longer_gras" as const } }],
  ])("rejects a CSPI-only source for %s", (_, over) => {
    const r = additiveDictionarySchema.safeParse([entry({ ...over, sourceReferences: cspiOnly })]);
    expect(r.success).toBe(false);
  });
  it("requires an access date on every source of a verified entry", () => {
    const noDate = [{ publisher: "FDA" as const, title: "t", url: "https://www.fda.gov/x" }];
    expect(additiveDictionarySchema.safeParse([entry({ sourceReferences: noDate })]).success).toBe(false);
    expect(
      additiveDictionarySchema.safeParse([entry({ verification: "unverified", sourceReferences: noDate })]).success,
    ).toBe(true);
  });
  it("rejects duplicate ids and malformed fields", () => {
    expect(additiveDictionarySchema.safeParse([entry(), entry()]).success).toBe(false);
    expect(additiveDictionarySchema.safeParse([entry({ names: [] })]).success).toBe(false);
    expect(
      additiveDictionarySchema.safeParse([
        entry({ sourceReferences: [{ publisher: "FDA", title: "t", url: "not a url", accessed: "2026-12-06" }] }),
      ]).success,
    ).toBe(false);
  });
});

describe("matchAdditives", () => {
  const dict = [
    entry({ id: "e129", eCode: "E129", names: ["red 40", "allura red"] }),
    entry({ id: "pho", names: ["partially hydrogenated"] }),
  ];
  it("matches by name or E-code", () => {
    expect(matchAdditives(["sugar", "red 40"], dict).map((e) => e.id)).toEqual(["e129"]);
    expect(matchAdditives(["colour (e129)"], dict).map((e) => e.id)).toEqual(["e129"]);
  });
  it("does not match fully hydrogenated oil as a PHO", () => {
    expect(matchAdditives(["hydrogenated vegetable oil"], dict)).toEqual([]);
    expect(matchAdditives(["partially hydrogenated soybean oil"], dict).map((e) => e.id)).toEqual(["pho"]);
  });
});
