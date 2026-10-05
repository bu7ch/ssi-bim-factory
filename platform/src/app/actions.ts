"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { clearConversation, sendMessage } from "@/lib/chat";
import { archiveProject, createProject, updateProject } from "@/lib/scaffold";
import { assertSafeId } from "@/lib/paths";
import { listClients } from "@/lib/projects";
import { PROJECT_COOKIE_NAME, projectCookie } from "@/lib/session";
import {
  answerVigilance,
  assertSlug,
  executeInRevit,
  invalidateAgent,
  overrideAgent,
  resetAgent,
  runStep,
  skipAgent,
  unskipAgent,
  validateAgent,
} from "@/lib/runner";

/**
 * Actions serveur de la plateforme. Toutes revalident les pages concernées :
 * l'état de la chaîne est lu sur le système de fichiers à chaque rendu.
 */

export interface ActionState {
  ok: boolean;
  message: string;
}

function refresh(slug?: string): void {
  revalidatePath("/");
  revalidatePath("/audit");
  if (slug) revalidatePath(`/agents/${slug}`);
}

/** Mémorise le projet actif, ou l'oublie quand il n'en reste aucun. */
async function setActiveProject(
  ref: { clientId: string; projectId: string } | null,
): Promise<void> {
  const store = await cookies();

  if (!ref) {
    store.delete(PROJECT_COOKIE_NAME);
    return;
  }

  const cookie = projectCookie(ref.clientId, ref.projectId);
  store.set(cookie.name, cookie.value, { httpOnly: true, sameSite: "lax", path: "/" });
}

function target(formData: FormData): { clientId: string; projectId: string; slug: string } {
  const clientId = String(formData.get("clientId") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  const slug = String(formData.get("slug") ?? "");

  assertSafeId(clientId, "client");
  assertSafeId(projectId, "projet");
  assertSafeId(slug, "agent");

  return { clientId, projectId, slug };
}

export async function selectProjectAction(formData: FormData): Promise<void> {
  const [clientId, projectId] = String(formData.get("project") ?? "").split("/");
  if (!clientId || !projectId) return;

  assertSafeId(clientId, "client");
  assertSafeId(projectId, "projet");

  await setActiveProject({ clientId, projectId });

  refresh();
}

export async function runAgentAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { clientId, projectId, slug } = target(formData);
  const stepId = optional(formData.get("stepId"));
  const scenarioId = optional(formData.get("scenarioId"));

  try {
    // `runStep` aiguille : certaines sous-étapes sont des scripts déterministes
    // plutôt que des appels au modèle. Le runner sait lesquelles.
    const result = await runStep({ clientId, projectId, slug, stepId, scenarioId });

    refresh(slug);
    return {
      ok: result.ok,
      message: result.ok
        ? `${result.files.length} fichier(s) produit(s) : ${result.files.join(", ")}`
        : (result.error ?? "Exécution en échec."),
    };
  } catch (error) {
    return { ok: false, message: messageOf(error) };
  }
}

/**
 * Envoie une spécification validée au pont pyRevit, qui l'exécute dans la
 * maquette ouverte. L'essai à blanc résout et vérifie tout sans rien écrire —
 * c'est le premier clic à faire, et le seul qui soit sans conséquence.
 */
export async function executeInRevitAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { clientId, projectId, slug } = target(formData);
  const operation = String(formData.get("operation") ?? "");
  const dryRun = String(formData.get("dryRun") ?? "") === "1";

  try {
    const outcome = await executeInRevit({ clientId, projectId, slug, operation, dryRun });
    refresh(slug);
    return { ok: outcome.ok, message: outcome.message };
  } catch (error) {
    return { ok: false, message: messageOf(error) };
  }
}

export async function validateAgentAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { clientId, projectId, slug } = target(formData);

  try {
    await validateAgent({ clientId, projectId, slug });
    refresh(slug);
    return { ok: true, message: "Sortie validée — les agents aval sont débloqués." };
  } catch (error) {
    return { ok: false, message: messageOf(error) };
  }
}

export async function invalidateAgentAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { clientId, projectId, slug } = target(formData);

  try {
    await invalidateAgent({ clientId, projectId, slug });
    refresh(slug);
    return { ok: true, message: "Validation retirée — les agents aval sont rebloqués." };
  } catch (error) {
    return { ok: false, message: messageOf(error) };
  }
}

export async function overrideAgentAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { clientId, projectId, slug } = target(formData);
  const reason = String(formData.get("reason") ?? "").trim();

  if (reason.length < 5) {
    return { ok: false, message: "Un motif explicite est requis : le contournement est journalisé." };
  }

  try {
    await overrideAgent({ clientId, projectId, slug, reason });
    refresh(slug);
    return { ok: true, message: "Contournement enregistré dans le journal du projet." };
  } catch (error) {
    return { ok: false, message: messageOf(error) };
  }
}

/**
 * Sort un agent du périmètre du projet. Le motif est obligatoire : c'est une
 * réduction de ce que le bureau d'études livre, elle figure au dossier.
 */
export async function skipAgentAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { clientId, projectId, slug } = target(formData);
  const reason = String(formData.get("reason") ?? "").trim();

  if (reason.length < 5) {
    return { ok: false, message: "Un motif est requis : c'est une réduction de périmètre." };
  }

  try {
    await skipAgent({ clientId, projectId, slug, reason });
    refresh(slug);
    return { ok: true, message: "Agent déclaré sans objet — les voies aval sont débloquées." };
  } catch (error) {
    return { ok: false, message: messageOf(error) };
  }
}

