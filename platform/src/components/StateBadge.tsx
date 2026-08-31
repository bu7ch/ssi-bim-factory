import { STATE_LABELS, type WorkflowState } from "@/lib/workflow";

/**
 * L'état d'un agent se lit comme un voyant d'ECS : la couleur du voyant, et
 * l'étiquette gravée à côté. Le voyant ne porte jamais l'information seul —
 * le libellé est toujours présent.
 */

/** Couleur du voyant : vive, elle donne aussi la lueur via `currentColor`. */
const LAMPE: Record<WorkflowState, string> = {
  blocked: "text-tole-400",
  ready: "text-essai",
  produced: "text-derangement",
  validated: "text-veille",
  // Voyant éteint, comme « bloqué » : une voie hors périmètre ne signale rien.
  // C'est le libellé qui les distingue.
  skipped: "text-tole-400",
};

/** Couleur du libellé : assombrie sur la tôle claire, vive sur l'anthracite. */
const ETIQUETTE: Record<WorkflowState, string> = {
  blocked: "text-tole-500 dark:text-tole-400",
  ready: "text-essai-ink dark:text-essai",
  produced: "text-derangement-ink dark:text-derangement",
  validated: "text-veille-ink dark:text-veille",
  skipped: "text-tole-500 dark:text-tole-400",
};

export function Lamp({ state, delayMs }: { state: WorkflowState; delayMs?: number }) {
  return (
    <span
      aria-hidden
      className={`voyant allumage ${LAMPE[state]} ${
        state === "blocked" || state === "skipped" ? "voyant-eteint" : ""
      }`}
      style={delayMs ? { animationDelay: `${delayMs}ms` } : undefined}
    />
  );
}

export function StateLabel({ state }: { state: WorkflowState }) {
  return (
    <span className={`gravure text-[0.6875rem] ${ETIQUETTE[state]}`}>{STATE_LABELS[state]}</span>
  );
}

export function StateBadge({ state }: { state: WorkflowState }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-2">
      <Lamp state={state} />
      <StateLabel state={state} />
    </span>
  );
}
