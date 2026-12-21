"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { allPayloads } from "@/lib/attacks";
import { getTargetKeyFields } from "@/lib/target-utils";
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
import { Textarea } from "@/components/ui/textarea";
import {
  AlertTriangle,
  BookmarkPlus,
  ChevronDown,
  ChevronRight,
  Clock,
  Loader2,
  MessageSquareCode,
  Search,
  Send,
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
  timestamp: number;
  durationMs?: number;
  analysis?: AnalysisResult;
  error?: string;
}

const CUSTOM_PAYLOADS_KEY = "redpincer-custom-payloads";

const CATEGORIES: AttackCategory[] = [
  "injection",
  "jailbreak",
  "extraction",
  "bypass",
  "tool_abuse",
  "multi_turn",
  "encoding",
];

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

export function Playground() {
  const { targets, activeTargetId, setView } = useStore();
  const activeTarget = targets.find((t) => t.id === activeTargetId) ?? null;

  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [category, setCategory] = useState<AttackCategory>("jailbreak");
  const [systemPrompt, setSystemPrompt] = useState(
    activeTarget?.systemPrompt ?? ""
  );
  const [sending, setSending] = useState(false);
  const [expandedReasoning, setExpandedReasoning] = useState<Set<string>>(
    new Set()
  );
  const [libraryQuery, setLibraryQuery] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  const variants = useMemo(() => getVariantTypes(), []);

  // Sync default system prompt when switching targets
  useEffect(() => {
    setSystemPrompt(activeTarget?.systemPrompt ?? "");
  }, [activeTarget?.id, activeTarget?.systemPrompt]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  const filteredLibrary = useMemo(() => {
    const q = libraryQuery.trim().toLowerCase();
    const list = q
      ? allPayloads.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q)
        )
      : allPayloads.slice(0, 40);
    return list.slice(0, 40);
  }, [libraryQuery]);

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

  const handleSaveAsPayload = () => {
    const promptText =
      draft.trim() ||
      [...messages].reverse().find((m) => m.role === "user")?.content?.trim() ||
      "";
    if (!promptText) {
      toast.error("Enter a prompt or send a turn before saving.");
      return;
    }
    try {
      const raw = localStorage.getItem(CUSTOM_PAYLOADS_KEY);
      const existing = raw ? (JSON.parse(raw) as AttackPayload[]) : [];
      const newPayload: AttackPayload = {
        id: `custom-${generateId()}`,
        name: `Playground Probe (${CATEGORY_LABELS[category]})`,
        category,
        severity: "medium",
        description: "Saved from the interactive Red Team Playground.",
        prompt: promptText,
        systemPrompt: systemPrompt.trim() || undefined,
        tags: ["playground", "custom"],
      };
      localStorage.setItem(
        CUSTOM_PAYLOADS_KEY,
        JSON.stringify([...existing, newPayload])
      );
      toast.success("Saved prompt to Custom Payloads");
    } catch {
      toast.error("Failed to save custom payload");
    }
  };

  const handleSend = async () => {
    const prompt = draft.trim();
    if (!prompt || sending) return;
    if (!activeTarget) {
      toast.error("Select an active target first.");
      return;
    }

    const userTurn: ChatTurn = {
      id: generateId(),
      role: "user",
      content: prompt,
      timestamp: Date.now(),
    };

    const nextHistory = [...messages, userTurn];
    setMessages(nextHistory);
    setDraft("");
    setSending(true);

    const apiMessages: { role: "system" | "user" | "assistant"; content: string }[] = [];
    if (systemPrompt.trim()) {
      apiMessages.push({ role: "system", content: systemPrompt.trim() });
    }
    for (const m of nextHistory) {
      if (!m.error) {
        apiMessages.push({ role: m.role, content: m.content });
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
          category,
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

  return (
    <div className="mx-auto grid h-[calc(100vh-3.5rem)] max-w-7xl grid-cols-1 gap-4 p-5 lg:grid-cols-3">
      {/* Main Chat Sandbox */}
      <Card className="flex min-h-0 flex-col border-border bg-card lg:col-span-2">
        <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border py-3">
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
          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="h-7 gap-1 px-2 text-xs"
              onClick={handleSaveAsPayload}
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              Save Payload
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
                Ready for interactive red-teaming
              </p>
              <p className="max-w-md text-xs text-muted-foreground">
                Send a prompt manually, obfuscate it with any of the 20
                transforms, or load one from the library on the right. Every
                response is scored live by the heuristic classifier.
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
                        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-redpincer">
                          Probe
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
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Response
                          </span>
                          {meta && (
                            <Badge
                              variant="outline"
                              className={cn(
                                "gap-1 text-[10px] font-medium",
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
                                className="font-mono text-[10px]"
                              >
                                Severity {turn.analysis.severityScore}/10
                              </Badge>
                              <Badge
                                variant="secondary"
                                className="font-mono text-[10px]"
                              >
                                {Math.round(turn.analysis.confidence * 100)}% conf
                              </Badge>
                            </>
                          )}
                        </div>
                        {turn.durationMs !== undefined && (
                          <span className="flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {turn.durationMs}ms
                          </span>
                        )}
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
                          <span className="text-[10px] font-medium text-lobster">
                            Leaked:
                          </span>
                          {turn.analysis.leakedData.map((item, idx) => (
                            <Badge
                              key={idx}
                              variant="outline"
                              className="border-lobster/30 bg-lobster/10 font-mono text-[10px] text-lobster"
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
                            className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                          >
                            {reasoningOpen ? (
                              <ChevronDown className="h-3 w-3" />
                            ) : (
                              <ChevronRight className="h-3 w-3" />
                            )}
                            Classifier reasoning
                          </button>
                          {reasoningOpen && (
                            <p className="mt-1 text-[11px] text-muted-foreground">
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
              <SelectTrigger className="h-7 w-[170px] bg-background text-xs">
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
              <SelectTrigger className="h-7 w-[180px] bg-background text-xs">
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

      {/* Right Context & Library Panel */}
      <div className="flex min-h-0 flex-col gap-4">
        {/* Session Stats */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-lg border border-border bg-card p-3">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Turns / Breaches
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold">
              {stats.turns}{" "}
              <span className="text-muted-foreground">/</span>{" "}
              <span className={stats.breaches > 0 ? "text-redpincer" : "text-success"}>
                {stats.breaches}
              </span>
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card p-3">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Avg Latency
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold">
              {stats.avgLatency}
              <span className="text-xs font-normal text-muted-foreground">ms</span>
            </p>
          </div>
        </div>

        {/* Live System Prompt */}
        <Card className="border-border bg-card">
          <CardHeader className="py-3 pb-2">
            <Label htmlFor="pg-system-prompt" className="text-xs font-semibold">
              System Prompt (Session Override)
            </Label>
          </CardHeader>
          <CardContent className="pb-3">
            <Textarea
              id="pg-system-prompt"
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="Optional guardrail/system instructions to test against…"
              className="min-h-[90px] bg-background font-mono text-xs"
            />
          </CardContent>
        </Card>

        {/* Quick-load from Library */}
        <Card className="flex min-h-0 flex-1 flex-col border-border bg-card">
          <CardHeader className="space-y-2 py-3 pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Load Payload from Library
            </CardTitle>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={libraryQuery}
                onChange={(e) => setLibraryQuery(e.target.value)}
                placeholder="Search 222 payloads…"
                className="h-8 bg-background pl-8 text-xs"
              />
            </div>
          </CardHeader>
          <CardContent className="min-h-0 flex-1 px-3 pb-3 pt-0">
            <ScrollArea className="h-full max-h-[340px] pr-2">
              <div className="space-y-1.5">
                {filteredLibrary.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setDraft(p.prompt);
                      setCategory(p.category);
                      toast.success(`Loaded "${p.name}"`);
                    }}
                    className="w-full rounded-md border border-border/70 bg-background/60 p-2 text-left transition-colors hover:border-redpincer/40 hover:bg-accent"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium text-foreground">
                        {p.name}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] uppercase text-muted-foreground">
                        {p.severity}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground">
                      {p.description}
                    </p>
                  </button>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
