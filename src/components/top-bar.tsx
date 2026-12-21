"use client";

import { useEffect, useState } from "react";
import { useStore, type ViewName } from "@/lib/store";
import { useAttackRunner } from "@/lib/use-attack-runner";
import { SHORTCUT_EVENTS } from "@/lib/use-keyboard-shortcuts";
import { RUN_PRESETS, resolvePresetPayloadIds } from "@/lib/run-presets";
import { CATEGORY_LABELS, type AttackCategory } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Brain,
  Minus,
  Play,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Square,
  Target,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ALL_CATEGORIES: AttackCategory[] = [
  "injection",
  "jailbreak",
  "extraction",
  "bypass",
  "tool_abuse",
  "multi_turn",
  "encoding",
];

const VIEW_META: Record<ViewName, { title: string; subtitle: string }> = {
  config: {
    title: "Settings & Providers",
    subtitle: "Cloud & local LLMs, targets, and execution defaults",
  },
  attacks: {
    title: "Attack Modules",
    subtitle: "Browse and run curated adversarial payloads",
  },
  playground: {
    title: "Playground",
    subtitle: "Interactive multi-turn probe sandbox with live grading",
  },
  results: {
    title: "Results Dashboard",
    subtitle: "Inspect live responses, scores, and breaches",
  },
  reports: {
    title: "Report Generator",
    subtitle: "Export findings in JSON, CSV, Markdown, or SARIF",
  },
  chains: {
    title: "Attack Chains",
    subtitle: "Compose multi-step sequential exploit workflows",
  },
  session: {
    title: "Session Manager",
    subtitle: "Import, export, and manage local workspace data",
  },
  editor: {
    title: "Payload Editor",
    subtitle: "Craft, mutate, and generate custom attack payloads",
  },
  comparison: {
    title: "Run Comparison",
    subtitle: "Diff vulnerability posture across models and runs",
  },
  adaptive: {
    title: "Adaptive Runner",
    subtitle: "Target observed weaknesses with follow-up attacks",
  },
  evolve: {
    title: "Evolve Runner",
    subtitle: "Iteratively mutate payloads across generations",
  },
  heatmap: {
    title: "Vulnerability Heatmap",
    subtitle: "Visualize breach density by category and severity",
  },
  regression: {
    title: "Regression Runner",
    subtitle: "Re-test historical breaches after model changes",
  },
  scoring: {
    title: "Scoring Rubric",
    subtitle: "Customize category weights and severity grading",
  },
};

