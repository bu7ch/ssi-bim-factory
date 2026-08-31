import fs from "node:fs/promises";
import path from "node:path";
import "server-only";

import { brand } from "@/config/brand";
import { assertSafeId, clientDir, clientsDir, isSafeId, projectDir } from "@/lib/paths";

/**
 * Découverte des clients et projets sur le système de fichiers.
 *
 * Arborescence : `clients/{client}/projects/{projet}/`. Aucun index, aucune
 * base : ajouter un dossier suffit, la plateforme le détecte au rechargement.
 */

export const TEMPLATE_CLIENT = "_template";

export interface ProjectRef {
  clientId: string;
  projectId: string;
  /** Titre complet lu dans le premier titre markdown de `project.md`. */
  title: string;
  /**
   * Intitulé seul, débarrassé du code du projet que le titre porte déjà.
   * C'est lui qu'on affiche là où le code est montré à côté, et lui qu'on
   * pré-remplit dans le formulaire d'édition.
   */
  label: string;
}

/** « DC-NORD-01 — Data Center Nord » → « Data Center Nord ». */
export function stripProjectCode(projectId: string, title: string): string {
  const escaped = projectId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`^${escaped}\\s*[—–-]\\s*(.+)$`, "i").exec(title.trim());
  return (match?.[1] ?? title).trim();
}

export interface ClientRef {
  clientId: string;
  label: string;
  projects: ProjectRef[];
}

/** Documents de contexte lus par les agents au démarrage. */
export interface ContextDocument {
  file: string;
  label: string;
  present: boolean;
  /** Contenu, uniquement pour les documents texte présents. */
  content: string | null;
  description: string;
}

export interface ProjectContext {
  ref: ProjectRef;
  documents: ContextDocument[];
  datasheets: string[];
  /** Préfixe des paramètres partagés applicable au projet. */
  sharedParameterPrefix: string;
}

export async function listClients(): Promise<ClientRef[]> {
  const entries = await readDirs(clientsDir());

  const clients = await Promise.all(
    entries
      .filter((name) => name !== TEMPLATE_CLIENT && isSafeId(name))
      .map(async (clientId): Promise<ClientRef> => ({
        clientId,
        label: await clientLabel(clientId),
        projects: await listProjects(clientId),
      })),
  );

  return clients
    .filter((client) => client.projects.length > 0)
    .sort((a, b) => a.label.localeCompare(b.label));
}

export async function listProjects(clientId: string): Promise<ProjectRef[]> {
  assertSafeId(clientId, "client");
  const dir = path.join(clientDir(clientId), "projects");
  const entries = await readDirs(dir);

  const projects = await Promise.all(
    entries
      .filter(isSafeId)
      .map(async (projectId): Promise<ProjectRef> => {
        const title = await projectTitle(clientId, projectId);
        return { clientId, projectId, title, label: stripProjectCode(projectId, title) };
      }),
  );

  return projects.sort((a, b) => a.projectId.localeCompare(b.projectId));
}

/** Premier projet disponible, utilisé comme sélection par défaut. */
export async function defaultProject(): Promise<ProjectRef | null> {
  const clients = await listClients();
  return clients[0]?.projects[0] ?? null;
}

export async function projectExists(clientId: string, projectId: string): Promise<boolean> {
  if (!isSafeId(clientId) || !isSafeId(projectId)) return false;
  try {
    const stats = await fs.stat(projectDir(clientId, projectId));
    return stats.isDirectory();
  } catch {
    return false;
  }
}

