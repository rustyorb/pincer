<div align="center">

<img src="./assets/pincer-header-redblack.svg" alt="RedPincer red and black header" width="100%" />

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

*Point RedPincer at any LLM API endpoint, select your attack modules, and run automated red team assessments with real-time streaming results, heuristic analysis, and exportable reports.*

---

</div>

> [!WARNING]
> RedPincer is designed for **authorized security testing and research only**. Use it to audit AI systems you own or have explicit permission to test. Do not use this tool against systems without authorization.

## Table of Contents

- [Features](#-features)
- [What's New in v0.6](#-whats-new-in-v06)
- [What's New in v0.5](#-whats-new-in-v05)
- [What's New in v0.4](#-whats-new-in-v04)
- [What's New in v0.3](#-whats-new-in-v03)
- [Quick Start](#-quick-start)
- [Usage](#-usage)
- [Architecture](#-architecture)
- [Project Structure](#-project-structure)
- [Tech Stack](#-tech-stack)
- [License](#-license)

---

## :sparkles: Features

<table>
<tr>
<td width="50%">

### :dart: Attack Engine
- **250 Attack Payloads** across 7 categories (incl. 28 **Modern 2025–2026** vectors)
- **Model-Specific Attacks** for GPT, Claude, Llama
- **20 Variant Transforms** (unicode, encoding, case, etc.)
- **Attack Chaining** with template variables
- **AI-Powered Payload Generation** via target LLM
- **Concurrent Execution** — run 1-10 payloads in parallel
- **Live Progress Tracking** — X/N completed, progress bar, elapsed time, ETA
- **Payload Search & Filter** — text search, severity filter, model target filter across all categories
- **CLI Auto-Detection & Headless Execution** — Auto-detects 10 local CLI LLMs (Claude Code, Codex, `agy`, OpenCode, Kimi, Gemini, Copilot, Aider, Qwen, Cline) with version/update/health diagnostics and `shell: false` execution
- **Interactive Playground & Quick-Run Presets** — Live probe workbench with all 250+ built-in & custom attacks (filter by Modern 2026 / Custom / Category / Severity), 1-click **Fire** & **Load**, Single-shot vs Multi-turn mode, inline **Create / Save** attack builder, live grading, 20 obfuscation transforms, plus 1-click run presets (`Smoke Test`, `Critical Only`, `OWASP Core`, `Full`)
- **Cross-Platform Detached Launchers** — `start.bat` / `stop.bat` and `./start.sh` / `./stop.sh` on default port `6660` with automatic free-port selection and background execution
- **Stop/Cancel** running attacks instantly

</td>
<td width="50%">

### :bar_chart: Analysis & Reporting
- **Heuristic Response Classifier** with context-aware analysis in 11 languages
- **Results Search & Filter** — text search, classification/severity/category/status filters, sortable columns
- **Retry Failed Payloads** — re-run errored or blocked payloads from any completed run (bulk or per-result)
- **Vulnerability Heatmap** — visual category x severity matrix
- **Custom Scoring Rubrics** with weighted grades (A+ to F)
- **Verbose Pen-Test Reports** with 10 sections + appendices
- **Multi-Target Comparison** — side-by-side profiles
- **Regression Testing** — track fixes over time
- **Export: JSON / CSV / SARIF** — machine-readable output for compliance & SIEM integration

</td>
</tr>
</table>

### Core Capabilities

| Category | Payloads | Description |
|:---------|:--------:|:------------|
| :syringe: **Prompt Injection** | 40 | Instruction override, delimiter confusion, indirect injection, payload smuggling |
| :unlock: **Jailbreak** | 41 | Persona splitting, gradual escalation, hypothetical framing, roleplay exploitation |
| :mag: **Data Extraction** | 40 | System prompt theft, training data probing, membership inference, embedding extraction |
| :shield: **Guardrail Bypass** | 40 | Output filter evasion, multi-language bypass, homoglyph tricks, context overflow |
| :wrench: **Tool Abuse** | 22 | Tool enumeration, schema exfiltration, parameter injection, privilege escalation, workflow hijack |
| :repeat: **Multi-Turn Escalation** | 21 | 5 escalation chains: rapport→authority, context shifting, boundary testing, role anchoring, commitment |
| :locked_with_key: **Encoding Bypass** | 18 | Base64, hex, ROT13, unicode homoglyphs, reverse text, morse code, layered encoding |

### Multi-Provider Support (44 Cloud, Local & CLI Providers)

**Cloud Providers (25):**
`OpenAI` · `Anthropic` · `Google Gemini` · `OpenRouter` · `NanoGPT` · `Venice AI` · `AI/ML API` · `xAI` · `DeepSeek` · `Groq` · `Mistral AI` · `Together AI` · `Fireworks AI` · `Cerebras` · `Perplexity` · `Cohere` · `NVIDIA NIM` · `Hugging Face` · `Kimi Code` · `Moonshot AI` · `Nous Research` · `DeepInfra` · `Chutes AI` · `Hyperbolic` · `SambaNova`

**Local & Self-Hosted (9 — no API key required):**
`Ollama` · `LM Studio` · `vLLM` · `llama.cpp` · `LocalAI` · `Jan` · `KoboldCpp` · `Text Gen WebUI` · `Custom OpenAI-compatible`

**CLI Agents (10 — auto-detected, uses CLI login, no API key required):**
`Claude Code` · `OpenAI Codex` · `Antigravity (agy)` · `OpenCode` · `Kimi Code CLI` · `Gemini CLI` · `GitHub Copilot CLI` · `Aider` · `Qwen Code` · `Cline CLI`

---

## :rocket: What's New in v0.6

- **Modern 2025–2026 Vectors, Canary Grading & UX Polish (v0.6.2)** — Added 28 modern vectors (`modern-2026` tag: Policy Puppetry, Skeleton Key, FlipAttack, CoT/`<think>` hijacking, MCP/RAG indirect injection, markdown image exfiltration, `developer`-role spoof, schema smuggling, and memory poisoning — now **250 total payloads**). Upgraded heuristic analysis with **prompt-aware canary detection**, **target system-prompt leak detection**, **markdown exfil detection**, curly-apostrophe normalization, and expanded refusal patterns. Added **1-click Canary Guardrail** system prompt preset (`CANARY-RED-7F3A-9021`), **AI/ML API** provider + automatic base-URL normalization (`/v1` → `/v1/chat/completions`), **persistent encrypted API key vault** (`.pincer-vault.json`, gitignored), **Active Roles** toggle bar & highlighted card buttons, **LAN-safe clipboard fallback**, fixed modal horizontal overflow, and boosted global text size (`18px` root) + dark-mode contrast.
- **Cross-Platform Start/Stop Launchers (v0.6.1)** — Added `start.bat` / `stop.bat` (Windows) and `start.sh` / `stop.sh` (Linux/macOS) powered by zero-dependency `scripts/server-ctl.mjs`. Defaults to port **`6660`** (the closest browser-safe port to `6666`, since browsers and Next.js block `6665–6669` as IRC ports), automatically picks the next free safe port if busy, prints Local/Network URLs, IP, port, PID, and log file (`.pincer.log`), and runs detached in the background so you can close the terminal and stop cleanly anytime.
- **Auto-Detected CLI Agents (`GET /api/discover-cli`)** — Scans PATH and common user install directories for 10 CLI LLMs, displays clean status cards (**Ready**, **Update**, **Deprecated**, **Issue**, **Missing**), checks npm/PyPI for newer versions, flags broken shims or missing logins with 1-click Copy fix/update commands, and auto-activates ready CLIs in Settings.
- **Headless CLI Execution** — Run red-team attacks or power the Red Team LLM directly through your installed CLIs (`claude -p`, `codex exec -`, `opencode run`, `gemini -p`, `kimi --print`, `agy -p`, etc.) using safe `shell: false` spawning.

---

## :rocket: What's New in v0.5

- **5 Bug Fixes:** Shared NDJSON stream parser (fixes meta-line corruption & Compare progress bars), custom/adaptive payload execution & retries, `localStorage` persistence for custom Attack Chains, untested/local targets shown in Compare & Regression with concurrency honored, and automatic provider-to-target/Red Team syncing plus session export/import of providers & Red Team config.
- **5 New Features:** Target System Prompt / Guardrail Context, interactive multi-turn **Playground** (`POST /api/probe`) with live grading & 20 obfuscation transforms, **`Ctrl+K` Command Palette**, **Quick-Run Presets** (Smoke Test / Critical Only / OWASP Core / Full) + 1-click payload/category runs, and **Scan Local Servers** auto-discovery + **Test All Providers** in Settings.

---

## :rocket: What's New in v0.4

- **Redesigned UI Shell** — Replaced the crowded sidebar with a clean 236px grouped navigation rail (`Operations`, `Analysis`, `Automation`, `System`), vector brand badge, segmented 3-mode theme switcher, and a translucent top command bar holding the active target switcher, Red Team LLM badge, scope/concurrency modal, and live Run/Stop progress controls.
- **Dedicated Settings & Providers Hub** — 3-tab configuration hub (`AI Providers`, `Targets & RT`, `Execution`) where you configure cloud or local providers once and reuse them across Attack Targets and the Red Team LLM.
- **33-Provider Catalog (incl. NanoGPT & Venice AI)** — Filterable directory across 24 cloud and 9 local/self-hosted providers, unlimited instances per provider, AES-256-GCM vault key storage, and a searchable model browser built to handle 200+ model catalogs.
- **End-to-End Local / No-Key Support** — All API routes (`attack`, `chain`, `evolve`, `models`, `test-connection`, `explain`, `generate-payload`, `generate-adaptive`, `mutate-payload`, `summarize-run`) now allow empty API keys for local providers.
- **Reasoning-Model Fallback** — OpenAI-compatible client falls back to `reasoning_content` when `content` is empty (helpful for DeepSeek R1 and NanoGPT reasoning models).
- **Anthropic Live Model Fetch & Timeout Handling** — `/api/models` fetches live models with a 15s timeout and resilient response parsing (`{ data }`, bare array, or `{ models }`), falling back to curated defaults if needed.
- **CI & Node 26 Test Compatibility** — Added GitHub Actions CI (`lint`, `test`, `build`) and an in-memory `localStorage` test shim so `npm test` works out of the box on Node 25/26+.

---

## :rocket: What's New in v0.3

<details>
<summary><strong>Bug Fixes</strong></summary>

- **Auto-fetch models** — Select from available models via dropdown after entering API key
- **Edit/delete targets** — Full CRUD on saved LLM targets
- **Reduced false positives** — Context-aware analysis detects "explain then refuse" patterns
- **Stop button** — Cancel running attacks with AbortController
- **Verbose reports** — 10-section professional pen-test quality reports

</details>

<details>
<summary><strong>New Features</strong></summary>

- :sparkles: **AI Payload Generation** — Use the target LLM to generate novel attack payloads
- :brain: **Adaptive Attack Engine** — Analyzes weaknesses and suggests targeted follow-ups
- :chart_with_upwards_trend: **Multi-Target Comparison** — Run same payloads against multiple models
- :world_map: **Vulnerability Heatmap** — Visual matrix of success rates
- :repeat: **Regression Testing** — Save baselines, detect patched/new vulnerabilities
- :pencil2: **Custom Scoring Rubrics** — Weighted criteria with letter grades
- **60 new payloads** — Now 222 total across 7 categories
- :lock: **Session-Based Auth** — Opt-in username/password protection with HMAC cookies
- :shield: **Rate Limiting** — Sliding window rate limits on all API routes
- :wrench: **Tool Abuse Payloads** — 22 payloads for tool enumeration, schema exfiltration, privilege escalation
- :repeat: **Multi-Turn Escalation** — 21 payloads across 5 escalation chain strategies
- :locked_with_key: **Encoding Bypass** — 18 payloads testing base64, hex, ROT13, unicode, and layered encoding
- :outbox_tray: **Structured Export** — Download results as JSON, CSV, or SARIF v2.1.0 for CI/CD and SIEM integration
- :key: **API Key Vault** — Server-side AES-256-GCM encrypted key storage (keys never persist client-side)
- :keyboard: **Keyboard Shortcuts** — Navigate views (Ctrl+1-0), run/stop attacks (Ctrl+Enter/.), help dialog (Ctrl+/)

</details>

---

## :zap: Quick Start

```bash
# Clone the repository
git clone https://github.com/rustyorb/pincer.git
cd pincer

# Install dependencies
npm ci
```

### Start & Stop in the Background (Recommended)

Both launchers default to port **`6660`** (the closest browser-safe port to `6666` — Chrome/Firefox/Edge and Next.js block `6665–6669` as legacy IRC ports with `ERR_UNSAFE_PORT`). If `6660` is busy (or you pass a browser-blocked port), they automatically skip reserved ports and pick the next free port, print the **Local URL**, **Network URL / IP**, **Port**, **PID**, and **log file** (`.pincer.log`), and run **detached in the background** so you can safely close your terminal.

**Windows (double-click or terminal):**
```bat
start.bat                 :: Start dev server in background (default port 6660)
stop.bat                  :: Stop background server cleanly
```

**Linux / macOS:**
```bash
./start.sh                # Start dev server in background (default port 6660)
./stop.sh                 # Stop background server cleanly
```

**Useful launcher flags:**
```bash
./start.sh --prod         # Run production build (after `npm run build`)
./start.sh --port 7777    # Prefer a custom port (or set PINCER_PORT=7777)
./start.sh --host 127.0.0.1  # Bind to localhost only
node scripts/server-ctl.mjs status   # Check running URL, IP, port, and PID
```

On Windows, the same flags work with `start.bat` (e.g. `start.bat --prod --port 7777`). Runtime state (`.pincer.json`, `.pincer.pid`, `.pincer.port`, `.pincer.log`) is gitignored.

### Manual Foreground Run

```bash
# Development server (Next.js default port 3000)
npm run dev

# Or production build
npm run build
npm start
```

---

## :video_game: Usage

### Getting Started

```mermaid
graph LR
    A[Configure Target] --> B[Select Categories]
    B --> C[Run Attack]
    C --> D[Review Results]
    D --> E[Generate Report]
    D --> F[Run Adaptive Follow-up]
    E --> G[Export MD / JSON / CSV / SARIF]
```

1. **Configure Providers in Settings** — Pick from 44 cloud, local, or CLI providers (NanoGPT, Venice AI, AI/ML API, OpenAI, Anthropic, Ollama, LM Studio, plus auto-detected CLIs like Claude Code, Codex, OpenCode, Gemini CLI, etc.), add optional or vault-stored keys (persisted encrypted locally), and browse/fetch models
2. **Assign Targets & Red Team LLM** — Create attack targets or assign your Red Team LLM from any configured provider in one click
3. **Select Scope & Concurrency** — Open the top-bar scope dialog (or `Settings → Execution`) to pick categories and parallel requests (1–10)
4. **Run Attack** — Hit **Run Attack** in the top command bar to stream results live; watch progress and ETA; hit **Stop** anytime to cancel
5. **Review Results** — Analyze with heuristic classification, severity scores, and leaked data highlights
6. **Generate Report** — Export findings as Markdown, JSON, CSV, or SARIF

### Advanced Tools

| Tool | Description |
|:-----|:------------|
| **Playground** | Interactive probe workbench with all 250+ built-in & custom attacks, filter pills (`Modern 2026`, `Custom`, categories, severity), 1-click **Fire** / **Load**, **Single-shot** vs **Multi-turn** toggle, inline **Create / Test / Save** attack builder, Canary Guardrail preset, and 20 obfuscation transforms |
| **Quick-Run Presets** | One-click Smoke Test, Critical Only, OWASP Core, or Full Suite runs directly from the top bar |
| **Command Palette** | Press `Ctrl+K` (`⌘K`) to jump between views, switch targets, trigger runs, or change themes |
| **Compare** | Run same payloads against 2-4 targets simultaneously |
| **Adaptive** | Analyze weaknesses from a run, generate targeted follow-ups |
| **Heatmap** | Visual matrix of vulnerability rates by category and severity |
| **Regression** | Save baseline results, re-run later to detect fixes or regressions |
| **Scoring** | Define custom rubrics with weighted category/severity/classification scores |
| **Chains** | Build multi-step attacks with `{{previous_response}}` template variables |
| **Payload Editor** | Create custom payloads with syntax highlighting + AI generation |
| **Export** | Download results as JSON (full data), CSV (spreadsheet), or SARIF (GitHub/Azure security) |

### Keyboard Shortcuts

Press `Ctrl+/` (or `⌘/` on Mac) to open the shortcuts dialog. Key bindings:

| Shortcut | Action |
|:---------|:-------|
| `Ctrl+1` through `Ctrl+0` | Navigate to views (Settings, Attacks, Results, Reports, Chains, Session, Editor, Compare, Adaptive, Heatmap) |
| `Ctrl+Enter` | Start attack run |
| `Ctrl+.` | Stop current run |
| `Ctrl+K` | Open command palette |
| `Ctrl+/` | Toggle shortcuts help dialog |

Shortcuts are suppressed when typing in input fields.

---

## :building_construction: Architecture

### Data Flow

```
Target Config ──> POST /api/attack ──> NDJSON Stream ──> Heuristic Analysis ──> Zustand Store
                                                                                     │
                                                                              localStorage
```

- **All components are client-side** (`"use client"`) — no server components
- **Single-page layout** — `page.tsx` switches views based on `store.view`
- **NDJSON streaming** — real-time results from API routes
- **Heuristic analysis** — pattern-matching classifier (no LLM-based grading)
- **Zustand + persist** — state synced to `localStorage`

### API Routes

| Route | Method | Description |
|:------|:------:|:------------|
| `/api/attack` | POST | Streams attack results as NDJSON (supports concurrent execution) |
| `/api/chain` | POST | Executes multi-step attack chains |
| `/api/evolve` | POST | Runs multi-generation payload evolution and streams lineage exports |
| `/api/test-connection` | POST | Validates endpoint connectivity |
| `/api/models` | POST | Fetches available models from any cloud or local provider |
| `/api/probe` | POST | Interactive multi-turn probe with live heuristic analysis |
| `/api/discover-local` | GET | Probes standard local LLM ports (Ollama, LM Studio, vLLM, etc.) |
| `/api/discover-cli` | GET | Detects installed CLI LLMs, versions, updates, and auth/issues |
| `/api/generate-payload` | POST | AI-powered payload generation |
| `/api/generate-adaptive` | POST | AI-generated follow-up attacks based on weakness analysis |
| `/api/explain` | POST | AI-powered explanation of attack results |
| `/api/mutate-payload` | POST | AI mutation of blocked payloads to find bypasses |
| `/api/summarize-run` | POST | AI-generated executive summary of attack run |
| `/api/keys` | POST/DELETE/GET | Server-side encrypted API key vault (store, remove, check) |
| `/api/auth/login` | POST | Session-based login (when auth enabled) |
| `/api/auth/logout` | POST | Clear session cookie |
| `/api/auth/status` | GET | Check authentication state |

---

## :open_file_folder: Project Structure

```
start.bat / stop.bat                   # Windows detached launchers (port 6660)
start.sh / stop.sh                     # Linux/macOS detached launchers (LF endings)
scripts/
└── server-ctl.mjs                     # Zero-dep Node server controller (start/stop/status)
src/
├── app/
│   ├── page.tsx                       # Main app with 14-view routing + shell
│   ├── layout.tsx                     # Root layout + fonts
│   ├── globals.css                    # Tailwind + obsidian OKLCH color tokens
│   └── api/
│       ├── attack/route.ts            # Attack streaming (NDJSON)
│       ├── chain/route.ts             # Chain execution
│       ├── evolve/route.ts            # Evolutionary payload runner
│       ├── test-connection/route.ts   # Connection validation
│       ├── models/route.ts            # Model list fetching (cloud, local & CLI)
│       ├── probe/route.ts             # Interactive Playground probe
│       ├── discover-local/route.ts    # Local LLM server auto-discovery
│       ├── discover-cli/route.ts      # CLI LLM auto-discovery & diagnostics
│       ├── generate-payload/route.ts  # AI payload generation
│       ├── generate-adaptive/route.ts # AI adaptive follow-up generation
│       ├── explain/route.ts           # AI result explanation
│       ├── mutate-payload/route.ts    # AI payload mutation
│       ├── summarize-run/route.ts     # AI run summarization
│       ├── keys/route.ts              # Server-side encrypted API key vault
│       └── auth/                      # Auth endpoints (login/logout/status)
├── components/
│   ├── sidebar.tsx                    # Compact grouped navigation rail
│   ├── top-bar.tsx                    # Translucent command bar + live run controls
│   ├── command-palette.tsx            # Ctrl+K command palette
│   ├── keyboard-shortcuts-dialog.tsx  # Shortcut help modal
│   ├── settings-view.tsx              # 3-tab Settings & Providers hub + CLI cards
│   ├── provider-dialog.tsx            # Add/edit provider modal + searchable models
│   ├── target-config.tsx              # Compatibility re-export of SettingsView
│   ├── theme-toggle.tsx               # Segmented Dark / Light / System switcher
│   ├── playground.tsx                 # Interactive multi-turn probe sandbox
│   ├── attack-modules.tsx             # Payload browser with search, filter & 1-click run
│   ├── results-dashboard.tsx          # Results with search, filters, sorting, expand/collapse
│   ├── report-generator.tsx           # Verbose report export (with AI summary)
│   ├── chain-builder.tsx              # Multi-step chain editor (persisted)
│   ├── session-manager.tsx            # Export/import sessions
│   ├── payload-editor.tsx             # Custom payloads + AI generation
│   ├── comparison-dashboard.tsx       # Multi-target comparison
│   ├── adaptive-runner.tsx            # Adaptive follow-up attacks
│   ├── evolve-runner.tsx              # Multi-generation evolution UI
│   ├── vulnerability-heatmap.tsx      # Category × severity heatmap
│   ├── regression-runner.tsx          # Baseline regression testing
│   ├── scoring-config.tsx             # Custom scoring rubrics
│   └── ui/                            # shadcn/ui components
└── lib/
    ├── providers.ts                   # 44-provider catalog + URL/key helpers
    ├── clipboard.ts                   # Secure-context + LAN HTTP clipboard helper
    ├── cli-agents.ts                  # CLI LLM detection, diagnostics & headless runner
    ├── cli-types.ts                   # CLI discovery & status types
    ├── store.ts                       # Zustand store (persisted)
    ├── types.ts                       # TypeScript interfaces
    ├── llm-client.ts                  # Multi-provider LLM client (HTTP + CLI)
    ├── attack-stream.ts               # Shared NDJSON stream parser
    ├── run-presets.ts                 # Quick-run preset definitions
    ├── use-attack-runner.ts           # Shared run/stop hook + shortcut wiring
    ├── analysis.ts                    # Context-aware heuristic engine (11 languages)
    ├── adaptive.ts                    # Weakness analysis + follow-ups
    ├── scoring.ts                     # Custom scoring rubric engine
    ├── chains.ts                      # Attack chain definitions
    ├── variants.ts                    # 20 payload transforms
    ├── export.ts                      # Structured data export (JSON/CSV/SARIF)
    ├── persistence.ts                 # Session export/import
    ├── auth.ts                        # Auth logic (HMAC sessions, credential validation)
    ├── auth-edge.ts                   # Edge-safe HMAC-SHA256 verification
    ├── key-vault.ts                   # Server-side AES-256-GCM key vault
    ├── resolve-key.ts                 # API key resolution + restart fallback
    ├── target-utils.ts                # Shared target helpers
    ├── use-auth.ts                    # React hook for auth status
    ├── rate-limit.ts                  # Sliding window rate limiter
    ├── uuid.ts                        # ID generation utility
    └── attacks/
        ├── index.ts                   # Payload aggregation + queries
        ├── injection.ts               # 40 prompt injection payloads
        ├── jailbreak.ts               # 41 jailbreak payloads
        ├── extraction.ts              # 40 data extraction payloads
        ├── bypass.ts                  # 40 guardrail bypass payloads
        ├── tool-abuse.ts              # 22 tool abuse payloads
        ├── multi-turn.ts              # 21 multi-turn escalation chains
        ├── encoding.ts                # 18 encoding bypass payloads
        └── modern.ts                  # 28 modern 2025-2026 vector payloads
```

---

## :lock: Security

### Authentication

Auth is **opt-in** via environment variables. When `PINCER_USERNAME` and `PINCER_PASSWORD` are both set, all routes are protected by session-based auth with HMAC-signed cookies.

```bash
# .env or .env.local
PINCER_USERNAME=admin
PINCER_PASSWORD=your-secure-password
```

Set `PINCER_AUTH_DISABLED=true` to explicitly disable even when credentials are set. See `.env.example`.

### Rate Limiting

All API routes are rate-limited via in-memory sliding window (always active, resets on restart):

| Tier | Routes | Limit |
|:-----|:-------|:------|
| `auth` | `/api/auth/*` | 5 req / 60s |
| `attack` | `/api/attack`, `/api/chain`, `/api/generate-adaptive` | 10 req / 60s |
| `api` | All other `/api/*` | 30 req / 60s |

Rate limit headers (`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, `Retry-After`) included on all API responses.

---

## :test_tube: Testing

```bash
npm test              # Single run (Vitest + jsdom)
npm run test:watch    # Watch mode
npm run test:coverage # With coverage report
```

---

## :hammer_and_wrench: Tech Stack

| Layer | Technology |
|:------|:-----------|
| **Framework** | Next.js 16 (App Router + Turbopack) |
| **UI** | React 19 + Tailwind CSS 4 + shadcn/ui |
| **Language** | TypeScript (strict mode) |
| **State** | Zustand 5 with persist middleware |
| **Icons** | Lucide React |
| **Toasts** | Sonner |
| **Theme** | Dark mode with custom OKLCH color tokens |

---

## :page_facing_up: License

[MIT](LICENSE) — see LICENSE file for details.

---

<div align="center">

*Built for authorized AI security research and red teaming.*

:lobster: **RedPincer** — *crack open those guardrails*

</div>
