import { describe, expect, it } from "vitest";
import { interpolate, round1, roundHalfUp, sumPoints } from "./math";

describe("round1", () => {
  it("rounds to one decimal, half away from zero", () => {
    expect(round1(1.25)).toBe(1.3);
    expect(round1(-1.25)).toBe(-1.3);
    expect(round1(1.15)).toBe(1.2); // float 1.15*10 = 11.4999…
    expect(round1(-0.04)).toBe(0);
    expect(Object.is(round1(-0.04), -0)).toBe(false);
  });
});

describe("interpolate (SPEC §5.2)", () => {
  const sugar = [[5, 0], [22.5, -12], [45, -20]] as const;
  it("scores 0 at or below the first anchor", () => {
    expect(interpolate(0, sugar)).toBe(0);
    expect(interpolate(5, sugar)).toBe(0);
  });
  it("hits each anchor exactly", () => {
    expect(interpolate(22.5, sugar)).toBe(-12);
    expect(interpolate(45, sugar)).toBe(-20);
  });
  it("is linear between anchors and capped above the last", () => {
    expect(interpolate(13.75, sugar)).toBe(-6);
    expect(interpolate(33.75, sugar)).toBe(-16);
    expect(interpolate(1000, sugar)).toBe(-20);
  });
  it("avoids cliffs: 9.9 g and 10.1 g score almost the same", () => {
    expect(Math.abs(interpolate(9.9, sugar) - interpolate(10.1, sugar))).toBeLessThanOrEqual(0.2);
  });
  it("works for two-anchor tables", () => {
    expect(interpolate(25, [[5, 0], [45, -15]])).toBe(-7.5);
  });
});

describe("sumPoints / roundHalfUp", () => {
  it("sums one-decimal values exactly", () => {
    expect(sumPoints([0.1, 0.2])).toBe(0.3);
    expect(sumPoints([-12.6, -9.5, -10, 6.8, 4.3, -5])).toBe(-26);
  });
  it("rounds half up", () => {
    expect(roundHalfUp(64.5)).toBe(65);
    expect(roundHalfUp(64.4)).toBe(64);
    expect(roundHalfUp(-0.5)).toBe(0);
    expect(roundHalfUp(100 - 35.5)).toBe(65);
  });
});
