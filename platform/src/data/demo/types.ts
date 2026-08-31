/**
 * Réponses pré-écrites servies en mode démonstration.
 *
 * Chaque agent renvoie, conformément à son prompt, un résumé lisible suivi
 * d'un ou plusieurs blocs JSON. Les deux sont reproduits ici pour que la
 * chaîne se déroule sans clé API.
 */
export interface DemoStep {
  /** Le résumé en clair que l'agent produit avant son JSON. */
  summary: string;
  /** Fichiers écrits dans le dossier de sortie : nom → contenu. */
  files: Record<string, unknown>;
}

export interface DemoAgentResponse extends DemoStep {
  /**
   * Sous-étapes, pour les deux agents qui en ont :
   * Agent 6 (`phase-a` / `phase-b`) et Agent 10 (`passe-1` / `passe-2`).
   */
  steps?: Record<string, DemoStep>;
}

export type DemoProject = Partial<Record<string, DemoAgentResponse>>;
