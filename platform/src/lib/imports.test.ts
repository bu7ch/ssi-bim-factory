import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  EXTENSION_EXPORTS,
  findCandidates,
  latestImports,
  listImports,
  parseModels,
  storeImport,
} from "@/lib/imports";

/**
 * Les fixtures sont écrites à la main : le code et les exports de l'extension
 * SSI Partners n'entrent pas dans ce dépôt, seuls leurs formats y sont décrits.
 */
const PROJECT_MD = [
  "# PARA4 — Datacenter",
  "",
  "## Maquettes Revit",
  "",
  "- `PARA4_SSI_R26` — dossier : `{maquettes}/PARA4`",
  "- `PARA4_SSI_BAT_B`",
  "",
  "## Préfixe paramètres partagés : SSIP_",
].join("\n");

let root: string;
let documents: string;
let maquettes: string;
const saved: Record<string, string | undefined> = {};

async function write(file: string, content: string): Promise<string> {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, content);
  return file;
}

async function touch(file: string, minutesAgo: number): Promise<void> {
  const when = new Date(Date.now() - minutesAgo * 60_000);
  await fs.utimes(file, when, when);
}

const extraction = (modele: string) => JSON.stringify({ date: "2026-12-04", modele, espaces: [] });

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), "ssi-imports-"));
  documents = path.join(root, "Documents");
  maquettes = path.join(root, "maquettes");
  for (const key of ["SSI_REPO_ROOT", "SSI_DOCUMENTS_DIR"]) saved[key] = process.env[key];
  process.env.SSI_REPO_ROOT = root;
  process.env.SSI_DOCUMENTS_DIR = documents;

  await write(
    path.join(root, "clients", "acme", "projects", "para4", "project.md"),
    PROJECT_MD.replace("{maquettes}", maquettes),
  );
});

afterEach(async () => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  await fs.rm(root, { recursive: true, force: true });
});

describe("EXTENSION_EXPORTS", () => {
  it("déclare chaque export avec ses agents destinataires", () => {
    for (const declared of Object.values(EXTENSION_EXPORTS)) {
      expect(declared.agents.length).toBeGreaterThan(0);
      expect(declared.button).not.toBe("");
    }
    expect(EXTENSION_EXPORTS["extraction-far"]?.agents).toEqual([
      "agent2-creation-espaces",
      "agent4-analyse-risques",
    ]);
  });
});

describe("parseModels", () => {
  it("lit les titres de maquette et leur dossier", () => {
    expect(parseModels(PROJECT_MD)).toEqual([
      { title: "PARA4_SSI_R26", folder: "{maquettes}/PARA4" },
      { title: "PARA4_SSI_BAT_B", folder: null },
    ]);
  });

  it("ne rend rien sans section Maquettes Revit", () => {
    expect(parseModels("# Projet\n\n## Bâtiments\n\n- `A`")).toEqual([]);
  });
});

