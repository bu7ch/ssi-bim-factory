"use client";

import { useActionState } from "react";

import {
  type ActionState,
  invalidateAgentAction,
  overrideAgentAction,
  resetAgentAction,
  runAgentAction,
  skipAgentAction,
  unskipAgentAction,
  validateAgentAction,
} from "@/app/actions";
import type { AgentStep } from "@/lib/agents";
import type { WorkflowState } from "@/lib/workflow";

/**
 * Commandes d'une voie. Les couleurs reprennent le vocabulaire des voyants :
 * essai pour lancer, veille pour valider, alarme pour le contournement.
 */

const IDLE: ActionState = { ok: true, message: "" };

const BOUTON = "gravure px-4 py-2 text-[0.6875rem] transition-colors disabled:opacity-35";
const BOUTON_PLAT = `${BOUTON} arete border hover:bg-tole-100 dark:hover:bg-tole-900`;

export interface AgentControlsProps {
  clientId: string;
  projectId: string;
  slug: string;
  state: WorkflowState;
  canRun: boolean;
  blockedByLabel: string;
  hasOutputs: boolean;
  steps?: AgentStep[];
  /** Scénarios topologiques disponibles, pour la phase B de l'Agent 6. */
  scenarios: { id: string; label: string }[];
  demoMode: boolean;
  /** Points de vigilance non tranchés, ou tranchés « à corriger ». */
  vigilanceBloquants: number;
  /** Motif de la sortie de périmètre, quand l'agent est déclaré sans objet. */
  notApplicableReason: string | null;
}

export function AgentControls(props: AgentControlsProps) {
  return (
    <div className="space-y-5">
      {props.state === "skipped" ? (
        <HorsPerimetre {...props} />
      ) : (
        <>
          {props.steps ? <SteppedRun {...props} /> : <SingleRun {...props} />}
          <Validation {...props} />
          {!props.canRun ? <Override {...props} /> : null}
          {!props.hasOutputs ? <SansObjet {...props} /> : null}
        </>
      )}
    </div>
  );
}

/**
 * Réduction de périmètre : la chaîne est calibrée pour un data center, onze
 * portes sont trop lourdes pour un aménagement d'ERP modeste. Sortir une étape
 * est permis, jamais en silence.
 */
function SansObjet(props: AgentControlsProps) {
  const [result, action, pending] = useActionState(skipAgentAction, IDLE);

  return (
    <details className="arete border border-dashed p-4">
      <summary className="gravure faible cursor-pointer text-[0.6875rem]">
        Déclarer sans objet sur ce projet
      </summary>
      <form action={action} className="mt-3 space-y-2">
        <Hidden {...props} />
        <textarea
          name="reason"
          rows={2}
          required
          minLength={5}
          placeholder="Pourquoi cette étape n'existe pas sur ce projet — figure au dossier de traçabilité"
          className="saisie w-full px-3 py-2 text-sm"
        />
        <button type="submit" disabled={pending} className={BOUTON_PLAT}>
          {pending ? "Enregistrement…" : "Sortir du périmètre"}
        </button>
        <p className="faible text-xs">
          L&apos;agent cesse de bloquer ses voies aval sans rien produire. Le motif est repris au
          dossier de traçabilité : c&apos;est une réduction de ce que vous livrez.
        </p>
        <Feedback result={result} />
      </form>
    </details>
  );
}

function HorsPerimetre(props: AgentControlsProps) {
  const [result, action, pending] = useActionState(unskipAgentAction, IDLE);

  return (
    <form action={action} className="arete space-y-3 border border-dashed p-4">
      <Hidden {...props} />
      <p className="text-sm">
        <span className="gravure faible text-[0.625rem]">Hors périmètre — </span>
        {props.notApplicableReason}
      </p>
      <button type="submit" disabled={pending} className={BOUTON_PLAT}>
        {pending ? "…" : "Remettre au périmètre"}
      </button>
      <Feedback result={result} />
    </form>
  );
}

function SingleRun(props: AgentControlsProps) {
  const [result, action, pending] = useActionState(runAgentAction, IDLE);

  return (
    <form action={action} className="space-y-2">
      <Hidden {...props} />
      <button
        type="submit"
        disabled={!props.canRun || pending}
        className={`${BOUTON} bg-essai hover:bg-essai-ink text-white`}
      >
        {pending ? "Exécution…" : props.demoMode ? "Simuler une exécution" : "Lancer l'agent"}
      </button>
      {!props.canRun ? <p className="faible text-xs">Bloqué : {props.blockedByLabel}</p> : null}
      <Feedback result={result} />
    </form>
  );
}

