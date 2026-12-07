/**
 * Shipped additive dictionary: author decisions D39 (verification of the D29 calibration entries and
 * new entries for the unreviewed additives in the golden fixtures), SPEC §5.5, §5.11.
 * Written before the data change; these lock what the author approved on 2026-12-06.
 */
import { describe, expect, it } from "vitest";
import raw from "@/data/additives.json";
import { additiveDictionarySchema, matchAdditives, type AdditiveEntry } from "./additives";

const dict = additiveDictionarySchema.parse(raw);
const byId = (id: string): AdditiveEntry => {
  const e = dict.find((x) => x.id === id);
  if (e === undefined) throw new Error(`no entry ${id}`);
  return e;
};
const matchIds = (name: string) => matchAdditives([name], dict).map((e) => e.id);

/** Entries whose primary sources were read (D39); EU Annex V for the dyes was checked by the author. */
const VERIFIED = [
  "e320", "caramel_color", "e321", "e250", "e951", "e955", "e129", "e110", "e133", "e968", "hfcs", "phosphates",
  "lecithin", "ascorbic_acid", "sodium_bicarbonate", "modified_starch", "annatto", "sodium_ascorbate",
  "calcium_propionate", "mono_diglycerides", "datem", "citric_acid", "gellan_gum", "ssl", "calcium_peroxide",
  "calcium_iodate", "ammonium_sulfate", "calcium_sulfate", "lactic_acid", "paprika_oleoresin", "beta_carotene",
  "l_cysteine", "guar_gum", "turmeric", "tocopherols", "xanthan_gum", "potassium_chloride", "sorbic_acid",
  "potassium_bicarbonate", "locust_bean_gum", "potassium_citrate",
].sort();

describe("verification (D29, D39)", () => {
  it("exactly the approved entries are verified", () => {
    expect(dict.filter((e) => e.verification === "verified").map((e) => e.id).sort()).toEqual(VERIFIED);
  });

  it.each(["e129", "e110", "e133"])("%s cites EU Annex V as checked by the author", (id) => {
    const annex = byId(id).sourceReferences.find((s) => s.title.includes("Annex V"));
    expect(annex?.title).toMatch(/checked by the author/);
    expect(annex?.accessed).toBeDefined();
  });

  it("Annex V warning applies to Red 40 and Yellow 6 (children), not Blue 1", () => {
    expect(byId("e129").affectedGroups).toEqual(["children"]);
    expect(byId("e110").affectedGroups).toEqual(["children"]);
    expect(byId("e133").affectedGroups).toBeUndefined();
  });

  it("nothing is left unverified", () => {
    expect(dict.filter((e) => e.verification === "unverified")).toEqual([]);
  });

  it("every EFSA source says how much of it was read", () => {
    const efsa = dict.flatMap((e) => e.sourceReferences.filter((s) => s.publisher === "EFSA").map((s) => [e.id, s.title]));
    expect(efsa.length).toBeGreaterThan(0);
    for (const [, title] of efsa) expect(title).toMatch(/\((full text|abstract|plain-language summary|press release)\)$/);
  });

  it("verified entries cite at least one primary source", () => {
    for (const e of dict.filter((x) => x.verification === "verified")) {
      expect(e.sourceReferences.some((s) => ["FDA", "EFSA", "JECFA", "WHO", "IARC"].includes(s.publisher)), e.id).toBe(true);
    }
  });
});

