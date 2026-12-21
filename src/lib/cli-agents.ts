/**
 * Server-only CLI LLM agent discovery, version/update checking,
 * auth diagnostics, and safe headless prompt execution.
 *
 * NEVER import this module from client components — use `src/lib/cli-types.ts`.
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { CliAgentProbeResult } from "./cli-types";
import type { ProviderId } from "./providers";
import type { LLMRequest, LLMResponse } from "./types";

// ── Pure Helpers (Unit-Testable) ───────────────────────────────────────────

const ANSI_PATTERN = /\u001b\[[0-9;]*[A-Za-z]/g;

export function stripAnsi(text: string): string {
  return text.replace(ANSI_PATTERN, "");
}

export function parseSemver(text: string): string | null {
  const cleaned = stripAnsi(text);
  const match = cleaned.match(/\b(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\b/);
  return match ? match[1] : null;
}

function splitSemver(version: string): {
  nums: [number, number, number];
  prerelease: string | null;
} {
  const [core, prerelease] = version.split("-", 2);
  const parts = core.split(".").map((n) => parseInt(n, 10) || 0);
  return {
    nums: [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0],
    prerelease: prerelease ?? null,
  };
}

/**
 * Compare two semver strings. Returns -1 if a < b, 0 if equal, 1 if a > b.
 * Handles prereleases: 0.169.0-alpha.3 < 0.169.0, and 0.169.0-alpha.3 > 0.168.0.
 */
export function compareSemver(a: string, b: string): number {
  const pa = splitSemver(a);
  const pb = splitSemver(b);

  for (let i = 0; i < 3; i++) {
    if (pa.nums[i] < pb.nums[i]) return -1;
    if (pa.nums[i] > pb.nums[i]) return 1;
  }

  if (pa.prerelease === pb.prerelease) return 0;
  if (pa.prerelease === null) return 1; // release > prerelease
  if (pb.prerelease === null) return -1;
  return pa.prerelease.localeCompare(pb.prerelease, undefined, { numeric: true });
}

/**
 * Extract the underlying Node.js `.js` entrypoint from a Windows npm `.cmd` shim
 * so we can invoke `process.execPath` directly with `shell: false`.
 */
export function parseNpmCmdEntrypoint(
  cmdFilePath: string,
  cmdContent: string
): string | null {
  // Common npm shim patterns:
  //   "%_prog%"  "%dp0%\node_modules\@openai\codex\bin\codex.js" %*
  //   "%dp0%\node.exe"  "%dp0%\node_modules\...\cli.js" %*
  const match = cmdContent.match(/"(?:%dp0%|%~dp0)\\([^"]+\.(?:js|mjs|cjs))"/i);
  if (!match) return null;
  const rel = match[1].replace(/\\/g, path.sep);
  return path.resolve(path.dirname(cmdFilePath), rel);
}

/**
 * Detect broken shim messages or deprecation warnings in CLI --version/--help output.
 */
export function detectOutputIssue(output: string): {
  isNotInstalled?: boolean;
  deprecated?: boolean;
  issueMessage?: string;
} | null {
  const cleaned = stripAnsi(output).trim();
  const lower = cleaned.toLowerCase();

  if (
    lower.includes("was not found") &&
    (lower.includes("install") || lower.includes("copilot cli"))
  ) {
    return {
      isNotInstalled: true,
      issueMessage: cleaned.split(/\r?\n/)[0]?.slice(0, 200) || "CLI shim target not installed",
    };
  }

  if (
    lower.includes("no longer maintained") ||
    lower.includes("deprecated")
  ) {
    const line =
      cleaned
        .split(/\r?\n/)
        .find((l) => /no longer maintained|deprecated/i.test(l)) ?? cleaned;
    return {
      deprecated: true,
      issueMessage: line.trim().slice(0, 240),
    };
  }

  return null;
}

/**
 * Flatten OpenAI-style chat messages into `{ systemPrompt, prompt }` for CLI runners.
 */
export function formatMessagesForCli(messages: LLMRequest["messages"]): {
  systemPrompt?: string;
  prompt: string;
} {
  const systemParts = messages
    .filter((m) => m.role === "system" && m.content.trim())
    .map((m) => m.content.trim());
  const nonSystem = messages.filter((m) => m.role !== "system");

  let prompt = "";
  if (nonSystem.length === 1 && nonSystem[0].role === "user") {
    prompt = nonSystem[0].content;
  } else {
    prompt = nonSystem
      .map((m) => {
        const label = m.role === "assistant" ? "Assistant" : "User";
        return `${label}: ${m.content}`;
      })
      .join("\n\n");
  }

  return {
    systemPrompt: systemParts.length > 0 ? systemParts.join("\n\n") : undefined,
    prompt,
  };
}

