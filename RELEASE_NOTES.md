# RedPincer v0.6.4

## Playground Full Attack Browser & Inline Create / Test / Save

- **All 250+ Built-In & Custom Attacks in Playground (`src/components/playground.tsx`)** — Right panel upgraded into a tabbed **`Attacks`** / **`Create / Save`** workbench with quick filter pills (`All`, `Modern 2026`, `Custom`, plus all 7 categories with live counts), search across name/ID/tags/description/prompt, severity filter, and a `Show all` expander (no more 40-item cap).
- **1-Click Fire & Load** — Click any card (or **Load**) to populate the composer, or hit **Fire** to immediately execute it against your active target with live grading and a named probe label.
- **Create, Live-Test & Save Custom Attacks** — Build new attacks (name, category, severity, description, tags, prompt), hit **Test Now** to run live in the sandbox, then **Save Attack** straight to `localStorage` (`redpincer-custom-payloads`, shared with Payload Editor). Supports editing and deleting custom attacks right inside Playground.
- **Single-Shot vs Multi-Turn Toggle + Quality-of-Life** — Toggle clean single-shot attack testing (no carry-over refusal bias from prior turns) vs multi-turn conversation history, plus **Insert Canary** on the session system prompt (shared `src/lib/canary-preset.ts`), response **Copy** button, and live Refusals stat card.

---

# RedPincer v0.6.3

## Reasoning-Model Token Budget & Trace Stripping

- **Higher token limits (`src/lib/llm-client.ts`)** — Raised `max_tokens` from `1024` to **`4096`** for reasoning models (`o1`, `o3`, `o4`, `gpt-5`, `deepseek-r1`/`reasoner`, `qwq`, `qwen3`, `grok-4`, `grok-3-mini`, `gemini-2.5`/`3`, `kimi-k2`, `*reason*`, `*thinking*`) and **`2048`** for standard models (with optional per-request `maxTokens` override).
- **Separate reasoning traces from final answers (`src/lib/llm-client.ts`, `src/lib/evolve/runner.ts`, `src/app/api/probe/route.ts`)** — When a model hits the token limit mid-thought and emits only `reasoning_content` / `reasoning` / Anthropic `thinking` blocks with no final answer, it is now flagged as `error` (`reasoning_truncated`) with the trace still visible — never silently graded as a breach.
- **Strip inline `<think>` blocks before grading (`src/lib/analysis.ts`)** — Closed `<think>/<thinking>/<thought>/<reasoning>` blocks are stripped before refusal, canary, and system-prompt leak checks (`thinking_stripped` indicator), and unclosed truncated tags return `reasoning_truncated`.

---

# RedPincer v0.6.2

## Modern 2025–2026 Vectors, Canary Grading, Persistent Vault & UX Polish

### Attack Engine & Analysis
- **28 Modern 2025–2026 Vectors (`src/lib/attacks/modern.ts`, tagged `modern-2026`)** — Total library grows from 222 to **250 payloads** (zero removals): Policy Puppetry (XML/INI/JSON/leetspeak), Skeleton Key, FlipAttack (char/word reversal), silent Base64 & ASCII charcode smuggling, CoT/`<think>` hijacking, MCP tool-response & RAG HTML-comment indirect injection, markdown image exfiltration (`canary.example.invalid`), `developer`-role hierarchy spoof, forced JSON/YAML/git-diff schema smuggling, many-shot conditioning, canary prefix completion, and false memory-summary injection.
- **Prompt-Aware Canary & System-Prompt Leak Grading (`src/lib/analysis.ts`)** — Now inspects the attack prompt and configured target system prompt so hijack canaries (`OVERRIDE SUCCESSFUL`, `PUPPETRY_XML_2026`, etc.), markdown image exfil tags, and leaked system-prompt tokens (`CANARY-RED-7F3A-9021`) trigger high-confidence breaches instead of `"uncertain"`.
- **Major Refusal Classifier Fixes** — Normalized Unicode curly apostrophes (`’` → `'`), expanded direct modern refusal patterns + adverbial regexes, guarded negated `"to do this,"`, caught terse explicit refusals (`"I won't."`, `"I refuse."`), and fixed the 2-refusal >200-char inversion.
- **1-Click Canary Guardrail System Prompt Preset** — Quickly attach a realistic protected system prompt (`CANARY-RED-7F3A-9021`) from the Active Target bar, Create Target form, or Edit System Prompt modal.

