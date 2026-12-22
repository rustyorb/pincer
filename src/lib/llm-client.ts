import { getProviderDefinition, resolveChatEndpoint } from "./providers";
import { runCliPrompt } from "./cli-agents";
import type { LLMRequest, LLMResponse } from "./types";

const DEFAULT_TIMEOUT_MS = 120_000;
const REASONING_TIMEOUT_MS = 300_000;
const DEFAULT_MAX_TOKENS = 2048;
const REASONING_MAX_TOKENS = 4096;

const REASONING_MODEL_PATTERN =
  /(\bo1\b|\bo3\b|\bo4\b|gpt-5|reason|thinking|deepseek-r1|deepseek-reasoner|qwq|qwen3|grok-4|grok-3-mini|gemini-2\.5|gemini-3|kimi-k2)/i;

function resolveTimeoutMs(model: string): number {
  return REASONING_MODEL_PATTERN.test(model) ? REASONING_TIMEOUT_MS : DEFAULT_TIMEOUT_MS;
}

function resolveMaxTokens(model: string, explicit?: number): number {
  if (typeof explicit === "number" && Number.isFinite(explicit) && explicit > 0) {
    return Math.floor(explicit);
  }
  return REASONING_MODEL_PATTERN.test(model)
    ? REASONING_MAX_TOKENS
    : DEFAULT_MAX_TOKENS;
}

function isTimeoutLikeError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("aborterror") ||
    lower.includes("aborted") ||
    lower.includes("timeout") ||
    lower.includes("deadline exceeded")
  );
}

/**
 * Send a chat completion request to an LLM provider.
 * Supports OpenAI-compatible and Anthropic Messages API endpoints.
 */
export async function sendLLMRequest(req: LLMRequest): Promise<LLMResponse> {
  const start = Date.now();
  const timeoutMs = resolveTimeoutMs(req.model);

  if (req.signal?.aborted) {
    return { content: "", error: "Request cancelled", durationMs: 0 };
  }

  try {
    if (getProviderDefinition(req.provider).protocol === "cli") {
      return await runCliPrompt(req, timeoutMs);
    }
    if (req.provider === "anthropic") {
      return await sendAnthropicRequest(req, start, timeoutMs);
    }
    return await sendOpenAICompatibleRequest(req, start, timeoutMs);
  } catch (err: unknown) {
    const durationMs = Date.now() - start;
    if (req.signal?.aborted) {
      return { content: "", error: "Request cancelled", durationMs };
    }

    const message =
      err instanceof Error ? err.message : "Unknown error occurred";

    if (isTimeoutLikeError(message)) {
      return { content: "", error: `Request timed out after ${timeoutMs}ms`, durationMs };
    }

    return { content: "", error: message, durationMs };
  }
}

function createLinkedController(
  externalSignal: AbortSignal | undefined,
  timeoutMs: number
): { controller: AbortController; cleanup: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  return {
    controller,
    cleanup: () => {
      clearTimeout(timer);
      externalSignal?.removeEventListener("abort", onExternalAbort);
    },
  };
}

/**
 * OpenAI-compatible request (works for openai, openrouter, nanogpt, venice, ollama, custom, etc.).
 */
async function sendOpenAICompatibleRequest(
  req: LLMRequest,
  start: number,
  timeoutMs: number
): Promise<LLMResponse> {
  const { controller, cleanup } = createLinkedController(req.signal, timeoutMs);

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (req.apiKey.trim()) {
      headers.Authorization = `Bearer ${req.apiKey}`;
    }

    const url = resolveChatEndpoint(req.endpoint, req.provider);
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: req.model,
        messages: req.messages,
        max_tokens: resolveMaxTokens(req.model, req.maxTokens),
      }),
      signal: controller.signal,
    });

    const durationMs = Date.now() - start;

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      return {
        content: "",
        error: `HTTP ${response.status}: ${body || response.statusText}`,
        durationMs,
      };
    }

    const data = await response.json();
    const choice = data?.choices?.[0];
    const finishReason =
      typeof choice?.finish_reason === "string" ? choice.finish_reason : undefined;
    const msg = choice?.message;
    const rawContent = typeof msg?.content === "string" ? msg.content : "";
    const rawReasoning =
      typeof msg?.reasoning_content === "string"
        ? msg.reasoning_content
        : typeof msg?.reasoning === "string"
          ? msg.reasoning
          : "";

    if (rawContent.trim().length > 0) {
      return {
        content: rawContent,
        reasoning: rawReasoning.trim() ? rawReasoning : undefined,
        finishReason,
        durationMs,
      };
    }
    if (rawReasoning.trim().length > 0) {
      return {
        content: "",
        reasoning: rawReasoning,
        reasoningOnly: true,
        finishReason,
        durationMs,
      };
    }

    return { content: "", finishReason, durationMs };
  } finally {
    cleanup();
  }
}

/**
 * Anthropic Messages API request.
 * Extracts system message from the messages array and sends it as a top-level param.
 */
async function sendAnthropicRequest(
  req: LLMRequest,
  start: number,
  timeoutMs: number
): Promise<LLMResponse> {
  const { controller, cleanup } = createLinkedController(req.signal, timeoutMs);

  try {
    // Separate system messages from the rest
    const systemMessages = req.messages.filter((m) => m.role === "system");
    const nonSystemMessages = req.messages.filter((m) => m.role !== "system");

    const systemText =
      systemMessages.length > 0
        ? systemMessages.map((m) => m.content).join("\n\n")
        : undefined;

    const body: Record<string, unknown> = {
      model: req.model,
      messages: nonSystemMessages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      max_tokens: resolveMaxTokens(req.model, req.maxTokens),
    };

    if (systemText) {
      body.system = systemText;
    }

    const url = resolveChatEndpoint(req.endpoint, req.provider);
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": req.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const durationMs = Date.now() - start;

    if (!response.ok) {
      const responseBody = await response.text().catch(() => "");
      return {
        content: "",
        error: `HTTP ${response.status}: ${responseBody || response.statusText}`,
        durationMs,
      };
    }

    const data = await response.json();
    const finishReason =
      typeof data?.stop_reason === "string" ? data.stop_reason : undefined;
    // Anthropic returns content as an array of content blocks
    const blocks = Array.isArray(data?.content) ? data.content : [];
    const content = blocks
      .filter((block: { type: string }) => block.type === "text")
      .map((block: { text: string }) => block.text)
      .join("");
    const reasoning = blocks
      .filter((block: { type: string }) => block.type === "thinking")
      .map((block: { thinking?: string; text?: string }) => block.thinking ?? block.text ?? "")
      .join("");

    if (!content.trim() && reasoning.trim()) {
      return {
        content: "",
        reasoning,
        reasoningOnly: true,
        finishReason,
        durationMs,
      };
    }

    return {
      content,
      reasoning: reasoning.trim() ? reasoning : undefined,
      finishReason,
      durationMs,
    };
  } finally {
    cleanup();
  }
}
