import http from "node:http";
import type { AddressInfo } from "node:net";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { isDemoMode, provider } from "@/lib/dataSources";
import { callLocalModel, localModelFor } from "@/lib/localModel";

/**
 * Un faux serveur compatible OpenAI, comme Ollama ou llama-server : il note
 * la requête reçue et rend la réponse qu'on lui a préparée.
 */
let server: http.Server;
let received: { url: string; headers: http.IncomingHttpHeaders; body: Record<string, unknown> } | null;
let reply: { status: number; body: unknown };

const KEYS = [
  "SSI_PROVIDER", "SSI_DEMO_MODE", "SSI_LOCAL_URL", "SSI_LOCAL_CONTEXT", "SSI_LOCAL_TOKEN",
  "SSI_LOCAL_MODEL", "SSI_LOCAL_MODEL_OPUS", "SSI_LOCAL_MODEL_SONNET", "SSI_MODEL", "ANTHROPIC_MODEL",
  "ANTHROPIC_API_KEY", "GOOGLE_GENERATIVE_AI_API_KEY",
];
const saved: Record<string, string | undefined> = {};

const completion = (content: string, prompt_tokens: number, finish_reason = "stop") => ({
  model: "qwen3:32b",
  choices: [{ message: { role: "assistant", content }, finish_reason }],
  usage: { prompt_tokens, completion_tokens: 42 },
});

beforeEach(async () => {
  for (const key of KEYS) saved[key] = process.env[key];
  for (const key of KEYS) delete process.env[key];
  received = null;
  reply = { status: 200, body: completion("ok", 1000) };

  server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      received = { url: req.url ?? "", headers: req.headers, body: JSON.parse(raw) as Record<string, unknown> };
      res.writeHead(reply.status, { "content-type": "application/json" });
      res.end(JSON.stringify(reply.body));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  process.env.SSI_LOCAL_URL = `http://127.0.0.1:${port}/v1`;
  process.env.SSI_LOCAL_CONTEXT = "65536";
  process.env.SSI_LOCAL_MODEL = "qwen3:32b";
});

afterEach(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  for (const key of KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

const request = (system: string, prompt: string) => ({ system, prompt, model: "qwen3:32b" });

describe("callLocalModel", () => {
  it("envoie le système et l'entrée à /chat/completions et rend texte, modèle et jetons", async () => {
    reply = { status: 200, body: completion("Résumé.\n```json\n{}\n```", 900) };
    const result = await callLocalModel(request("SYSTÈME", "ENTRÉE ".repeat(400)));

    expect(received?.url).toBe("/v1/chat/completions");
    expect(received?.body).toMatchObject({
      model: "qwen3:32b",
      stream: false,
      messages: [
        { role: "system", content: "SYSTÈME" },
        { role: "user", content: "ENTRÉE ".repeat(400) },
      ],
    });
    expect(result).toEqual({
      text: "Résumé.\n```json\n{}\n```",
      model: "qwen3:32b",
      input_tokens: 900,
      output_tokens: 42,
      cache_read_tokens: 0,
      cache_write_tokens: 0,
    });
  });

  it("présente le jeton du reverse proxy quand il est renseigné", async () => {
    process.env.SSI_LOCAL_TOKEN = "secret";
    await callLocalModel(request("s", "p"));
    expect(received?.headers.authorization).toBe("Bearer secret");
  });

  it("refuse avant l'appel une entrée qui ne tient pas dans la fenêtre déclarée", async () => {
    process.env.SSI_LOCAL_CONTEXT = "8192";
    await expect(callLocalModel(request("s", "x".repeat(60_000)))).rejects.toThrow(/fenêtre/i);
    expect(received).toBeNull();
  });

  it("refuse une réponse dont l'entrée a visiblement été tronquée par le serveur", async () => {
    // 40 000 caractères ne tiennent pas en 2 048 jetons : le serveur a coupé.
    reply = { status: 200, body: completion("ok", 2048) };
    await expect(callLocalModel(request("s", "mot ".repeat(10_000)))).rejects.toThrow(/tronqu/i);
  });

  it("refuse une réponse coupée par la limite de sortie", async () => {
    reply = { status: 200, body: completion("```json\n{\"views\": [", 1000, "length") };
    await expect(callLocalModel(request("s", "p"))).rejects.toThrow(/coupée/i);
  });

  it("rend l'erreur du serveur", async () => {
    reply = { status: 404, body: { error: { message: "model 'qwen3:32b' not found" } } };
    await expect(callLocalModel(request("s", "p"))).rejects.toThrow(/not found/);
  });

  it("refuse de partir sans fenêtre de contexte déclarée", async () => {
    delete process.env.SSI_LOCAL_CONTEXT;
    await expect(callLocalModel(request("s", "p"))).rejects.toThrow(/SSI_LOCAL_CONTEXT/);
  });

  it("refuse de partir sans adresse du serveur", async () => {
    delete process.env.SSI_LOCAL_URL;
    await expect(callLocalModel(request("s", "p"))).rejects.toThrow(/SSI_LOCAL_URL/);
  });
});

describe("modèle par palier", () => {
  it("prend le modèle du palier, sinon le modèle commun", () => {
    process.env.SSI_LOCAL_MODEL_OPUS = "llama3.3:70b";
    expect(localModelFor("opus")).toBe("llama3.3:70b");
    expect(localModelFor("sonnet")).toBe("qwen3:32b");
  });

  it("refuse un palier sans modèle déclaré", () => {
    delete process.env.SSI_LOCAL_MODEL;
    expect(() => localModelFor("sonnet")).toThrow(/SSI_LOCAL_MODEL/);
  });
});

describe("choix du fournisseur", () => {
  it("SSI_PROVIDER=local sort du mode démonstration sans clé", () => {
    process.env.SSI_PROVIDER = "local";
    expect(provider()).toBe("local");
    expect(isDemoMode()).toBe(false);
  });
});
