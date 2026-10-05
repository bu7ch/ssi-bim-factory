"use client";

import { useActionState } from "react";

import { type ActionState, archiveProjectAction } from "@/app/actions";

/**
 * Sortie du projet actif du périmètre de la plateforme.
 *
 * Le libellé dit « archiver » et non « supprimer », parce que c'est ce qui se
 * passe : le dossier est déplacé, pas effacé. Un projet porte ses journaux de
 * validation, ses contournements motivés et ses pièces contractuelles — ces
 * artefacts survivent à l'affaire.
 *
 * La confirmation reprend le code du projet. C'est le seul garde-fou, et il est
 * volontairement manuel : le geste est rare, et une liste déroulante mal
 * recliquée ne doit pas pouvoir le déclencher.
 */

const IDLE: ActionState = { ok: true, message: "" };

export function ArchiveProjectForm({
  clientId,
  projectId,
}: {
  clientId: string;
  projectId: string;
}) {
  const [result, action, pending] = useActionState(archiveProjectAction, IDLE);

  return (
    <details className="plaque">
      <summary className="gravure cursor-pointer px-4 py-2.5 text-[0.6875rem]">
        Archiver ce projet
      </summary>

      <form action={action} className="arete space-y-4 border-t px-4 py-4">
        <input type="hidden" name="clientId" value={clientId} />
        <input type="hidden" name="projectId" value={projectId} />

        <p className="faible text-xs">
          Le dossier part dans{" "}
          <code className="font-mono">
            clients/{clientId}/archived/{projectId}/
          </code>
          . Le projet quitte le sélecteur ; rien n&apos;est supprimé — sorties d&apos;agents,
          journaux de validation, rapports d&apos;audit et pièces contractuelles partent avec lui.
        </p>

        <label className="block">
          <span className="gravure faible block text-[0.625rem]">Motif (facultatif)</span>
          <textarea
            name="reason"
            rows={2}
            placeholder="Affaire perdue, projet soldé, doublon de saisie…"
            className="arete mt-1 w-full border bg-transparent px-2.5 py-1.5 text-xs"
          />
          <span className="faible mt-1 block text-[0.625rem]">
            Inscrit dans l&apos;<code className="font-mono">ARCHIVE.md</code> du dossier déplacé.
          </span>
        </label>

        <label className="block">
          <span className="gravure faible block text-[0.625rem]">
            Saisissez <code className="font-mono">{projectId}</code> pour confirmer
          </span>
          <input
            name="confirm"
            required
            autoComplete="off"
            spellCheck={false}
            placeholder={projectId}
            className="arete mt-1 w-full border bg-transparent px-2.5 py-1.5 font-mono text-xs"
          />
        </label>

        <button
          type="submit"
          disabled={pending}
          className="gravure bg-alarme hover:bg-alarme-ink px-4 py-2 text-[0.6875rem] text-white transition-colors disabled:opacity-35"
        >
          {pending ? "Archivage…" : "Archiver ce projet"}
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
          Pour remettre le projet en service, redéplacez son dossier dans{" "}
          <code className="font-mono">clients/{clientId}/projects/</code> et supprimez son{" "}
          <code className="font-mono">ARCHIVE.md</code>. Il reparaît au rechargement.
        </p>
      </form>
    </details>
  );
}