describe("author decisions on the existing entries (D39)", () => {
  it("caramel color: caution, and the id no longer claims class IV", () => {
    expect(dict.some((e) => e.id === "e150d")).toBe(false);
    expect(byId("caramel_color")).toMatchObject({ riskTier: "caution", eCode: null });
    expect(matchIds("caramel color")).toEqual(["caramel_color"]);
    expect(byId("caramel_color").explanation).toMatch(/class/i);
  });

  it("sodium nitrite: avoid, based on IARC Group 2A for nitrite itself, with the USDA rule", () => {
    const e = byId("e250");
    expect(e.riskTier).toBe("avoid");
    expect(e.sourceReferences.some((s) => s.publisher === "IARC" && /2A/.test(s.title))).toBe(true);
    expect(e.sourceReferences.some((s) => s.url.includes("title-9/section-424.22"))).toBe(true);
    expect(e.explanation).toMatch(/2A/);
  });

  it("Blue 1: safe, explanation mentions the FDA phase-out", () => {
    expect(byId("e133").riskTier).toBe("safe");
    expect(byId("e133").explanation).toMatch(/phase-out/i);
  });

  it("annatto: caution for children", () => {
    const e = byId("annatto");
    expect(e.riskTier).toBe("caution");
    expect(e.affectedGroups?.join(" ")).toMatch(/children/i);
  });

  it.each(["e320", "e321"])("%s is under FDA review", (id) => {
    expect(byId(id).regulatoryStatus.us).toBe("under_review");
  });

  it("aspartame names people with PKU", () => {
    expect(byId("e951").affectedGroups?.join(" ")).toMatch(/PKU/);
  });

  it("phosphates name people with reduced kidney function", () => {
    expect(byId("phosphates").affectedGroups?.join(" ")).toMatch(/kidney/i);
  });

  it("tiers that carry points are unchanged: BHA and sodium nitrite avoid, nothing revoked", () => {
    expect(dict.filter((e) => e.riskTier === "avoid").map((e) => e.id).sort()).toEqual(["e250", "e320"]);
    expect(dict.filter((e) => e.riskTier === "revoked")).toEqual([]);
  });
});

describe("new entries (D39)", () => {
  it.each([
    ["soy lecithin", "lecithin"],
    ["ascorbic acid (vitamin c)", "ascorbic_acid"],
    ["baking soda", "sodium_bicarbonate"],
    ["sodium bicarbonate", "sodium_bicarbonate"],
    ["modified food starch", "modified_starch"],
    ["modified corn starch", "modified_starch"],
    ["annatto (color)", "annatto"],
    ["sodium ascorbate", "sodium_ascorbate"],
    ["calcium propionate (preservative)", "calcium_propionate"],
    ["monoglycerides", "mono_diglycerides"],
    ["mono - and diglycerides", "mono_diglycerides"],
    ["diglycerides", "mono_diglycerides"],
    ["datem", "datem"],
    ["citric acid", "citric_acid"],
    ["gellan gum", "gellan_gum"],
    ["sodium stearoyl lactylate", "ssl"],
    ["calcium peroxide", "calcium_peroxide"],
    ["calcium iodate", "calcium_iodate"],
    ["ammonium sulfate", "ammonium_sulfate"],
    ["calcium sulfate", "calcium_sulfate"],
    ["lactic acid", "lactic_acid"],
    ["oleoresin of paprika", "paprika_oleoresin"],
    ["paprika oleoresin", "paprika_oleoresin"],
    ["beta carotene", "beta_carotene"],
    ["l-cysteine", "l_cysteine"],
    ["guar", "guar_gum"],
    ["guar gum", "guar_gum"],
    ["turmeric extract (color)", "turmeric"],
    ["mixed tocopherols", "tocopherols"],
    ["xanthan gum", "xanthan_gum"],
    ["potassium chloride", "potassium_chloride"],
    ["sorbic acid", "sorbic_acid"],
    ["potassium bicarbonate", "potassium_bicarbonate"],
    ["locust bean gum", "locust_bean_gum"],
    ["potassium citrate", "potassium_citrate"],
  ])("%j matches %s", (name, id) => {
    expect(matchIds(name)).toContain(id);
  });

  it("new entries are safe (annatto caution) and cite the 21 CFR section on eCFR", () => {
    const fresh = VERIFIED.filter((id) => !["e320", "caramel_color", "e321", "e250", "e951", "e955", "e129", "e110", "e133", "e968", "hfcs", "phosphates"].includes(id));
    for (const id of fresh) {
      const e = byId(id);
      expect(e.riskTier, id).toBe(id === "annatto" ? "caution" : "safe");
      expect(e.sourceReferences.some((s) => s.publisher === "FDA" && s.url.startsWith("https://www.ecfr.gov/current/title-21/section-")), id).toBe(true);
    }
  });

  it.each(["enzymes", "konjac gum", "phytosterol esters", "potassium benzoate", "stevia", "artificial flavor"])(
    "%j stays unreviewed (no entry)",
    (name) => {
      expect(matchIds(name)).toEqual([]);
    },
  );

  it("doesn't confuse lookalikes", () => {
    expect(matchIds("caramel (sugar, cream)")).toEqual([]);
    expect(matchIds("sodium benzoate")).toEqual([]);
    expect(matchIds("tricalcium phosphate")).toEqual(["phosphates"]);
  });
});
