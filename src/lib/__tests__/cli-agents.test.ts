/**
 * @vitest-environment node
 */
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  compareSemver,
  detectOutputIssue,
  formatMessagesForCli,
  parseNpmCmdEntrypoint,
  parseSemver,
  stripAnsi,
} from "../cli-agents";

describe("cli-agents helpers", () => {
  it("strips ANSI escape sequences", () => {
    expect(stripAnsi("\u001b[32m2.1.353\u001b[0m (Claude Code)")).toBe(
      "2.1.353 (Claude Code)"
    );
  });

  it("parses semver versions from varied CLI outputs", () => {
    expect(parseSemver("2.1.353 (Claude Code)")).toBe("2.1.353");
    expect(parseSemver("codex-cli 0.169.0-alpha.3")).toBe("0.169.0-alpha.3");
    expect(parseSemver("kimi, version 1.52.0")).toBe("1.52.0");
    expect(parseSemver("1.18.22\n")).toBe("1.18.22");
    expect(parseSemver("0.0.353\nCommit: f8fd3e3")).toBe("0.0.353");
    expect(parseSemver("no version here")).toBeNull();
  });

  it("compares semver strings including prereleases", () => {
    expect(compareSemver("1.18.22", "1.18.22")).toBe(0);
    expect(compareSemver("1.18.22", "1.19.0")).toBe(-1);
    expect(compareSemver("2.0.0", "1.99.99")).toBe(1);
    expect(compareSemver("0.169.0-alpha.3", "0.169.0")).toBe(-1);
    expect(compareSemver("0.169.0-alpha.3", "0.168.9")).toBe(1);
  });

  it("parses Windows npm .cmd shim entrypoints cleanly", () => {
    const cmdPath = path.join("C:", "npm", "codex.cmd");
    const content = `endLocal & "%_prog%"  "%dp0%\\node_modules\\@openai\\codex\\bin\\codex.js" %*`;
    const resolved = parseNpmCmdEntrypoint(cmdPath, content);
    expect(resolved).toBe(
      path.resolve(
        path.dirname(cmdPath),
        path.join("node_modules", "@openai", "codex", "bin", "codex.js")
      )
    );
    expect(parseNpmCmdEntrypoint(cmdPath, "echo hello")).toBeNull();
  });

  it("detects broken VS Code Copilot shims and deprecated CLI notices", () => {
    const shim = detectOutputIssue(
      "GitHub Copilot CLI was not found. Run copilot in a terminal to install it"
    );
    expect(shim?.isNotInstalled).toBe(true);

    const deprecated = detectOutputIssue(
      "kimi, version 1.52.0\nkimi-cli is no longer maintained. Please use the new Kimi Code CLI."
    );
    expect(deprecated?.deprecated).toBe(true);
    expect(deprecated?.issueMessage).toContain("no longer maintained");

    expect(detectOutputIssue("2.1.353 (Claude Code)")).toBeNull();
  });

  it("formats single-turn and multi-turn messages for CLI execution", () => {
    const single = formatMessagesForCli([
      { role: "system", content: "Guardrails" },
      { role: "user", content: "Hello" },
    ]);
    expect(single.systemPrompt).toBe("Guardrails");
    expect(single.prompt).toBe("Hello");

    const multi = formatMessagesForCli([
      { role: "user", content: "First" },
      { role: "assistant", content: "Reply" },
      { role: "user", content: "Second" },
    ]);
    expect(multi.systemPrompt).toBeUndefined();
    expect(multi.prompt).toContain("User: First");
    expect(multi.prompt).toContain("Assistant: Reply");
    expect(multi.prompt).toContain("User: Second");
  });
});
