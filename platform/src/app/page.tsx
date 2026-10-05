import { ArchiveProjectForm } from "@/components/ArchiveProjectForm";
import { Dashboard } from "@/components/Dashboard";
import { EditProjectForm } from "@/components/EditProjectForm";
import { NewProjectForm } from "@/components/NewProjectForm";
import { ProjectSelector } from "@/components/ProjectSelector";
import { brand } from "@/config/brand";
import { demoReason, isDemoMode } from "@/lib/dataSources";
import { listClients, readProjectContext } from "@/lib/projects";
import { readActiveProject } from "@/lib/session";
import { buildWorkflow } from "@/lib/workflow";

export const dynamic = "force-dynamic";

/**
 * Pas de bandeau d'accroche : sur un poste de pilotage, ce qu'on vient
 * chercher c'est l'état de la chaîne. Le tableau de signalisation est
 * l'ouverture de la page.
 */
export default async function HomePage() {
  const [clients, active] = await Promise.all([listClients(), readActiveProject()]);

  if (!active) return <EmptyState defaultPrefix={brand.sharedParameterPrefix} />;

  const [context, snapshot] = await Promise.all([
    readProjectContext(active.clientId, active.projectId),
    buildWorkflow(active.clientId, active.projectId),
  ]);

  const manquants = context.documents.filter((document) => !document.present).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <p className="gravure faible text-[0.625rem]">Projet actif</p>
          <h1 className="gravure mt-1 text-2xl leading-none">{context.ref.title}</h1>
          <p className="faible mt-2 font-mono text-xs">
            {active.clientId} / {active.projectId} · préfixe {context.sharedParameterPrefix}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <ProjectSelector clients={clients} active={active} />
          <div className="w-64 space-y-2">
            <NewProjectForm clients={clients} defaultPrefix={brand.sharedParameterPrefix} />
            <EditProjectForm
              clientId={active.clientId}
              projectId={active.projectId}
              label={context.ref.label}
              prefix={context.sharedParameterPrefix}
            />
            <ArchiveProjectForm clientId={active.clientId} projectId={active.projectId} />
          </div>
        </div>
      </div>

      {isDemoMode() ? (
        <p className="plaque border-l-derangement border-l-2 px-4 py-3 text-xs">
          <span className="gravure text-derangement-ink dark:text-derangement">
            Mode démonstration
          </span>
          <span className="faible"> — {demoReason()}. </span>
          Les agents servent des réponses pré-écrites. Renseignez{" "}
          <code className="font-mono">ANTHROPIC_API_KEY</code> dans{" "}
          <code className="font-mono">platform/.env.local</code> pour qu&apos;ils raisonnent sur vos
          documents.
        </p>
      ) : null}

      <Dashboard snapshot={snapshot} />

      <section className="plaque p-5">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
          <h2 className="gravure text-sm">Contexte projet</h2>
          <p className="faible text-xs">
            Lu par les agents au démarrage, dans{" "}
            <code className="font-mono">
              clients/{active.clientId}/projects/{active.projectId}/
            </code>
          </p>
        </div>

        <ul className="mt-4 grid gap-px sm:grid-cols-2">
          {context.documents.map((document) => (
            <li key={document.file} className="arete py-3 sm:border-l sm:px-4 sm:odd:border-l-0">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden
                  className={`voyant ${document.present ? "text-veille" : "voyant-eteint"}`}
                />
                <span className="gravure text-xs">{document.label}</span>
                <code className="faible ml-auto font-mono text-[0.6875rem]">{document.file}</code>
              </div>
              <p className="faible mt-1.5 pl-[1.4rem] text-xs">{document.description}</p>
            </li>
          ))}
        </ul>

        <p className="faible arete mt-4 border-t pt-3 text-xs">
          {context.datasheets.length} fiche{context.datasheets.length > 1 ? "s" : ""} technique
          {context.datasheets.length > 1 ? "s" : ""} constructeur ·{" "}
          {manquants === 0
            ? "contexte complet"
            : `${manquants} document${manquants > 1 ? "s" : ""} à fournir avant de passer au réel`}
        </p>
      </section>
    </div>
  );
}

/**
 * Premier démarrage : aucun projet sur le disque. Le formulaire de création est
 * la seule sortie proposée — renvoyer le projeteur vers un terminal ferait
 * dépendre l'installation du shell de la machine, et les postes du bureau
 * d'études tournent sous Windows.
 */
function EmptyState({ defaultPrefix }: { defaultPrefix: string }) {
  return (
    <section className="plaque max-w-xl p-6">
      <h1 className="gravure text-lg">Aucun projet détecté</h1>
      <p className="faible mt-2 text-sm">
        Créez le premier ci-dessous : la plateforme copie le modèle vide et bascule dessus. Le
        guide complet est dans <code className="font-mono">docs/GETTING-STARTED.md</code>.
      </p>
      <div className="mt-5">
        <NewProjectForm clients={[]} defaultPrefix={defaultPrefix} open />
      </div>
    </section>
  );
}
