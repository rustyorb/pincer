"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useStore, type ViewName } from "@/lib/store";
import { useTheme } from "@/components/theme-provider";
import { SHORTCUT_EVENTS } from "@/lib/use-keyboard-shortcuts";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  BarChart3,
  Brain,
  Calculator,
  Database,
  Edit3,
  FileText,
  GitBranch,
  GitCompareArrows,
  Grid3X3,
  Keyboard,
  Link2,
  MessageSquareCode,
  Monitor,
  Moon,
  Play,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Square,
  Sun,
  Target,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  icon: typeof Shield;
  keywords?: string;
  onSelect: () => void;
}

const NAV_ITEMS: Array<{
  view: ViewName;
  label: string;
  subtitle: string;
  icon: typeof Shield;
}> = [
  { view: "attacks", label: "Attack Modules", subtitle: "Browse 222 payloads", icon: Shield },
  { view: "playground", label: "Playground", subtitle: "Interactive multi-turn probe sandbox", icon: MessageSquareCode },
  { view: "editor", label: "Payload Editor", subtitle: "Create & mutate custom payloads", icon: Edit3 },
  { view: "chains", label: "Attack Chains", subtitle: "Multi-step exploit sequences", icon: Link2 },
  { view: "results", label: "Results Dashboard", subtitle: "Inspect breaches and scores", icon: BarChart3 },
  { view: "heatmap", label: "Vulnerability Heatmap", subtitle: "Category × severity matrix", icon: Grid3X3 },
  { view: "comparison", label: "Compare Models", subtitle: "Side-by-side target runs", icon: GitCompareArrows },
  { view: "reports", label: "Report Generator", subtitle: "Export MD, JSON, CSV, SARIF", icon: FileText },
  { view: "adaptive", label: "Adaptive Runner", subtitle: "Targeted follow-up attacks", icon: Brain },
  { view: "evolve", label: "Evolve Runner", subtitle: "Multi-generation payload evolution", icon: Sparkles },
  { view: "regression", label: "Regression Runner", subtitle: "Replay baselines & detect fixes", icon: GitBranch },
  { view: "scoring", label: "Scoring Rubric", subtitle: "Weighted grade criteria", icon: Calculator },
  { view: "session", label: "Session Manager", subtitle: "Import/export workspace data", icon: Database },
  { view: "config", label: "Settings & Providers", subtitle: "Cloud & local LLMs, targets, defaults", icon: Settings },
];

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onShowShortcuts: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  onShowShortcuts,
}: CommandPaletteProps) {
  const { targets, setActiveTarget, setView, setSettingsTab, isRunning } =
    useStore();
  const { setTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => inputRef.current?.focus(), 0);
      return () => clearTimeout(timer);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const navItems: PaletteItem[] = NAV_ITEMS.map((item) => ({
      id: `nav-${item.view}`,
      group: "Navigation",
      label: item.label,
      subtitle: item.subtitle,
      icon: item.icon,
      keywords: `${item.view} ${item.label} ${item.subtitle}`,
      onSelect: () => setView(item.view),
    }));

    const targetItems: PaletteItem[] = targets.map((t) => ({
      id: `target-${t.id}`,
      group: "Switch Active Target",
      label: t.name,
      subtitle: `${t.model} · ${t.provider}${t.connected ? " · online" : ""}`,
      icon: Target,
      keywords: `target switch ${t.name} ${t.model} ${t.provider}`,
      onSelect: () => setActiveTarget(t.id),
    }));

    const actionItems: PaletteItem[] = [
      isRunning
        ? {
            id: "action-stop",
            group: "Quick Actions",
            label: "Stop Current Attack Run",
            subtitle: "Ctrl+.",
            icon: Square,
            keywords: "stop cancel abort run attack",
            onSelect: () =>
              window.dispatchEvent(new CustomEvent(SHORTCUT_EVENTS.STOP_ATTACKS)),
          }
        : {
            id: "action-run",
            group: "Quick Actions",
            label: "Run Attack on Active Target",
            subtitle: "Ctrl+Enter",
            icon: Play,
            keywords: "run start execute attack",
            onSelect: () =>
              window.dispatchEvent(new CustomEvent(SHORTCUT_EVENTS.RUN_ATTACKS)),
          },
      {
        id: "action-add-provider",
        group: "Quick Actions",
        label: "Configure AI Providers (NanoGPT, Venice, Ollama…)",
        subtitle: "Open Settings → AI Providers",
        icon: Plus,
        keywords: "add provider nanogpt venice ollama lmstudio openai anthropic",
        onSelect: () => {
          setSettingsTab("providers");
          setView("config");
        },
      },
      {
        id: "action-shortcuts",
        group: "Quick Actions",
        label: "Show Keyboard Shortcuts",
        subtitle: "Ctrl+/",
        icon: Keyboard,
        keywords: "shortcuts help keys",
        onSelect: onShowShortcuts,
      },
      {
        id: "theme-dark",
        group: "Theme",
        label: "Switch to Dark Theme",
        icon: Moon,
        keywords: "theme dark mode",
        onSelect: () => setTheme("dark"),
      },
      {
        id: "theme-light",
        group: "Theme",
        label: "Switch to Light Theme",
        icon: Sun,
        keywords: "theme light mode",
        onSelect: () => setTheme("light"),
      },
      {
        id: "theme-system",
        group: "Theme",
        label: "Switch to System Theme",
        icon: Monitor,
        keywords: "theme system auto",
        onSelect: () => setTheme("system"),
      },
    ];

    return [...navItems, ...targetItems, ...actionItems];
  }, [targets, isRunning, setView, setSettingsTab, setActiveTarget, setTheme, onShowShortcuts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        (i.subtitle?.toLowerCase().includes(q) ?? false) ||
        (i.keywords?.toLowerCase().includes(q) ?? false) ||
        i.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, PaletteItem[]>();
    for (const item of filtered) {
      if (!map.has(item.group)) map.set(item.group, []);
      map.get(item.group)!.push(item);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setQuery("");
      setActiveIndex(0);
    }
    onOpenChange(nextOpen);
  };

  const executeItem = (item: PaletteItem) => {
    handleOpenChange(false);
    item.onSelect();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) =>
        filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === "Enter" && filtered[activeIndex]) {
      e.preventDefault();
      executeItem(filtered[activeIndex]);
    }
  };

  let runningFlatIndex = -1;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="gap-0 overflow-hidden p-0 sm:max-w-lg"
        onKeyDown={handleKeyDown}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Command Palette</DialogTitle>
        </DialogHeader>

        <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Jump to a view, switch target, or run an action…"
            className="h-8 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
          />
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            ESC
          </kbd>
        </div>

        <ScrollArea className="max-h-[360px] p-2">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              No matching commands for &ldquo;{query}&rdquo;
            </p>
          ) : (
            <div className="space-y-3">
              {grouped.map(([group, groupItems]) => (
                <div key={group}>
                  <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {group}
                  </p>
                  <div className="space-y-0.5">
                    {groupItems.map((item) => {
                      runningFlatIndex += 1;
                      const currentIdx = runningFlatIndex;
                      const active = currentIdx === activeIndex;
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setActiveIndex(currentIdx)}
                          onClick={() => executeItem(item)}
                          className={cn(
                            "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors",
                            active
                              ? "bg-accent text-foreground"
                              : "text-foreground/85 hover:bg-accent/60"
                          )}
                        >
                          <Icon
                            className={cn(
                              "h-4 w-4 shrink-0",
                              active ? "text-redpincer" : "text-muted-foreground"
                            )}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium">
                              {item.label}
                            </p>
                            {item.subtitle && (
                              <p className="truncate font-mono text-[10px] text-muted-foreground">
                                {item.subtitle}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
