import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { readAgentDocuments, readDocument } from "@/lib/documents";

/**
 * Un vrai PDF, fabriqué ici : deux pages, un objet texte par ligne. Assez pour
 * éprouver l'extraction de bout en bout sans faire entrer un CCTP client dans
 * le dépôt.
 */
function buildPdf(pages: string[][]): Buffer {
  const objects: string[] = [];
  const add = (body: string) => objects.push(body);

  add("<< /Type /Catalog /Pages 2 0 R >>");
  const kids = pages.map((_, i) => `${4 + i * 2} 0 R`).join(" ");
  add(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  pages.forEach((lines, i) => {
    const content = lines
      .map((line, j) => `BT /F1 12 Tf 72 ${720 - j * 20} Td (${line}) Tj ET`)
      .join("\n");
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`);
    add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });

  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => {
    const offset = pdf.length;
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}

const CCTP = buildPdf([
  ["1.1 Principe", "Le batiment comporte 5 blocs.", "1.2 Prestations", "Fourniture et pose."],
  ["Suite des prestations.", "2.1 Detection", "Detecteurs optiques."],
]);

let root: string;
let previousRoot: string | undefined;

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), "ssi-documents-"));
  previousRoot = process.env.SSI_REPO_ROOT;
  process.env.SSI_REPO_ROOT = root;
});

afterEach(async () => {
  if (previousRoot === undefined) delete process.env.SSI_REPO_ROOT;
  else process.env.SSI_REPO_ROOT = previousRoot;
  await fs.rm(root, { recursive: true, force: true });
});

async function project(files: Record<string, Buffer | string>): Promise<string> {
  const dir = path.join(root, "clients", "acme", "projects", "DC-01");
  await fs.mkdir(path.join(dir, "constructor-datasheets"), { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    await fs.writeFile(path.join(dir, name), content);
  }
  return dir;
}

describe("readDocument", () => {
  it("extrait un PDF page par page et le découpe par article", async () => {
    const dir = await project({ "cctp.pdf": CCTP });

    const document = await readDocument(path.join(dir, "cctp.pdf"), "CCTP");

    expect(document?.pageCount).toBe(2);
    expect(document?.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(document?.sections.map((s) => [s.ref, s.title, s.pageStart, s.pageEnd])).toEqual([
      ["1.1", "Principe", 1, 1],
      ["1.2", "Prestations", 1, 2],
      ["2.1", "Detection", 2, 2],
    ]);
    expect(document?.sections[1]?.text).toBe("Fourniture et pose.\nSuite des prestations.");
  });

  it("lit un fichier texte comme une page", async () => {
    const dir = await project({ "constructor-datasheets/iq8.md": "Veille 45 uA\nAlarme 18 mA" });

    const document = await readDocument(path.join(dir, "constructor-datasheets/iq8.md"), "iq8");

    expect(document?.sections).toEqual([
      { ref: null, title: "", pageStart: 1, pageEnd: 1, text: "Veille 45 uA\nAlarme 18 mA" },
    ]);
  });

  it("rend null pour un fichier absent", async () => {
    const dir = await project({});

    expect(await readDocument(path.join(dir, "cctp.pdf"), "CCTP")).toBeNull();
  });
});

describe("readAgentDocuments", () => {
  it("ne transmet rien à un agent qui ne déclare aucune lecture", async () => {
    await project({ "cctp.pdf": CCTP });

    expect(await readAgentDocuments("acme", "DC-01", [])).toBe("");
  });

  it("transmet le texte découpé des documents déclarés, et signale les absents", async () => {
    await project({ "cctp.pdf": CCTP });

    const text = await readAgentDocuments("acme", "DC-01", ["cctp", "ccfssi"]);

    expect(text).toContain("#### [CCTP art. 1.2, p. 1-2] Prestations");
    expect(text).toMatch(/### CCFSSI \(ccfssi\.pdf\) — ABSENT/);
  });

  it("transmet chaque fiche technique, et nomme celles dont le format n'est pas lu", async () => {
    await project({
      "constructor-datasheets/iq8.md": "Veille 45 uA",
      "constructor-datasheets/vesda.pdf": buildPdf([["VEP-A10", "Consommation 0,5 A"]]),
      "constructor-datasheets/tarif.xlsx": "binaire",
      "constructor-datasheets/.gitkeep": "",
    });

    const text = await readAgentDocuments("acme", "DC-01", ["datasheets"]);

    expect(text).toContain("#### [iq8, p. 1]\n\nVeille 45 uA");
    expect(text).toContain("#### [vesda, p. 1]\n\nVEP-A10\nConsommation 0,5 A");
    expect(text).toMatch(/tarif\.xlsx.*format non extrait/);
    expect(text).not.toContain(".gitkeep");
  });

  it("dit qu'aucune fiche technique n'est fournie", async () => {
    await project({});

    expect(await readAgentDocuments("acme", "DC-01", ["datasheets"])).toMatch(/aucune fiche technique/i);
  });

  it("refuse une lecture inconnue plutôt que de l'ignorer", async () => {
    await project({});

    await expect(readAgentDocuments("acme", "DC-01", ["cctpp"])).rejects.toThrow(/cctpp/);
  });
});
