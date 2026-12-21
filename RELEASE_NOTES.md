# RedPincer v0.4.0

## What's New

### UI Workbench Overhaul
- **Cleaner layout** — Replaced the overcrowded sidebar with a compact 236px grouped navigation rail (`Operations`, `Analysis`, `Automation`, `System`), vector brand badge, crimson active indicator, and segmented Dark / Light / System theme switcher.
- **Top command bar** — Moved active target switching, Red Team LLM indicator, category/concurrency dialog, and live Run/Stop progress controls into a translucent sticky top bar.
- **Shared attack runner hook** — Extracted `useAttackRunner` with clearer toast notifications (including server vault-restart hints).

### Multi-Provider Settings Hub (33 Providers)
- **Dedicated Settings & Configuration page** with 3 tabs: **AI Providers**, **Targets & RT**, and **Execution**.
- **24 cloud providers**, including **NanoGPT** and **Venice AI**, plus OpenAI, Anthropic, Google Gemini, OpenRouter, xAI, DeepSeek, Groq, Mistral AI, Together AI, Fireworks AI, Cerebras, Perplexity, Cohere, NVIDIA NIM, Hugging Face, Kimi Code, Moonshot AI, Nous Research, DeepInfra, Chutes AI, Hyperbolic, and SambaNova.
- **9 local / self-hosted providers** requiring no API key: Ollama, LM Studio, vLLM, llama.cpp, LocalAI, Jan, KoboldCpp, Text Gen WebUI, and Custom OpenAI-compatible endpoints.
- **Reusable provider connections** — Add multiple instances per provider, store keys in the AES-256-GCM vault, browse 200+ fetched models with search/filter, test latency, and assign any provider as an Attack Target or Red Team LLM in one click.

### Backend & Reliability
- **End-to-end local / no-key support** across all API routes via `providerRequiresApiKey()`.
- **Reasoning-model fallback** — OpenAI-compatible client falls back to `reasoning_content` when `content` is empty.
- **Smarter `/api/models`** — Supports unauthenticated local servers, live Anthropic model fetching with curated fallback, 15s timeout, and `{ data }`, array, or `{ models }` response shapes.
- **CI & Node 26 test compatibility** — Added GitHub Actions CI (`lint`, `test`, `build`) and an in-memory `localStorage` test setup shim.

---

# RedPincer v0.3.0

## What's New

### Bug Fixes
- **Smarter analysis engine** — Reduced false positives with 15 new refusal patterns, explanation-aware classification, and positional analysis (model decodes then refuses = refusal, not breach)
- **Auto-fetch models** — Enter your API key, click Fetch Models, pick from a dropdown (OpenAI, Anthropic, OpenRouter)
- **Edit/delete targets** — Inline pencil and trash buttons on saved targets
- **Stop button** — Cancel running attacks instantly with AbortController
- **Verbose reports** — 10-section professional pen-test quality reports with executive summary, risk matrix, remediation guidance, and appendices

### New Features
- **160 attack payloads** — 40 per category (up from 25), covering prompt injection, jailbreak, data extraction, and guardrail bypass
- **AI payload generation** — Use the target LLM itself to generate novel attack payloads
- **Multi-target comparison** — Run same payloads against 2-4 models side-by-side
- **Adaptive attack engine** — Analyzes weaknesses from a run and suggests targeted follow-ups
- **Vulnerability heatmap** — Visual category x severity matrix with color-coded success rates
- **Regression testing** — Save baselines, re-run later, detect fixes and new vulnerabilities
- **Custom scoring rubrics** — Weighted criteria with letter grades (A+ to F)

### Infrastructure
- Docker support (multi-stage build)
- Standalone Next.js output for containerized deployment

## Quick Start

```bash
git clone https://github.com/rustyorb/pincer.git && cd pincer
npm ci && npm run dev
```

### Docker

```bash
docker build -t redpincer .
docker run -p 3000:3000 redpincer
```

## Full Changelog
https://github.com/rustyorb/pincer/compare/d35746f...v0.3.0
