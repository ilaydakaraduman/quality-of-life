/** Output contract (SPEC §5.9). Personal score, claims and allergens are added in later steps. */
import type { EvidenceLevel, RegulatoryStatus, RiskTier } from "@/core/ingredients/additives";
import type { AllergenResult } from "@/core/ingredients/allergens";
import type { ClaimResult } from "@/core/claims/check";
import type { PersonalResult } from "./personal";
import type { FieldSource, NovaGroup, ProductType } from "@/core/types";
import type { Band } from "./rules";

export type LineStatus = "applied" | "unknown" | "disabled" | "note";

export interface BreakdownLine {
  ruleId: string;
  label: string;
  step: 1 | 2 | 3 | 4 | 5 | 7;
  status: LineStatus;
  input?: { value: number; unit: string; basis: "per100g" | "per100ml" | "perServing"; source: FieldSource };
  fallback?: "sugars_total";
  /** 1 decimal; 0 for unknown / disabled / note lines. */
  points: number;
  rationaleKey: string;
}

export interface AdditiveResult {
  additiveId: string;
  riskTier: RiskTier;
  regulatoryStatus: RegulatoryStatus;
  evidenceLevel: EvidenceLevel;
  warning?: string;
}

export interface Banner {
  kind: "revoked" | "no_longer_gras";
  additiveId: string;
  message: string;
}

export interface ScoreResult {
  rulesVersion: string;
  productType: ProductType;
  /** null when required data is missing (SPEC §5.8, B3): no Health Score. */
  general: { score: number; band: Band; lines: BreakdownLine[] } | null;
  /** Only with a non-empty profile (C2). Computed on the device (D16). */
  personal?: PersonalResult;
  nova: { status: "official" | "estimated" | "unknown"; group?: NovaGroup; markers?: string[] };
  /** Big 9, always all nine (C3, D34). Independent of the Health Score: computed even when general is null. */
  allergens: AllergenResult[];
  /** One verdict per packaging claim (SPEC §5.7, D35); never affects the score. */
  claims: ClaimResult[];
  additives: AdditiveResult[];
  banners: Banner[];
  /** Additive-like ingredients not covered by the dictionary in use: flagged for review, 0 points (D33). */
  unreviewedAdditives: string[];
  confidence: { level: "high" | "medium" | "low"; reasons: string[] };
  origin: "database" | "user_provided";
  missing: string[];
}

export const ADDITIVE_DISCLAIMER =
  "Additive tiers summarize public regulatory and scientific assessments; they are not a medical risk assessment.";