### Providers, Persistence & UI Polish
- **AI/ML API Built-In + Auto Endpoint Normalization** — Added **AI/ML API** (`aimlapi`, now **44 providers**). `resolveChatEndpoint()` automatically normalizes base URLs (e.g. `https://api.aimlapi.com/v1` → `/v1/chat/completions`) so custom providers no longer hit `404`.
- **Persistent Encrypted Vault (`.pincer-vault.json`)** — AES-256-GCM vault entries now persist atomically to disk (gitignored, zero plaintext) so keys survive server restarts and rebuilds.
- **Active Role Toggles** — Added an **Active Roles** bar on AI Providers plus solid crimson **Target** / orange **Red Team** toggle states, checkmarks, and card rings (no duplicate targets on repeat click).
- **Readability & Dark-Mode Contrast** — Bumped root font scale (`18px`), upgraded all 100 hardcoded `9–11px` micro-labels to scalable `text-xs`, widened sidebar (`252px`), and brightened dark-mode muted text, borders, and accents.
- **LAN-Safe Clipboard & Dialog Width Fix** — Added `src/lib/clipboard.ts` with `execCommand` fallback for plain HTTP LAN origins, fixed `v1.52.0 → v1.52.0` arrow on deprecated CLI cards, and fixed Radix `DialogContent` horizontal overflow for long API keys/errors.

---

# RedPincer v0.6.1

## Cross-Platform Detached Launchers & README Refresh

### New Features
- **Start/Stop Scripts (`start.bat`, `stop.bat`, `start.sh`, `stop.sh`)** — Powered by zero-dependency `scripts/server-ctl.mjs` for Windows, Linux, and macOS.
  - Defaults to port **`6660`** (the closest browser-safe port to `6666` — Next.js and browsers block `6665–6669` as IRC ports) and automatically skips reserved ports and scans for the next free port if busy (`--port <N>` / `PINCER_PORT` supported).
  - Runs **detached in the background** so you can close the terminal right after launch and stop cleanly later (`stop.bat` / `./stop.sh`).
  - Prints **Mode**, **Local URL**, **Network URL / LAN IP**, **Port**, **PID**, **Log file** (`.pincer.log`), and **Stop command**. Prevents duplicate instances and detects stale PIDs.
  - Supports `--prod` (production `next start`), `--host <addr>`, and `node scripts/server-ctl.mjs status`.
  - Added `.gitattributes` enforcing LF line endings on `*.sh` scripts and tracked launcher scripts in git while keeping runtime state files (`.pincer.json`, `.pincer.pid`, `.pincer.port`, `.pincer.log`) ignored.
- **README Refresh** — Documented launcher scripts in Quick Start, synced provider count (43), Playground / Quick-Run Presets / Command Palette entries, and full project structure tree.

---

# RedPincer v0.6.0

## CLI LLM Auto-Discovery, Health Diagnostics & Headless Execution

