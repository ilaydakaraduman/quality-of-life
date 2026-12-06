/**
 * Numeric helpers. Internal values keep 1 decimal; sums are done in integer tenths so
 * floating-point error can never move the final half-up rounding (SPEC §5.1, §5.2).
 */
import type { Anchors } from "./rules";

/** Round to 1 decimal, half away from zero. */
export function round1(x: number): number {
  const tenths = Math.round(Math.abs(x) * 10 + 1e-9);
  return tenths === 0 ? 0 : (Math.sign(x) * tenths) / 10;
}

/** Piecewise-linear interpolation. Below the first anchor → its points; above the last → max. */
export function interpolate(x: number, anchors: Anchors): number {
  const first = anchors[0]!;
  const last = anchors[anchors.length - 1]!;
  if (x <= first[0]) return first[1];
  if (x >= last[0]) return last[1];
  let i = 1;
  while (i < anchors.length - 1 && x > anchors[i]![0]) i++;
  const [x0, y0] = anchors[i - 1]!;
  const [x1, y1] = anchors[i]!;
  return round1(y0 + ((x - x0) / (x1 - x0)) * (y1 - y0));
}

export function toTenths(points: number): number {
  return Math.round(points * 10);
}

/** Sum of 1-decimal points, exact. */
export function sumPoints(points: readonly number[]): number {
  return points.reduce((acc, p) => acc + toTenths(p), 0) / 10;
}

/** Round half up to an integer (SPEC §5.1 step 6), on a 1-decimal value. */
export function roundHalfUp(x: number): number {
  return Math.floor((toTenths(x) + 5) / 10);
}
