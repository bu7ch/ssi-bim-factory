import type { DemoProject } from "@/data/demo/types";

import { agent01 } from "@/data/demo/dc-demo/agent01";
import { agent02 } from "@/data/demo/dc-demo/agent02";
import { agent03 } from "@/data/demo/dc-demo/agent03";
import { agent04 } from "@/data/demo/dc-demo/agent04";
import { agent05 } from "@/data/demo/dc-demo/agent05";
import { agent06 } from "@/data/demo/dc-demo/agent06";
import { agent07 } from "@/data/demo/dc-demo/agent07";
import { agent08 } from "@/data/demo/dc-demo/agent08";
import { agent09 } from "@/data/demo/dc-demo/agent09";
import { agent10 } from "@/data/demo/dc-demo/agent10";
import { agent11 } from "@/data/demo/dc-demo/agent11";

/**
 * Projet fictif DC-DEMO — petit data center à 2 salles serveurs.
 * 12 espaces, 64 équipements, 2 boucles SDI. Toutes les données sont inventées.
 */
export const dcDemo: DemoProject = {
  "agent1-preparation-maquette": agent01,
  "agent2-creation-espaces": agent02,
  "agent3-zoning": agent03,
  "agent4-analyse-risques": agent04,
  "agent5-implantation": agent05,
  "agent6-cablage": agent06,
  "agent7-adressage": agent07,
  "agent8-livrables": agent08,
  "agent9-synoptiques": agent09,
  "agent10-calculs": agent10,
  "agent11-controle-qualite": agent11,
};
