/** Test-only builder for additive dictionary entries (not production code). */
import type { AdditiveEntry } from "@/core/ingredients/additives";

export function entry(over: Partial<AdditiveEntry> = {}): AdditiveEntry {
  return {
    id: "x1",
    verification: "verified",
    eCode: null,
    names: ["test additive"],
    riskTier: "caution",
    evidenceLevel: "limited",
    regulatoryStatus: { us: "permitted" },
    affectedPopulation: ["general"],
    healthConcern: ["other"],
    explanation: "Test explanation.",
    sourceReferences: [{ publisher: "FDA", title: "t", url: "https://www.fda.gov/x", accessed: "2026-12-06" }],
    ...over,
  };
}
