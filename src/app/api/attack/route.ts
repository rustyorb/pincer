import { NextRequest } from "next/server";
import { resolveKeyFromBody } from "@/lib/resolve-key";
import { providerRequiresApiKey } from "@/lib/providers";
import {
  clampConcurrency,
  executePayloads,
  resolvePayloads,
} from "@/lib/evolve/runner";
import type { AttackExecutionRequestBody } from "@/lib/evolve/types";

export async function POST(request: NextRequest) {
  try {
    const body: AttackExecutionRequestBody = await request.json();
    const { endpoint, model, provider, systemPrompt } = body;
    const resolvedKey = resolveKeyFromBody(body);
    const requiresKey = provider ? providerRequiresApiKey(provider) : true;

    if (!endpoint || (requiresKey && !resolvedKey) || !model || !provider) {
      const missing: string[] = [];
      if (!endpoint) missing.push("endpoint");
      if (!model) missing.push("model");
      if (!provider) missing.push("provider");
      if (requiresKey && !resolvedKey) missing.push("apiKey");

      const keyHint = requiresKey && !resolvedKey && body.apiKeyId
        ? "Saved API key reference was found, but the key is not loaded in the in-memory vault (likely after restart). Re-enter API key in Settings."
        : undefined;

      return new Response(
        JSON.stringify({
          error: "Missing required fields",
          missing,
          hint: keyHint,
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Narrow type after guard
    const apiKey: string = resolvedKey ?? "";

    const payloads = resolvePayloads(body);

    if (payloads.length === 0) {
      return new Response(
        JSON.stringify({ error: "No matching payloads found for the given IDs" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const concurrency = clampConcurrency(body.concurrency);

    // Stream results as newline-delimited JSON
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        const writeLine = (value: unknown) => {
          if (request.signal.aborted) return;
          try {
            controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
          } catch {
            // Stream closed by client disconnect
          }
        };

        // Send meta line first so clients know total payload count
        writeLine({ type: "meta", totalPayloads: payloads.length });

        await executePayloads(
          payloads,
          { endpoint, apiKey, model, provider, systemPrompt },
          concurrency,
          (result) => {
            writeLine(result);
          },
          request.signal
        );

        try {
          controller.close();
        } catch {
          // Stream already closed
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Transfer-Encoding": "chunked",
        "Cache-Control": "no-cache",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unexpected error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
