import type { DemoProject } from "@/data/demo/types";
import { dcDemo } from "@/data/demo/dc-demo";

/**
 * Réponses de démonstration, indexées par identifiant de projet.
 *
 * Un projet réel n'a pas d'entrée ici : sans clé API, la plateforme signale
 * simplement qu'aucune réponse pré-écrite n'existe pour lui.
 */
export const DEMO_PROJECTS: Record<string, DemoProject | undefined> = {
  "DC-DEMO": dcDemo,
};