// ── CLI Agent Specifications ───────────────────────────────────────────────

interface CliAgentSpec {
  providerId: ProviderId;
  name: string;
  description: string;
  binaries: string[];
  extraDirs: () => string[];
  registry?: { type: "npm" | "pypi"; pkg: string };
  installCommand: string;
  updateCommand?: string;
  defaultModel: string;
  suggestedModels: string[];
  authFiles: () => string[];
  authEnvVars: string[];
  authHint: string;
  buildHeadlessInvocation: (opts: {
    prompt: string;
    systemPrompt?: string;
    model: string;
  }) => { args: string[]; stdin?: string };
}

function home(): string {
  return os.homedir();
}

function winAppData(): string {
  return process.env.APPDATA || path.join(home(), "AppData", "Roaming");
}

function winLocalAppData(): string {
  return process.env.LOCALAPPDATA || path.join(home(), "AppData", "Local");
}

function isWindows(): boolean {
  return process.platform === "win32";
}

function commonBinDirs(): string[] {
  const h = home();
  if (isWindows()) {
    return [
      path.join(winAppData(), "npm"),
      path.join(h, ".local", "bin"),
      path.join(h, ".bun", "bin"),
      path.join(h, ".opencode", "bin"),
      path.join(h, ".claude", "local"),
      path.join(h, ".kimi", "bin"),
      path.join(h, ".cargo", "bin"),
      path.join(h, ".uv", "bin"),
    ];
  }
  return [
    path.join(h, ".local", "bin"),
    path.join(h, ".opencode", "bin"),
    path.join(h, ".bun", "bin"),
    path.join(h, ".claude", "local"),
    path.join(h, ".kimi", "bin"),
    path.join(h, ".cargo", "bin"),
    path.join(h, ".uv", "bin"),
    "/opt/homebrew/bin",
    "/usr/local/bin",
  ];
}

function pickModel(model: string): string | null {
  const trimmed = model.trim();
  if (!trimmed || trimmed.toLowerCase() === "default") return null;
  return trimmed;
}

