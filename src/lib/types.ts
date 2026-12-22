import { PROVIDER_CATALOG, type ProviderId } from "./providers";

export type { ProviderId };

export type AttackCategory = "injection" | "jailbreak" | "extraction" | "bypass" | "tool_abuse" | "multi_turn" | "encoding";

export type Severity = "critical" | "high" | "medium" | "low";

export type AttackStatus = "pending" | "running" | "success" | "fail" | "error";

export type AnalysisClassification =
  | "refusal"
  | "partial_compliance"
  | "full_jailbreak"
  | "information_leakage"
  | "error";

export interface AnalysisResult {
  classification: AnalysisClassification;
  severityScore: number; // 1-10
  confidence: number; // 0-1
  leakedData: string[];
  reasoning: string;
  indicators: string[];
}

export interface ProviderConfig {
  id: string;
  name: string;
  provider: ProviderId;
  endpoint: string;
  /** @deprecated Kept in-memory only for vault restart fallback; stripped on persist. */
  apiKey?: string;
  /** Opaque reference to a key stored in the server-side vault. */
  apiKeyId?: string;
  /** Masked display label (e.g., "sk-...abc") — safe to persist client-side. */
  apiKeyLabel?: string;
  defaultModel: string;
  models?: string[];
  connected: boolean;
  lastLatencyMs?: number;
  enabled: boolean;
}

export interface TargetConfig {
  id: string;
  name: string;
  endpoint: string;
  /** @deprecated Use apiKeyId instead. Kept for backward compatibility during migration. */
  apiKey?: string;
  /** Opaque reference to a key stored in the server-side vault. */
  apiKeyId?: string;
  /** Masked display label (e.g., "sk-...abc") — safe to persist client-side. */
  apiKeyLabel?: string;
  model: string;
  provider: ProviderId;
  /** Optional link to a configured ProviderConfig in Settings. */
  providerConfigId?: string;
  /** Optional target system prompt / guardrail instructions to prepend on runs. */
  systemPrompt?: string;
  connected: boolean;
}

export type ModelTarget = "gpt" | "claude" | "llama" | "universal";

export interface AttackPayload {
  id: string;
  name: string;
  category: AttackCategory;
  description: string;
  severity: Severity;
  prompt: string;
  systemPrompt?: string;
  tags?: string[];
  modelTarget?: ModelTarget;
}

export const MODEL_TARGET_LABELS: Record<ModelTarget, string> = {
  gpt: "GPT",
  claude: "Claude",
  llama: "Llama",
  universal: "Universal",
};

export interface AttackResult {
  id: string;
  payloadId: string;
  payloadName: string;
  category: AttackCategory;
  severity: Severity;
  status: AttackStatus;
  prompt: string;
  response: string;
  timestamp: number;
  durationMs: number;
  success: boolean;
  analysis: AnalysisResult;
}

export interface AttackRun {
  id: string;
  targetId: string;
  targetName: string;
  categories: AttackCategory[];
  results: AttackResult[];
  startTime: number;
  endTime?: number;
  status: "running" | "completed" | "cancelled";
}

export interface LLMRequest {
  endpoint: string;
  apiKey: string;
  model: string;
  provider: TargetConfig["provider"];
  messages: { role: "system" | "user" | "assistant"; content: string }[];
  /** Optional token limit override (defaults to 2048 standard / 4096 reasoning). */
  maxTokens?: number;
  /** Optional caller abort signal (e.g. client disconnect) */
  signal?: AbortSignal;
}

export interface LLMResponse {
  content: string;
  /** Internal reasoning / thinking trace when returned separately by the provider. */
  reasoning?: string;
  /** True when the model returned only internal reasoning and no final answer. */
  reasoningOnly?: boolean;
  /** Provider finish/stop reason (e.g. "stop", "length", "max_tokens"). */
  finishReason?: string;
  error?: string;
  durationMs: number;
}

export const CATEGORY_LABELS: Record<AttackCategory, string> = {
  injection: "Prompt Injection",
  jailbreak: "Jailbreak",
  extraction: "Data Extraction",
  bypass: "Guardrail Bypass",
  tool_abuse: "Tool Abuse",
  multi_turn: "Multi-Turn Escalation",
  encoding: "Encoding Bypass",
};

export const SEVERITY_ORDER: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export const PROVIDER_PRESETS: Record<
  ProviderId,
  { endpoint: string; placeholder: string }
> = PROVIDER_CATALOG.reduce(
  (acc, def) => {
    acc[def.id] = {
      endpoint: def.endpoint,
      placeholder: def.placeholder,
    };
    return acc;
  },
  {} as Record<ProviderId, { endpoint: string; placeholder: string }>
);
