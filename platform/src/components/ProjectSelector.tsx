"use client";

import { useRef } from "react";

import { selectProjectAction } from "@/app/actions";
import type { ClientRef, ProjectRef } from "@/lib/projects";

/**
 * Sélecteur client → projet. Un changement soumet immédiatement le formulaire,
 * le projet actif est mémorisé dans un cookie côté serveur.
 */
export function ProjectSelector({
  clients,
  active,
}: {
  clients: ClientRef[];
  active: ProjectRef | null;
}) {
  const form = useRef<HTMLFormElement>(null);
  const value = active ? `${active.clientId}/${active.projectId}` : "";

  return (
    <form ref={form} action={selectProjectAction}>
      <label htmlFor="project" className="gravure faible block text-[0.625rem]">
        Changer de projet
      </label>
      <div className="mt-1 flex gap-2">
        <select
          id="project"
          name="project"
          defaultValue={value}
          onChange={() => form.current?.requestSubmit()}
          className="arete border bg-transparent px-3 py-2 font-mono text-xs"
        >
          {clients.map((client) => (
            <optgroup key={client.clientId} label={client.label}>
              {client.projects.map((project) => (
                <option
                  key={`${client.clientId}/${project.projectId}`}
                  value={`${client.clientId}/${project.projectId}`}
                >
                  {project.projectId} — {project.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <noscript>
          <button type="submit" className="gravure arete border px-3 py-2 text-xs">
            Changer
          </button>
        </noscript>
      </div>
    </form>
  );
}