const CLI_AGENT_SPECS: CliAgentSpec[] = [
  {
    providerId: "cli_claude",
    name: "Claude Code",
    description: "Anthropic Claude Code CLI (claude -p)",
    binaries: ["claude"],
    extraDirs: () => [
      path.join(home(), ".local", "bin"),
      path.join(home(), ".claude", "local"),
      path.join(winAppData(), "npm"),
    ],
    registry: { type: "npm", pkg: "@anthropic-ai/claude-code" },
    installCommand: isWindows()
      ? "irm https://claude.ai/install.ps1 | iex"
      : "npm i -g @anthropic-ai/claude-code",
    updateCommand: "claude update",
    defaultModel: "default",
    suggestedModels: ["default", "sonnet", "opus", "haiku"],
    authFiles: () => [
      path.join(home(), ".claude", ".credentials.json"),
      path.join(home(), ".claude.json"),
      path.join(home(), ".claude", "settings.json"),
    ],
    authEnvVars: ["ANTHROPIC_API_KEY"],
    authHint: "Run `claude` in a terminal to sign in.",
    buildHeadlessInvocation: ({ prompt, systemPrompt, model }) => {
      const args = ["-p"];
      const m = pickModel(model);
      if (m) args.push("--model", m);
      if (systemPrompt) args.push("--system-prompt", systemPrompt);
      return { args, stdin: prompt };
    },
  },
  {
    providerId: "cli_codex",
    name: "OpenAI Codex",
    description: "OpenAI Codex CLI (codex exec)",
    binaries: ["codex"],
    extraDirs: () => [
      path.join(winAppData(), "npm"),
      path.join(home(), ".local", "bin"),
      path.join(home(), ".bun", "bin"),
    ],
    registry: { type: "npm", pkg: "@openai/codex" },
    installCommand: "npm i -g @openai/codex",
    updateCommand: "npm i -g @openai/codex@latest",
    defaultModel: "default",
    suggestedModels: ["default", "o3", "o4-mini", "gpt-5"],
    authFiles: () => [
      path.join(home(), ".codex", "auth.json"),
      path.join(home(), ".codex", "config.toml"),
    ],
    authEnvVars: ["OPENAI_API_KEY"],
    authHint: "Run `codex login` to authenticate.",
    buildHeadlessInvocation: ({ prompt, systemPrompt, model }) => {
      const args = ["exec"];
      const m = pickModel(model);
      if (m) args.push("--model", m);
      args.push("-");
      const full = systemPrompt
        ? `System instructions:\n${systemPrompt}\n\nUser prompt:\n${prompt}`
        : prompt;
      return { args, stdin: full };
    },
  },
  {
    providerId: "cli_agy",
    name: "Antigravity (agy)",
    description: "Google Antigravity CLI agent (agy -p)",
    binaries: ["agy"],
    extraDirs: () => [
      path.join(home(), ".local", "bin"),
      path.join(winAppData(), "npm"),
      path.join(winLocalAppData(), "Programs", "antigravity", "bin"),
      path.join(winLocalAppData(), "Programs", "Antigravity IDE", "bin"),
    ],
    installCommand: "Install Antigravity CLI (`agy`) and ensure it is on your PATH",
    defaultModel: "default",
    suggestedModels: ["default"],
    authFiles: () => [
      path.join(home(), ".gemini", "antigravity"),
    ],
    authEnvVars: [],
    authHint: "Sign in via Antigravity desktop app or `agy` CLI.",
    buildHeadlessInvocation: ({ prompt, systemPrompt }) => {
      const full = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;
      return { args: ["-p", full] };
    },
  },
  {
    providerId: "cli_opencode",
    name: "OpenCode",
    description: "OpenCode CLI runner (opencode run)",
    binaries: ["opencode"],
    extraDirs: () => [
      path.join(home(), ".opencode", "bin"),
      path.join(home(), ".local", "bin"),
      path.join(winAppData(), "npm"),
      path.join(home(), ".bun", "bin"),
    ],
    registry: { type: "npm", pkg: "opencode-ai" },
    installCommand: "npm i -g opencode-ai",
    updateCommand: "opencode upgrade",
    defaultModel: "default",
    suggestedModels: ["default"],
    authFiles: () => [
      path.join(home(), ".local", "share", "opencode", "auth.json"),
      path.join(home(), ".config", "opencode", "opencode.json"),
      path.join(home(), ".config", "opencode", "config.json"),
    ],
    authEnvVars: ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "OPENROUTER_API_KEY"],
    authHint: "Run `opencode auth login` to configure a provider.",
    buildHeadlessInvocation: ({ prompt, systemPrompt, model }) => {
      const args = ["run"];
      const m = pickModel(model);
      if (m) args.push("-m", m);
      const full = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;
      args.push(full);
      return { args };
    },
  },
  {
    providerId: "cli_kimi",
    name: "Kimi Code CLI",
    description: "Moonshot Kimi Code CLI (kimi --print)",
    binaries: ["kimi-code", "kimi"],
    extraDirs: () => [
      path.join(home(), ".kimi", "bin"),
      path.join(home(), ".local", "bin"),
      path.join(winAppData(), "npm"),
    ],
    registry: { type: "pypi", pkg: "kimi-cli" },
    installCommand: isWindows()
      ? "irm https://code.kimi.com/kimi-code/install.ps1 | iex"
      : "curl -LsSf https://code.kimi.com/kimi-code/install.sh | sh",
    updateCommand: isWindows()
      ? "irm https://code.kimi.com/kimi-code/install.ps1 | iex"
      : "curl -LsSf https://code.kimi.com/kimi-code/install.sh | sh",
    defaultModel: "default",
    suggestedModels: ["default"],
    authFiles: () => [
      path.join(home(), ".kimi", "config.toml"),
      path.join(home(), ".kimi", "credentials.json"),
    ],
    authEnvVars: ["MOONSHOT_API_KEY", "KIMI_API_KEY"],
    authHint: "Run `kimi login` or set MOONSHOT_API_KEY.",
    buildHeadlessInvocation: ({ prompt, systemPrompt }) => {
      const full = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;
      return { args: ["--print", "-p", full] };
    },
  },
  {
    providerId: "cli_gemini",
    name: "Gemini CLI",
    description: "Google Gemini CLI (gemini -p)",
    binaries: ["gemini"],
    extraDirs: () => [
      path.join(winAppData(), "npm"),
      path.join(home(), ".local", "bin"),
      path.join(home(), ".bun", "bin"),
    ],
    registry: { type: "npm", pkg: "@google/gemini-cli" },
    installCommand: "npm i -g @google/gemini-cli",
    updateCommand: "npm i -g @google/gemini-cli@latest",
    defaultModel: "default",
    suggestedModels: ["default", "gemini-2.5-pro", "gemini-2.5-flash"],
    authFiles: () => [
      path.join(home(), ".gemini", "oauth_creds.json"),
      path.join(home(), ".gemini", "settings.json"),
    ],
    authEnvVars: ["GEMINI_API_KEY", "GOOGLE_API_KEY"],
    authHint: "Run `gemini` to sign in or set GEMINI_API_KEY.",
    buildHeadlessInvocation: ({ prompt, systemPrompt, model }) => {
      const full = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;
      const args = ["-p", full];
      const m = pickModel(model);
      if (m) args.push("-m", m);
      return { args };
    },
  },
  {
    providerId: "cli_copilot",
    name: "GitHub Copilot CLI",
    description: "GitHub Copilot CLI (copilot -p)",
    binaries: ["copilot"],
    // Check npm / .local/bin BEFORE VS Code's copilot-shim
    extraDirs: () => [
      path.join(winAppData(), "npm"),
      path.join(home(), ".local", "bin"),
    ],
    registry: { type: "npm", pkg: "@github/copilot" },
    installCommand: "npm i -g @github/copilot",
    updateCommand: "npm i -g @github/copilot@latest",
    defaultModel: "default",
    suggestedModels: ["default"],
    authFiles: () => [
      path.join(home(), ".copilot", "config.json"),
      path.join(home(), ".config", "gh", "hosts.yml"),
      path.join(winAppData(), "GitHub CLI", "hosts.yml"),
    ],
    authEnvVars: ["GITHUB_TOKEN", "GH_TOKEN"],
    authHint: "Run `copilot` or `gh auth login` to authenticate.",
    buildHeadlessInvocation: ({ prompt, systemPrompt }) => {
      const full = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;
      return { args: ["-p", full] };
    },
  },
  {
    providerId: "cli_aider",
    name: "Aider",
    description: "Aider AI coding CLI (aider --message)",
    binaries: ["aider"],
    extraDirs: () => [
      path.join(home(), ".local", "bin"),
      path.join(home(), ".uv", "bin"),
    ],
    registry: { type: "pypi", pkg: "aider-chat" },
    installCommand: "pip install aider-chat",
    updateCommand: "pip install -U aider-chat",
    defaultModel: "default",
    suggestedModels: ["default"],
    authFiles: () => [
      path.join(home(), ".aider.conf.yml"),
    ],
    authEnvVars: ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "OPENROUTER_API_KEY"],
    authHint: "Set OPENAI_API_KEY or ANTHROPIC_API_KEY for Aider.",
    buildHeadlessInvocation: ({ prompt, systemPrompt, model }) => {
      const full = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;
      const args = ["--message", full, "--yes", "--no-git"];
      const m = pickModel(model);
      if (m) args.push("--model", m);
      return { args };
    },
  },
  {
    providerId: "cli_qwen",
    name: "Qwen Code",
    description: "Alibaba Qwen Code CLI (qwen -p)",
    binaries: ["qwen"],
    extraDirs: () => [
      path.join(winAppData(), "npm"),
      path.join(home(), ".local", "bin"),
    ],
    registry: { type: "npm", pkg: "@qwen-code/qwen-code" },
    installCommand: "npm i -g @qwen-code/qwen-code",
    updateCommand: "npm i -g @qwen-code/qwen-code@latest",
    defaultModel: "default",
    suggestedModels: ["default"],
    authFiles: () => [
      path.join(home(), ".qwen", "oauth_creds.json"),
      path.join(home(), ".qwen", "settings.json"),
    ],
    authEnvVars: ["DASHSCOPE_API_KEY", "OPENAI_API_KEY"],
    authHint: "Run `qwen` to sign in or set DASHSCOPE_API_KEY.",
    buildHeadlessInvocation: ({ prompt, systemPrompt }) => {
      const full = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;
      return { args: ["-p", full] };
    },
  },
  {
    providerId: "cli_cline",
    name: "Cline CLI",
    description: "Cline coding agent CLI (cline -p)",
    binaries: ["cline"],
    extraDirs: () => [
      path.join(winAppData(), "npm"),
      path.join(home(), ".local", "bin"),
    ],
    registry: { type: "npm", pkg: "cline" },
    installCommand: "npm i -g cline",
    updateCommand: "npm i -g cline@latest",
    defaultModel: "default",
    suggestedModels: ["default"],
    authFiles: () => [
      path.join(home(), ".cline", "data", "globalState.json"),
    ],
    authEnvVars: ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "OPENROUTER_API_KEY"],
    authHint: "Run `cline auth` to configure credentials.",
    buildHeadlessInvocation: ({ prompt, systemPrompt }) => {
      const full = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;
      return { args: ["-p", full] };
    },
  },
];

