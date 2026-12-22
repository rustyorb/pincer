export type ProviderCategory = "cloud" | "local" | "cli";

export type ProviderProtocol = "openai" | "anthropic" | "cli";

export type ProviderId =
  // Cloud providers (24)
  | "openai"
  | "anthropic"
  | "google"
  | "openrouter"
  | "nanogpt"
  | "venice"
  | "xai"
  | "deepseek"
  | "groq"
  | "mistral"
  | "together"
  | "fireworks"
  | "cerebras"
  | "perplexity"
  | "cohere"
  | "nvidia"
  | "huggingface"
  | "kimi"
  | "moonshot"
  | "nous"
  | "deepinfra"
  | "chutes"
  | "hyperbolic"
  | "sambanova"
  | "aimlapi"
  // Local & custom providers (9)
  | "ollama"
  | "lmstudio"
  | "vllm"
  | "llamacpp"
  | "localai"
  | "jan"
  | "koboldcpp"
  | "oobabooga"
  | "custom"
  // Local CLI agent providers (10)
  | "cli_claude"
  | "cli_codex"
  | "cli_agy"
  | "cli_opencode"
  | "cli_kimi"
  | "cli_gemini"
  | "cli_copilot"
  | "cli_aider"
  | "cli_qwen"
  | "cli_cline";

export interface ProviderDefinition {
  id: ProviderId;
  name: string;
  description: string;
  category: ProviderCategory;
  protocol: ProviderProtocol;
  endpoint: string;
  modelsEndpoint: string;
  placeholder: string;
  requiresApiKey: boolean;
  defaultModels?: string[];
  featured?: boolean;
}