describe("findCandidates", () => {
  it("filtre par titre de maquette, les plus récents d'abord", async () => {
    const dir = path.join(documents, "FAR_Audit");
    const old = await write(path.join(dir, "extraction_PARA4_SSI_R26_20261201_0900.json"), extraction("PARA4_SSI_R26"));
    const recent = await write(path.join(dir, "extraction_PARA4_SSI_R26_20261204_1030.json"), extraction("PARA4_SSI_R26"));
    await write(path.join(dir, "extraction_AUTRE_PROJET_20261204_1100.json"), extraction("AUTRE_PROJET"));
    await write(path.join(dir, "audit_PARA4_SSI_R26_20261204_1030.json"), "{}");
    await touch(old, 60);
    await touch(recent, 5);

    const result = await findCandidates("acme", "para4", "extraction-far");

    expect(result.problems).toEqual([]);
    expect(result.candidates.map((candidate) => candidate.name)).toEqual([
      "extraction_PARA4_SSI_R26_20261204_1030.json",
      "extraction_PARA4_SSI_R26_20261201_0900.json",
    ]);
    expect(result.candidates[0]?.model).toBe("PARA4_SSI_R26");
  });

  it("attribue chaque fichier à sa maquette", async () => {
    const dir = path.join(documents, "FAR_Audit");
    await write(path.join(dir, "extraction_PARA4_SSI_BAT_B_20261204_1030.json"), extraction("PARA4_SSI_BAT_B"));

    const result = await findCandidates("acme", "para4", "extraction-far");

    expect(result.candidates.map((candidate) => candidate.model)).toEqual(["PARA4_SSI_BAT_B"]);
  });

  it("cherche les exports écrits à côté de la maquette dans le dossier déclaré", async () => {
    const dir = path.join(maquettes, "PARA4", "SSI_Audit", "Chemins_20261204_1030");
    await write(path.join(dir, "chemins_ssi.csv"), "﻿element;classement\n");

    const result = await findCandidates("acme", "para4", "chemins-ssi");

    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0]).toMatchObject({ name: "Chemins_20261204_1030", model: "PARA4_SSI_R26" });
    // La maquette sans dossier déclaré ne peut pas être cherchée : on le dit.
    expect(result.problems).toEqual([
      expect.stringContaining("PARA4_SSI_BAT_B"),
    ]);
  });

  it("signale un dossier introuvable plutôt que de rendre une liste vide", async () => {
    const result = await findCandidates("acme", "para4", "extraction-far");
    expect(result.candidates).toEqual([]);
    expect(result.problems).toEqual([expect.stringContaining("FAR_Audit")]);
  });

  it("refuse de chercher un export dont le nom n'a pas été relevé", async () => {
    const result = await findCandidates("acme", "para4", "audit-donnees");
    expect(result.candidates).toEqual([]);
    expect(result.problems).toEqual([expect.stringContaining("non relevé")]);
  });

  it("signale un projet sans maquette déclarée", async () => {
    await write(path.join(root, "clients", "acme", "projects", "para4", "project.md"), "# PARA4\n");
    const result = await findCandidates("acme", "para4", "extraction-far");
    expect(result.problems).toEqual([expect.stringContaining("Maquettes Revit")]);
  });
});

