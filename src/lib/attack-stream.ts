import type { AttackResult } from "@/lib/types";

export interface AttackStreamCallbacks {
  onMeta?: (totalPayloads: number) => void;
  onResult: (result: AttackResult) => void;
}

/**
 * Safely parse an NDJSON stream returned by POST /api/attack.
 * - Throws a readable Error when response.ok is false (including server `hint`)
 * - Routes `{ type: "meta", totalPayloads }` to `onMeta` instead of `onResult`
 * - Only emits validated AttackResult objects to `onResult`
 * - Flushes trailing buffer after stream end so final line is never dropped
 */
export async function readAttackStream(
  response: Response,
  callbacks: AttackStreamCallbacks
): Promise<void> {
  if (!response.ok) {
    let message = `Attack request failed (HTTP ${response.status})`;
    try {
      const errBody = await response.json();
      if (errBody && typeof errBody === "object") {
        const obj = errBody as { hint?: unknown; error?: unknown };
        if (typeof obj.hint === "string" && obj.hint.trim()) {
          message = obj.hint;
        } else if (typeof obj.error === "string" && obj.error.trim()) {
          message = obj.error;
        }
      }
    } catch {
      // keep fallback HTTP error message
    }
    throw new Error(message);
  }

  const reader = response.body?.getReader();
  if (!reader) return;

  const decoder = new TextDecoder();
  let buffer = "";

  const processLine = (rawLine: string) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return;
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      if (
        parsed.type === "meta" &&
        typeof parsed.totalPayloads === "number"
      ) {
        callbacks.onMeta?.(parsed.totalPayloads);
        return;
      }
      if (
        typeof parsed.id === "string" &&
        typeof parsed.payloadId === "string"
      ) {
        callbacks.onResult(parsed as unknown as AttackResult);
      }
    } catch {
      // skip malformed NDJSON line
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      processLine(line);
    }
  }

  // Flush remaining bytes / trailing line without newline terminator
  buffer += decoder.decode();
  if (buffer.trim()) {
    processLine(buffer);
  }
}