/** Agents 6 et 10 : deux sous-étapes, avec un point d'arrêt entre les deux. */
function SteppedRun(props: AgentControlsProps) {
  const [result, action, pending] = useActionState(runAgentAction, IDLE);

  return (
    <form action={action} className="space-y-3">
      <Hidden {...props} />

      {props.steps?.map((step, index) => (
        <div key={step.id} className="arete flex gap-4 border p-3">
          <span className="gravure faible flex-none text-sm tabular-nums">
            {String(index + 1).padStart(2, "0")}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <span className="gravure text-xs">{step.label}</span>
              <button
                type="submit"
                name="stepId"
                value={step.id}
                disabled={!props.canRun || pending}
                className={`${BOUTON} bg-essai hover:bg-essai-ink ml-auto px-3 py-1.5 text-white`}
              >
                {pending ? "…" : "Exécuter"}
              </button>
            </div>
            <p className="faible mt-1 text-xs">{step.description}</p>

            {step.id === "phase-b" && props.scenarios.length > 0 ? (
              <label className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="gravure faible text-[0.625rem]">Scénario retenu</span>
                <select
                  name="scenarioId"
                  className="arete border bg-transparent px-2 py-1 font-mono text-[0.6875rem]"
                >
                  {props.scenarios.map((scenario) => (
                    <option key={scenario.id} value={scenario.id}>
                      {scenario.id} — {scenario.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
        </div>
      ))}

      {!props.canRun ? <p className="faible text-xs">Bloqué : {props.blockedByLabel}</p> : null}
      <Feedback result={result} />
    </form>
  );
}

function Validation(props: AgentControlsProps) {
  const [validated, validate, validating] = useActionState(validateAgentAction, IDLE);
  const [invalidated, invalidate, invalidating] = useActionState(invalidateAgentAction, IDLE);
  const [reset, resetAction, resetting] = useActionState(resetAgentAction, IDLE);

  return (
    <div className="arete space-y-3 border p-4">
      <div className="flex flex-wrap gap-2">
        <form action={validate}>
          <Hidden {...props} />
          <button
            type="submit"
            disabled={
              !props.hasOutputs ||
              props.state === "validated" ||
              props.vigilanceBloquants > 0 ||
              validating
            }
            className={`${BOUTON} bg-veille hover:bg-veille-ink text-white`}
          >
            {validating ? "Validation…" : "Valider"}
          </button>
        </form>

        <form action={invalidate}>
          <Hidden {...props} />
          <button
            type="submit"
            disabled={props.state !== "validated" || invalidating}
            className={BOUTON_PLAT}
          >
            Retirer la validation
          </button>
        </form>

        <form action={resetAction} className="ml-auto">
          <Hidden {...props} />
          <button
            type="submit"
            disabled={!props.hasOutputs || resetting}
            className={`${BOUTON} faible arete border border-dashed`}
          >
            Réinitialiser
          </button>
        </form>
      </div>

      <p className="faible text-xs">
        {props.vigilanceBloquants > 0 ? (
          <>
            Validation fermée : {props.vigilanceBloquants} point
            {props.vigilanceBloquants > 1 ? "s" : ""} de vigilance à trancher ci-dessous. Valider,
            c&apos;est répondre aux décisions que l&apos;agent a prises sans base ferme.
          </>
        ) : (
          <>
            Valider fait passer <code className="font-mono">ready_for_next_agent</code> à{" "}
            <code className="font-mono">true</code> et débloque les voies aval. Chaque validation
            est horodatée dans le journal du projet.
          </>
        )}
      </p>

      <Feedback result={validated} />
      <Feedback result={invalidated} />
      <Feedback result={reset} />
    </div>
  );
}

/** Court-circuit de la chaîne : autorisé, mais jamais silencieux. */
function Override(props: AgentControlsProps) {
  const [result, action, pending] = useActionState(overrideAgentAction, IDLE);

  return (
    <details className="arete border border-dashed p-4">
      <summary className="gravure cursor-pointer text-[0.6875rem]">
        Court-circuiter la chaîne (debug ou reprise)
      </summary>
      <form action={action} className="mt-3 space-y-2">
        <Hidden {...props} />
        <textarea
          name="reason"
          rows={2}
          required
          minLength={5}
          placeholder="Motif du contournement — journalisé dans l'audit trail du projet"
          className="arete w-full border bg-transparent px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={pending}
          className={`${BOUTON} bg-alarme hover:bg-alarme-ink text-white`}
        >
          {pending ? "Enregistrement…" : "Débloquer malgré les dépendances"}
        </button>
        <Feedback result={result} />
      </form>
    </details>
  );
}

function Hidden(props: AgentControlsProps) {
  return (
    <>
      <input type="hidden" name="clientId" value={props.clientId} />
      <input type="hidden" name="projectId" value={props.projectId} />
      <input type="hidden" name="slug" value={props.slug} />
    </>
  );
}

function Feedback({ result }: { result: ActionState }) {
  if (!result.message) return null;

  return (
    <p
      className={`plaque border-l-2 px-3 py-2 text-xs ${
        result.ok ? "border-l-veille" : "border-l-alarme"
      }`}
    >
      {result.message}
    </p>
  );
}
