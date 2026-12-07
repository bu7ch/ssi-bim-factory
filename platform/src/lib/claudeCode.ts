import "server-only";

import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

/**
 * Appel au modèle par Claude Code installé sur le poste, sans clé d'API.
 *
 * Le poste de recette a Claude Code et un compte connecté : la plateforme
 * lance `claude -p` en mode non interactif, comme le ferait un script. Rien
 * n'est autorisé à l'agent au-delà du texte — aucun outil, aucun réglage
 * utilisateur ni serveur MCP : il reçoit son entrée et rend sa réponse, comme
 * par l'API. C'est la plateforme, pas Claude Code, qui écrit dans `outputs/`.
 *
 * Le prompt système part dans un fichier et l'entrée sur l'entrée standard :
 * avec le CCTP, elle dépasse de loin la longueur d'une ligne de commande
 * Windows (32 767 caractères).
 */

/** Une réponse d'agent sur un gros projet prend plusieurs minutes. */
const TIMEOUT_MS = 20 * 60 * 1000;

export interface ClaudeCodeRequest {
  system: string;
  prompt: string;
  /** Alias (`opus`, `sonnet`) ou identifiant complet. */
  model: string;
}

export interface ClaudeCodeResult {
  text: string;
  /** Modèle réellement utilisé, tel que Claude Code le rapporte. */
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
}

/** L'exécutable : `claude` du PATH, ou un chemin complet (`SSI_CLAUDE_BIN`). */
function executable(): string {
  return process.env.SSI_CLAUDE_BIN || "claude";
}

export function claudeArgs(model: string, systemFile: string): string[] {
  return [
    "-p",
    "--output-format", "json",
    "--model", model,
    "--system-prompt-file", systemFile,
    // L'agent ne lit ni n'écrit aucun fichier : il ne fait que répondre.
    "--tools", "",
    "--setting-sources", "",
    "--strict-mcp-config",
    "--no-session-persistence",
  ];
}

/**
 * Sous Windows, une installation par npm fournit `claude.cmd`, que Node ne
 * lance qu'à travers le shell — il faut alors citer chaque argument, dont le
 * `""` qui désactive les outils.
 */
function needsShell(bin: string): boolean {
  return process.platform === "win32" && /\.(cmd|bat)$/i.test(bin);
}

const quote = (arg: string) => `"${arg.replace(/"/g, '\\"')}"`;

interface RawResult {
  type?: string;
  is_error?: boolean;
  result?: string;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    cache_read_input_tokens?: number;
    cache_creation_input_tokens?: number;
  };
  modelUsage?: Record<string, unknown>;
}

export function parseClaudeOutput(stdout: string, requested: string): ClaudeCodeResult {
  let raw: RawResult;
  try {
    raw = JSON.parse(stdout) as RawResult;
  } catch {
    throw new Error(`Claude Code n'a pas rendu de JSON lisible : ${stdout.slice(0, 300) || "sortie vide"}.`);
  }
  if (raw.is_error) {
    throw new Error(`Claude Code a échoué : ${raw.result ?? "motif non précisé"}.`);
  }
  if (typeof raw.result !== "string") {
    throw new Error("La réponse de Claude Code ne porte pas de texte (`result`).");
  }

  const usage = raw.usage ?? {};
  const used = Object.keys(raw.modelUsage ?? {});
  return {
    text: raw.result,
    // Un alias (`opus`) ne dit pas quel modèle a répondu : on garde celui que
    // Claude Code rapporte, c'est lui qui va au dossier de traçabilité.
    model: used.length > 0 ? used.join(", ") : requested,
    input_tokens: usage.input_tokens ?? 0,
    output_tokens: usage.output_tokens ?? 0,
    cache_read_tokens: usage.cache_read_input_tokens ?? 0,
    cache_write_tokens: usage.cache_creation_input_tokens ?? 0,
  };
}

export async function callClaudeCode(request: ClaudeCodeRequest): Promise<ClaudeCodeResult> {
  // Dossier vide comme répertoire de travail : Claude Code ne doit trouver
  // aucun CLAUDE.md de projet à ajouter au contexte de l'agent.
  const workdir = await fs.mkdtemp(path.join(os.tmpdir(), "ssi-agent-"));
  const systemFile = path.join(workdir, "system.md");
  await fs.writeFile(systemFile, request.system, "utf8");

  const bin = executable();
  const shell = needsShell(bin);
  const args = claudeArgs(request.model, systemFile);

  try {
    const { stdout, stderr, code } = await new Promise<{ stdout: string; stderr: string; code: number | null }>(
      (resolve, reject) => {
        const child = spawn(shell ? quote(bin) : bin, shell ? args.map(quote) : args, {
          cwd: workdir,
          shell,
          windowsHide: true,
          timeout: TIMEOUT_MS,
        });
        let out = "";
        let err = "";
        child.stdout.setEncoding("utf8").on("data", (chunk: string) => (out += chunk));
        child.stderr.setEncoding("utf8").on("data", (chunk: string) => (err += chunk));
        child.on("error", (error: NodeJS.ErrnoException) =>
          reject(
            error.code === "ENOENT"
              ? new Error(`Claude Code introuvable (« ${bin} »). Installez-le ou renseignez SSI_CLAUDE_BIN.`)
              : error,
          ),
        );
        child.on("close", (exit) => resolve({ stdout: out, stderr: err, code: exit }));
        child.stdin.end(request.prompt, "utf8");
      },
    );

    if (!stdout.trim()) {
      throw new Error(
        `Claude Code s'est arrêté sans réponse (code ${code ?? "inconnu"})${stderr ? ` : ${stderr.slice(0, 300)}` : ""}.`,
      );
    }
    return parseClaudeOutput(stdout, request.model);
  } finally {
    await fs.rm(workdir, { recursive: true, force: true });
  }
}
