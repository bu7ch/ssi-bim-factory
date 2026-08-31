import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import "server-only";

import type { AgentDefinition } from "@/lib/agents";
import { agentOutputDir } from "@/lib/paths";
import { VERSIONS_DIR, listOutputNames } from "@/lib/outputs";
import type { OutputSource } from "@/lib/outputs";

/**
 * Historique des sorties d'un agent.
 *
 * Chaque exécution archive ce qu'elle vient de produire dans
 * `outputs/XX-.../_versions/`. La version N est *l'état produit par la Nième
 * exécution* — comparer N-1 et N donne exactement ce qu'a changé cette
 * exécution, sans reconstruction.
 *
 * Pourquoi c'est nécessaire : sans historique, découvrir à l'adressage que le
 * zonage était faux coûte de tout refaire à l'aveugle. Avec, on revalide
 * l'aval sur l'écart. C'est ce qui empêche le contournement de devenir la
 * voie normale.
 *
 * Rien n'est jamais purgé : l'historique fait partie de l'audit trail d'un
 * livrable signé.
 *
 * ── Pourquoi les contenus sont adressés par empreinte ────────────────────
 * Une exécution ne change en général qu'un ou deux fichiers, mais la version
 * archive l'état complet du dossier — c'est ce qui permet de comparer deux
 * exécutions sans reconstruire quoi que ce soit. Recopier à chaque fois les
 * fichiers inchangés multipliait ce coût : sur le jeu de démonstration, 494
 * fichiers archivés ne portaient que 89 contenus distincts, soit 82 % de
 * redondance — et une spécification d'implantation réelle pèse des mégaoctets,
 * pas des kilo-octets.
 *
 * Chaque fichier est donc écrit une fois sous son empreinte SHA-256 dans
 * `_blobs/`, et la version n'en garde que le nom et l'empreinte. Aucun octet
 * d'historique n'est perdu : c'est la même information, sans les doubles. Et
 * l'empreinte devient vérifiable, ce qu'une copie ne permettait pas.
 *
 * Les versions écrites avant ce changement gardent leurs copies intégrales et
 * restent lues telles quelles. Réencrire un audit trail existant pour gagner
 * de la place serait exactement le geste que ce module existe pour empêcher.
 */

const MANIFEST = "index.json";

/** Contenus adressés par empreinte, partagés par toutes les versions d'un agent. */
const BLOBS_DIR = "_blobs";

export interface VersionEntry {
  /** Numéro d'exécution, à partir de 1. */
  version: number;
  at: string;
  source: OutputSource;
  by: string;
  /** Sous-étape : `phase-b` pour l'Agent 6, `passe-2` pour l'Agent 10. */
  step: string | null;
  /** Première ligne du résumé de production. */
  detail: string;
  files: string[];
  /**
   * Empreinte du contenu de chaque fichier, par nom. Absent des versions
   * archivées avant l'adressage par contenu : celles-là se lisent dans leur
   * dossier `NNN/`.
   */
  blobs?: Record<string, string>;
  validated_at: string | null;
  validated_by: string | null;
}

export interface SnapshotMeta {
  source: OutputSource;
  by: string;
  step?: string | undefined;
  detail: string;
}

function versionsRoot(clientId: string, projectId: string, agent: AgentDefinition): string {
  return path.join(agentOutputDir(clientId, projectId, agent.produces), VERSIONS_DIR);
}

export async function readVersions(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
): Promise<VersionEntry[]> {
  const file = path.join(versionsRoot(clientId, projectId, agent), MANIFEST);
  try {
    const parsed: unknown = JSON.parse(await fs.readFile(file, "utf8"));
    return Array.isArray(parsed) ? (parsed as VersionEntry[]) : [];
  } catch {
    return [];
  }
}

async function writeManifest(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
  entries: VersionEntry[],
): Promise<void> {
  const root = versionsRoot(clientId, projectId, agent);
  await fs.mkdir(root, { recursive: true });
  await fs.writeFile(path.join(root, MANIFEST), `${JSON.stringify(entries, null, 2)}\n`, "utf8");
}