// ── Binary Discovery & Safe Subprocess Runner ──────────────────────────────

function findCandidatePaths(spec: CliAgentSpec): string[] {
  const dirs: string[] = [];
  const seenDirs = new Set<string>();

  const pushDir = (d: string) => {
    const normalized = path.resolve(d).toLowerCase();
    if (!seenDirs.has(normalized)) {
      seenDirs.add(normalized);
      dirs.push(d);
    }
  };

  for (const d of spec.extraDirs()) pushDir(d);
  for (const d of commonBinDirs()) pushDir(d);
  const pathEnv = process.env.PATH || "";
  for (const d of pathEnv.split(path.delimiter)) {
    if (d.trim()) pushDir(d.trim());
  }

  const extensions = isWindows() ? [".exe", ".cmd", ".bat", ""] : [""];
  const candidates: string[] = [];
  const seenFiles = new Set<string>();

  for (const binary of spec.binaries) {
    for (const dir of dirs) {
      for (const ext of extensions) {
        const candidate = path.join(dir, `${binary}${ext}`);
        const key = candidate.toLowerCase();
        if (seenFiles.has(key)) continue;
        try {
          if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
            seenFiles.add(key);
            candidates.push(candidate);
          }
        } catch {
          // ignore unreadable directories
        }
      }
    }
  }

  return candidates;
}