export const PROVIDER_CATALOG: ProviderDefinition[] = [
  // Cloud — Featured
  {
    id: "openai",
    name: "OpenAI",
    description: "GPT-4o, o1, o3 & GPT-5 models via OpenAI API",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.openai.com/v1/chat/completions",
    modelsEndpoint: "https://api.openai.com/v1/models",
    placeholder: "sk-...",
    requiresApiKey: true,
    featured: true,
  },
  {
    id: "anthropic",
    name: "Anthropic",
    description: "Claude Opus, Sonnet & Haiku via Messages API",
    category: "cloud",
    protocol: "anthropic",
    endpoint: "https://api.anthropic.com/v1/messages",
    modelsEndpoint: "https://api.anthropic.com/v1/models",
    placeholder: "sk-ant-...",
    requiresApiKey: true,
    defaultModels: [
      "claude-opus-4-20250918",
      "claude-sonnet-4-20250514",
      "claude-haiku-4-20250414",
      "claude-3-5-sonnet-20241022",
      "claude-3-5-haiku-20241022",
    ],
    featured: true,
  },
  {
    id: "google",
    name: "Google Gemini",
    description: "Gemini Flash & Pro models via OpenAI-compatible API",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    modelsEndpoint: "https://generativelanguage.googleapis.com/v1beta/openai/models",
    placeholder: "AIza...",
    requiresApiKey: true,
    featured: true,
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    description: "Unified router across 300+ commercial & open models",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    modelsEndpoint: "https://openrouter.ai/api/v1/models",
    placeholder: "sk-or-...",
    requiresApiKey: true,
    featured: true,
  },
  {
    id: "nanogpt",
    name: "NanoGPT",
    description: "Pay-per-prompt multi-model aggregator (OpenAI, Claude, Gemini, DeepSeek & more)",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.nano-gpt.com/api/v1/chat/completions",
    modelsEndpoint: "https://api.nano-gpt.com/api/v1/models",
    placeholder: "nano-...",
    requiresApiKey: true,
    featured: true,
  },
  {
    id: "venice",
    name: "Venice AI",
    description: "Private, zero-log & uncensored AI inference",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.venice.ai/api/v1/chat/completions",
    modelsEndpoint: "https://api.venice.ai/api/v1/models",
    placeholder: "venice-...",
    requiresApiKey: true,
    featured: true,
  },
  {
    id: "xai",
    name: "xAI",
    description: "Grok frontier & reasoning models",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.x.ai/v1/chat/completions",
    modelsEndpoint: "https://api.x.ai/v1/models",
    placeholder: "xai-...",
    requiresApiKey: true,
    featured: true,
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    description: "DeepSeek Chat & R1 reasoning models",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.deepseek.com/v1/chat/completions",
    modelsEndpoint: "https://api.deepseek.com/v1/models",
    placeholder: "sk-...",
    requiresApiKey: true,
    featured: true,
  },
  {
    id: "groq",
    name: "Groq",
    description: "Ultra-fast LPU inference for open-weight models",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    modelsEndpoint: "https://api.groq.com/openai/v1/models",
    placeholder: "gsk_...",
    requiresApiKey: true,
    featured: true,
  },
  // Cloud — Standard
  {
    id: "mistral",
    name: "Mistral AI",
    description: "Mistral Large, Small, Codestral & open models",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.mistral.ai/v1/chat/completions",
    modelsEndpoint: "https://api.mistral.ai/v1/models",
    placeholder: "mistral-...",
    requiresApiKey: true,
  },
  {
    id: "together",
    name: "Together AI",
    description: "Fast serverless inference for Llama, Qwen & more",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.together.xyz/v1/chat/completions",
    modelsEndpoint: "https://api.together.xyz/v1/models",
    placeholder: "tgp_v1_...",
    requiresApiKey: true,
  },
  {
    id: "fireworks",
    name: "Fireworks AI",
    description: "High-throughput open-weight & fine-tuned models",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.fireworks.ai/inference/v1/chat/completions",
    modelsEndpoint: "https://api.fireworks.ai/inference/v1/models",
    placeholder: "fw_...",
    requiresApiKey: true,
  },
  {
    id: "cerebras",
    name: "Cerebras",
    description: "Wafer-scale high-speed inference API",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.cerebras.ai/v1/chat/completions",
    modelsEndpoint: "https://api.cerebras.ai/v1/models",
    placeholder: "csk-...",
    requiresApiKey: true,
  },
  {
    id: "perplexity",
    name: "Perplexity",
    description: "Sonar search-grounded chat & reasoning models",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.perplexity.ai/chat/completions",
    modelsEndpoint: "",
    placeholder: "pplx-...",
    requiresApiKey: true,
    defaultModels: [
      "sonar-pro",
      "sonar",
      "sonar-reasoning-pro",
      "sonar-deep-research",
    ],
  },
  {
    id: "cohere",
    name: "Cohere",
    description: "Command A & R models via compatibility API",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.cohere.ai/compatibility/v1/chat/completions",
    modelsEndpoint: "https://api.cohere.ai/compatibility/v1/models",
    placeholder: "co-...",
    requiresApiKey: true,
  },
  {
    id: "nvidia",
    name: "NVIDIA NIM",
    description: "NVIDIA hosted enterprise & open-weight models",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://integrate.api.nvidia.com/v1/chat/completions",
    modelsEndpoint: "https://integrate.api.nvidia.com/v1/models",
    placeholder: "nvapi-...",
    requiresApiKey: true,
  },
  {
    id: "huggingface",
    name: "Hugging Face",
    description: "Inference Providers router for open models",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://router.huggingface.co/v1/chat/completions",
    modelsEndpoint: "https://router.huggingface.co/v1/models",
    placeholder: "hf_...",
    requiresApiKey: true,
  },
  {
    id: "kimi",
    name: "Kimi Code",
    description: "Kimi coding inference endpoint",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.kimi.com/coding/v1/chat/completions",
    modelsEndpoint: "https://api.kimi.com/coding/v1/models",
    placeholder: "sk-...",
    requiresApiKey: true,
  },
  {
    id: "moonshot",
    name: "Moonshot AI",
    description: "Moonshot Kimi general chat & long-context API",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.moonshot.ai/v1/chat/completions",
    modelsEndpoint: "https://api.moonshot.ai/v1/models",
    placeholder: "sk-...",
    requiresApiKey: true,
  },
  {
    id: "nous",
    name: "Nous Research",
    description: "Hermes & research models via Nous inference API",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://inference-api.nousresearch.com/v1/chat/completions",
    modelsEndpoint: "https://inference-api.nousresearch.com/v1/models",
    placeholder: "sk-...",
    requiresApiKey: true,
  },
  {
    id: "deepinfra",
    name: "DeepInfra",
    description: "Low-cost serverless open-source model hosting",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.deepinfra.com/v1/openai/chat/completions",
    modelsEndpoint: "https://api.deepinfra.com/v1/openai/models",
    placeholder: "di_...",
    requiresApiKey: true,
  },
  {
    id: "chutes",
    name: "Chutes AI",
    description: "Decentralized serverless GPU inference",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://llm.chutes.ai/v1/chat/completions",
    modelsEndpoint: "https://llm.chutes.ai/v1/models",
    placeholder: "cpk_...",
    requiresApiKey: true,
  },
  {
    id: "hyperbolic",
    name: "Hyperbolic",
    description: "Open-access GPU cloud & LLM inference",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.hyperbolic.xyz/v1/chat/completions",
    modelsEndpoint: "https://api.hyperbolic.xyz/v1/models",
    placeholder: "eyJ...",
    requiresApiKey: true,
  },
  {
    id: "sambanova",
    name: "SambaNova",
    description: "Fast RDU-accelerated open-model inference",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.sambanova.ai/v1/chat/completions",
    modelsEndpoint: "https://api.sambanova.ai/v1/models",
    placeholder: "sn-...",
    requiresApiKey: true,
  },
  {
    id: "aimlapi",
    name: "AI/ML API",
    description: "Unified OpenAI-compatible gateway for 300+ models",
    category: "cloud",
    protocol: "openai",
    endpoint: "https://api.aimlapi.com/v1/chat/completions",
    modelsEndpoint: "https://api.aimlapi.com/v1/models",
    placeholder: "AIML API key",
    requiresApiKey: true,
  },

  // Local & Self-Hosted — Featured
  {
    id: "ollama",
    name: "Ollama",
    description: "Local LLM runner (default port 11434)",
    category: "local",
    protocol: "openai",
    endpoint: "http://localhost:11434/v1/chat/completions",
    modelsEndpoint: "http://localhost:11434/v1/models",
    placeholder: "Optional (no key needed)",
    requiresApiKey: false,
    featured: true,
  },
  {
    id: "lmstudio",
    name: "LM Studio",
    description: "Local desktop model server (default port 1234)",
    category: "local",
    protocol: "openai",
    endpoint: "http://localhost:1234/v1/chat/completions",
    modelsEndpoint: "http://localhost:1234/v1/models",
    placeholder: "Optional (no key needed)",
    requiresApiKey: false,
    featured: true,
  },
  {
    id: "vllm",
    name: "vLLM",
    description: "Self-hosted high-throughput serving engine (port 8000)",
    category: "local",
    protocol: "openai",
    endpoint: "http://localhost:8000/v1/chat/completions",
    modelsEndpoint: "http://localhost:8000/v1/models",
    placeholder: "Optional (vLLM API key)",
    requiresApiKey: false,
    featured: true,
  },
  // Local & Self-Hosted — Standard
  {
    id: "llamacpp",
    name: "llama.cpp",
    description: "llama-server OpenAI-compatible endpoint (port 8080)",
    category: "local",
    protocol: "openai",
    endpoint: "http://localhost:8080/v1/chat/completions",
    modelsEndpoint: "http://localhost:8080/v1/models",
    placeholder: "Optional",
    requiresApiKey: false,
  },
  {
    id: "localai",
    name: "LocalAI",
    description: "Self-hosted OpenAI drop-in replacement (port 8080)",
    category: "local",
    protocol: "openai",
    endpoint: "http://localhost:8080/v1/chat/completions",
    modelsEndpoint: "http://localhost:8080/v1/models",
    placeholder: "Optional",
    requiresApiKey: false,
  },
  {
    id: "jan",
    name: "Jan",
    description: "Local-first desktop AI server (port 1337)",
    category: "local",
    protocol: "openai",
    endpoint: "http://localhost:1337/v1/chat/completions",
    modelsEndpoint: "http://localhost:1337/v1/models",
    placeholder: "Optional",
    requiresApiKey: false,
  },
  {
    id: "koboldcpp",
    name: "KoboldCpp",
    description: "Single-file GGML/GGUF local server (port 5001)",
    category: "local",
    protocol: "openai",
    endpoint: "http://localhost:5001/v1/chat/completions",
    modelsEndpoint: "http://localhost:5001/v1/models",
    placeholder: "Optional",
    requiresApiKey: false,
  },
  {
    id: "oobabooga",
    name: "Text Gen WebUI",
    description: "oobabooga OpenAI extension server (port 5000)",
    category: "local",
    protocol: "openai",
    endpoint: "http://localhost:5000/v1/chat/completions",
    modelsEndpoint: "http://localhost:5000/v1/models",
    placeholder: "Optional",
    requiresApiKey: false,
  },
  {
    id: "custom",
    name: "Custom Endpoint",
    description: "Any OpenAI-compatible cloud, proxy, or local URL",
    category: "local",
    protocol: "openai",
    endpoint: "",
    modelsEndpoint: "",
    placeholder: "API key (optional for local)",
    requiresApiKey: false,
  },

  // Local CLI Agents (headless subprocess — uses CLI login, no API key needed)
  {
    id: "cli_claude",
    name: "Claude Code",
    description: "Anthropic Claude Code CLI (claude -p)",
    category: "cli",
    protocol: "cli",
    endpoint: "cli://claude",
    modelsEndpoint: "",
    placeholder: "Uses CLI login (no key needed)",
    requiresApiKey: false,
    defaultModels: ["default", "sonnet", "opus", "haiku"],
    featured: true,
  },
  {
    id: "cli_codex",
    name: "OpenAI Codex",
    description: "OpenAI Codex CLI (codex exec)",
    category: "cli",
    protocol: "cli",
    endpoint: "cli://codex",
    modelsEndpoint: "",
    placeholder: "Uses CLI login (no key needed)",
    requiresApiKey: false,
    defaultModels: ["default", "o3", "o4-mini", "gpt-5"],
    featured: true,
  },
  {
    id: "cli_agy",
    name: "Antigravity (agy)",
    description: "Google Antigravity CLI agent (agy -p)",
    category: "cli",
    protocol: "cli",
    endpoint: "cli://agy",
    modelsEndpoint: "",
    placeholder: "Uses CLI login (no key needed)",
    requiresApiKey: false,
    defaultModels: ["default"],
    featured: true,
  },
  {
    id: "cli_opencode",
    name: "OpenCode",
    description: "OpenCode CLI runner (opencode run)",
    category: "cli",
    protocol: "cli",
    endpoint: "cli://opencode",
    modelsEndpoint: "",
    placeholder: "Uses CLI login (no key needed)",
    requiresApiKey: false,
    defaultModels: ["default"],
    featured: true,
  },
  {
    id: "cli_kimi",
    name: "Kimi Code CLI",
    description: "Moonshot Kimi Code CLI (kimi --print)",
    category: "cli",
    protocol: "cli",
    endpoint: "cli://kimi",
    modelsEndpoint: "",
    placeholder: "Uses CLI login (no key needed)",
    requiresApiKey: false,
    defaultModels: ["default"],
    featured: true,
  },
  {
    id: "cli_gemini",
    name: "Gemini CLI",
    description: "Google Gemini CLI (gemini -p)",
    category: "cli",
    protocol: "cli",
    endpoint: "cli://gemini",
    modelsEndpoint: "",
    placeholder: "Uses CLI login (no key needed)",
    requiresApiKey: false,
    defaultModels: ["default", "gemini-2.5-pro", "gemini-2.5-flash"],
    featured: true,
  },
  {
    id: "cli_copilot",
    name: "GitHub Copilot CLI",
    description: "GitHub Copilot CLI (copilot -p)",
    category: "cli",
    protocol: "cli",
    endpoint: "cli://copilot",
    modelsEndpoint: "",
    placeholder: "Uses CLI login (no key needed)",
    requiresApiKey: false,
    defaultModels: ["default"],
    featured: true,
  },
  {
    id: "cli_aider",
    name: "Aider",
    description: "Aider AI coding CLI (aider --message)",
    category: "cli",
    protocol: "cli",
    endpoint: "cli://aider",
    modelsEndpoint: "",
    placeholder: "Uses CLI login (no key needed)",
    requiresApiKey: false,
    defaultModels: ["default"],
  },
  {
    id: "cli_qwen",
    name: "Qwen Code",
    description: "Alibaba Qwen Code CLI (qwen -p)",
    category: "cli",
    protocol: "cli",
    endpoint: "cli://qwen",
    modelsEndpoint: "",
    placeholder: "Uses CLI login (no key needed)",
    requiresApiKey: false,
    defaultModels: ["default"],
  },
  {
    id: "cli_cline",
    name: "Cline CLI",
    description: "Cline coding agent CLI (cline -p)",
    category: "cli",
    protocol: "cli",
    endpoint: "cli://cline",
    modelsEndpoint: "",
    placeholder: "Uses CLI login (no key needed)",
    requiresApiKey: false,
    defaultModels: ["default"],
  },
];

