import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import "server-only";

import { getDocumentProxy, extractText } from "unpdf";

import { assertSafeId, projectDir } from "@/lib/paths";
import { cleanPages, renderDocument, splitSections, type ExtractedDocument } from "@/lib/sections";

/**
 * Documents du projet transmis en texte aux agents qui les lisent.
 *
 * Un agent déclare ce qu'il lit dans le header de son prompt (`reads: [cctp]`),
 * comme il déclare ce dont il dépend : rien n'est codé en dur, et un agent qui
 * ne lit pas le CCTP ne paie pas ses quarante mille jetons.
 *
 * La convention BIM n'en fait pas partie, délibérément : c'est l'extrait rédigé
 * par le BIM Manager (`bim-convention.md`) qui fait foi pour les agents.
 */

const SOURCES = {
  cctp: { file: "cctp.pdf", label: "CCTP" },
  ccfssi: { file: "ccfssi.pdf", label: "CCFSSI" },
} as const;

/** Lecture particulière : toutes les fiches du dossier, une par une. */
const DATASHEETS = "datasheets";
const DATASHEETS_DIR = "constructor-datasheets";

export const READABLE_DOCUMENTS = [...Object.keys(SOURCES), DATASHEETS];

/** Fichiers du contexte projet dont le texte est extrait pour les agents qui les lisent. */
export const EXTRACTED_FILES: readonly string[] = Object.values(SOURCES).map((source) => source.file);

const TEXT_EXTENSIONS = [".md", ".txt", ".json", ".csv"];

/**
 * Pages déjà extraites, indexées par l'empreinte du fichier. Un CCTP de
 * cinquante pages se relit à chaque exécution d'agent ; s'il n'a pas changé
 * d'un octet, son texte non plus.
 */
const extracted = new Map<string, string[]>();

async function extractPdf(bytes: Uint8Array): Promise<string[]> {
  // verbosity 0 : pdf.js signale sinon chaque police mal formée sur la console.
  const proxy = await getDocumentProxy(bytes, { verbosity: 0 });
  const { text } = await extractText(proxy, { mergePages: false });
  return text;
}

async function pagesOf(filePath: string, bytes: Buffer, sha256: string): Promise<string[] | null> {
  const extension = path.extname(filePath).toLowerCase();
  if (TEXT_EXTENSIONS.includes(extension)) return [bytes.toString("utf8")];
  if (extension !== ".pdf") return null;

  const cached = extracted.get(sha256);
  if (cached) return cached;
  // pdf.js détache le tampon qu'on lui passe : il reçoit une copie.
  const pages = await extractPdf(new Uint8Array(bytes));
  extracted.set(sha256, pages);
  return pages;
}

/**
 * Lit et découpe un document. `null` s'il est absent ; un document présent
 * dont le format n'est pas lu rend un découpage vide et `unsupported`.
 */
export async function readDocument(
  filePath: string,
  label: string,
): Promise<(ExtractedDocument & { unsupported: boolean }) | null> {
  let bytes: Buffer;
  try {
    bytes = await fs.readFile(filePath);
  } catch {
    return null;
  }

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const pages = await pagesOf(filePath, bytes, sha256);
  const file = path.basename(filePath);

  if (pages === null) {
    return { label, file, sha256, pageCount: 0, sections: [], unsupported: true };
  }
  return {
    label,
    file,
    sha256,
    pageCount: pages.length,
    sections: splitSections(cleanPages(pages)),
    unsupported: false,
  };
}

function render(document: Awaited<ReturnType<typeof readDocument>>, label: string, file: string): string {
  if (document === null) return `### ${label} (${file}) — ABSENT`;
  if (document.unsupported) {
    return `### ${label} (${document.file}) — présent, format non extrait : son contenu ne t'est pas transmis.`;
  }
  return renderDocument(document);
}

async function readDatasheets(dir: string): Promise<string> {
  let names: string[];
  try {
    names = (await fs.readdir(dir)).filter((name) => !name.startsWith(".")).sort();
  } catch {
    names = [];
  }
  if (names.length === 0) {
    return `### Fiches techniques constructeur (${DATASHEETS_DIR}/) — aucune fiche technique fournie`;
  }

  const sheets = await Promise.all(
    names.map(async (name) => {
      const label = path.basename(name, path.extname(name));
      return render(await readDocument(path.join(dir, name), label), label, name);
    }),
  );
  return [`### Fiches techniques constructeur (${DATASHEETS_DIR}/)`, "", ...sheets].join("\n\n");
}

/** Texte des documents qu'un agent déclare lire, prêt pour le prompt. Vide s'il n'en lit aucun. */
export async function readAgentDocuments(
  clientId: string,
  projectId: string,
  reads: string[],
): Promise<string> {
  assertSafeId(clientId, "client");
  assertSafeId(projectId, "projet");

  // Une faute de frappe dans un header ne doit pas priver un agent du CCTP en silence.
  const unknown = reads.filter((key) => !READABLE_DOCUMENTS.includes(key));
  if (unknown.length > 0) {
    throw new Error(
      `Lecture inconnue dans le header du prompt : ${unknown.join(", ")}. Lectures possibles : ${READABLE_DOCUMENTS.join(", ")}.`,
    );
  }
  if (reads.length === 0) return "";

  const dir = projectDir(clientId, projectId);
  const blocks = await Promise.all(
    reads.map(async (key) => {
      if (key === DATASHEETS) return readDatasheets(path.join(dir, DATASHEETS_DIR));
      const source = SOURCES[key as keyof typeof SOURCES];
      return render(await readDocument(path.join(dir, source.file), source.label), source.label, source.file);
    }),
  );

  return blocks.join("\n\n");
}