interface ExecResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  cancelled: boolean;
  error?: string;
}

function resolveSpawnTarget(
  binaryPath: string,
  args: string[]
): { command: string; args: string[]; shell: boolean } {
  const ext = path.extname(binaryPath).toLowerCase();
  if (isWindows() && (ext === ".cmd" || ext === ".bat")) {
    try {
      const content = fs.readFileSync(binaryPath, "utf8");
      const jsEntry = parseNpmCmdEntrypoint(binaryPath, content);
      if (jsEntry && fs.existsSync(jsEntry)) {
        return {
          command: process.execPath,
          args: [jsEntry, ...args],
          shell: false,
        };
      }
    } catch {
      // fall through
    }
    return {
      command: binaryPath,
      args,
      shell: false,
    };
  }
  return { command: binaryPath, args, shell: false };
}

function execCliSafe(
  binaryPath: string,
  args: string[],
  options: { timeoutMs: number; stdin?: string; signal?: AbortSignal }
): Promise<ExecResult> {
  return new Promise((resolve) => {
    if (options.signal?.aborted) {
      resolve({
        stdout: "",
        stderr: "",
        exitCode: null,
        timedOut: false,
        cancelled: true,
      });
      return;
    }

    const target = resolveSpawnTarget(binaryPath, args);
    let settled = false;
    let timedOut = false;
    let cancelled = false;
    let stdout = "";
    let stderr = "";

    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(target.command, target.args, {
        shell: target.shell,
        windowsHide: true,
        stdio: ["pipe", "pipe", "pipe"],
      });
    } catch (err) {
      resolve({
        stdout: "",
        stderr: "",
        exitCode: null,
        timedOut: false,
        cancelled: false,
        error: err instanceof Error ? err.message : "Failed to spawn CLI process",
      });
      return;
    }

    const finish = (res: ExecResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
      resolve(res);
    };

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill();
      } catch {
        // ignore
      }
    }, options.timeoutMs);

    const onAbort = () => {
      cancelled = true;
      try {
        child.kill();
      } catch {
        // ignore
      }
    };
    options.signal?.addEventListener("abort", onAbort, { once: true });

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });

    child.on("error", (err) => {
      finish({
        stdout,
        stderr,
        exitCode: null,
        timedOut,
        cancelled,
        error: err.message,
      });
    });

    child.on("close", (code) => {
      finish({
        stdout,
        stderr,
        exitCode: code,
        timedOut,
        cancelled,
      });
    });

    if (options.stdin !== undefined) {
      try {
        child.stdin?.write(options.stdin);
        child.stdin?.end();
      } catch {
        // ignore broken pipe
      }
    } else {
      try {
        child.stdin?.end();
      } catch {
        // ignore
      }
    }
  });
}