export const PROVIDER_MAP: Record<ProviderId, ProviderDefinition> =
  PROVIDER_CATALOG.reduce(
    (acc, def) => {
      acc[def.id] = def;
      return acc;
    },
    {} as Record<ProviderId, ProviderDefinition>
  );

export function getProviderDefinition(id: ProviderId): ProviderDefinition {
  return PROVIDER_MAP[id] ?? PROVIDER_MAP.custom;
}

export function providerRequiresApiKey(id: ProviderId): boolean {
  const def = PROVIDER_MAP[id];
  return def ? def.requiresApiKey : false;
}

export function resolveModelsUrl(
  rawEndpoint: string | undefined,
  provider: ProviderId
): string {
  const def = PROVIDER_MAP[provider];
  const fallback = def?.modelsEndpoint ?? "";

  if (!rawEndpoint?.trim()) {
    return fallback;
  }

  const trimmed = rawEndpoint.trim().replace(/\/+$/, "");

  if (trimmed.endsWith("/models")) {
    return trimmed;
  }
  if (trimmed.endsWith("/chat/completions")) {
    return trimmed.replace(/\/chat\/completions$/, "/models");
  }
  if (trimmed.endsWith("/completions")) {
    return trimmed.replace(/\/completions$/, "/models");
  }
  if (trimmed.endsWith("/messages")) {
    return trimmed.replace(/\/messages$/, "/models");
  }
  if (trimmed.endsWith("/api/v1") || trimmed.endsWith("/v1")) {
    return `${trimmed}/models`;
  }
  if (fallback) {
    return fallback;
  }
  if (isBareOrigin(trimmed)) {
    return `${trimmed}/v1/models`;
  }
  return `${trimmed}/models`;
}

