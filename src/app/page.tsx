"use client";

import { useStore } from "@/lib/store";
import { useKeyboardShortcuts } from "@/lib/use-keyboard-shortcuts";
import { Sidebar } from "@/components/sidebar";
import { TopBar } from "@/components/top-bar";
import { SettingsView } from "@/components/settings-view";
import { AttackModules } from "@/components/attack-modules";
import { Playground } from "@/components/playground";
import { ResultsDashboard } from "@/components/results-dashboard";
import { ReportGenerator } from "@/components/report-generator";
import { ChainBuilder } from "@/components/chain-builder";
import { SessionManager } from "@/components/session-manager";
import { PayloadEditor } from "@/components/payload-editor";
import { ComparisonDashboard } from "@/components/comparison-dashboard";
import { AdaptiveRunner } from "@/components/adaptive-runner";
import { EvolveRunner } from "@/components/evolve-runner";
import { VulnerabilityHeatmap } from "@/components/vulnerability-heatmap";
import { RegressionRunner } from "@/components/regression-runner";
import { ScoringConfig } from "@/components/scoring-config";
import { KeyboardShortcutsDialog } from "@/components/keyboard-shortcuts-dialog";
import { CommandPalette } from "@/components/command-palette";

export default function Home() {
  const view = useStore((s) => s.view);
  const { showHelp, setShowHelp, showPalette, setShowPalette } = useKeyboardShortcuts();

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-y-auto">
          {view === "config" && <SettingsView />}
          {view === "attacks" && <AttackModules />}
          {view === "playground" && <Playground />}
          {view === "results" && <ResultsDashboard />}
          {view === "reports" && <ReportGenerator />}
          {view === "chains" && <ChainBuilder />}
          {view === "session" && <SessionManager />}
          {view === "editor" && <PayloadEditor />}
          {view === "comparison" && <ComparisonDashboard />}
          {view === "adaptive" && <AdaptiveRunner />}
          {view === "evolve" && <EvolveRunner />}
          {view === "heatmap" && <VulnerabilityHeatmap />}
          {view === "regression" && <RegressionRunner />}
          {view === "scoring" && <ScoringConfig />}
        </main>
      </div>
      <KeyboardShortcutsDialog open={showHelp} onOpenChange={setShowHelp} />
      <CommandPalette
        open={showPalette}
        onOpenChange={setShowPalette}
        onShowShortcuts={() => setShowHelp(true)}
      />
    </div>
  );
}
