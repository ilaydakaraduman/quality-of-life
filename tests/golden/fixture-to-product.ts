/**
 * Test-only adapter: golden fixture label snapshot → NormalizedProduct (SPEC §5.2.1).
 * It copies values as recorded. A null snapshot value stays null (unknown), never 0.
 */
import { parseIngredients } from "@/core/ingredients/parse";
import { normalizedProductSchema, type ClaimInput, type NormalizedProduct, type NutrientKey } from "@/core/types";
import golden from "../fixtures/golden/golden-products.json";

type SnapshotNutrient = { value: number; source: "off" | "manual" } | null;

export interface GoldenFixture {
  id: string;
  description: string;
  expectedScore: { min: number; max: number };
  rationale: string;
  categoryId: string | null;
  productType: "general" | "beverage" | "fats_nuts";
  candidate: { upc: string; name: string; brand: string; status: string };
  labelSnapshot: {
    basis: "per100g" | "per100ml";
    servingSize: { text: string | null; value: number | null; unit: "g" | "ml" };
    nutrients: Record<NutrientKey, SnapshotNutrient>;
    ingredientsText: string | null;
    allergensOff: string[];
    nova: { status: "official"; group: 1 | 2 | 3 | 4 } | { status: "unknown" };
  };
  expectations?: { ruleId: string; applies: boolean; reason: string }[];
  /** Printed packaging claims, approved by the author with a source each (D35). */
  packagingClaims: {
    approvedBy: "author";
    approvedOn: string;
    note?: string;
    verdictsApprovedOn: string;
    claims: {
      claimId: ClaimInput["claimId"];
      printed: string;
      stated?: ClaimInput["stated"];
      source: { type: "off_front_photo" | "off_label_tag" | "product_name" | "retailer_page"; url: string };
      certainty: "sure" | "likely" | "uncertain";
      note?: string;
      /** Author-approved verdict (human-authored, never adjusted to make code pass). */
      expectedVerdict: "consistent" | "inconsistent" | "cant_verify";
      expectedVerdictReason?: string;
    }[];
  };
}

export const goldenRulesVersion: string = golden.rulesVersion;
export const goldenFixtures = golden.fixtures as unknown as GoldenFixture[];

const UNITS: Record<NutrientKey, "g" | "mg" | "kcal"> = {
  energy: "kcal",
  sugarsTotal: "g",
  sugarsAdded: "g",
  saturatedFat: "g",
  sodium: "mg",
  totalFat: "g",
  transFat: "g",
  totalCarbs: "g",
  fiber: "g",
  protein: "g",
};

export function fixtureToProduct(fx: GoldenFixture): NormalizedProduct {
  const snap = fx.labelSnapshot;
  const nutrients = Object.fromEntries(
    (Object.keys(UNITS) as NutrientKey[]).map((key) => {
      const n = snap.nutrients[key];
      return [
        key,
        n === null ? null : { value: n.value, unit: UNITS[key], basis: snap.basis, source: n.source },
      ];
    }),
  );
  const text = snap.ingredientsText;
  return normalizedProductSchema.parse({
    productId: fx.candidate.upc,
    gtin: fx.candidate.upc,
    name: fx.candidate.name,
    brand: fx.candidate.brand,
    categoryId: fx.categoryId,
    productType: fx.productType,
    servingSize:
      snap.servingSize.value === null
        ? null
        : { value: snap.servingSize.value, unit: snap.servingSize.unit, source: "off" },
    nutrients,
    ingredients: text === null ? null : { text, parsed: parseIngredients(text), source: "off" },
    allergenStatement: null,
    nova: snap.nova.status === "official" ? { ...snap.nova, source: "off" } : { status: "unknown" },
    fvlPercent: null,
    claims: fx.packagingClaims.claims.map((c) => ({
      claimId: c.claimId,
      // Open Food Facts photos/tags/names are label data; a retailer page was supplied by the author.
      source: c.source.type === "retailer_page" ? "user" : "off_label",
      text: c.printed,
      ...(c.stated === undefined ? {} : { stated: c.stated }),
    })),
  });
}
