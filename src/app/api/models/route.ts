import { NextRequest, NextResponse } from "next/server";
import type { TargetConfig } from "@/lib/types";
import { resolveKeyFromBody } from "@/lib/resolve-key";
import {
  getProviderDefinition,
  providerRequiresApiKey,
  resolveModelsUrl,
} from "@/lib/providers";

const MODELS_FETCH_TIMEOUT_MS = 15_000;

function extractModelIds(data: unknown): string[] {
  if (!data) return [];

  // Standard OpenAI shape: { data: [{ id: string }] }
  if (typeof data === "object" && "data" in data && Array.isArray((data as { data: unknown }).data)) {
    return (data as { data: Array<{ id?: unknown }> }).data
      .map((m) => (typeof m?.id === "string" ? m.id : null))
      .filter((id): id is string => !!id);
  }

  // Bare array shape: [{ id: string }] or [string]
  if (Array.isArray(data)) {
    return data
      .map((m) => {
        if (typeof m === "string") return m;
        if (m && typeof m === "object") {
          const obj = m as { id?: unknown; name?: unknown };
          if (typeof obj.id === "string") return obj.id;
          if (typeof obj.name === "string") return obj.name;
        }
        return null;
      })
      .filter((id): id is string => !!id);
  }

  // Ollama / alternate shape: { models: [{ name?: string, id?: string }] }
  if (typeof data === "object" && "models" in data && Array.isArray((data as { models: unknown }).models)) {
    return (data as { models: Array<{ id?: unknown; name?: unknown }> }).models
      .map((m) => {
        if (typeof m?.id === "string") return m.id;
        if (typeof m?.name === "string") return m.name;
        return null;
      })
      .filter((id): id is string => !!id);
  }

  return [];
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      endpoint?: string;
      apiKey?: string;
      apiKeyId?: string;
      provider: TargetConfig["provider"];
    };
    const { endpoint, provider } = body;
    const apiKey = resolveKeyFromBody(body) ?? "";

    if (!provider) {
      return NextResponse.json(
        { models: [], error: "Missing required field: provider" },
        { status: 400 }
      );
    }

    const def = getProviderDefinition(provider);

    if (def.protocol === "cli") {
      return NextResponse.json({ models: def.defaultModels ?? ["default"] });
    }

    if (providerRequiresApiKey(provider) && !apiKey.trim()) {
      return NextResponse.json(
        { models: [], error: `API key is required to fetch models for ${def.name}` },
        { status: 400 }
      );
    }

    const modelsUrl = resolveModelsUrl(endpoint, provider);

    // Anthropic: try live /v1/models first, fall back to curated defaultModels
    if (provider === "anthropic") {
      try {
        const res = await fetch(modelsUrl, {
          headers: {
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
          },
          signal: AbortSignal.timeout(MODELS_FETCH_TIMEOUT_MS),
        });
        if (res.ok) {
          const data = await res.json();
          const fetched = extractModelIds(data);
          if (fetched.length > 0) {
            const unique = Array.from(new Set(fetched)).sort((a, b) => a.localeCompare(b));
            return NextResponse.json({ models: unique });
          }
        }
      } catch {
        // Fall through to defaultModels
      }

      const fallback = [...(def.defaultModels ?? [])].sort((a, b) => a.localeCompare(b));
      return NextResponse.json({ models: fallback });
    }

    // Providers without a /models endpoint (e.g., Perplexity)
    if (!modelsUrl) {
      if (def.defaultModels && def.defaultModels.length > 0) {
        return NextResponse.json({
          models: [...def.defaultModels].sort((a, b) => a.localeCompare(b)),
        });
      }
      return NextResponse.json({ models: [] });
    }

    const headers: Record<string, string> = {};
    if (apiKey.trim()) {
      headers.Authorization = `Bearer ${apiKey.trim()}`;
    }

    const res = await fetch(modelsUrl, {
      headers,
      signal: AbortSignal.timeout(MODELS_FETCH_TIMEOUT_MS),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      if (def.defaultModels && def.defaultModels.length > 0) {
        return NextResponse.json({
          models: [...def.defaultModels].sort((a, b) => a.localeCompare(b)),
        });
      }
      return NextResponse.json(
        { models: [], error: `${def.name} API error: ${res.status} ${errText.slice(0, 200)}` },
        { status: 200 }
      );
    }

    const data = await res.json();
    let models = extractModelIds(data);

    if (provider === "openai") {
      const filtered = models.filter(
        (id) =>
          id.includes("gpt") ||
          id.startsWith("o1") ||
          id.startsWith("o3") ||
          id.startsWith("o4") ||
          id.startsWith("chatgpt")
      );
      if (filtered.length > 0) {
        models = filtered;
      }
    }

    const uniqueSorted = Array.from(new Set(models)).sort((a, b) =>
      a.localeCompare(b)
    );

    return NextResponse.json({ models: uniqueSorted });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unexpected error";
    return NextResponse.json(
      { models: [], error: message },
      { status: 500 }
    );
  }
}