/**
 * Archive l'état courant du dossier de sortie. Appelé après l'écriture, donc
 * la version reflète ce que l'exécution a réellement laissé sur le disque —
 * y compris les fichiers qu'elle n'a pas réécrits.
 */
export async function snapshotOutputs(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
  meta: SnapshotMeta,
): Promise<VersionEntry | null> {
  const dir = agentOutputDir(clientId, projectId, agent.produces);
  const names = await listOutputNames(dir);
  if (names.length === 0) return null;

  const entries = await readVersions(clientId, projectId, agent);
  const version = (entries[entries.length - 1]?.version ?? 0) + 1;
  const root = versionsRoot(clientId, projectId, agent);

  const blobs: Record<string, string> = {};
  for (const name of names) {
    blobs[name] = await storeBlob(root, await fs.readFile(path.join(dir, name)));
  }

  const entry: VersionEntry = {
    version,
    at: new Date().toISOString(),
    source: meta.source,
    by: meta.by,
    step: meta.step ?? null,
    detail: meta.detail,
    files: names,
    blobs,
    validated_at: null,
    validated_by: null,
  };

  await writeManifest(clientId, projectId, agent, [...entries, entry]);
  return entry;
}

/** Estampille la dernière version comme celle que le projeteur a validée. */
export async function markLatestValidated(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
  by: string,
): Promise<void> {
  const entries = await readVersions(clientId, projectId, agent);
  const last = entries[entries.length - 1];
  if (!last) return;

  last.validated_at = new Date().toISOString();
  last.validated_by = by;
  await writeManifest(clientId, projectId, agent, entries);
}

/** Retire l'estampille de validation, quel que soit le rang de la version. */
export async function clearValidatedMark(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
): Promise<void> {
  const entries = await readVersions(clientId, projectId, agent);
  const validated = entries.filter((entry) => entry.validated_at !== null);
  if (validated.length === 0) return;

  for (const entry of validated) {
    entry.validated_at = null;
    entry.validated_by = null;
  }
  await writeManifest(clientId, projectId, agent, entries);
}

/** Contenu brut des fichiers d'une version, indexé par chemin relatif. */
export async function readVersionFiles(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
  version: number,
): Promise<Map<string, string>> {
  const root = versionsRoot(clientId, projectId, agent);
  const entries = await readVersions(clientId, projectId, agent);
  const manifest = entries.find((entry) => entry.version === version);
  if (!manifest) return new Map();

  const read = await Promise.all(
    manifest.files.map(async (name): Promise<[string, string] | null> => {
      const hash = manifest.blobs?.[name];
      const source = hash ? blobPath(root, hash) : path.join(root, pad(version), name);
      try {
        return [name, await fs.readFile(source, "utf8")];
      } catch {
        // Version incomplète sur le disque : le fichier est simplement absent
        // de la comparaison, il n'y a rien à réparer.
        return null;
      }
    }),
  );

  return new Map(read.filter((pair): pair is [string, string] => pair !== null));
}

function blobPath(root: string, hash: string): string {
  // Deux niveaux : un dossier de plusieurs milliers d'entrées à plat se
  // parcourt mal, sur Windows comme sur macOS.
  return path.join(root, BLOBS_DIR, hash.slice(0, 2), hash.slice(2));
}

/**
 * Écrit un contenu sous son empreinte, sauf s'il y est déjà — c'est là que se
 * fait toute l'économie. Le drapeau `wx` échoue si le fichier existe : deux
 * exécutions simultanées ne peuvent pas se marcher dessus, et de toute façon
 * elles écriraient les mêmes octets.
 */
async function storeBlob(root: string, content: Buffer): Promise<string> {
  const hash = createHash("sha256").update(content).digest("hex");
  const target = blobPath(root, hash);

  try {
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content, { flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }

  return hash;
}

function pad(version: number): string {
  return String(version).padStart(3, "0");
}