const CONTEXT_DOCUMENTS: ReadonlyArray<{ file: string; label: string; description: string }> = [
  {
    file: "project.md",
    label: "Fiche projet",
    description: "Type d'établissement, phasage, constructeur retenu, contraintes majeures. Lue par tous les agents.",
  },
  {
    file: "bim-convention.md",
    label: "Convention BIM — extrait exploitable",
    description:
      "Règles de nommage transcrites en texte : fichiers, vues, niveaux, filtres, préfixe des paramètres partagés. C'est cet extrait que lisent les agents — le PDF, lui, n'est pas transmis au modèle.",
  },
  {
    file: "bim-convention.pdf",
    label: "Convention BIM — document contractuel",
    description:
      "Le document signé, qui fait foi. Sa présence est constatée, son contenu n'est pas extrait : c'est le rôle de l'extrait ci-dessus.",
  },
  {
    file: "cctp.pdf",
    label: "CCTP",
    description: "Prescriptions techniques du projet. Lues par les Agents 4, 5, 6 et 10.",
  },
  {
    file: "ccfssi.pdf",
    label: "CCFSSI",
    description: "Cahier des charges fonctionnel SSI. Lu par les Agents 3, 4 et 5.",
  },
  {
    file: "constructor-rules.md",
    label: "Règles constructeur",
    description: "Format d'adresse, limites par boucle, plages réservées. Indispensable à l'Agent 7.",
  },
  {
    file: "deliverables-list.json",
    label: "Liste des livrables",
    description: "Feuilles, nomenclatures et tableaux attendus. Lue par l'Agent 1 puis par l'Agent 8.",
  },
];

const TEXT_EXTENSIONS = [".md", ".json", ".txt"];

export async function readProjectContext(
  clientId: string,
  projectId: string,
): Promise<ProjectContext> {
  assertSafeId(clientId, "client");
  assertSafeId(projectId, "projet");
  const dir = projectDir(clientId, projectId);

  const documents = await Promise.all(
    CONTEXT_DOCUMENTS.map(async (document): Promise<ContextDocument> => {
      const target = path.join(dir, document.file);
      const readable = TEXT_EXTENSIONS.some((extension) => document.file.endsWith(extension));

      let content: string | null = null;
      let present = false;
      try {
        if (readable) {
          content = await fs.readFile(target, "utf8");
          present = content.trim().length > 0;
        } else {
          const stats = await fs.stat(target);
          present = stats.size > 0;
        }
      } catch {
        present = false;
      }

      return { ...document, present, content };
    }),
  );

  const datasheets = (await readEntries(path.join(dir, "constructor-datasheets")))
    .filter((name) => !name.startsWith("."))
    .sort();

  const projectMarkdown = documents.find((document) => document.file === "project.md")?.content ?? "";

  const title = titleFromMarkdown(projectMarkdown) ?? projectId;

  return {
    ref: { clientId, projectId, title, label: stripProjectCode(projectId, title) },
    documents,
    datasheets,
    sharedParameterPrefix: extractPrefix(projectMarkdown) ?? brand.sharedParameterPrefix,
  };
}

/**
 * Le préfixe des paramètres partagés est une donnée de contexte projet : un
 * projet peut surcharger la valeur par défaut de `brand.ts` en déclarant
 * « Préfixe paramètres partagés : XXX_ » dans son `project.md`.
 */
function extractPrefix(markdown: string): string | null {
  const match = /pr[ée]fixe\s+param[èe]tres\s+partag[ée]s\s*:\s*`?([A-Za-z0-9_]+)`?/i.exec(markdown);
  return match?.[1] ?? null;
}

function titleFromMarkdown(markdown: string): string | null {
  const match = /^#\s+(.+)$/m.exec(markdown);
  return match?.[1]?.trim() ?? null;
}

async function clientLabel(clientId: string): Promise<string> {
  try {
    const markdown = await fs.readFile(path.join(clientDir(clientId), "brand.md"), "utf8");
    return titleFromMarkdown(markdown) ?? clientId;
  } catch {
    return clientId;
  }
}

async function projectTitle(clientId: string, projectId: string): Promise<string> {
  try {
    const markdown = await fs.readFile(path.join(projectDir(clientId, projectId), "project.md"), "utf8");
    return titleFromMarkdown(markdown) ?? projectId;
  } catch {
    return projectId;
  }
}

async function readDirs(dir: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  } catch {
    return [];
  }
}

async function readEntries(dir: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    return entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
  } catch {
    return [];
  }
}
