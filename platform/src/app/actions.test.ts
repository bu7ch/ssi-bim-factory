import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Couverture de `archiveProjectAction`, là où se joue ce que `archiveProject`
 * ne voit pas : la confirmation, et le sort du projet actif une fois son
 * dossier parti.
 *
 * Seules deux dépendances au cadre sont simulées — le magasin de cookies et la
 * revalidation. Tout le reste travaille sur un vrai dépôt sur disque.
 */

const { cookieStore } = vi.hoisted(() => ({ cookieStore: new Map<string, string>() }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      cookieStore.has(name) ? { name, value: cookieStore.get(name) } : undefined,
    set: (name: string, value: string) => void cookieStore.set(name, value),
    delete: (name: string) => void cookieStore.delete(name),
  }),
}));

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const { archiveProjectAction } = await import("@/app/actions");
const { PROJECT_COOKIE_NAME } = await import("@/lib/session");

const IDLE = { ok: true, message: "" };

let root: string;
let previousRoot: string | undefined;

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), "ssi-action-"));
  previousRoot = process.env.SSI_REPO_ROOT;
  process.env.SSI_REPO_ROOT = root;
  cookieStore.clear();
});

afterEach(async () => {
  if (previousRoot === undefined) delete process.env.SSI_REPO_ROOT;
  else process.env.SSI_REPO_ROOT = previousRoot;
  await fs.rm(root, { recursive: true, force: true });
});

async function seedProject(clientId: string, projectId: string): Promise<string> {
  const dir = path.join(root, "clients", clientId, "projects", projectId);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, "project.md"), `# ${projectId} — Essai\n`, "utf8");
  return dir;
}

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

async function exists(target: string): Promise<boolean> {
  try {
    await fs.stat(target);
    return true;
  } catch {
    return false;
  }
}

describe("archiveProjectAction", () => {
  it("refuse et ne déplace rien quand la confirmation ne reprend pas le code", async () => {
    const source = await seedProject("acme", "DC-01");

    const result = await archiveProjectAction(
      IDLE,
      form({ clientId: "acme", projectId: "DC-01", confirm: "dc-01", reason: "" }),
    );

    expect(result.ok).toBe(false);
    expect(result.message).toContain("DC-01");
    expect(await exists(source)).toBe(true);
  });

  it("archive puis bascule le projet actif sur celui qui reste", async () => {
    await seedProject("acme", "DC-01");
    await seedProject("acme", "DC-02");
    cookieStore.set(PROJECT_COOKIE_NAME, "acme/DC-01");

    const result = await archiveProjectAction(
      IDLE,
      form({ clientId: "acme", projectId: "DC-01", confirm: "DC-01", reason: "Affaire soldée" }),
    );

    expect(result.ok).toBe(true);
    expect(result.message).toContain("clients/acme/archived/DC-01");
    expect(cookieStore.get(PROJECT_COOKIE_NAME)).toBe("acme/DC-02");
  });

  it("oublie la sélection quand il ne reste aucun projet", async () => {
    await seedProject("acme", "DC-01");
    cookieStore.set(PROJECT_COOKIE_NAME, "acme/DC-01");

    const result = await archiveProjectAction(
      IDLE,
      form({ clientId: "acme", projectId: "DC-01", confirm: "DC-01", reason: "" }),
    );

    expect(result.ok).toBe(true);
    expect(cookieStore.has(PROJECT_COOKIE_NAME)).toBe(false);
  });

  it("rend le refus du dessous plutôt que de lever", async () => {
    const result = await archiveProjectAction(
      IDLE,
      form({ clientId: "acme", projectId: "FANTOME", confirm: "FANTOME", reason: "" }),
    );

    expect(result).toEqual({ ok: false, message: expect.stringContaining("n'existe pas") });
  });
});
