"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { SHORTCUT_EVENTS } from "@/lib/use-keyboard-shortcuts";
import { readAttackStream } from "@/lib/attack-stream";
import { getTargetKeyFields } from "@/lib/target-utils";
import { generateId } from "@/lib/uuid";
import type { AttackCategory, AttackPayload, AttackRun } from "@/lib/types";

export interface CustomRunOptions {
  label?: string;
  categories?: AttackCategory[];
  payloadIds?: string[];
  rawPayloads?: AttackPayload[];
}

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

  const executeRun = async (options: CustomRunOptions) => {
    if (!activeTarget) {
      toast.error("Select an active target before running attacks.");
      return;
    }

    const categories =
      options.categories && options.categories.length > 0
        ? options.categories
        : options.rawPayloads?.length
          ? [...new Set(options.rawPayloads.map((p) => p.category))]
          : selectedCategories;

    if (
      !options.payloadIds?.length &&
      !options.rawPayloads?.length &&
      categories.length === 0
    ) {
      toast.error("Select at least one attack category or payload.");
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;

    const runId = generateId();
    const run: AttackRun = {
      id: runId,
      targetId: activeTarget.id,
      targetName: options.label
        ? `${activeTarget.name} (${options.label})`
        : activeTarget.name,
      categories,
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
          systemPrompt: activeTarget.systemPrompt,
          categories: options.payloadIds?.length || options.rawPayloads?.length
            ? undefined
            : categories,
          payloadIds: options.payloadIds,
          rawPayloads: options.rawPayloads,
          concurrency,
        }),
        signal: controller.signal,
      });

      await readAttackStream(res, {
        onMeta: (totalPayloads) => {
          setRunProgress({
            total: totalPayloads,
            completed: 0,
            startTime: Date.now(),
          });
        },
        onResult: (result) => {
          addResult(runId, result);
          incrementRunProgress();
        },
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        wasCancelled = true;
        toast.info("Attack run cancelled");
      } else {
        wasCancelled = true;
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

  const runAttacks = async () => executeRun({ categories: selectedCategories });

  const runCustomSelection = async (options: CustomRunOptions) =>
    executeRun(options);

  runAttacksRef.current = canRun ? runAttacks : null;
  stopAttacksRef.current = isRunning ? stopAttacks : null;

  return {
    activeTarget,
    canRun,
    isRunning,
    runAttacks,
    runCustomSelection,
    stopAttacks,
  };
}
