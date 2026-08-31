"use client";

import { useActionState, useState } from "react";

import { type ActionState, createProjectAction } from "@/app/actions";
import type { ClientRef } from "@/lib/projects";
import { slugify } from "@/lib/slug";

/**
 * Création d'un projet, et du client au passage s'il est nouveau.
 *
 * L'identifiant de dossier n'est jamais deviné en silence : le nom saisi est
 * translittéré sous les yeux du projeteur avant qu'il ne valide.
 */

const IDLE: ActionState = { ok: true, message: "" };
const NOUVEAU = "__nouveau__";

export function NewProjectForm({
  clients,
  defaultPrefix,
  open = false,
}: {
  clients: ClientRef[];
  defaultPrefix: string;
  /** Déplié d'emblée quand la création est la seule action possible. */
  open?: boolean;
}) {
  const [result, action, pending] = useActionState(createProjectAction, IDLE);
  const [clientChoice, setClientChoice] = useState(clients[0]?.clientId ?? NOUVEAU);
  const [newClientName, setNewClientName] = useState("");
  const [projectCode, setProjectCode] = useState("");

  const creatingClient = clientChoice === NOUVEAU;
  const clientSlug = slugify(newClientName);
  const codeInvalide = projectCode.length > 0 && !/^[A-Za-z0-9._-]+$/.test(projectCode);

  return (
    <details className="plaque" open={open}>
      <summary className="gravure cursor-pointer px-4 py-2.5 text-[0.6875rem]">
        Nouveau projet
      </summary>

      <form action={action} className="arete space-y-4 border-t px-4 py-4">
        <Champ label="Client">
          <select
            name={creatingClient ? "clientChoice" : "clientId"}
            value={clientChoice}
            onChange={(event) => setClientChoice(event.target.value)}
            className="arete w-full border bg-transparent px-2.5 py-1.5 font-mono text-xs"
          >
            {clients.map((client) => (
              <option key={client.clientId} value={client.clientId}>
                {client.label}
              </option>
            ))}
            <option value={NOUVEAU}>— Nouveau client…</option>
          </select>
        </Champ>

        {creatingClient ? (
          <Champ label="Nom du nouveau client">
            <input
              name="newClientName"
              value={newClientName}
              onChange={(event) => setNewClientName(event.target.value)}
              required
              placeholder="Client Exemple"
              className="arete w-full border bg-transparent px-2.5 py-1.5 text-xs"
            />
            <p className="faible mt-1 font-mono text-[0.625rem]">
              {clientSlug ? `clients/${clientSlug}/` : "dossier : en attente du nom"}
            </p>
          </Champ>
        ) : null}

        <Champ label="Code du projet">
          <input
            name="projectCode"
            value={projectCode}
            onChange={(event) => setProjectCode(event.target.value)}
            required
            placeholder="DC-NORD-01"
            className="arete w-full border bg-transparent px-2.5 py-1.5 font-mono text-xs"
          />
          <p
            className={`mt-1 font-mono text-[0.625rem] ${
              codeInvalide ? "text-alarme-ink dark:text-alarme" : "faible"
            }`}
          >
            {codeInvalide
              ? "Ni espace ni accent — lettres, chiffres, tiret, point, souligné."
              : "Sert de nom de dossier, repris tel quel."}
          </p>
        </Champ>

        <Champ label="Intitulé">
          <input
            name="projectTitle"
            required
            placeholder="Data Center Nord"
            className="arete w-full border bg-transparent px-2.5 py-1.5 text-xs"
          />
        </Champ>

        <Champ label="Préfixe paramètres partagés">
          <input
            name="sharedParameterPrefix"
            defaultValue={defaultPrefix}
            className="arete w-full border bg-transparent px-2.5 py-1.5 font-mono text-xs"
          />
          <p className="faible mt-1 text-[0.625rem]">
            Code de l&apos;entreprise responsable du lot SSI, selon la convention BIM du projet.
          </p>
        </Champ>

        <button
          type="submit"
          disabled={pending || codeInvalide}
          className="gravure bg-essai hover:bg-essai-ink px-4 py-2 text-[0.6875rem] text-white transition-colors disabled:opacity-35"
        >
          {pending ? "Création…" : "Créer le projet"}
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
          Copie <code className="font-mono">clients/_template/</code> et bascule sur le nouveau
          projet. Guide complet : <code className="font-mono">docs/GETTING-STARTED.md</code>.
        </p>
      </form>
    </details>
  );
}

function Champ({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="gravure faible block text-[0.625rem]">{label}</span>
      <span className="mt-1 block">{children}</span>
    </label>
  );
}
