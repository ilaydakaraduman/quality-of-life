/**
 * Per-serving → per-100 conversion (SPEC §5.2). Beverages assume 1 g/mL, so per100g and
 * per100ml are treated alike. A per-serving value without a serving size is unusable.
 */
import type { NormalizedProduct, Nutrient } from "@/core/types";

export type Per100 =
  | { kind: "value"; value: number; nutrient: Nutrient }
  | { kind: "unknown" }
  | { kind: "missing_serving" };

export function per100(nutrient: Nutrient | null, serving: NormalizedProduct["servingSize"]): Per100 {
  if (nutrient === null) return { kind: "unknown" };
  if (nutrient.basis !== "perServing") return { kind: "value", value: nutrient.value, nutrient };
  if (serving === null) return { kind: "missing_serving" };
  return { kind: "value", value: (nutrient.value * 100) / serving.value, nutrient };
}