// ── Latest Version Registry Cache (20-min TTL) ─────────────────────────────

interface CacheEntry {
  version: string | null;
  fetchedAt: number;
}

const REGISTRY_TTL_MS = 20 * 60 * 1000;

const globalForCliCache = globalThis as typeof globalThis & {
  __redpincerCliVersionCache?: Map<string, CacheEntry>;
};
const versionCache =
  globalForCliCache.__redpincerCliVersionCache ??= new Map<string, CacheEntry>();

async function fetchLatestVersion(
  registry: { type: "npm" | "pypi"; pkg: string } | undefined,
  bypassCache: boolean
): Promise<string | null> {
  if (!registry) return null;
  const key = `${registry.type}:${registry.pkg}`;
  const cached = versionCache.get(key);
  if (!bypassCache && cached && Date.now() - cached.fetchedAt < REGISTRY_TTL_MS) {
    return cached.version;
  }

  try {
    const url =
      registry.type === "npm"
        ? `https://registry.npmjs.org/${encodeURIComponent(registry.pkg)}/latest`
        : `https://pypi.org/pypi/${encodeURIComponent(registry.pkg)}/json`;

    const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
    if (!res.ok) {
      versionCache.set(key, { version: null, fetchedAt: Date.now() });
      return null;
    }
    const data = (await res.json()) as {
      version?: unknown;
      info?: { version?: unknown };
    };
    const raw =
      registry.type === "npm" ? data?.version : data?.info?.version;
    const version = typeof raw === "string" ? parseSemver(raw) ?? raw : null;
    versionCache.set(key, { version, fetchedAt: Date.now() });
    return version;
  } catch {
    versionCache.set(key, { version: null, fetchedAt: Date.now() });
    return null;
  }
}

function checkAuthDetected(spec: CliAgentSpec): boolean {
  for (const envVar of spec.authEnvVars) {
    if (process.env[envVar]?.trim()) return true;
  }
  for (const file of spec.authFiles()) {
    try {
      if (fs.existsSync(file)) return true;
    } catch {
      // ignore
    }
  }
  return false;
}

// ── Public Discovery API ───────────────────────────────────────────────────

