/**
 * Additive dictionary model (SPEC §5.11, D20) and matcher.
 * The data lives in src/data/additives.json and is injected into the scorer, so tests can
 * use their own dictionaries. Points depend only on riskTier + regulatoryStatus (§5.5).
 */
import { z } from "zod";
import { nameHasTerm } from "./match";

export const riskTierSchema = z.enum(["safe", "caution", "limit", "avoid", "revoked"]);
export const evidenceLevelSchema = z.enum(["strong", "moderate", "limited", "uncertain"]);
export const regulatoryStatusSchema = z.enum([
  "permitted",
  "restricted",
  "under_review",
  "revoked",
  "no_longer_gras",
]);
export type RiskTier = z.infer<typeof riskTierSchema>;
export type EvidenceLevel = z.infer<typeof evidenceLevelSchema>;
export type RegulatoryStatus = z.infer<typeof regulatoryStatusSchema>;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const additiveEntrySchema = z.object({
  id: z.string().min(1),
  /**
   * "unverified" = provisional tier for calibration only (D29): never used in production
   * scoring until every claim is checked against its primary source.
   */
  verification: z.enum(["verified", "unverified"]),
  eCode: z.string().nullable(),
  names: z.array(z.string().min(1)).min(1),
  riskTier: riskTierSchema,
  evidenceLevel: evidenceLevelSchema,
  regulatoryStatus: z.object({
    us: regulatoryStatusSchema,
    usEffectiveDate: isoDate.optional(),
    usComplianceDate: isoDate.optional(),
    eu: z.enum(["authorized", "restricted", "not_authorized"]).optional(),
  }),
  cspiRating: z.enum(["safe", "cut_back", "caution", "certain_people_should_avoid", "avoid"]).optional(),
  affectedPopulation: z.array(z.enum(["general", "sensitive_individuals", "specific_groups"])).min(1),
  affectedGroups: z.array(z.string()).optional(),
  healthConcern: z.array(z.enum(["cardiovascular", "cancer", "digestive", "allergic", "other"])),
  explanation: z.string().min(1),
  sourceReferences: z
    .array(
      z.object({
        publisher: z.enum(["FDA", "EFSA", "JECFA", "WHO", "IARC", "CSPI", "other"]),
        title: z.string().min(1),
        url: z.string().url(),
        /** Date the author checked the source. Required once the entry is verified. */
        accessed: isoDate.optional(),
      }),
    )
    .min(1),
});

export type AdditiveEntry = z.infer<typeof additiveEntrySchema>;

const PRIMARY = new Set(["FDA", "EFSA", "JECFA", "WHO", "IARC"]);

/**
 * Validates a dictionary (§5.10 dictionary data test): schema, unique ids, and at least one
 * primary source for every avoid / revoked / no-longer-GRAS entry (CSPI alone fails).
 */
export const additiveDictionarySchema = z.array(additiveEntrySchema).superRefine((entries, ctx) => {
  const seen = new Set<string>();
  entries.forEach((e, i) => {
    if (seen.has(e.id)) ctx.addIssue({ code: "custom", path: [i, "id"], message: `duplicate id ${e.id}` });
    seen.add(e.id);
    const needsPrimary =
      e.riskTier === "avoid" ||
      e.riskTier === "revoked" ||
      e.regulatoryStatus.us === "revoked" ||
      e.regulatoryStatus.us === "no_longer_gras";
    if (e.verification === "verified" && e.sourceReferences.some((s) => s.accessed === undefined)) {
      ctx.addIssue({
        code: "custom",
        path: [i, "sourceReferences"],
        message: `${e.id}: verified entries need an access date on every source`,
      });
    }
    if (needsPrimary && !e.sourceReferences.some((s) => PRIMARY.has(s.publisher))) {
      ctx.addIssue({
        code: "custom",
        path: [i, "sourceReferences"],
        message: `${e.id}: avoid/revoked entries need a primary source (FDA, EFSA, JECFA, WHO, IARC)`,
      });
    }
  });
});

export type AdditiveDictionary = AdditiveEntry[];

/** Entries whose names (or E-code) appear in any ingredient name, in dictionary order. */
export function matchAdditives(names: readonly string[], dictionary: AdditiveDictionary): AdditiveEntry[] {
  return dictionary.filter((entry) => {
    const terms = entry.eCode ? [...entry.names, entry.eCode] : entry.names;
    return terms.some((t) => names.some((n) => nameHasTerm(n, t)));
  });
}