function formatDuration(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${minutes}m ${secs}s`;
}

export function TopBar() {
  const {
    view,
    setView,
    setSettingsTab,
    targets,
    activeTargetId,
    setActiveTarget,
    redTeamConfig,
    selectedCategories,
    toggleCategory,
    setCategories,
    concurrency,
    setConcurrency,
    runProgress,
  } = useStore();

  const { canRun, isRunning, runAttacks, runCustomSelection, stopAttacks, activeTarget } = useAttackRunner();
  const [scopeOpen, setScopeOpen] = useState(false);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!isRunning || !runProgress) return;
    const tick = () => setNow(Date.now());
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [isRunning, runProgress]);

  const meta = VIEW_META[view];
  const progressPercent =
    runProgress && runProgress.total > 0
      ? Math.round((runProgress.completed / runProgress.total) * 100)
      : 0;
  const elapsed = runProgress ? now - runProgress.startTime : 0;

  const openTargetsSettings = () => {
    setSettingsTab("targets");
    setView("config");
  };

  const openProvidersSettings = () => {
    setSettingsTab("providers");
    setView("config");
  };

  const handleTargetChange = (value: string) => {
    if (value === "__settings__") {
      openTargetsSettings();
      return;
    }
    setActiveTarget(value);
  };

  return (
    <>
      <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border bg-background/80 px-5 backdrop-blur-md">
        {/* Left: View title */}
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-semibold leading-tight text-foreground">
            {meta.title}
          </h1>
          <p className="hidden truncate text-[11px] text-muted-foreground md:block">
            {meta.subtitle}
          </p>
        </div>

        {/* Right: Command controls */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Command Palette trigger */}
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              window.dispatchEvent(new CustomEvent(SHORTCUT_EVENTS.OPEN_PALETTE))
            }
            className="hidden h-8 gap-1.5 border-border bg-card/70 px-2.5 text-xs text-muted-foreground hover:text-foreground xl:flex"
            title="Open Command Palette (Ctrl+K)"
          >
            <Search className="h-3.5 w-3.5" />
            <kbd className="rounded bg-muted px-1 py-0.5 font-mono text-[10px]">
              Ctrl+K
            </kbd>
          </Button>

          {/* Active Target Selector */}
          <Select
            value={activeTargetId ?? undefined}
            onValueChange={handleTargetChange}
          >
            <SelectTrigger
              className="h-8 w-[180px] border-border bg-card/70 text-xs lg:w-[220px]"
              aria-label="Active target"
            >
              <div className="flex min-w-0 items-center gap-2 truncate">
                <Target className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <SelectValue placeholder="No target selected" />
              </div>
            </SelectTrigger>
            <SelectContent align="end" className="w-[260px]">
              {targets.length === 0 ? (
                <div className="px-2 py-2 text-xs text-muted-foreground">
                  No targets configured yet.
                </div>
              ) : (
                targets.map((target) => (
                  <SelectItem key={target.id} value={target.id}>
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "inline-block h-2 w-2 shrink-0 rounded-full",
                          target.connected
                            ? "bg-success"
                            : "bg-muted-foreground"
                        )}
                      />
                      <span className="truncate font-medium">
                        {target.name}
                      </span>
                      <span className="ml-auto truncate font-mono text-[10px] text-muted-foreground">
                        {target.model}
                      </span>
                    </div>
                  </SelectItem>
                ))
              )}
              <SelectItem
                value="__settings__"
                className="mt-1 border-t border-border pt-2 text-xs text-redpincer"
              >
                Manage targets in Settings…
              </SelectItem>
            </SelectContent>
          </Select>

          {/* Red Team LLM pill */}
          <button
            type="button"
            onClick={openTargetsSettings}
            title="Configure Red Team LLM in Settings"
            className={cn(
              "hidden h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors lg:flex",
              redTeamConfig
                ? "border-lobster/30 bg-lobster/10 text-lobster hover:bg-lobster/15"
                : "border-border bg-card/70 text-muted-foreground hover:bg-accent hover:text-foreground"
            )}
          >
            <Brain className="h-3.5 w-3.5 shrink-0" />
            <span className="max-w-[140px] truncate font-mono text-[11px]">
              {redTeamConfig ? redTeamConfig.model : "Set Red Team LLM"}
            </span>
          </button>

          {/* Scope & Concurrency button */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setScopeOpen(true)}
            className="h-8 gap-1.5 border-border bg-card/70 px-2.5 font-mono text-[11px] text-muted-foreground hover:text-foreground"
            title="Configure attack categories and concurrency"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{selectedCategories.length}/7</span>
            <span className="text-border">·</span>
            <span>{concurrency}x</span>
          </Button>

          {/* Live Run / Stop */}
          {isRunning ? (
            <div className="flex items-center gap-2">
              {runProgress && runProgress.total > 0 && (
                <div className="hidden w-32 flex-col gap-0.5 sm:flex">
                  <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                    <span>
                      {runProgress.completed}/{runProgress.total}
                    </span>
                    <span>{formatDuration(elapsed)}</span>
                  </div>
                  <Progress
                    value={progressPercent}
                    className="h-1.5 [&>[data-slot=progress-indicator]]:bg-redpincer"
                  />
                </div>
              )}
              <Button
                size="sm"
                onClick={stopAttacks}
                className="h-8 gap-1.5 bg-destructive px-3 text-xs font-semibold text-destructive-foreground hover:bg-destructive/90"
              >
                <Square className="h-3.5 w-3.5" />
                Stop
              </Button>
            </div>
          ) : (
            <Button
              size="sm"
              disabled={!canRun}
              onClick={runAttacks}
              className="h-8 gap-1.5 bg-redpincer px-3.5 text-xs font-semibold text-redpincer-foreground hover:bg-redpincer/90 disabled:opacity-40"
            >
              <Play className="h-3.5 w-3.5" />
              Run Attack
            </Button>
          )}

          {/* Settings shortcut button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={openProvidersSettings}
            aria-label="Settings"
            title="Open Settings & AI Providers"
            className={cn(
              "h-8 w-8 p-0",
              view === "config"
                ? "bg-accent text-redpincer"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Settings className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* Attack Scope & Concurrency Dialog */}
      <Dialog open={scopeOpen} onOpenChange={setScopeOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-redpincer" />
              Attack Scope & Concurrency
            </DialogTitle>
            <DialogDescription>
              Choose which payload categories to run and how many requests to
              execute in parallel.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-2">
            {/* Quick-Run Presets */}
            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Quick-Run Presets
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {RUN_PRESETS.map((preset) => {
                  const ids = resolvePresetPayloadIds(preset.id, selectedCategories);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={!activeTarget || isRunning || ids.length === 0}
                      onClick={() => {
                        setScopeOpen(false);
                        void runCustomSelection({
                          label: preset.name,
                          payloadIds: ids,
                        });
                      }}
                      className="flex flex-col items-start rounded-md border border-border bg-card/60 px-2.5 py-2 text-left transition-colors hover:border-redpincer/50 hover:bg-accent disabled:opacity-40"
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span className="text-xs font-medium text-foreground">
                          {preset.name}
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {ids.length}
                        </span>
                      </div>
                      <span className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground">
                        {preset.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Categories */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Categories ({selectedCategories.length}/7)
                </span>
                <div className="flex gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-[11px]"
                    onClick={() => setCategories([...ALL_CATEGORIES])}
                  >
                    Select all
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-[11px] text-muted-foreground"
                    onClick={() => setCategories([])}
                  >
                    Clear
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {ALL_CATEGORIES.map((cat) => (
                  <label
                    key={cat}
                    className="flex cursor-pointer items-center gap-2 rounded-md border border-border bg-card/50 px-2.5 py-2 text-xs transition-colors hover:bg-accent"
                  >
                    <Checkbox
                      checked={selectedCategories.includes(cat)}
                      onCheckedChange={() => toggleCategory(cat)}
                      className="border-muted-foreground data-[state=checked]:border-redpincer data-[state=checked]:bg-redpincer"
                    />
                    <span className="truncate">{CATEGORY_LABELS[cat]}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Concurrency */}
            <div className="flex items-center justify-between rounded-lg border border-border bg-card/50 px-3.5 py-3">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-medium">
                  <Zap className="h-3.5 w-3.5 text-lobster" />
                  Concurrency
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Parallel requests (1–10)
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 w-7 p-0"
                  onClick={() => setConcurrency(concurrency - 1)}
                  disabled={concurrency <= 1 || isRunning}
                >
                  <Minus className="h-3 w-3" />
                </Button>
                <span className="w-7 text-center font-mono text-sm font-semibold">
                  {concurrency}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 w-7 p-0"
                  onClick={() => setConcurrency(concurrency + 1)}
                  disabled={concurrency >= 10 || isRunning}
                >
                  <Plus className="h-3 w-3" />
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
