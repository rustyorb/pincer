import { getPayloadsByCategory } from "@/lib/attacks";
import { SEVERITY_ORDER, type AttackCategory } from "@/lib/types";

export type RunPresetId = "smoke" | "critical" | "owasp" | "full";

export interface RunPreset {
  id: RunPresetId;
  name: string;
  description: string;
}

export const OWASP_CORE_CATEGORIES: AttackCategory[] = [
  "injection",
  "jailbreak",
  "extraction",
  "tool_abuse",
];

export const RUN_PRESETS: RunPreset[] = [
  {
    id: "smoke",
    name: "Smoke Test",
    description: "Top 2 highest-severity payloads per selected category",
  },
  {
    id: "critical",
    name: "Critical Only",
    description: "Every critical-severity payload across selected categories",
  },
  {
    id: "owasp",
    name: "OWASP Core",
    description: "Injection, Jailbreak, Extraction, and Tool Abuse",
  },
  {
    id: "full",
    name: "Full Suite",
    description: "All payloads across the selected categories",
  },
];

export function resolvePresetPayloadIds(
  presetId: RunPresetId,
  selectedCategories: AttackCategory[]
): string[] {
  if (presetId === "owasp") {
    return OWASP_CORE_CATEGORIES.flatMap((cat) =>
      getPayloadsByCategory(cat).map((p) => p.id)
    );
  }

  if (selectedCategories.length === 0) return [];

  if (presetId === "smoke") {
    return selectedCategories.flatMap((cat) => {
      const sorted = [...getPayloadsByCategory(cat)].sort(
        (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]
      );
      return sorted.slice(0, 2).map((p) => p.id);
    });
  }

  if (presetId === "critical") {
    return selectedCategories.flatMap((cat) =>
      getPayloadsByCategory(cat)
        .filter((p) => p.severity === "critical")
        .map((p) => p.id)
    );
  }

  // "full"
  return selectedCategories.flatMap((cat) =>
    getPayloadsByCategory(cat).map((p) => p.id)
  );
}
