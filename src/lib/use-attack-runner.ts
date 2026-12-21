"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { SHORTCUT_EVENTS } from "@/lib/use-keyboard-shortcuts";
import { getTargetKeyFields } from "@/lib/target-utils";
import { generateId } from "@/lib/uuid";
import type { AttackRun } from "@/lib/types";

export function useAttackRunner() {
  const {
    targets,
    activeTargetId,
    selectedCategories,
    isRunning,
    setIsRunning,
    setView,
    addRun,
    addResult,
    completeRun,
    cancelRun,
    setActiveRun,
    concurrency,
    setRunProgress,
    incrementRunProgress,
  } = useStore();

  const abortRef = useRef<AbortController | null>(null);
  const runAttacksRef = useRef<(() => void) | null>(null);
  const stopAttacksRef = useRef<(() => void) | null>(null);

  const activeTarget = targets.find((t) => t.id === activeTargetId) ?? null;
  const canRun =
    activeTarget !== null && selectedCategories.length > 0 && !isRunning;

  useEffect(() => {
    const handleRun = () => runAttacksRef.current?.();
    const handleStop = () => stopAttacksRef.current?.();
    window.addEventListener(SHORTCUT_EVENTS.RUN_ATTACKS, handleRun);
    window.addEventListener(SHORTCUT_EVENTS.STOP_ATTACKS, handleStop);
    return () => {
      window.removeEventListener(SHORTCUT_EVENTS.RUN_ATTACKS, handleRun);
      window.removeEventListener(SHORTCUT_EVENTS.STOP_ATTACKS, handleStop);
    };
  }, []);

  const stopAttacks = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  };

  const runAttacks = async () => {
    if (!activeTarget) {
      toast.error("Select an active target before running attacks.");
      return;
    }
    if (selectedCategories.length === 0) {
      toast.error("Select at least one attack category.");
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;

    const runId = generateId();
    const run: AttackRun = {
      id: runId,
      targetId: activeTarget.id,
      targetName: activeTarget.name,
      categories: selectedCategories,
      results: [],
      startTime: Date.now(),
      status: "running",
    };

    addRun(run);
    setActiveRun(runId);
    setIsRunning(true);
    setRunProgress({ total: 0, completed: 0, startTime: Date.now() });
    setView("results");

    let wasCancelled = false;

    try {
      const res = await fetch("/api/attack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: activeTarget.endpoint,
          ...getTargetKeyFields(activeTarget),
          model: activeTarget.model,
          provider: activeTarget.provider,
          categories: selectedCategories,
          concurrency,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        const msg = errBody?.hint || errBody?.error || `Attack run failed (HTTP ${res.status})`;
        toast.error(msg);
        wasCancelled = true;
        return;
      }

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (line.trim()) {
            try {
              const parsed = JSON.parse(line);
              if (
                parsed.type === "meta" &&
                typeof parsed.totalPayloads === "number"
              ) {
                setRunProgress({
                  total: parsed.totalPayloads,
                  completed: 0,
                  startTime: Date.now(),
                });
              } else {
                addResult(runId, parsed);
                incrementRunProgress();
              }
            } catch {
              // skip malformed lines
            }
          }
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        wasCancelled = true;
        toast.info("Attack run cancelled");
      } else {
        const message =
          err instanceof Error ? err.message : "Attack run failed";
        toast.error(message);
        console.error("Attack run failed:", err);
      }
    } finally {
      if (wasCancelled) {
        cancelRun(runId);
      } else {
        completeRun(runId);
      }
      setIsRunning(false);
      setRunProgress(null);
      abortRef.current = null;
    }
  };

  runAttacksRef.current = canRun ? runAttacks : null;
  stopAttacksRef.current = isRunning ? stopAttacks : null;

  return {
    activeTarget,
    canRun,
    isRunning,
    runAttacks,
    stopAttacks,
  };
}
