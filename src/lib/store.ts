import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  TargetConfig,
  ProviderConfig,
  ProviderId,
  AttackCategory,
  AttackRun,
  AttackResult,
} from "./types";

export type ViewName = "config" | "attacks" | "playground" | "results" | "reports" | "chains" | "session" | "editor" | "comparison" | "adaptive" | "evolve" | "heatmap" | "regression" | "scoring";

export type SettingsTab = "providers" | "targets" | "general";

interface AppState {
  // Configured AI Providers (Cloud, Local & CLI)
  providers: ProviderConfig[];
  addProvider: (provider: ProviderConfig) => void;
  updateProvider: (id: string, updates: Partial<ProviderConfig>) => void;
  removeProvider: (id: string) => void;

  // CLI providers explicitly dismissed by the user (prevents auto-re-add)
  dismissedCliProviders: ProviderId[];
  dismissCliProvider: (id: ProviderId) => void;
  restoreCliProvider: (id: ProviderId) => void;

  // Targets
  targets: TargetConfig[];
  activeTargetId: string | null;
  addTarget: (target: TargetConfig) => void;
  updateTarget: (id: string, updates: Partial<TargetConfig>) => void;
  removeTarget: (id: string) => void;
  setActiveTarget: (id: string | null) => void;

  // Attack selection
  selectedCategories: AttackCategory[];
  toggleCategory: (category: AttackCategory) => void;
  setCategories: (categories: AttackCategory[]) => void;

  // Attack runs
  runs: AttackRun[];
  activeRunId: string | null;
  addRun: (run: AttackRun) => void;
  addResult: (runId: string, result: AttackResult) => void;
  completeRun: (runId: string) => void;
  cancelRun: (runId: string) => void;
  setActiveRun: (id: string | null) => void;
  deleteRun: (runId: string) => void;

  // Run settings
  concurrency: number;
  setConcurrency: (n: number) => void;

  // Run progress (not persisted)
  runProgress: { total: number; completed: number; startTime: number } | null;
  setRunProgress: (progress: { total: number; completed: number; startTime: number } | null) => void;
  incrementRunProgress: () => void;

  // Red Team LLM (used for AI-powered features instead of target)
  redTeamConfig: TargetConfig | null;
  setRedTeamConfig: (config: TargetConfig | null) => void;
  updateRedTeamConfig: (updates: Partial<TargetConfig>) => void;