describe("storeImport", () => {
  const sha = (content: string) => createHash("sha256").update(content).digest("hex");

  it("copie un fichier du poste avec son empreinte, son auteur et son origine", async () => {
    const content = extraction("PARA4_SSI_R26");
    const source = await write(
      path.join(documents, "FAR_Audit", "extraction_PARA4_SSI_R26_20261204_1030.json"),
      content,
    );

    const { record, created } = await storeImport({
      clientId: "acme",
      projectId: "para4",
      exportId: "extraction-far",
      source: { kind: "workstation", path: source },
      actor: "r.duterval",
      extensionVersion: "2026.12.04",
    });

    expect(created).toBe(true);
    expect(record).toMatchObject({
      id: "001",
      export: "extraction-far",
      model: "PARA4_SSI_R26",
      origin: "workstation",
      verified: true,
      source,
      imported_by: "r.duterval",
      extension_version: "2026.12.04",
      files: [{ name: "extraction_PARA4_SSI_R26_20261204_1030.json", sha256: sha(content), bytes: content.length }],
    });

    const copied = path.join(
      root, "clients", "acme", "projects", "para4", "outputs", "_imports", "extraction-far", "001",
      "extraction_PARA4_SSI_R26_20261204_1030.json",
    );
    expect(await fs.readFile(copied, "utf8")).toBe(content);
    expect(await listImports("acme", "para4", "extraction-far")).toEqual([record]);
  });

  it("copie un export en dossier, fichier par fichier", async () => {
    const dir = path.join(maquettes, "PARA4", "SSI_Audit", "Chemins_20261204_1030");
    for (const name of ["chemins_ssi.csv", "morceaux.csv"]) await write(path.join(dir, name), `${name}\n`);

    const { record } = await storeImport({
      clientId: "acme",
      projectId: "para4",
      exportId: "chemins-ssi",
      source: { kind: "workstation", path: dir },
    });

    expect(record.files.map((file) => file.name)).toEqual(["chemins_ssi.csv", "morceaux.csv"]);
    expect(record.extension_version).toBeNull();
  });

  it("refuse un chemin qui n'est pas un candidat de cet export", async () => {
    const outside = await write(path.join(root, "ailleurs", "secret.json"), "{}");
    await expect(
      storeImport({
        clientId: "acme",
        projectId: "para4",
        exportId: "extraction-far",
        source: { kind: "workstation", path: outside },
      }),
    ).rejects.toThrow(/candidat/);
  });

  it("refuse un export dont le modèle ne correspond pas au nom du fichier", async () => {
    const source = await write(
      path.join(documents, "FAR_Audit", "extraction_PARA4_SSI_R26_20261204_1030.json"),
      extraction("AUTRE_PROJET"),
    );
    await expect(
      storeImport({
        clientId: "acme",
        projectId: "para4",
        exportId: "extraction-far",
        source: { kind: "workstation", path: source },
      }),
    ).rejects.toThrow(/AUTRE_PROJET/);
  });

  it("marque un téléversement « origine non vérifiée »", async () => {
    const content = extraction("PARA4_SSI_R26");
    const { record } = await storeImport({
      clientId: "acme",
      projectId: "para4",
      exportId: "extraction-far",
      source: {
        kind: "upload",
        model: "PARA4_SSI_R26",
        files: [{ name: "extraction_PARA4_SSI_R26_20261204_1030.json", content: Buffer.from(content) }],
      },
    });
    expect(record).toMatchObject({ origin: "upload", verified: false, source: null });
  });

  it("refuse un téléversement pour une maquette non déclarée", async () => {
    await expect(
      storeImport({
        clientId: "acme",
        projectId: "para4",
        exportId: "extraction-far",
        source: { kind: "upload", model: "INCONNUE", files: [{ name: "x.json", content: Buffer.from("{}") }] },
      }),
    ).rejects.toThrow(/INCONNUE/);
  });

  it("refuse un nom de fichier téléversé qui sortirait du dossier d'import", async () => {
    await expect(
      storeImport({
        clientId: "acme",
        projectId: "para4",
        exportId: "chemins-ssi",
        source: {
          kind: "upload",
          model: "PARA4_SSI_R26",
          files: [{ name: "../../evil.csv", content: Buffer.from("x") }],
        },
      }),
    ).rejects.toThrow(/nom de fichier/i);
  });

  it("ne crée pas de version quand le contenu n'a pas changé", async () => {
    const source = await write(
      path.join(documents, "FAR_Audit", "extraction_PARA4_SSI_R26_20261204_1030.json"),
      extraction("PARA4_SSI_R26"),
    );
    const options = {
      clientId: "acme",
      projectId: "para4",
      exportId: "extraction-far",
      source: { kind: "workstation" as const, path: source },
    };
    const first = await storeImport(options);
    const second = await storeImport(options);

    expect(second).toEqual({ record: first.record, created: false });
    expect(await listImports("acme", "para4", "extraction-far")).toHaveLength(1);
  });

  it("numérote les imports successifs et rend le dernier de chaque export", async () => {
    const dir = path.join(documents, "FAR_Audit");
    const a = await write(path.join(dir, "extraction_PARA4_SSI_R26_20261201_0900.json"), extraction("PARA4_SSI_R26"));
    const b = await write(path.join(dir, "extraction_PARA4_SSI_R26_20261204_1030.json"), `${extraction("PARA4_SSI_R26")}\n`);
    const base = { clientId: "acme", projectId: "para4", exportId: "extraction-far" };

    await storeImport({ ...base, source: { kind: "workstation", path: a } });
    const { record: last } = await storeImport({ ...base, source: { kind: "workstation", path: b } });

    expect(last.id).toBe("002");
    const latest = await latestImports("acme", "para4");
    expect(latest.get("extraction-far")).toEqual(last);
    expect(latest.has("chemins-ssi")).toBe(false);
  });
});
