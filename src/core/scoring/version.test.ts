import { describe, expect, it } from "vitest";
import { RULES_VERSION } from "./version";

describe("RULES_VERSION", () => {
  it("is the semantic version defined by SPEC §5 (v0.2.1, D27)", () => {
    expect(RULES_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(RULES_VERSION).toBe("0.2.1");
  });
});
