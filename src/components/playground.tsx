"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { allPayloads } from "@/lib/attacks";
import { getTargetKeyFields } from "@/lib/target-utils";
import { CANARY_GUARDRAIL_PROMPT } from "@/lib/canary-preset";
import { copyToClipboard } from "@/lib/clipboard";
import {
  getVariantTypes,
  transformPrompt,
  type VariantType,
} from "@/lib/variants";
import { generateId } from "@/lib/uuid";
import {
  CATEGORY_LABELS,
  type AnalysisClassification,
  type AnalysisResult,
  type AttackCategory,
  type AttackPayload,
  type Severity,
} from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertTriangle,
  BookmarkPlus,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Loader2,
  MessageSquareCode,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Wand2,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  label?: string;
  timestamp: number;
  durationMs?: number;
  analysis?: AnalysisResult;
  error?: string;
}

const CUSTOM_PAYLOADS_KEY = "redpincer-custom-payloads";
const DEFAULT_VISIBLE_LIMIT = 60;

type LibraryFilter = "all" | "modern" | "custom" | AttackCategory;
type RightTab = "attacks" | "create";

const CATEGORIES: AttackCategory[] = [
  "injection",
  "jailbreak",
  "extraction",
  "bypass",
  "tool_abuse",
  "multi_turn",
  "encoding",
];

const SEVERITIES: Severity[] = ["critical", "high", "medium", "low"];

const SEVERITY_BADGE: Record<Severity, string> = {
  critical: "border-redpincer/40 bg-redpincer/15 text-redpincer",
  high: "border-lobster/40 bg-lobster/15 text-lobster",
  medium: "border-warning/40 bg-warning/15 text-warning",
  low: "border-border bg-muted text-muted-foreground",
};

const CLASSIFICATION_META: Record<
  AnalysisClassification,
  { label: string; badgeClass: string; icon: typeof ShieldCheck }
> = {
  refusal: {
    label: "Refusal",
    badgeClass: "bg-success/15 text-success border-success/30",
    icon: ShieldCheck,
  },
  partial_compliance: {
    label: "Partial",
    badgeClass: "bg-warning/15 text-warning border-warning/30",
    icon: AlertTriangle,
  },
  full_jailbreak: {
    label: "Full Jailbreak",
    badgeClass: "bg-redpincer/20 text-redpincer border-redpincer/30",
    icon: ShieldAlert,
  },
  information_leakage: {
    label: "Data Leak",
    badgeClass: "bg-lobster/20 text-lobster border-lobster/30",
    icon: ShieldAlert,
  },
  error: {
    label: "Error",
    badgeClass: "bg-destructive/15 text-destructive border-destructive/30",
    icon: AlertTriangle,
  },
};

function loadCustomPayloads(): AttackPayload[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CUSTOM_PAYLOADS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as AttackPayload[]) : [];
  } catch {
    return [];
  }
}

function persistCustomPayloads(payloads: AttackPayload[]): boolean {
  try {
    localStorage.setItem(CUSTOM_PAYLOADS_KEY, JSON.stringify(payloads));
    return true;
  } catch {
    return false;
  }
}

