import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { callClaudeCode, claudeArgs, parseClaudeOutput } from "@/lib/claudeCode";
import { isDemoMode, provider } from "@/lib/dataSources";

/**
 * Un faux `claude` : il note ses arguments, son entrée standard et le prompt
 * système qu'on lui désigne, puis rend la réponse qu'on lui a préparée.
 */
let dir: string;
const saved: Record<string, string | undefined> = {};
const KEYS = ["SSI_CLAUDE_BIN", "SSI_PROVIDER", "SSI_DEMO_MODE", "ANTHROPIC_API_KEY", "GOOGLE_GENERATIVE_AI_API_KEY"];

async function fakeClaude(reply: unknown, exitCode = 0): Promise<void> {
  const bin = path.join(dir, "claude");
  const script = `#!/usr/bin/env node
const fs = require("node:fs");
const args = process.argv.slice(2);
let stdin = "";
process.stdin.on("data", (c) => (stdin += c));
process.stdin.on("end", () => {
  const file = args[args.indexOf("--system-prompt-file") + 1];
  fs.writeFileSync(${JSON.stringify(path.join(dir, "call.json"))}, JSON.stringify({
    args, stdin, cwd: process.cwd(), system: fs.readFileSync(file, "utf8"),
  }));
  process.stdout.write(${JSON.stringify(typeof reply === "string" ? reply : JSON.stringify(reply))});
  process.exit(${exitCode});
});
`;
  await fs.writeFile(bin, script, { mode: 0o755 });
  process.env.SSI_CLAUDE_BIN = bin;
}

const recorded = async () =>
  JSON.parse(await fs.readFile(path.join(dir, "call.json"), "utf8")) as {
    args: string[];
    stdin: string;
    cwd: string;
    system: string;
  };

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "ssi-claude-code-"));
  for (const key of KEYS) saved[key] = process.env[key];
  for (const key of KEYS) delete process.env[key];
});

afterEach(async () => {
  for (const key of KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
  await fs.rm(dir, { recursive: true, force: true });
});

const SUCCESS = {
  type: "result",
  is_error: false,
  result: "Résumé.\n```json\n{\"warnings\": []}\n```",
  usage: { input_tokens: 1200, output_tokens: 340, cache_read_input_tokens: 50, cache_creation_input_tokens: 7 },
  modelUsage: { "claude-opus-5-5": {} },
};

describe("callClaudeCode", () => {
  it("passe le prompt système par fichier et l'entrée sur l'entrée standard", async () => {
    await fakeClaude(SUCCESS);
    const result = await callClaudeCode({ system: "SYSTÈME", prompt: "ENTRÉE ".repeat(10_000), model: "opus" });

    const call = await recorded();
    expect(call.system).toBe("SYSTÈME");
    expect(call.stdin).toBe("ENTRÉE ".repeat(10_000));
    expect(call.args).toEqual(claudeArgs("opus", call.args[call.args.indexOf("--system-prompt-file") + 1] ?? ""));
    expect(result).toEqual({
      text: SUCCESS.result,
      model: "claude-opus-5-5",
      input_tokens: 1200,
      output_tokens: 340,
      cache_read_tokens: 50,
      cache_write_tokens: 7,
    });
  });

  it("n'autorise aucun outil, aucun réglage ni serveur MCP", () => {
    const args = claudeArgs("sonnet", "/tmp/system.md");
    expect(args).toEqual(expect.arrayContaining(["-p", "--strict-mcp-config", "--no-session-persistence"]));
    expect(args[args.indexOf("--tools") + 1]).toBe("");
    expect(args[args.indexOf("--setting-sources") + 1]).toBe("");
    expect(args[args.indexOf("--model") + 1]).toBe("sonnet");
  });

  it("travaille dans un dossier vide, effacé ensuite", async () => {
    await fakeClaude(SUCCESS);
    await callClaudeCode({ system: "s", prompt: "p", model: "opus" });
    const { cwd } = await recorded();
    expect(path.basename(cwd)).toMatch(/^ssi-agent-/);
    await expect(fs.stat(cwd)).rejects.toThrow();
  });

  it("rend l'erreur que Claude Code rapporte", async () => {
    await fakeClaude({ type: "result", is_error: true, result: "Failed to authenticate" }, 1);
    await expect(callClaudeCode({ system: "s", prompt: "p", model: "opus" })).rejects.toThrow(
      /Failed to authenticate/,
    );
  });

  it("dit quand l'exécutable est introuvable", async () => {
    process.env.SSI_CLAUDE_BIN = path.join(dir, "absent");
    await expect(callClaudeCode({ system: "s", prompt: "p", model: "opus" })).rejects.toThrow(/SSI_CLAUDE_BIN/);
  });
});

describe("parseClaudeOutput", () => {
  it("garde l'alias demandé quand Claude Code ne nomme pas le modèle", () => {
    expect(parseClaudeOutput(JSON.stringify({ result: "ok" }), "sonnet").model).toBe("sonnet");
  });

  it("refuse une sortie qui n'est pas du JSON", () => {
    expect(() => parseClaudeOutput("Bonjour", "opus")).toThrow(/JSON/);
  });
});

describe("choix du fournisseur", () => {
  it("passe par Claude Code sans clé quand SSI_PROVIDER le demande", () => {
    process.env.SSI_PROVIDER = "claude-code";
    expect(provider()).toBe("claude-code");
    expect(isDemoMode()).toBe(false);
  });

  it("reste en démonstration sans clé ni Claude Code", () => {
    expect(isDemoMode()).toBe(true);
  });

  it("SSI_DEMO_MODE l'emporte sur Claude Code", () => {
    process.env.SSI_PROVIDER = "claude-code";
    process.env.SSI_DEMO_MODE = "1";
    expect(isDemoMode()).toBe(true);
  });
});
