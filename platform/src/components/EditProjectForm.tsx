"use client";

import { useActionState } from "react";

import { type ActionState, updateProjectAction } from "@/app/actions";

/**
 * Édition de l'identité du projet actif.
 *
 * Ne touche que deux lignes de `project.md` : le titre et le préfixe des
 * paramètres partagés. Le code du projet reste figé — c'est le nom du dossier,
 * et le déplacer emporterait `outputs/` avec ses journaux et ses conversations.
 */

const IDLE: ActionState = { ok: true, message: "" };

export function EditProjectForm({
  clientId,
  projectId,
  label,
  prefix,
}: {
  clientId: string;
  projectId: string;
  /** Intitulé seul, sans le code que porte déjà le titre. */
  label: string;
  prefix: string;
}) {
  const [result, action, pending] = useActionState(updateProjectAction, IDLE);

  return (
    <details className="plaque">
      <summary className="gravure cursor-pointer px-4 py-2.5 text-[0.6875rem]">
        Modifier ce projet
      </summary>

      <form action={action} className="arete space-y-4 border-t px-4 py-4">
        <input type="hidden" name="clientId" value={clientId} />
        <input type="hidden" name="projectId" value={projectId} />

        <div>
          <span className="gravure faible block text-[0.625rem]">Code du projet</span>
          <p className="mt-1 font-mono text-xs">{projectId}</p>
          <p className="faible mt-1 text-[0.625rem]">
            Figé : c&apos;est le nom du dossier. Le changer déplacerait les sorties, les journaux
            de validation et les conversations.
          </p>
        </div>

        <label className="block">
          <span className="gravure faible block text-[0.625rem]">Intitulé</span>
          <input
            name="projectTitle"
            defaultValue={label}
            required
            className="arete mt-1 w-full border bg-transparent px-2.5 py-1.5 text-xs"
          />
        </label>

        <label className="block">
          <span className="gravure faible block text-[0.625rem]">Préfixe paramètres partagés</span>
          <input
            name="sharedParameterPrefix"
            defaultValue={prefix}
            className="arete mt-1 w-full border bg-transparent px-2.5 py-1.5 font-mono text-xs"
          />
        </label>

        <button
          type="submit"
          disabled={pending}
          className="gravure bg-essai hover:bg-essai-ink px-4 py-2 text-[0.6875rem] text-white transition-colors disabled:opacity-35"
        >
          {pending ? "Enregistrement…" : "Enregistrer"}
        </button>

        {result.message ? (
          <p
            className={`border-l-2 px-3 py-2 text-xs ${
              result.ok ? "border-l-veille" : "border-l-alarme"
            }`}
          >
            {result.message}
          </p>
        ) : null}

        <p className="faible arete border-t pt-3 text-xs">
          Seules ces deux lignes de <code className="font-mono">project.md</code> sont réécrites.
          Le reste du fichier — vos sections, vos extraits de CCTP, vos TODO — est conservé mot
          pour mot.
        </p>
      </form>
    </details>
  );
}
