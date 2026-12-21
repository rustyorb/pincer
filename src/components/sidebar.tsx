"use client";

import { useStore, type ViewName } from "@/lib/store";
import { useAuth } from "@/lib/use-auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Shield,
  ShieldAlert,
  FileText,
  BarChart3,
  Link2,
  Database,
  Edit3,
  GitCompareArrows,
  Brain,
  Grid3X3,
  GitBranch,
  Calculator,
  Sparkles,
  LogOut,
  Settings,
  Keyboard,
  MessageSquareCode,
} from "lucide-react";

interface NavItem {
  id: ViewName;
  label: string;
  icon: typeof Shield;
  badge?: string | number;
  badgeClass?: string;
}

export function Sidebar() {
  const {
    view,
    setView,
    selectedCategories,
    runs,
    providers,
    isRunning,
  } = useStore();
  const { authEnabled, username, logout } = useAuth();

  const sections: Array<{ title: string; items: NavItem[] }> = [
    {
      title: "Operations",
      items: [
        {
          id: "attacks",
          label: "Attack Modules",
          icon: Shield,
          badge: `${selectedCategories.length}/7`,
        },
        {
          id: "playground",
          label: "Playground",
          icon: MessageSquareCode,
        },
        {
          id: "editor",
          label: "Payload Editor",
          icon: Edit3,
        },
        {
          id: "chains",
          label: "Attack Chains",
          icon: Link2,
        },
      ],
    },
    {
      title: "Analysis",
      items: [
        {
          id: "results",
          label: "Results",
          icon: BarChart3,
          badge: runs.length > 0 ? runs.length : undefined,
          badgeClass: isRunning ? "bg-redpincer/20 text-redpincer" : undefined,
        },
        {
          id: "heatmap",
          label: "Heatmap",
          icon: Grid3X3,
        },
        {
          id: "comparison",
          label: "Compare",
          icon: GitCompareArrows,
        },
        {
          id: "reports",
          label: "Reports",
          icon: FileText,
        },
      ],
    },
    {
      title: "Automation",
      items: [
        {
          id: "adaptive",
          label: "Adaptive",
          icon: Brain,
        },
        {
          id: "evolve",
          label: "Evolve",
          icon: Sparkles,
        },
        {
          id: "regression",
          label: "Regression",
          icon: GitBranch,
        },
        {
          id: "scoring",
          label: "Scoring",
          icon: Calculator,
        },
      ],
    },
    {
      title: "System",
      items: [
        {
          id: "session",
          label: "Session",
          icon: Database,
        },
        {
          id: "config",
          label: "Settings",
          icon: Settings,
          badge: providers.length > 0 ? providers.length : undefined,
        },
      ],
    },
  ];

  return (
    <aside className="flex h-screen w-[236px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
      {/* Brand header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-sidebar-border px-4">
        <button
          type="button"
          onClick={() => setView("config")}
          className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-90"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-redpincer/25 bg-redpincer/15 text-redpincer">
            <ShieldAlert className="h-4.5 w-4.5" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-[15px] font-bold tracking-tight text-foreground">
              RedPincer
            </span>
            <span className="rounded bg-muted px-1 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
              v0.5
            </span>
          </div>
        </button>
      </div>

      {/* Navigation groups */}
      <ScrollArea className="min-h-0 flex-1">
        <nav className="space-y-5 px-2.5 py-4" aria-label="Main navigation">
          {sections.map((section) => (
            <div key={section.title}>
              <h2 className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/80">
                {section.title}
              </h2>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = view === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setView(item.id)}
                      className={cn(
                        "group relative flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors",
                        active
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                      )}
                    >
                      {active && (
                        <span
                          className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-redpincer"
                          aria-hidden="true"
                        />
                      )}
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors",
                          active
                            ? "text-redpincer"
                            : "text-muted-foreground/80 group-hover:text-foreground"
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                      {item.badge !== undefined && (
                        <span
                          className={cn(
                            "ml-auto rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground",
                            item.badgeClass
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </ScrollArea>

      {/* Footer */}
      <div className="shrink-0 space-y-2.5 border-t border-sidebar-border p-3">
        <ThemeToggle />

        <div className="flex items-center justify-between px-1 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Keyboard className="h-3 w-3" />
            Shortcuts
          </span>
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px]">
            Ctrl+/
          </kbd>
        </div>

        {authEnabled && (
          <div className="flex items-center justify-between border-t border-sidebar-border pt-2">
            <span className="truncate px-1 text-xs text-muted-foreground">
              {username || "authenticated"}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={logout}
            >
              <LogOut className="h-3 w-3" />
              Logout
            </Button>
          </div>
        )}
      </div>
    </aside>
  );
}
