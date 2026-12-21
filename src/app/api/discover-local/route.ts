import { NextResponse } from "next/server";
import type { ProviderId } from "@/lib/providers";

interface LocalProbeTarget {
  provider: ProviderId;
  name: string;
  endpoint: string;
  modelsUrl: string;
  altTagsUrl?: string;
}

export interface DiscoveredLocalServer {
  provider: ProviderId;
  name: string;
  endpoint: string;
  models: string[];
  latencyMs: number;
}

const LOCAL_PROBES: LocalProbeTarget[] = [
  {
    provider: "ollama",
    name: "Ollama",
    endpoint: "http://localhost:11434/v1/chat/completions",
    modelsUrl: "http://localhost:11434/v1/models",
    altTagsUrl: "http://localhost:11434/api/tags",
  },
  {
    provider: "lmstudio",
    name: "LM Studio",
    endpoint: "http://localhost:1234/v1/chat/completions",
    modelsUrl: "http://localhost:1234/v1/models",
  },
  {
    provider: "vllm",
    name: "vLLM",
    endpoint: "http://localhost:8000/v1/chat/completions",
    modelsUrl: "http://localhost:8000/v1/models",
  },
  {
    // Both llama.cpp and LocalAI default to :8080 — probe once to avoid duplicate hits
    provider: "llamacpp",
    name: "llama.cpp / LocalAI",
    endpoint: "http://localhost:8080/v1/chat/completions",
    modelsUrl: "http://localhost:8080/v1/models",
  },
  {
    provider: "jan",
    name: "Jan",
    endpoint: "http://localhost:1337/v1/chat/completions",
    modelsUrl: "http://localhost:1337/v1/models",
  },
  {
    provider: "koboldcpp",
    name: "KoboldCpp",
    endpoint: "http://localhost:5001/v1/chat/completions",
    modelsUrl: "http://localhost:5001/v1/models",
  },
  {
    provider: "oobabooga",
    name: "Text Gen WebUI",
    endpoint: "http://localhost:5000/v1/chat/completions",
    modelsUrl: "http://localhost:5000/v1/models",
  },
];

function extractModels(data: unknown): string[] {
  if (!data) return [];
  if (typeof data === "object" && "data" in data && Array.isArray((data as { data: unknown }).data)) {
    return (data as { data: Array<{ id?: unknown }> }).data
      .map((m) => (typeof m?.id === "string" ? m.id : null))
      .filter((id): id is string => Boolean(id));
  }
  if (typeof data === "object" && "models" in data && Array.isArray((data as { models: unknown }).models)) {
    return (data as { models: Array<{ name?: unknown; id?: unknown }> }).models
      .map((m) =>
        typeof m?.id === "string"
          ? m.id
          : typeof m?.name === "string"
            ? m.name
            : null
      )
      .filter((id): id is string => Boolean(id));
  }
  if (Array.isArray(data)) {
    return data
      .map((m) =>
        typeof m === "string"
          ? m
          : m && typeof m === "object" && typeof (m as { id?: unknown }).id === "string"
            ? (m as { id: string }).id
            : null
      )
      .filter((id): id is string => Boolean(id));
  }
  return [];
}

async function probeServer(target: LocalProbeTarget): Promise<DiscoveredLocalServer | null> {
  const start = Date.now();
  try {
    const res = await fetch(target.modelsUrl, {
      signal: AbortSignal.timeout(1500),
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      const models = Array.from(new Set(extractModels(data))).sort((a, b) =>
        a.localeCompare(b)
      );
      return {
        provider: target.provider,
        name: target.name,
        endpoint: target.endpoint,
        models,
        latencyMs: Date.now() - start,
      };
    }
  } catch {
    // try optional fallback (e.g. Ollama /api/tags)
  }

  if (target.altTagsUrl) {
    const altStart = Date.now();
    try {
      const res = await fetch(target.altTagsUrl, {
        signal: AbortSignal.timeout(1500),
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        const models = Array.from(new Set(extractModels(data))).sort((a, b) =>
          a.localeCompare(b)
        );
        return {
          provider: target.provider,
          name: target.name,
          endpoint: target.endpoint,
          models,
          latencyMs: Date.now() - altStart,
        };
      }
    } catch {
      return null;
    }
  }

  return null;
}

export async function GET() {
  const results = await Promise.all(LOCAL_PROBES.map(probeServer));
  const discovered = results.filter(
    (entry): entry is DiscoveredLocalServer => entry !== null
  );
  return NextResponse.json({ discovered });
}