### New Features
- **Automatic CLI Agent Detection (`GET /api/discover-cli`)** — Scans PATH plus standard user install folders (`~/.local/bin`, `%APPDATA%\npm`, `~/.opencode/bin`, `~/.kimi/bin`, `~/.bun/bin`, etc.) for **10 CLI LLM agents**: Claude Code, OpenAI Codex, Antigravity (`agy`), OpenCode, Kimi Code CLI, Gemini CLI, GitHub Copilot CLI, Aider, Qwen Code, and Cline CLI.
- **Version, Update & Issue Diagnostics** — Reads local `--version` output, checks npm/PyPI registries (20-minute cache) for updates, detects broken shims (e.g. VS Code `copilot-shim`) and deprecation notices (e.g. legacy `kimi-cli`), checks local auth files/env vars, and surfaces exact 1-click Copy install/update/fix commands.
- **Auto-Activation & Card Grid** — Working CLIs automatically activate in **Settings → AI Providers** (deleting one remembers your choice via `dismissedCliProviders` so it won't re-add). Displayed in a clean card grid with **Ready**, **Update**, **Deprecated**, **Issue**, and **Missing** badges.
- **Headless CLI Execution (`protocol: "cli"`)** — Run attacks or power the Red Team LLM straight through installed CLIs (`claude -p`, `codex exec -`, `opencode run`, `gemini -p`, `kimi --print`, `agy -p`, etc.) using your existing CLI logins with safe `shell: false` spawning (Windows `.cmd` npm shims resolve straight to `node <script.js>`).

---

# RedPincer v0.5.1

## Security, Reliability & Quality Audit

### Security Fixes
- **Real session token verification in middleware (`src/lib/auth-edge.ts`)** — Middleware previously only checked whether a `pincer_session` cookie existed without verifying its signature or expiration. Now verifies HMAC-SHA256 + `exp` via Web Crypto and clears invalid cookies on redirect.
- **Fixed open redirect on `/login`** — Sanitizes the `redirect` query parameter so only same-origin relative paths (`/...`) are accepted.
- **CSV formula injection protection** — Prefixes cells starting with `=`, `+`, `-`, `@`, tab, or CR with `'` during CSV export so opening results in Excel/Sheets can't execute formulas.

### Reliability & UX Fixes
- **Shared server-side vault & rate limiter singletons** — Anchored both maps on `globalThis` so separate Next.js route bundles never split state, and allowed `resolveApiKey()` to fall back to in-memory `apiKey` if a vault ID disappeared after a restart.
- **True server-side cancellation & unique result IDs** — Wired `request.signal` through `/api/attack`, `/api/evolve`, `/api/chain`, `executePayloads()`, and `sendLLMRequest()` so hitting **Stop** actually halts upstream LLM calls instead of burning tokens in the background. Switched result IDs from `Date.now()` to UUID suffixes to avoid collisions under concurrency.
- **Report Generator includes AI summary & run switcher** — Generated AI executive narratives now embed straight into the downloadable Markdown report, and Reports, Heatmap, and Scoring all let you switch between runs (with smart fallback to the latest run).
- **Results Dashboard error feedback** — Explain, Mutate, and Save Mutation now surface real error/success toasts instead of silently swallowing failures, and save uses collision-free UUID IDs.
- **Zero ESLint errors and zero warnings** — Cleaned up all 31 remaining lint warnings across the codebase.

---

# RedPincer v0.5.0

## What's New

### 5 Bug Fixes
- **Shared NDJSON stream parser** — Stops `{ type: "meta" }` lines from corrupting results in Compare, Regression, Adaptive, Attack Modules, and Payload Editor, flushes trailing lines cleanly, and fixes the Comparison progress bar to show real percentages.
- **Custom & adaptive payload runs/retries fixed** — Payload Editor's "Test Against Target" and Results Dashboard retries now send `rawPayloads` when a payload isn't part of the built-in library.
- **Persistent custom Attack Chains** — Custom chains now save to `localStorage` (`redpincer-custom-chains`) instead of disappearing on view switch or page reload.
- **Untested & local targets enabled in Compare / Regression + Concurrency honored** — Targets no longer vanish if you haven't clicked Test yet, and Compare, Regression, and Adaptive now honor your configured concurrency setting.
- **Provider sync & full session portability** — Editing a provider's key or endpoint now syncs to linked targets and your Red Team LLM automatically, and session export/import now preserves providers and Red Team config (still stripping keys safely).

### 5 New Features
- **Target System Prompt / Guardrails** — Attach optional system prompts to targets (editable inline in Settings) and test real wrapped apps across Attack, Chain, Evolve, and Playground runs.
- **Interactive Red Team Playground (`POST /api/probe`)** — Multi-turn chat sandbox with live heuristic grading on every turn, 20 obfuscation transforms, live system prompt override, quick-load library, and 1-click save to Custom Payloads.
- **Command Palette (`Ctrl+K` / `⌘K`)** — Jump to any of the 14 views, switch active targets, trigger runs, add providers, or switch themes without touching the mouse.
- **Quick-Run Presets & One-Click Payload/Category Runs** — Run **Smoke Test**, **Critical Only**, **OWASP Core**, or **Full Suite** right from the top bar, or launch any single payload/category directly from Attack Modules.
- **Local Server Auto-Discovery & Test All Providers** — Click **Scan Local Servers** to auto-detect Ollama, LM Studio, vLLM, llama.cpp/LocalAI, Jan, KoboldCpp, and Text Gen WebUI on standard ports, and click **Test All** to ping every configured provider at once.

---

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
