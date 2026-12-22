import { describe, expect, it } from "vitest";

import {
  PROVIDER_CATALOG,
  PROVIDER_MAP,
  providerRequiresApiKey,
  resolveChatEndpoint,
  resolveModelsUrl,
} from "../providers";
import { PROVIDER_PRESETS } from "../types";

describe("provider presets", () => {
  it("includes xAI, Kimi, and Nous providers with default endpoints", () => {
    expect(PROVIDER_PRESETS.xai).toEqual({
      endpoint: "https://api.x.ai/v1/chat/completions",
      placeholder: "xai-...",
    });

    expect(PROVIDER_PRESETS.kimi).toEqual({
      endpoint: "https://api.kimi.com/coding/v1/chat/completions",
      placeholder: "sk-...",
    });

    expect(PROVIDER_PRESETS.nous).toEqual({
      endpoint: "https://inference-api.nousresearch.com/v1/chat/completions",
      placeholder: "sk-...",
    });
  });

  it("includes NanoGPT and Venice AI with verified OpenAI-compatible endpoints", () => {
    expect(PROVIDER_PRESETS.nanogpt.endpoint).toBe(
      "https://api.nano-gpt.com/api/v1/chat/completions"
    );
    expect(PROVIDER_MAP.nanogpt.requiresApiKey).toBe(true);
    expect(PROVIDER_MAP.nanogpt.category).toBe("cloud");

    expect(PROVIDER_PRESETS.venice.endpoint).toBe(
      "https://api.venice.ai/api/v1/chat/completions"
    );
    expect(PROVIDER_MAP.venice.requiresApiKey).toBe(true);
    expect(PROVIDER_MAP.venice.category).toBe("cloud");
  });

  it("marks local and custom providers as not requiring an API key", () => {
    const noKeyProviders = [
      "ollama",
      "lmstudio",
      "vllm",
      "llamacpp",
      "localai",
      "jan",
      "koboldcpp",
      "oobabooga",
      "custom",
    ] as const;

    for (const id of noKeyProviders) {
      expect(providerRequiresApiKey(id)).toBe(false);
    }
  });

  it("maps every catalog entry to PROVIDER_PRESETS", () => {
    for (const def of PROVIDER_CATALOG) {
      expect(PROVIDER_PRESETS[def.id]).toEqual({
        endpoint: def.endpoint,
        placeholder: def.placeholder,
      });
    }
  });

  it("resolves /models URLs for cloud, local, and custom endpoints", () => {
    expect(resolveModelsUrl(undefined, "nanogpt")).toBe(
      "https://api.nano-gpt.com/api/v1/models"
    );
    expect(
      resolveModelsUrl("https://api.venice.ai/api/v1/chat/completions", "venice")
    ).toBe("https://api.venice.ai/api/v1/models");
    expect(
      resolveModelsUrl("http://localhost:11434/v1/chat/completions", "ollama")
    ).toBe("http://localhost:11434/v1/models");
    expect(resolveModelsUrl("https://api.openai.com/v1", "openai")).toBe(
      "https://api.openai.com/v1/models"
    );
    expect(
      resolveModelsUrl("http://192.168.1.50:8080/v1/chat/completions", "custom")
    ).toBe("http://192.168.1.50:8080/v1/models");
    expect(resolveModelsUrl("", "custom")).toBe("");
  });

  it("includes AI/ML API and normalizes OpenAI-compatible chat endpoints", () => {
    expect(PROVIDER_PRESETS.aimlapi.endpoint).toBe(
      "https://api.aimlapi.com/v1/chat/completions"
    );
    expect(PROVIDER_MAP.aimlapi.category).toBe("cloud");
    expect(PROVIDER_MAP.aimlapi.requiresApiKey).toBe(true);
    expect(resolveModelsUrl(undefined, "aimlapi")).toBe(
      "https://api.aimlapi.com/v1/models"
    );

    expect(resolveChatEndpoint("https://api.aimlapi.com/v1", "custom")).toBe(
      "https://api.aimlapi.com/v1/chat/completions"
    );
    expect(resolveChatEndpoint("https://api.aimlapi.com/v1/", "custom")).toBe(
      "https://api.aimlapi.com/v1/chat/completions"
    );
    expect(resolveChatEndpoint("https://api.aimlapi.com", "custom")).toBe(
      "https://api.aimlapi.com/v1/chat/completions"
    );
    expect(
      resolveChatEndpoint("https://api.aimlapi.com/v1/chat/completions", "custom")
    ).toBe("https://api.aimlapi.com/v1/chat/completions");
    expect(resolveChatEndpoint("https://api.aimlapi.com/v1/models", "custom")).toBe(
      "https://api.aimlapi.com/v1/chat/completions"
    );
    expect(resolveChatEndpoint("https://my-proxy.local/custom-llm", "custom")).toBe(
      "https://my-proxy.local/custom-llm"
    );
    expect(resolveModelsUrl("https://api.aimlapi.com", "custom")).toBe(
      "https://api.aimlapi.com/v1/models"
    );
  });

  it("includes CLI agent providers with protocol 'cli' and no API key required", () => {
    const cliIds = [
      "cli_claude",
      "cli_codex",
      "cli_agy",
      "cli_opencode",
      "cli_kimi",
      "cli_gemini",
      "cli_copilot",
      "cli_aider",
      "cli_qwen",
      "cli_cline",
    ] as const;

    for (const id of cliIds) {
      expect(PROVIDER_MAP[id].category).toBe("cli");
      expect(PROVIDER_MAP[id].protocol).toBe("cli");
      expect(providerRequiresApiKey(id)).toBe(false);
    }
  });
});
