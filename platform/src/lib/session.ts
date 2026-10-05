import { cookies } from "next/headers";
import "server-only";

import { type ProjectRef, defaultProject, projectExists } from "@/lib/projects";

/**
 * Projet actif, mémorisé dans un cookie.
 *
 * La plateforme est interne et mono-utilisateur à ce stade : un sélecteur en
 * haut de page suffit, pas d'authentification.
 */

const COOKIE = "ssi-active-project";

/** Exposé pour les actions qui doivent oublier le projet actif. */
export const PROJECT_COOKIE_NAME = COOKIE;

export async function readActiveProject(): Promise<ProjectRef | null> {
  const store = await cookies();
  const raw = store.get(COOKIE)?.value;

  if (raw) {
    const [clientId, projectId] = raw.split("/");
    if (clientId && projectId && (await projectExists(clientId, projectId))) {
      const { readProjectContext } = await import("@/lib/projects");
      const context = await readProjectContext(clientId, projectId);
      return context.ref;
    }
  }

  return defaultProject();
}

export function projectCookie(clientId: string, projectId: string): { name: string; value: string } {
  return { name: COOKIE, value: `${clientId}/${projectId}` };
}