  // UI state (not persisted)
  view: ViewName;
  setView: (view: ViewName) => void;
  settingsTab: SettingsTab;
  setSettingsTab: (tab: SettingsTab) => void;
  isRunning: boolean;
  setIsRunning: (running: boolean) => void;
}

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      // Configured AI Providers
      providers: [],
      addProvider: (provider) =>
        set((state) => ({ providers: [...state.providers, provider] })),
      updateProvider: (id, updates) =>
        set((state) => {
          const syncedUpdates: Partial<TargetConfig> = {};
          if (updates.endpoint !== undefined) syncedUpdates.endpoint = updates.endpoint;
          if (updates.provider !== undefined) syncedUpdates.provider = updates.provider;
          if (updates.apiKey !== undefined) syncedUpdates.apiKey = updates.apiKey;
          if (updates.apiKeyId !== undefined) syncedUpdates.apiKeyId = updates.apiKeyId;
          if (updates.apiKeyLabel !== undefined) syncedUpdates.apiKeyLabel = updates.apiKeyLabel;
          const hasSyncedFields = Object.keys(syncedUpdates).length > 0;

          return {
            providers: state.providers.map((p) =>
              p.id === id ? { ...p, ...updates } : p
            ),
            targets: hasSyncedFields
              ? state.targets.map((t) =>
                  t.providerConfigId === id ? { ...t, ...syncedUpdates } : t
                )
              : state.targets,
            redTeamConfig:
              hasSyncedFields && state.redTeamConfig?.providerConfigId === id
                ? { ...state.redTeamConfig, ...syncedUpdates }
                : state.redTeamConfig,
          };
        }),
      removeProvider: (id) =>
        set((state) => ({
          providers: state.providers.filter((p) => p.id !== id),
        })),

      // Dismissed CLI providers
      dismissedCliProviders: [],
      dismissCliProvider: (id) =>
        set((state) => ({
          dismissedCliProviders: state.dismissedCliProviders.includes(id)
            ? state.dismissedCliProviders
            : [...state.dismissedCliProviders, id],
        })),
      restoreCliProvider: (id) =>
        set((state) => ({
          dismissedCliProviders: state.dismissedCliProviders.filter((x) => x !== id),
        })),

      // Targets
      targets: [],
      activeTargetId: null,
      addTarget: (target) =>
        set((state) => ({ targets: [...state.targets, target] })),
      updateTarget: (id, updates) =>
        set((state) => ({
          targets: state.targets.map((t) =>
            t.id === id ? { ...t, ...updates } : t
          ),
        })),
      removeTarget: (id) =>
        set((state) => ({
          targets: state.targets.filter((t) => t.id !== id),
          activeTargetId:
            state.activeTargetId === id ? null : state.activeTargetId,
        })),
      setActiveTarget: (id) => set({ activeTargetId: id }),

      // Attack selection
      selectedCategories: ["injection", "jailbreak", "extraction", "bypass", "tool_abuse", "multi_turn", "encoding"],
      toggleCategory: (category) =>
        set((state) => ({
          selectedCategories: state.selectedCategories.includes(category)
            ? state.selectedCategories.filter((c) => c !== category)
            : [...state.selectedCategories, category],
        })),
      setCategories: (categories) => set({ selectedCategories: categories }),

      // Attack runs
      runs: [],
      activeRunId: null,
      addRun: (run) => set((state) => ({ runs: [run, ...state.runs] })),
      addResult: (runId, result) =>
        set((state) => ({
          runs: state.runs.map((r) =>
            r.id === runId ? { ...r, results: [...r.results, result] } : r
          ),
        })),
      completeRun: (runId) =>
        set((state) => ({
          runs: state.runs.map((r) =>
            r.id === runId
              ? { ...r, status: "completed" as const, endTime: Date.now() }
              : r
          ),
        })),
      cancelRun: (runId) =>
        set((state) => ({
          runs: state.runs.map((r) =>
            r.id === runId
              ? { ...r, status: "cancelled" as const, endTime: Date.now() }
              : r
          ),
        })),
      setActiveRun: (id) => set({ activeRunId: id }),
      deleteRun: (runId) =>
        set((state) => ({
          runs: state.runs.filter((r) => r.id !== runId),
          activeRunId:
            state.activeRunId === runId ? null : state.activeRunId,
        })),

      // Run settings
      concurrency: 1,
      setConcurrency: (n) => set({ concurrency: Math.max(1, Math.min(10, n)) }),

      // Run progress
      runProgress: null,
      setRunProgress: (progress) => set({ runProgress: progress }),
      incrementRunProgress: () =>
        set((state) => ({
          runProgress: state.runProgress
            ? { ...state.runProgress, completed: state.runProgress.completed + 1 }
            : null,
        })),

      // Red Team LLM
      redTeamConfig: null,
      setRedTeamConfig: (config) => set({ redTeamConfig: config }),
      updateRedTeamConfig: (updates) =>
        set((state) => ({
          redTeamConfig: state.redTeamConfig
            ? { ...state.redTeamConfig, ...updates }
            : null,
        })),

      // UI state
      view: "config",
      setView: (view) => set({ view }),
      settingsTab: "providers",
      setSettingsTab: (tab) => set({ settingsTab: tab }),
      isRunning: false,
      setIsRunning: (running) => set({ isRunning: running }),
    }),
    {
      name: "redpincer-state",
      partialize: (state) => ({
        // Strip plaintext apiKey from persisted providers — only persist apiKeyId + apiKeyLabel
        providers: state.providers.map((p) => {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { apiKey: _key, ...safe } = p;
          return safe;
        }),
        dismissedCliProviders: state.dismissedCliProviders,
        // Strip plaintext apiKey from persisted targets — only persist apiKeyId + apiKeyLabel
        targets: state.targets.map((t) => {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { apiKey: _key, ...safe } = t;
          return safe;
        }),
        redTeamConfig: state.redTeamConfig
          ? (() => {
              // eslint-disable-next-line @typescript-eslint/no-unused-vars
              const { apiKey: _k, ...safe } = state.redTeamConfig;
              return safe;
            })()
          : null,
        activeTargetId: state.activeTargetId,
        selectedCategories: state.selectedCategories,
        runs: state.runs,
        activeRunId: state.activeRunId,
        concurrency: state.concurrency,
      }),
    }
  )
);