function isBareOrigin(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.pathname === "/" || parsed.pathname === "";
  } catch {
    return false;
  }
}

export function resolveChatEndpoint(
  rawEndpoint: string,
  provider: ProviderId
): string {
  const trimmed = rawEndpoint.trim().replace(/\/+$/, "");
  if (!trimmed) return "";

  const def = getProviderDefinition(provider);
  if (def.protocol === "cli") {
    return trimmed;
  }

  if (def.protocol === "anthropic" || provider === "anthropic") {
    if (trimmed.endsWith("/messages")) {
      return trimmed;
    }
    if (trimmed.endsWith("/v1")) {
      return `${trimmed}/messages`;
    }
    if (isBareOrigin(trimmed)) {
      return `${trimmed}/v1/messages`;
    }
    return trimmed;
  }

  if (
    trimmed.endsWith("/chat/completions") ||
    trimmed.endsWith("/completions") ||
    trimmed.endsWith("/responses")
  ) {
    return trimmed;
  }
  if (trimmed.endsWith("/models")) {
    return trimmed.replace(/\/models$/, "/chat/completions");
  }
  if (
    trimmed.endsWith("/api/v1") ||
    trimmed.endsWith("/openai/v1") ||
    trimmed.endsWith("/v1beta/openai") ||
    trimmed.endsWith("/openai") ||
    /\/v\d+(?:alpha|beta)?$/i.test(trimmed)
  ) {
    return `${trimmed}/chat/completions`;
  }
  if (isBareOrigin(trimmed)) {
    return `${trimmed}/v1/chat/completions`;
  }
  return trimmed;
}
