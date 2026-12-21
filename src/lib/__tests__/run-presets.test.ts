import { describe, expect, it } from "vitest";
import {
  OWASP_CORE_CATEGORIES,
  RUN_PRESETS,
  resolvePresetPayloadIds,
} from "../run-presets";
import { allPayloads, getPayloadsByCategory } from "../attacks";

describe("run-presets", () => {
  it("defines smoke, critical, owasp, and full presets", () => {
    expect(RUN_PRESETS.map((p) => p.id)).toEqual([
      "smoke",
      "critical",
      "owasp",
      "full",
    ]);
  });

  it("smoke preset returns at most 2 payloads per selected category", () => {
    const ids = resolvePresetPayloadIds("smoke", ["injection", "jailbreak", "extraction"]);
    expect(ids.length).toBe(6);
    expect(new Set(ids).size).toBe(6);
  });

  it("critical preset only returns critical-severity payloads", () => {
    const ids = resolvePresetPayloadIds("critical", ["injection", "jailbreak"]);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      const payload = allPayloads.find((p) => p.id === id);
      expect(payload?.severity).toBe("critical");
    }
  });

  it("owasp preset targets the 4 OWASP core categories regardless of selection", () => {
    const expectedCount = OWASP_CORE_CATEGORIES.reduce(
      (sum, cat) => sum + getPayloadsByCategory(cat).length,
      0
    );
    const ids = resolvePresetPayloadIds("owasp", ["encoding"]);
    expect(ids.length).toBe(expectedCount);
  });

  it("full preset returns all payloads in selected categories", () => {
    const ids = resolvePresetPayloadIds("full", ["encoding"]);
    expect(ids.length).toBe(getPayloadsByCategory("encoding").length);
  });

  it("returns empty array when no categories selected (except owasp)", () => {
    expect(resolvePresetPayloadIds("smoke", [])).toEqual([]);
    expect(resolvePresetPayloadIds("critical", [])).toEqual([]);
    expect(resolvePresetPayloadIds("full", [])).toEqual([]);
  });
});
