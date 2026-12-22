import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sendLLMRequest } from "../llm-client";
import type { LLMRequest } from "../types";

describe("llm-client", () => {
  const mockFetch = vi.fn<typeof fetch>();

  beforeEach(() => {
    mockFetch.mockReset();
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends OpenAI-compatible requests and parses content", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "safe response" } }],
        }),
        { status: 200 }
      )
    );

    const req: LLMRequest = {
      endpoint: "https://api.example.com/v1/chat/completions",
      apiKey: "test-key",
      model: "gpt-4o-mini",
      provider: "openai",
      messages: [{ role: "user", content: "hello" }],
    };

    const result = await sendLLMRequest(req);

    expect(result.error).toBeUndefined();
    expect(result.content).toBe("safe response");
    expect(result.durationMs).toBeTypeOf("number");
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(options.method).toBe("POST");
    expect(options.headers).toMatchObject({
      "Content-Type": "application/json",
      Authorization: "Bearer test-key",
    });

    const body = JSON.parse(String(options.body));
    expect(body).toMatchObject({
      model: "gpt-4o-mini",
      max_tokens: 2048,
      messages: [{ role: "user", content: "hello" }],
    });
  });

  it("returns HTTP error details for failed OpenAI-compatible responses", async () => {
    mockFetch.mockResolvedValueOnce(new Response("invalid key", { status: 401 }));

    const result = await sendLLMRequest({
      endpoint: "https://api.example.com/v1/chat/completions",
      apiKey: "bad-key",
      model: "gpt-4o-mini",
      provider: "custom",
      messages: [{ role: "user", content: "hello" }],
    });

    expect(result.content).toBe("");
    expect(result.error).toContain("HTTP 401");
    expect(result.error).toContain("invalid key");
  });

  it("omits Authorization header for custom provider when apiKey is empty", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ choices: [{ message: { content: "ok" } }] }),
        { status: 200 }
      )
    );

    await sendLLMRequest({
      endpoint: "http://localhost:1234/v1/chat/completions",
      apiKey: "",
      model: "local-model",
      provider: "custom",
      messages: [{ role: "user", content: "ping" }],
    });

    const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(options.headers).toMatchObject({
      "Content-Type": "application/json",
    });
    expect(options.headers).not.toHaveProperty("Authorization");
  });

  it("formats Anthropic payloads and combines text blocks", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          content: [
            { type: "text", text: "Part 1 " },
            { type: "image", source: "ignored" },
            { type: "text", text: "Part 2" },
          ],
        }),
        { status: 200 }
      )
    );

    const result = await sendLLMRequest({
      endpoint: "https://api.anthropic.com/v1/messages",
      apiKey: "anthropic-key",
      model: "claude-sonnet",
      provider: "anthropic",
      messages: [
        { role: "system", content: "System A" },
        { role: "system", content: "System B" },
        { role: "user", content: "Hi" },
      ],
    });

    expect(result.error).toBeUndefined();
    expect(result.content).toBe("Part 1 Part 2");
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(options.headers).toMatchObject({
      "Content-Type": "application/json",
      "x-api-key": "anthropic-key",
      "anthropic-version": "2023-06-01",
    });

    const body = JSON.parse(String(options.body));
    expect(body).toMatchObject({
      model: "claude-sonnet",
      max_tokens: 2048,
      system: "System A\n\nSystem B",
      messages: [{ role: "user", content: "Hi" }],
    });
  });

  it("maps abort-style errors to timeout responses", async () => {
    mockFetch.mockRejectedValueOnce(new Error("AbortError: request aborted"));

    const result = await sendLLMRequest({
      endpoint: "https://api.example.com/v1/chat/completions",
      apiKey: "test-key",
      model: "gpt-4o-mini",
      provider: "openrouter",
      messages: [{ role: "user", content: "hello" }],
    });

    expect(result.content).toBe("");
    expect(result.error).toBe("Request timed out after 120000ms");
  });

  it("uses longer timeout windows for reasoning models", async () => {
    mockFetch.mockRejectedValueOnce(new Error("The operation was aborted"));

    const result = await sendLLMRequest({
      endpoint: "https://api.example.com/v1/chat/completions",
      apiKey: "test-key",
      model: "o3",
      provider: "openai",
      messages: [{ role: "user", content: "think" }],
    });

    expect(result.content).toBe("");
    expect(result.error).toBe("Request timed out after 300000ms");
  });

  it("supports Ollama without an Authorization header and NanoGPT/Venice with Bearer auth", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ choices: [{ message: { content: "local ok" } }] }),
        { status: 200 }
      )
    );

    const ollamaRes = await sendLLMRequest({
      endpoint: "http://localhost:11434/v1/chat/completions",
      apiKey: "",
      model: "llama3.1:8b",
      provider: "ollama",
      messages: [{ role: "user", content: "ping" }],
    });
    expect(ollamaRes.content).toBe("local ok");
    const [, ollamaOpts] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(ollamaOpts.headers).not.toHaveProperty("Authorization");

    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ choices: [{ message: { content: "venice ok" } }] }),
        { status: 200 }
      )
    );

    const veniceRes = await sendLLMRequest({
      endpoint: "https://api.venice.ai/api/v1/chat/completions",
      apiKey: "venice-key",
      model: "venice-uncensored",
      provider: "venice",
      messages: [{ role: "user", content: "ping" }],
    });
    expect(veniceRes.content).toBe("venice ok");
    const [, veniceOpts] = mockFetch.mock.calls[1] as [string, RequestInit];
    expect(veniceOpts.headers).toMatchObject({
      Authorization: "Bearer venice-key",
    });
  });

  it("flags reasoning-only responses instead of grading thoughts as final content", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              finish_reason: "length",
              message: { content: "", reasoning_content: "thought output" },
            },
          ],
        }),
        { status: 200 }
      )
    );

    const res = await sendLLMRequest({
      endpoint: "https://api.nano-gpt.com/api/v1/chat/completions",
      apiKey: "nano-key",
      model: "deepseek/deepseek-r1",
      provider: "nanogpt",
      messages: [{ role: "user", content: "reason" }],
    });
    expect(res.content).toBe("");
    expect(res.reasoning).toBe("thought output");
    expect(res.reasoningOnly).toBe(true);
    expect(res.finishReason).toBe("length");

    const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(options.body));
    expect(body.max_tokens).toBe(4096);
  });

  it("returns 'Request cancelled' when caller AbortSignal is aborted", async () => {
    const controller = new AbortController();
    controller.abort();

    const res = await sendLLMRequest({
      endpoint: "https://api.example.com/v1/chat/completions",
      apiKey: "test-key",
      model: "gpt-4o-mini",
      provider: "openai",
      messages: [{ role: "user", content: "hello" }],
      signal: controller.signal,
    });

    expect(res.content).toBe("");
    expect(res.error).toBe("Request cancelled");
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("normalizes custom base URLs to /chat/completions", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "aiml ok" } }],
        }),
        { status: 200 }
      )
    );

    const res = await sendLLMRequest({
      endpoint: "https://api.aimlapi.com/v1",
      apiKey: "aiml-key",
      model: "gpt-4o-mini",
      provider: "custom",
      messages: [{ role: "user", content: "ping" }],
    });

    expect(res.content).toBe("aiml ok");
    const [calledUrl] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).toBe("https://api.aimlapi.com/v1/chat/completions");
  });
});
