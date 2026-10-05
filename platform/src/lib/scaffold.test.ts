import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { listProjects } from "@/lib/projects";
import { archiveProject } from "@/lib/scaffold";

/**
 * `paths.ts` lit `SSI_REPO_ROOT` à chaque appel, pas au chargement du module :
 * chaque test se donne donc son propre dépôt sur disque et travaille dessus
 * pour de vrai. Archiver, c'est déplacer des dossiers — un faux système de
 * fichiers ne prouverait rien de ce qui peut mal tourner ici.
 */

let root: string;
let previousRoot: string | undefined;

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), "ssi-archive-"));
  previousRoot = process.env.SSI_REPO_ROOT;
  process.env.SSI_REPO_ROOT = root;
});

afterEach(async () => {
  if (previousRoot === undefined) delete process.env.SSI_REPO_ROOT;
  else process.env.SSI_REPO_ROOT = previousRoot;
  await fs.rm(root, { recursive: true, force: true });
});

/** Un projet crédible : une fiche, une sortie, et le statut qui l'accompagne. */
async function seedProject(clientId: string, projectId: string): Promise<string> {
  const dir = path.join(root, "clients", clientId, "projects", projectId);
  const outputs = path.join(dir, "outputs", "01-preparation-maquette");

  await fs.mkdir(outputs, { recursive: true });
  await fs.writeFile(path.join(dir, "project.md"), `# ${projectId} — Essai\n`, "utf8");
  await fs.writeFile(
    path.join(outputs, "status.json"),
    JSON.stringify({ journal: [{ event: "validated", at: "2026-01-01T00:00:00.000Z" }] }),
    "utf8",
  );

  return dir;
}

async function exists(target: string): Promise<boolean> {
  try {
    await fs.stat(target);
    return true;
  } catch {
    return false;
  }
}

describe("archiveProject", () => {
  it("déplace le projet dans archived/ et le retire de projects/", async () => {
    const source = await seedProject("acme", "DC-01");

    const result = await archiveProject({ clientId: "acme", projectId: "DC-01", reason: "" });

    expect(await exists(source)).toBe(false);
    expect(result.archivedId).toBe("DC-01");
    expect(result.archivedPath).toBe("clients/acme/archived/DC-01");
    expect(await exists(path.join(root, "clients", "acme", "archived", "DC-01"))).toBe(true);
  });

  it("emporte le contenu du projet, journaux de validation compris", async () => {
    await seedProject("acme", "DC-01");

    await archiveProject({ clientId: "acme", projectId: "DC-01", reason: "" });

    const status = await fs.readFile(
      path.join(root, "clients", "acme", "archived", "DC-01", "outputs", "01-preparation-maquette", "status.json"),
      "utf8",
    );
    expect(JSON.parse(status).journal).toHaveLength(1);
  });

  it("retire le projet de listProjects", async () => {
    await seedProject("acme", "DC-01");
    await seedProject("acme", "DC-02");

    await archiveProject({ clientId: "acme", projectId: "DC-01", reason: "" });

    const remaining = await listProjects("acme");
    expect(remaining.map((project) => project.projectId)).toEqual(["DC-02"]);
  });

  it("laisse les autres projets du client intacts", async () => {
    await seedProject("acme", "DC-01");
    const spared = await seedProject("acme", "DC-02");

    await archiveProject({ clientId: "acme", projectId: "DC-01", reason: "" });

    expect(await exists(path.join(spared, "project.md"))).toBe(true);
  });

  it("écrit un ARCHIVE.md portant le motif et le chemin d'origine", async () => {
    await seedProject("acme", "DC-01");

    await archiveProject({
      clientId: "acme",
      projectId: "DC-01",
      reason: "Affaire perdue à l'appel d'offres",
    });

    const note = await fs.readFile(
      path.join(root, "clients", "acme", "archived", "DC-01", "ARCHIVE.md"),
      "utf8",
    );
    expect(note).toContain("Affaire perdue à l'appel d'offres");
    expect(note).toContain("clients/acme/projects/DC-01");
  });

  it("note le motif comme non précisé quand il est vide", async () => {
    await seedProject("acme", "DC-01");

    await archiveProject({ clientId: "acme", projectId: "DC-01", reason: "   " });

    const note = await fs.readFile(
      path.join(root, "clients", "acme", "archived", "DC-01", "ARCHIVE.md"),
      "utf8",
    );
    expect(note).toContain("non précisé");
  });

  it("suffixe l'archive quand le nom est pris, sans toucher à l'archive antérieure", async () => {
    const earlier = path.join(root, "clients", "acme", "archived", "DC-01");
    await fs.mkdir(earlier, { recursive: true });
    await fs.writeFile(path.join(earlier, "temoin.txt"), "archive antérieure", "utf8");

    await seedProject("acme", "DC-01");
    const result = await archiveProject({ clientId: "acme", projectId: "DC-01", reason: "" });

    expect(result.archivedId).toMatch(/^DC-01-\d{8}-\d{6}$/);
    expect(await fs.readFile(path.join(earlier, "temoin.txt"), "utf8")).toBe("archive antérieure");
    expect(await exists(path.join(root, "clients", "acme", "archived", result.archivedId, "project.md"))).toBe(true);
  });

  it("refuse le client modèle", async () => {
    await seedProject("_template", "DC-01");

    await expect(
      archiveProject({ clientId: "_template", projectId: "DC-01", reason: "" }),
    ).rejects.toThrow(/_template/);
  });

  it("refuse un projet qui n'existe pas", async () => {
    await expect(
      archiveProject({ clientId: "acme", projectId: "FANTOME", reason: "" }),
    ).rejects.toThrow(/n'existe pas/);
  });

  it("refuse un identifiant qui sortirait de l'arborescence", async () => {
    await expect(
      archiveProject({ clientId: "acme", projectId: "../../evasion", reason: "" }),
    ).rejects.toThrow(/invalide/i);
  });
});