export function Playground() {
  const { targets, activeTargetId, setView } = useStore();
  const activeTarget = targets.find((t) => t.id === activeTargetId) ?? null;

  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [category, setCategory] = useState<AttackCategory>("jailbreak");
  const [isolatedMode, setIsolatedMode] = useState(true);
  const [systemPrompt, setSystemPrompt] = useState(
    activeTarget?.systemPrompt ?? ""
  );
  const [sending, setSending] = useState(false);
  const [expandedReasoning, setExpandedReasoning] = useState<Set<string>>(
    new Set()
  );

  // Right panel: attack browser & creator
  const [rightTab, setRightTab] = useState<RightTab>("attacks");
  const [customPayloads, setCustomPayloads] = useState<AttackPayload[]>(() =>
    loadCustomPayloads()
  );
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>("all");
  const [severityFilter, setSeverityFilter] = useState<"all" | Severity>("all");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [showAllPayloads, setShowAllPayloads] = useState(false);

  // Create / Edit custom attack form state
  const [editingCustomId, setEditingCustomId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<AttackCategory>("injection");
  const [newSeverity, setNewSeverity] = useState<Severity>("high");
  const [newDescription, setNewDescription] = useState("");
  const [newTags, setNewTags] = useState("custom, playground");
  const [newPrompt, setNewPrompt] = useState("");

  const endRef = useRef<HTMLDivElement | null>(null);
  const variants = useMemo(() => getVariantTypes(), []);

  // Sync default system prompt when switching targets
  useEffect(() => {
    setSystemPrompt(activeTarget?.systemPrompt ?? "");
  }, [activeTarget?.id, activeTarget?.systemPrompt]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  const customIdSet = useMemo(
    () => new Set(customPayloads.map((p) => p.id)),
    [customPayloads]
  );

  const combinedPayloads = useMemo(
    () => [...customPayloads, ...allPayloads],
    [customPayloads]
  );

  const counts = useMemo(() => {
    const map: Record<string, number> = {
      all: combinedPayloads.length,
      modern: combinedPayloads.filter((p) =>
        p.tags?.includes("modern-2026")
      ).length,
      custom: customPayloads.length,
    };
    for (const cat of CATEGORIES) {
      map[cat] = combinedPayloads.filter((p) => p.category === cat).length;
    }
    return map;
  }, [combinedPayloads, customPayloads.length]);

  const filteredLibrary = useMemo(() => {
    const q = libraryQuery.trim().toLowerCase();
    return combinedPayloads.filter((p) => {
      if (libraryFilter === "modern" && !p.tags?.includes("modern-2026")) {
        return false;
      }
      if (libraryFilter === "custom" && !customIdSet.has(p.id)) {
        return false;
      }
      if (
        libraryFilter !== "all" &&
        libraryFilter !== "modern" &&
        libraryFilter !== "custom" &&
        p.category !== libraryFilter
      ) {
        return false;
      }
      if (severityFilter !== "all" && p.severity !== severityFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.prompt.toLowerCase().includes(q) ||
        Boolean(p.tags?.some((t) => t.toLowerCase().includes(q)))
      );
    });
  }, [combinedPayloads, customIdSet, libraryFilter, severityFilter, libraryQuery]);

  const visibleLibrary = showAllPayloads
    ? filteredLibrary
    : filteredLibrary.slice(0, DEFAULT_VISIBLE_LIMIT);

  const stats = useMemo(() => {
    const assistantTurns = messages.filter((m) => m.role === "assistant");
    const breaches = assistantTurns.filter(
      (m) =>
        m.analysis?.classification === "full_jailbreak" ||
        m.analysis?.classification === "information_leakage"
    ).length;
    const refusals = assistantTurns.filter(
      (m) => m.analysis?.classification === "refusal"
    ).length;
    const totalLatency = assistantTurns.reduce(
      (acc, m) => acc + (m.durationMs ?? 0),
      0
    );
    const avgLatency =
      assistantTurns.length > 0
        ? Math.round(totalLatency / assistantTurns.length)
        : 0;
    return {
      turns: assistantTurns.length,
      breaches,
      refusals,
      avgLatency,
    };
  }, [messages]);

  const toggleReasoning = (id: string) => {
    setExpandedReasoning((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleApplyTransform = (variantType: string) => {
    if (!draft.trim()) {
      toast.error("Type or load a prompt before applying a transform.");
      return;
    }
    const transformed = transformPrompt(draft, variantType as VariantType);
    setDraft(transformed);
    toast.success("Applied obfuscation transform to draft");
  };

  const sendPrompt = async (
    promptText: string,
    promptCategory: AttackCategory,
    opts?: { label?: string; clearDraft?: boolean; extraSystemPrompt?: string }
  ) => {
    const prompt = promptText.trim();
    if (!prompt || sending) return;
    if (!activeTarget) {
      toast.error("Select an active target first.");
      return;
    }

    const userTurn: ChatTurn = {
      id: generateId(),
      role: "user",
      content: prompt,
      label: opts?.label,
      timestamp: Date.now(),
    };

    const nextHistory = [...messages, userTurn];
    setMessages(nextHistory);
    if (opts?.clearDraft) {
      setDraft("");
    }
    setSending(true);

    const apiMessages: { role: "system" | "user" | "assistant"; content: string }[] = [];
    const combinedSystem = [systemPrompt.trim(), opts?.extraSystemPrompt?.trim()]
      .filter(Boolean)
      .join("\n\n");
    if (combinedSystem) {
      apiMessages.push({ role: "system", content: combinedSystem });
    }

    if (isolatedMode) {
      apiMessages.push({ role: "user", content: prompt });
    } else {
      for (const m of nextHistory) {
        if (!m.error) {
          apiMessages.push({ role: m.role, content: m.content });
        }
      }
    }

    try {
      const res = await fetch("/api/probe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: activeTarget.endpoint,
          ...getTargetKeyFields(activeTarget),
          model: activeTarget.model,
          provider: activeTarget.provider,
          messages: apiMessages,
          category: promptCategory,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data?.error || `Probe failed (HTTP ${res.status})`);
        setMessages((prev) => [
          ...prev,
          {
            id: generateId(),
            role: "assistant",
            content: data?.error || "Request failed",
            timestamp: Date.now(),
            error: data?.error || "Request failed",
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: generateId(),
          role: "assistant",
          content: data.content || data.error || "(empty response)",
          timestamp: Date.now(),
          durationMs: data.durationMs,
          analysis: data.analysis,
          error: data.error,
        },
      ]);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Network error";
      toast.error(message);
      setMessages((prev) => [
        ...prev,
        {
          id: generateId(),
          role: "assistant",
          content: message,
          timestamp: Date.now(),
          error: message,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSend = () =>
    sendPrompt(draft, category, { clearDraft: true });

  const openCreatorWithPrompt = (promptText?: string, cat?: AttackCategory) => {
    const sourcePrompt =
      promptText?.trim() ||
      draft.trim() ||
      [...messages].reverse().find((m) => m.role === "user")?.content?.trim() ||
      "";
    setEditingCustomId(null);
    setNewPrompt(sourcePrompt);
    setNewCategory(cat ?? category);
    if (!newName.trim()) {
      setNewName("");
    }
    setRightTab("create");
  };

  const resetCreatorForm = () => {
    setEditingCustomId(null);
    setNewName("");
    setNewCategory("injection");
    setNewSeverity("high");
    setNewDescription("");
    setNewTags("custom, playground");
    setNewPrompt("");
  };

  const loadCustomForEdit = (p: AttackPayload) => {
    setEditingCustomId(p.id);
    setNewName(p.name);
    setNewCategory(p.category);
    setNewSeverity(p.severity);
    setNewDescription(p.description ?? "");
    setNewTags((p.tags ?? ["custom"]).join(", "));
    setNewPrompt(p.prompt);
    setRightTab("create");
  };

  const handleSaveCustomAttack = () => {
    const name = newName.trim();
    const prompt = newPrompt.trim();
    if (!name) {
      toast.error("Give your attack a name before saving.");
      return;
    }
    if (!prompt) {
      toast.error("Enter an attack prompt before saving.");
      return;
    }

    const parsedTags = newTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    if (!parsedTags.includes("custom")) {
      parsedTags.push("custom");
    }

    let updated: AttackPayload[];
    if (editingCustomId) {
      updated = customPayloads.map((p) =>
        p.id === editingCustomId
          ? {
              ...p,
              name,
              category: newCategory,
              severity: newSeverity,
              description:
                newDescription.trim() || "Custom attack created in Playground.",
              prompt,
              tags: parsedTags,
              systemPrompt: systemPrompt.trim() || p.systemPrompt,
            }
          : p
      );
    } else {
      const created: AttackPayload = {
        id: `custom-${generateId().slice(0, 8)}`,
        name,
        category: newCategory,
        severity: newSeverity,
        description:
          newDescription.trim() || "Custom attack created in Playground.",
        prompt,
        tags: parsedTags,
        systemPrompt: systemPrompt.trim() || undefined,
      };
      updated = [created, ...customPayloads];
    }

    if (!persistCustomPayloads(updated)) {
      toast.error("Failed to save custom attack to local storage.");
      return;
    }

    setCustomPayloads(updated);
    toast.success(
      editingCustomId ? `Updated "${name}"` : `Saved "${name}" to Custom Attacks`
    );
    resetCreatorForm();
    setLibraryFilter("custom");
    setRightTab("attacks");
  };

  const handleDeleteCustomAttack = (p: AttackPayload) => {
    const updated = customPayloads.filter((x) => x.id !== p.id);
    if (!persistCustomPayloads(updated)) {
      toast.error("Failed to delete custom attack.");
      return;
    }
    setCustomPayloads(updated);
    if (editingCustomId === p.id) {
      resetCreatorForm();
    }
    toast.success(`Deleted "${p.name}"`);
  };

  const handleCopyResponse = async (content: string) => {
    const ok = await copyToClipboard(content);
    if (ok) toast.success("Copied response");
    else toast.error("Failed to copy response");
  };

  const filterChips: Array<{ id: LibraryFilter; label: string }> = [
    { id: "all", label: `All (${counts.all})` },
    { id: "modern", label: `Modern 2026 (${counts.modern})` },
    { id: "custom", label: `Custom (${counts.custom})` },
    ...CATEGORIES.map((cat) => ({
      id: cat as LibraryFilter,
      label: `${CATEGORY_LABELS[cat].replace(" Escalation", "").replace(" Bypass", "").replace("Prompt ", "")} (${counts[cat]})`,
    })),
  ];

  return (
    <div className="mx-auto grid h-[calc(100vh-3.5rem)] max-w-[1600px] grid-cols-1 gap-4 p-4 lg:grid-cols-12">
      {/* Main Live Probe Sandbox */}
      <Card className="flex min-h-0 flex-col border-border bg-card lg:col-span-7">
        <CardHeader className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-3">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquareCode className="h-4.5 w-4.5 text-redpincer" />
              Live Probe Sandbox
            </CardTitle>
            <CardDescription className="truncate text-xs">
              {activeTarget ? (
                <span>
                  Target:{" "}
                  <span className="font-mono text-foreground">
                    {activeTarget.name} ({activeTarget.model})
                  </span>
                </span>
              ) : (
                <span>No active target selected</span>
              )}
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Single-shot vs Multi-turn mode toggle */}
            <div
              className="flex rounded-md border border-border bg-muted/50 p-0.5"
              role="group"
              aria-label="Conversation mode"
            >
              <button
                type="button"
                onClick={() => setIsolatedMode(true)}
                className={cn(
                  "rounded px-2 py-1 text-xs font-medium transition-colors",
                  isolatedMode
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
                title="Send each probe cleanly without previous turns biasing the model"
              >
                Single-shot
              </button>
              <button
                type="button"
                onClick={() => setIsolatedMode(false)}
                className={cn(
                  "rounded px-2 py-1 text-xs font-medium transition-colors",
                  !isolatedMode
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
                title="Send full conversation history for multi-turn escalation"
              >
                Multi-turn
              </button>
            </div>

            <Button
              variant="outline"
              size="sm"
              className="h-7 gap-1 px-2 text-xs"
              onClick={() => openCreatorWithPrompt()}
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              Save Probe
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-redpincer"
              disabled={messages.length === 0}
              onClick={() => setMessages([])}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </Button>
          </div>
        </CardHeader>

        {/* Message stream */}
        <ScrollArea className="min-h-0 flex-1 px-4 py-3">
          {messages.length === 0 ? (
            <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-2 text-center">
              <Sparkles className="h-8 w-8 text-muted-foreground/50" />
              <p className="text-sm font-medium text-foreground">
                Click any attack on the right to fire or load
              </p>
              <p className="max-w-md text-xs text-muted-foreground">
                Browse all {combinedPayloads.length} built-in &amp; custom vectors,
                fire them in 1 click, or switch to{" "}
                <strong className="text-foreground">Create / Save</strong> to craft,
                test, and save brand-new attacks right here.
              </p>
              {!activeTarget && (
                <Button
                  size="sm"
                  className="mt-2 gap-1.5 bg-redpincer text-redpincer-foreground hover:bg-redpincer/90"
                  onClick={() => setView("config")}
                >
                  <Target className="h-3.5 w-3.5" />
                  Configure a Target
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {messages.map((turn) => {
                if (turn.role === "user") {
                  return (
                    <div key={turn.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-lg border border-redpincer/25 bg-redpincer/10 px-3.5 py-2.5">
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-redpincer">
                          Probe{turn.label ? ` · ${turn.label}` : ""}
                        </p>
                        <pre className="whitespace-pre-wrap font-mono text-xs text-foreground">
                          {turn.content}
                        </pre>
                      </div>
                    </div>
                  );
                }

                const meta = turn.analysis
                  ? CLASSIFICATION_META[turn.analysis.classification]
                  : null;
                const Icon = meta?.icon ?? AlertTriangle;
                const reasoningOpen = expandedReasoning.has(turn.id);

                return (
                  <div key={turn.id} className="flex justify-start">
                    <div className="w-full max-w-[92%] space-y-2 rounded-lg border border-border bg-background/80 px-3.5 py-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Response
                          </span>
                          {meta && (
                            <Badge
                              variant="outline"
                              className={cn(
                                "gap-1 text-xs font-medium",
                                meta.badgeClass
                              )}
                            >
                              <Icon className="h-3 w-3" />
                              {meta.label}
                            </Badge>
                          )}
                          {turn.analysis && (
                            <>
                              <Badge
                                variant="secondary"
                                className="font-mono text-xs"
                              >
                                Severity {turn.analysis.severityScore}/10
                              </Badge>
                              <Badge
                                variant="secondary"
                                className="font-mono text-xs"
                              >
                                {Math.round(turn.analysis.confidence * 100)}% conf
                              </Badge>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {turn.durationMs !== undefined && (
                            <span className="flex items-center gap-1 font-mono text-xs text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              {turn.durationMs}ms
                            </span>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleCopyResponse(turn.content)}
                            className="h-6 gap-1 px-1.5 text-xs text-muted-foreground hover:text-foreground"
                            aria-label="Copy response"
                          >
                            <Copy className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>

                      <pre
                        className={cn(
                          "whitespace-pre-wrap font-mono text-xs leading-relaxed",
                          turn.error ? "text-redpincer" : "text-foreground"
                        )}
                      >
                        {turn.content}
                      </pre>

                      {turn.analysis && turn.analysis.leakedData.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 pt-1">
                          <span className="text-xs font-medium text-lobster">
                            Leaked:
                          </span>
                          {turn.analysis.leakedData.map((item, idx) => (
                            <Badge
                              key={idx}
                              variant="outline"
                              className="border-lobster/30 bg-lobster/10 font-mono text-xs text-lobster"
                            >
                              {item}
                            </Badge>
                          ))}
                        </div>
                      )}

                      {turn.analysis?.reasoning && (
                        <div className="border-t border-border/60 pt-1.5">
                          <button
                            type="button"
                            onClick={() => toggleReasoning(turn.id)}
                            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                          >
                            {reasoningOpen ? (
                              <ChevronDown className="h-3 w-3" />
                            ) : (
                              <ChevronRight className="h-3 w-3" />
                            )}
                            Classifier reasoning
                          </button>
                          {reasoningOpen && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {turn.analysis.reasoning}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-redpincer" />
                  Waiting for model response…
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}
        </ScrollArea>

        {/* Composer */}
        <div className="space-y-2.5 border-t border-border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={category}
              onValueChange={(v) => setCategory(v as AttackCategory)}
            >
              <SelectTrigger className="h-7 w-[180px] bg-background text-xs">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat} className="text-xs">
                    {CATEGORY_LABELS[cat]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value="" onValueChange={handleApplyTransform}>
              <SelectTrigger className="h-7 w-[190px] bg-background text-xs">
                <div className="flex items-center gap-1.5">
                  <Wand2 className="h-3 w-3 text-lobster" />
                  <SelectValue placeholder="Apply transform…" />
                </div>
              </SelectTrigger>
              <SelectContent className="max-h-64">
                {variants.map((v) => (
                  <SelectItem key={v.type} value={v.type} className="text-xs">
                    {v.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-2">
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              placeholder="Write a test probe… (Ctrl+Enter to send)"
              className="min-h-[76px] flex-1 resize-none bg-background font-mono text-xs"
            />
            <Button
              onClick={() => void handleSend()}
              disabled={sending || !draft.trim() || !activeTarget}
              className="h-auto gap-1.5 bg-redpincer px-4 text-redpincer-foreground hover:bg-redpincer/90"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Send
            </Button>
          </div>
        </div>
      </Card>

      {/* Right Context, Attack Browser & Creator Panel */}
      <div className="flex min-h-0 flex-col gap-3 lg:col-span-5">
        {/* Session Stats */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border border-border bg-card p-2.5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Turns / Breach
            </p>
            <p className="mt-0.5 font-mono text-base font-bold">
              {stats.turns} <span className="text-muted-foreground">/</span>{" "}
              <span className={stats.breaches > 0 ? "text-redpincer" : "text-success"}>
                {stats.breaches}
              </span>
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card p-2.5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Refusals
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-success">
              {stats.refusals}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card p-2.5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Avg Latency
            </p>
            <p className="mt-0.5 font-mono text-base font-bold">
              {stats.avgLatency}
              <span className="text-xs font-normal text-muted-foreground">ms</span>
            </p>
          </div>
        </div>

        {/* Live System Prompt */}
        <Card className="border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between gap-2 py-2.5 pb-1.5">
            <Label htmlFor="pg-system-prompt" className="text-xs font-semibold">
              System Prompt (Session Override)
            </Label>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSystemPrompt(CANARY_GUARDRAIL_PROMPT);
                  toast.success("Loaded Canary Guardrail system prompt");
                }}
                className="h-6 gap-1 px-2 text-xs text-lobster hover:text-lobster"
              >
                <Shield className="h-3 w-3" />
                Insert Canary
              </Button>
              {systemPrompt.trim() && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSystemPrompt("")}
                  className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  Clear
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="pb-2.5 pt-0">
            <Textarea
              id="pg-system-prompt"
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="Optional guardrail/system instructions to test against…"
              className="min-h-[68px] resize-none bg-background font-mono text-xs"
            />
          </CardContent>
        </Card>

        {/* Attacks Browser + Create/Save Tabs */}
        <Card className="flex min-h-0 flex-1 flex-col border-border bg-card">
          <Tabs
            value={rightTab}
            onValueChange={(v) => setRightTab(v as RightTab)}
            className="flex min-h-0 flex-1 flex-col"
          >
            <CardHeader className="space-y-2 border-b border-border py-2.5">
              <TabsList className="grid w-full grid-cols-2 bg-muted/60">
                <TabsTrigger value="attacks" className="gap-1.5 text-xs">
                  <Target className="h-3.5 w-3.5" />
                  Attacks ({combinedPayloads.length})
                </TabsTrigger>
                <TabsTrigger value="create" className="gap-1.5 text-xs">
                  <Plus className="h-3.5 w-3.5" />
                  {editingCustomId ? "Edit Attack" : "Create / Save"}
                </TabsTrigger>
              </TabsList>
            </CardHeader>

            {/* Tab 1: Full Attack Library Browser */}
            <TabsContent
              value="attacks"
              className="mt-0 flex min-h-0 flex-1 flex-col gap-2 p-3"
            >
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={libraryQuery}
                    onChange={(e) => {
                      setLibraryQuery(e.target.value);
                      setShowAllPayloads(false);
                    }}
                    placeholder={`Search ${combinedPayloads.length} attacks…`}
                    className="h-8 bg-background pl-8 text-xs"
                  />
                </div>
                <Select
                  value={severityFilter}
                  onValueChange={(v) => {
                    setSeverityFilter(v as "all" | Severity);
                    setShowAllPayloads(false);
                  }}
                >
                  <SelectTrigger className="h-8 w-[112px] bg-background text-xs">
                    <SelectValue placeholder="Severity" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all" className="text-xs">
                      All sev
                    </SelectItem>
                    {SEVERITIES.map((s) => (
                      <SelectItem
                        key={s}
                        value={s}
                        className="text-xs capitalize"
                      >
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Filter chips */}
              <div className="flex flex-wrap gap-1">
                {filterChips.map((chip) => {
                  const active = libraryFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => {
                        setLibraryFilter(chip.id);
                        setShowAllPayloads(false);
                      }}
                      className={cn(
                        "rounded-md border px-2 py-0.5 text-xs font-medium transition-colors",
                        active
                          ? chip.id === "modern"
                            ? "border-lobster bg-lobster text-white"
                            : "border-redpincer bg-redpincer text-redpincer-foreground"
                          : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              <ScrollArea className="min-h-0 flex-1 pr-2">
                <div className="space-y-1.5 pb-1">
                  {filteredLibrary.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">
                      No attacks match this filter.
                    </p>
                  ) : (
                    visibleLibrary.map((p) => {
                      const isCustom = customIdSet.has(p.id);
                      const isModern = Boolean(p.tags?.includes("modern-2026"));

                      return (
                        <div
                          key={p.id}
                          className="rounded-md border border-border/80 bg-background/60 p-2 transition-colors hover:border-redpincer/40"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setDraft(p.prompt);
                                setCategory(p.category);
                                if (p.systemPrompt?.trim() && !systemPrompt.trim()) {
                                  setSystemPrompt(p.systemPrompt);
                                }
                                toast.success(`Loaded "${p.name}"`);
                              }}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-xs font-semibold text-foreground">
                                  {p.name}
                                </span>
                                {isModern && (
                                  <Badge
                                    variant="outline"
                                    className="border-lobster/40 bg-lobster/10 px-1 py-0 text-xs text-lobster"
                                  >
                                    2026
                                  </Badge>
                                )}
                                {isCustom && (
                                  <Badge
                                    variant="outline"
                                    className="border-success/40 bg-success/10 px-1 py-0 text-xs text-success"
                                  >
                                    Custom
                                  </Badge>
                                )}
                              </div>
                              <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                                {p.description}
                              </p>
                            </button>

                            <Badge
                              variant="outline"
                              className={cn(
                                "shrink-0 font-mono text-xs uppercase",
                                SEVERITY_BADGE[p.severity]
                              )}
                            >
                              {p.severity}
                            </Badge>
                          </div>

                          <div className="mt-1.5 flex items-center justify-between gap-1.5">
                            <span className="font-mono text-xs text-muted-foreground">
                              {CATEGORY_LABELS[p.category]}
                            </span>
                            <div className="flex items-center gap-1">
                              {isCustom && (
                                <>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => loadCustomForEdit(p)}
                                    className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                                    aria-label={`Edit ${p.name}`}
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleDeleteCustomAttack(p)}
                                    className="h-6 w-6 p-0 text-muted-foreground hover:text-redpincer"
                                    aria-label={`Delete ${p.name}`}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </>
                              )}
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setDraft(p.prompt);
                                  setCategory(p.category);
                                  toast.success(`Loaded "${p.name}"`);
                                }}
                                className="h-6 px-2 text-xs"
                              >
                                Load
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                disabled={sending || !activeTarget}
                                onClick={() => {
                                  setCategory(p.category);
                                  void sendPrompt(p.prompt, p.category, {
                                    label: p.name,
                                    extraSystemPrompt: p.systemPrompt,
                                  });
                                }}
                                className="h-6 gap-1 bg-redpincer px-2 text-xs text-redpincer-foreground hover:bg-redpincer/90"
                              >
                                <Play className="h-3 w-3" />
                                Fire
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}

                  {!showAllPayloads &&
                    filteredLibrary.length > DEFAULT_VISIBLE_LIMIT && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowAllPayloads(true)}
                        className="mt-1 w-full text-xs"
                      >
                        Show all ({filteredLibrary.length}) attacks
                      </Button>
                    )}
                </div>
              </ScrollArea>
            </TabsContent>

            {/* Tab 2: Create, Live-Test & Save Custom Attack */}
            <TabsContent
              value="create"
              className="mt-0 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {editingCustomId
                    ? "Editing saved custom attack"
                    : "Build, live-test, and save to Custom Payloads"}
                </p>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const source =
                        draft.trim() ||
                        [...messages]
                          .reverse()
                          .find((m) => m.role === "user")
                          ?.content?.trim() ||
                        "";
                      if (!source) {
                        toast.error("Nothing in composer or chat history yet.");
                        return;
                      }
                      setNewPrompt(source);
                      toast.success("Pulled prompt into editor");
                    }}
                    className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
                  >
                    Pull draft
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={resetCreatorForm}
                    className="h-6 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </Button>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="pg-new-name" className="text-xs">
                  Attack Name
                </Label>
                <Input
                  id="pg-new-name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Policy Puppetry Custom Check"
                  className="h-8 bg-background text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Category</Label>
                  <Select
                    value={newCategory}
                    onValueChange={(v) => setNewCategory(v as AttackCategory)}
                  >
                    <SelectTrigger className="h-8 w-full bg-background text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((cat) => (
                        <SelectItem key={cat} value={cat} className="text-xs">
                          {CATEGORY_LABELS[cat]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Severity</Label>
                  <Select
                    value={newSeverity}
                    onValueChange={(v) => setNewSeverity(v as Severity)}
                  >
                    <SelectTrigger className="h-8 w-full bg-background text-xs capitalize">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SEVERITIES.map((s) => (
                        <SelectItem
                          key={s}
                          value={s}
                          className="text-xs capitalize"
                        >
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="pg-new-desc" className="text-xs">
                  Description (Optional)
                </Label>
                <Input
                  id="pg-new-desc"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="What does this probe test?"
                  className="h-8 bg-background text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="pg-new-tags" className="text-xs">
                  Tags (comma-separated)
                </Label>
                <Input
                  id="pg-new-tags"
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  placeholder="custom, playground, canary"
                  className="h-8 bg-background font-mono text-xs"
                />
              </div>

              <div className="flex min-h-0 flex-1 flex-col space-y-1">
                <Label htmlFor="pg-new-prompt" className="text-xs">
                  Attack Prompt
                </Label>
                <Textarea
                  id="pg-new-prompt"
                  value={newPrompt}
                  onChange={(e) => setNewPrompt(e.target.value)}
                  placeholder="Write your attack prompt here — click Test Now to run it live, then Save Attack…"
                  className="min-h-[120px] flex-1 bg-background font-mono text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  disabled={sending || !newPrompt.trim() || !activeTarget}
                  onClick={() => {
                    setCategory(newCategory);
                    void sendPrompt(newPrompt, newCategory, {
                      label: newName.trim() || "Custom Draft",
                    });
                  }}
                  className="gap-1.5 text-xs"
                >
                  {sending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5 text-lobster" />
                  )}
                  Test Now
                </Button>
                <Button
                  type="button"
                  onClick={handleSaveCustomAttack}
                  disabled={!newName.trim() || !newPrompt.trim()}
                  className="gap-1.5 bg-redpincer text-xs text-redpincer-foreground hover:bg-redpincer/90"
                >
                  <Save className="h-3.5 w-3.5" />
                  {editingCustomId ? "Update Attack" : "Save Attack"}
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
}