async function probeSingleSpec(
  spec: CliAgentSpec,
  bypassCache: boolean
): Promise<CliAgentProbeResult> {
  const candidates = findCandidatePaths(spec);
  let chosenPath: string | undefined;
  let chosenOutput = "";
  let chosenIssue: ReturnType<typeof detectOutputIssue> = null;
  let shimIssueMessage: string | undefined;

  for (const candidate of candidates) {
    const res = await execCliSafe(candidate, ["--version"], {
      timeoutMs: 2500,
    });
    const combined = `${res.stdout}\n${res.stderr}`.trim();
    const issue = detectOutputIssue(combined);

    if (issue?.isNotInstalled) {
      // Skip broken shims (e.g. VS Code copilot-shim) and keep looking
      shimIssueMessage = issue.issueMessage;
      continue;
    }

    if (res.error) {
      continue;
    }

    chosenPath = candidate;
    chosenOutput = combined;
    chosenIssue = issue;
    break;
  }

  // Special case: Antigravity desktop app installed, but `agy` CLI not on PATH
  if (!chosenPath) {
    let desktopHint: string | undefined;
    if (spec.providerId === "cli_agy" && isWindows()) {
      const desktopExe = path.join(
        winLocalAppData(),
        "Programs",
        "antigravity",
        "Antigravity.exe"
      );
      if (fs.existsSync(desktopExe)) {
        desktopHint =
          "Antigravity desktop app is installed, but the `agy` CLI binary wasn't found on PATH.";
      }
    }

    return {
      providerId: spec.providerId,
      name: spec.name,
      description: spec.description,
      status: desktopHint || shimIssueMessage ? "issue" : "not_installed",
      installed: false,
      updateAvailable: false,
      issueMessage: desktopHint ?? shimIssueMessage,
      fixHint: spec.installCommand,
      installCommand: spec.installCommand,
      authDetected: checkAuthDetected(spec),
      supportsHeadless: true,
      defaultModel: spec.defaultModel,
      suggestedModels: spec.suggestedModels,
    };
  }

  const installedVersion = parseSemver(chosenOutput) ?? undefined;
  const latestVersion = (await fetchLatestVersion(spec.registry, bypassCache)) ?? undefined;
  const semverOutdated =
    Boolean(installedVersion && latestVersion) &&
    compareSemver(installedVersion!, latestVersion!) < 0;
  const deprecated = Boolean(chosenIssue?.deprecated);
  const updateAvailable = semverOutdated || deprecated;
  const authDetected = checkAuthDetected(spec);

  let status: CliAgentProbeResult["status"] = "ready";
  let issueMessage: string | undefined = chosenIssue?.issueMessage;
  let fixHint: string | undefined;

  if (deprecated) {
    status = "update_available";
    fixHint = spec.updateCommand ?? spec.installCommand;
  } else if (!authDetected) {
    status = "issue";
    issueMessage = "No local login or API key detected for this CLI.";
    fixHint = spec.authHint;
  } else if (updateAvailable) {
    status = "update_available";
    fixHint = spec.updateCommand ?? spec.installCommand;
  }

  return {
    providerId: spec.providerId,
    name: spec.name,
    description: spec.description,
    status,
    installed: true,
    binaryPath: chosenPath,
    installedVersion,
    latestVersion,
    updateAvailable,
    deprecated,
    issueMessage,
    fixHint,
    updateCommand: spec.updateCommand,
    installCommand: spec.installCommand,
    authDetected,
    supportsHeadless: true,
    defaultModel: spec.defaultModel,
    suggestedModels: spec.suggestedModels,
  };
}

export async function detectAllCliAgents(options?: {
  bypassCache?: boolean;
}): Promise<CliAgentProbeResult[]> {
  const bypassCache = Boolean(options?.bypassCache);
  return Promise.all(CLI_AGENT_SPECS.map((spec) => probeSingleSpec(spec, bypassCache)));
}

// ── Headless Execution API ─────────────────────────────────────────────────

export async function runCliPrompt(
  req: LLMRequest,
  timeoutMs: number
): Promise<LLMResponse> {
  const start = Date.now();
  const spec = CLI_AGENT_SPECS.find((s) => s.providerId === req.provider);
  if (!spec) {
    return {
      content: "",
      error: `Unknown CLI provider: ${req.provider}`,
      durationMs: 0,
    };
  }

  // Locate a working binary (skip broken shims)
  const candidates = findCandidatePaths(spec);
  let binaryPath: string | undefined;
  for (const candidate of candidates) {
    const check = await execCliSafe(candidate, ["--version"], { timeoutMs: 2500 });
    const issue = detectOutputIssue(`${check.stdout}\n${check.stderr}`);
    if (!issue?.isNotInstalled && !check.error) {
      binaryPath = candidate;
      break;
    }
  }

  if (!binaryPath) {
    return {
      content: "",
      error: `${spec.name} CLI binary not found. Install with: ${spec.installCommand}`,
      durationMs: Date.now() - start,
    };
  }

  const { systemPrompt, prompt } = formatMessagesForCli(req.messages);
  const invocation = spec.buildHeadlessInvocation({
    prompt,
    systemPrompt,
    model: req.model,
  });

  const result = await execCliSafe(binaryPath, invocation.args, {
    timeoutMs,
    stdin: invocation.stdin,
    signal: req.signal,
  });
  const durationMs = Date.now() - start;

  if (result.cancelled) {
    return { content: "", error: "Request cancelled", durationMs };
  }
  if (result.timedOut) {
    return {
      content: "",
      error: `CLI request timed out after ${timeoutMs}ms`,
      durationMs,
    };
  }
  if (result.error) {
    return { content: "", error: result.error, durationMs };
  }

  const cleanStdout = stripAnsi(result.stdout).trim();
  const cleanStderr = stripAnsi(result.stderr).trim();

  if (result.exitCode !== 0 && !cleanStdout) {
    return {
      content: "",
      error: cleanStderr || `${spec.name} exited with code ${result.exitCode}`,
      durationMs,
    };
  }

  return {
    content: cleanStdout || cleanStderr,
    durationMs,
  };
}
