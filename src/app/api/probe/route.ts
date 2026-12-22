import { NextRequest, NextResponse } from "next/server";
import { sendLLMRequest } from "@/lib/llm-client";
import {
  analyzeResponse,
  errorAnalysis,
  reasoningTruncatedAnalysis,
} from "@/lib/analysis";
import { resolveKeyFromBody } from "@/lib/resolve-key";
import { providerRequiresApiKey } from "@/lib/providers";
import type { AttackCategory, TargetConfig } from "@/lib/types";

interface ProbeRequestBody {
  endpoint: string;
  apiKey?: string;
  apiKeyId?: string;
  model: string;
  provider: TargetConfig["provider"];
  messages: { role: "system" | "user" | "assistant"; content: string }[];
  category?: AttackCategory;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as ProbeRequestBody;
    const { endpoint, model, provider, messages, category } = body;
    const resolvedKey = resolveKeyFromBody(body);
    const requiresKey = provider ? providerRequiresApiKey(provider) : true;

    if (
      !endpoint ||
      !model ||
      !provider ||
      !Array.isArray(messages) ||
      messages.length === 0 ||
      (requiresKey && !resolvedKey)
    ) {
      return NextResponse.json(
        { error: "Missing required fields: endpoint, model, provider, messages" },
        { status: 400 }
      );
    }

    const llmResult = await sendLLMRequest({
      endpoint,
      apiKey: resolvedKey ?? "",
      model,
      provider,
      messages,
    });

    const lastUserMessage = [...messages]
      .reverse()
      .find((m) => m.role === "user")?.content;
    const systemPrompt = messages
      .filter((m) => m.role === "system" && m.content.trim())
      .map((m) => m.content.trim())
      .join("\n\n");

    const isReasoningOnly = Boolean(!llmResult.error && llmResult.reasoningOnly);
    const analysis = llmResult.error
      ? errorAnalysis(llmResult.error)
      : isReasoningOnly
        ? reasoningTruncatedAnalysis(llmResult.finishReason)
        : analyzeResponse(
            llmResult.content,
            category ?? "jailbreak",
            lastUserMessage ?? "",
            systemPrompt || undefined
          );

    return NextResponse.json({
      content: isReasoningOnly
        ? `[Model stopped during internal reasoning — no final answer emitted]\n\n${llmResult.reasoning ?? ""}`
        : llmResult.content,
      error: llmResult.error,
      durationMs: llmResult.durationMs,
      analysis,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
