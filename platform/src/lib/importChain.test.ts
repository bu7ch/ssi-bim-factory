import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { getAgent } from "@/lib/agents";
import { emptyStatus, readStatus, writeStatus } from "@/lib/outputs";
import { importFromExtension } from "@/lib/runner";
import { buildWorkflow } from "@/lib/workflow";

/**
 * Ce qu'un import fait à la chaîne : il est journalisé chez chaque agent
 * destinataire, et rend caduque une validation antérieure.
 */
const AGENTS = path.resolve(process.cwd(), "..", ".claude", "agents");

let root: string;
const saved: Record<string, string | undefined> = {};

async function write(file: string, content: string): Promise<string> {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, content);
  return file;
}

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), "ssi-import-chain-"));
  for (const key of ["SSI_REPO_ROOT", "SSI_DOCUMENTS_DIR"]) saved[key] = process.env[key];
  process.env.SSI_REPO_ROOT = root;
  process.env.SSI_DOCUMENTS_DIR = path.join(root, "Documents");

  await fs.cp(AGENTS, path.join(root, ".claude", "agents"), { recursive: true });
  await write(
    path.join(root, "clients", "acme", "projects", "para4", "project.md"),
    "# PARA4\n\n## Maquettes Revit\n\n- `PARA4_SSI_R26`\n",
  );
});

afterEach(async () => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  await fs.rm(root, { recursive: true, force: true });
});

const exportFile = (content: string) =>
  write(
    path.join(root, "Documents", "FAR_Audit", "extraction_PARA4_SSI_R26_20261204_1030.json"),
    content,
  );

describe("importFromExtension", () => {
  it("journalise l'import chez chaque agent destinataire", async () => {
    const source = await exportFile(JSON.stringify({ modele: "PARA4_SSI_R26" }));

    await importFromExtension({
      clientId: "acme",
      projectId: "para4",
      exportId: "extraction-far",
      source: { kind: "workstation", path: source },
      actor: "r.duterval",
    });

    for (const slug of ["agent2-creation-espaces", "agent4-analyse-risques"] as const) {
      const status = await readStatus("acme", "para4", await getAgent(slug));
      expect(status?.journal).toEqual([
        expect.objectContaining({
          action: "imported",
          by: "r.duterval",
          detail: expect.stringMatching(/Extraction FAR.*PARA4_SSI_R26.*import 001/),
        }),
      ]);
      // Un import ne produit ni ne valide rien.
      expect(status?.ready_for_next_agent).toBe(false);
    }
  });

  it("le dit quand l'origine n'est pas vérifiée", async () => {
    await importFromExtension({
      clientId: "acme",
      projectId: "para4",
      exportId: "chemins-ssi",
      source: { kind: "upload", model: "PARA4_SSI_R26", files: [{ name: "chemins_ssi.csv", content: Buffer.from("x") }] },
    });
    const status = await readStatus("acme", "para4", await getAgent("agent6-cablage"));
    expect(status?.journal.at(-1)?.detail).toMatch(/origine non vérifiée/);
  });

  it("ne journalise pas un import identique au précédent", async () => {
    const source = await exportFile(JSON.stringify({ modele: "PARA4_SSI_R26" }));
    const options = {
      clientId: "acme",
      projectId: "para4",
      exportId: "extraction-far",
      source: { kind: "workstation" as const, path: source },
    };
    await importFromExtension(options);
    await importFromExtension(options);

    const status = await readStatus("acme", "para4", await getAgent("agent2-creation-espaces"));
    expect(status?.journal).toHaveLength(1);
  });
});

describe("validation caduque par un import", () => {
  it("signale l'agent validé avant un nouvel import qui lui est destiné", async () => {
    const agent = await getAgent("agent2-creation-espaces");
    await writeStatus("acme", "para4", agent, {
      ...emptyStatus(agent.slug),
      ready_for_next_agent: true,
      produced_at: "2026-12-01T09:00:00.000Z",
      validated_at: "2026-12-01T10:00:00.000Z",
      validated_by: "projeteur",
    });

    const before = await buildWorkflow("acme", "para4");
    expect(before.nodes.find((node) => node.agent.slug === agent.slug)?.staleImports).toEqual([]);

    const source = await exportFile(JSON.stringify({ modele: "PARA4_SSI_R26" }));
    await importFromExtension({
      clientId: "acme",
      projectId: "para4",
      exportId: "extraction-far",
      source: { kind: "workstation", path: source },
    });

    const after = await buildWorkflow("acme", "para4");
    const node = after.nodes.find((entry) => entry.agent.slug === agent.slug);
    expect(node?.staleImports).toEqual(["extraction-far"]);
    expect(node?.reason).toMatch(/Extraction FAR/);
    // L'Agent 3 ne reçoit pas cet export : rien ne change pour lui.
    expect(after.nodes.find((entry) => entry.agent.slug === "agent3-zoning")?.staleImports).toEqual([]);
  });
});