export async function unskipAgentAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { clientId, projectId, slug } = target(formData);

  try {
    await unskipAgent({ clientId, projectId, slug });
    refresh(slug);
    return { ok: true, message: "Agent remis au périmètre du projet." };
  } catch (error) {
    return { ok: false, message: messageOf(error) };
  }
}

export async function resetAgentAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { clientId, projectId, slug } = target(formData);

  try {
    await resetAgent({ clientId, projectId, slug });
    refresh(slug);
    return { ok: true, message: "Sorties supprimées." };
  } catch (error) {
    return { ok: false, message: messageOf(error) };
  }
}

/**
 * Crée un projet, et le client au passage s'il n'existe pas encore. Bascule
 * ensuite le projet actif sur le nouveau : on arrive directement sur son
 * tableau, tout bloqué sauf la voie 01.
 */
export async function createProjectAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const result = await createProject({
      clientId: String(formData.get("clientId") ?? "").trim() || null,
      newClientName: String(formData.get("newClientName") ?? ""),
      projectCode: String(formData.get("projectCode") ?? ""),
      projectTitle: String(formData.get("projectTitle") ?? ""),
      sharedParameterPrefix: String(formData.get("sharedParameterPrefix") ?? ""),
    });

    await setActiveProject({ clientId: result.clientId, projectId: result.projectId });

    refresh();
    return {
      ok: true,
      message:
        `Projet ${result.clientId}/${result.projectId} créé` +
        `${result.clientCreated ? ", avec son client" : ""}. ` +
        `Complétez les TODO de project.md pour que les agents travaillent sur du concret.`,
    };
  } catch (error) {
    return { ok: false, message: messageOf(error) };
  }
}

/**
 * Modifie l'intitulé et le préfixe d'un projet existant. Aucun dossier n'est
 * déplacé : seules deux lignes de `project.md` sont réécrites.
 */
export async function updateProjectAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const clientId = String(formData.get("clientId") ?? "");
  const projectId = String(formData.get("projectId") ?? "");

  try {
    assertSafeId(clientId, "client");
    assertSafeId(projectId, "projet");

    await updateProject({
      clientId,
      projectId,
      projectTitle: String(formData.get("projectTitle") ?? ""),
      sharedParameterPrefix: String(formData.get("sharedParameterPrefix") ?? ""),
    });

    refresh();
    return { ok: true, message: "Projet mis à jour." };
  } catch (error) {
    return { ok: false, message: messageOf(error) };
  }
}

/**
 * Archive le projet actif : son dossier quitte `projects/`, le sélecteur ne le
 * propose plus, et rien n'est supprimé. La confirmation reprend le code du
 * projet — retirer une affaire du périmètre ne doit pas tenir à un clic mal
 * placé.
 */
export async function archiveProjectAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const clientId = String(formData.get("clientId") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  const confirmation = String(formData.get("confirm") ?? "").trim();

  try {
    assertSafeId(clientId, "client");
    assertSafeId(projectId, "projet");

    if (confirmation !== projectId) {
      return { ok: false, message: `Saisissez « ${projectId} » pour confirmer l'archivage.` };
    }

    const result = await archiveProject({
      clientId,
      projectId,
      reason: String(formData.get("reason") ?? ""),
    });

    // Le projet actif vient de quitter le périmètre : on bascule sur le premier
    // qui reste, ou on oublie la sélection s'il n'en reste aucun — la page
    // d'accueil retombe alors sur son écran de premier démarrage.
    const clients = await listClients();
    await setActiveProject(clients[0]?.projects[0] ?? null);

    refresh();
    return {
      ok: true,
      message: `Projet archivé dans ${result.archivedPath}. Rien n'a été supprimé.`,
    };
  } catch (error) {
    return { ok: false, message: messageOf(error) };
  }
}

/**
 * Tranche un point de vigilance. Chaque réponse est journalisée avec l'énoncé
 * concerné : c'est ce qui rend l'acceptation attribuable plus tard.
 */
export async function answerVigilanceAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { clientId, projectId, slug } = target(formData);
  const pointId = String(formData.get("pointId") ?? "");
  const verdict = String(formData.get("verdict") ?? "");

  if (verdict !== "accepted" && verdict !== "arbitrated" && verdict !== "to_correct") {
    return { ok: false, message: "Réponse inconnue." };
  }

  try {
    const point = await answerVigilance({
      clientId,
      projectId,
      slug,
      pointId,
      verdict,
      comment: String(formData.get("comment") ?? ""),
    });

    refresh(slug);
    return { ok: true, message: `Point tranché : ${point.verdict}.` };
  } catch (error) {
    return { ok: false, message: messageOf(error) };
  }
}

export async function sendChatMessageAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { clientId, projectId, slug } = target(formData);
  const message = String(formData.get("message") ?? "").trim();

  if (message.length < 2) {
    return { ok: false, message: "Message vide." };
  }

  try {
    const result = await sendMessage(clientId, projectId, assertSlug(slug), message);
    refresh(slug);
    return {
      ok: result.ok,
      message: result.ok ? "Réponse reçue." : result.reply.content,
    };
  } catch (error) {
    return { ok: false, message: messageOf(error) };
  }
}

export async function clearChatAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { clientId, projectId, slug } = target(formData);

  try {
    await clearConversation(clientId, projectId, assertSlug(slug));
    refresh(slug);
    return { ok: true, message: "Conversation effacée." };
  } catch (error) {
    return { ok: false, message: messageOf(error) };
  }
}

function optional(value: FormDataEntryValue | null): string | undefined {
  const text = value === null ? "" : String(value).trim();
  return text.length > 0 ? text : undefined;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
