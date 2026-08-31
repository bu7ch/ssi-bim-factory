import type { DemoAgentResponse } from "@/data/demo/types";

/**
 * Agent 4 — une fiche d'analyse par local. Proposition argumentée, jamais
 * décision : chaque champ porte `to_validate: true` jusqu'à l'arbitrage du
 * projeteur.
 */
const analysis = [
  {
    space_id: "SP-00-101",
    facts: { room_name: "Salle serveurs A", room_number: "101", level: "00", building: "DT01", surface_m2: 245.3, volume_m3: 981.2, height_m: 4.0, ceiling_type: "Faux-plafond technique", ceiling_slope_deg: 0, zones: { ZD: ["ZD-DT01-00-001"], ZMS: ["ZMS-DT01-001"], ZE: ["ZE-DT01-GAZ-001"] } },
    risk_characterization: { local_type: "Salle informatique haute densité", activity: "Hébergement d'équipements IT critiques 24/7", risk_type: "Incendie couvant lent en air conditionné à haut débit", surveillance_type: "Très-haute sensibilité", confidence: "high", to_validate: true },
    technical_proposal: {
      detector_type: "Détection par aspiration",
      detection_technology: "Très-haute sensibilité, adressable",
      theoretical_quantity: { value: 1, unit: "réseau d'aspiration", calculation_basis: "1 réseau couvrant 245 m² avec échantillonnage sous faux-plafond et en reprise CTA", assumptions: ["Vitesse d'air > 1 m/s (typique salle serveurs)", "Détection ponctuelle diluée par le flux d'air conditionné", "Longueur de tube compatible avec la limite constructeur de 100 m"] },
      complementary_equipment: ["Déclencheur manuel à chaque issue (2 issues relevées)", "Indicateur d'action à l'entrée du local", "Buses d'extinction gaz — quantité issue de la note de dimensionnement (Agent 10)"],
      to_validate: true,
    },
    applicable_references: { cctp: "non fourni", ccfssi: "non fourni", standards: ["NF S 61-970", "EN 54-20", "R7 APSAD"] },
    justification: "Local à forte densité IT sous air conditionné : les particules de fumée sont diluées dans le flux, ce qui rend la détection ponctuelle tardive. L'aspiration très-haute sensibilité avec double échantillonnage (sous faux-plafond et en reprise CTA) est la réponse adaptée à ce risque. Un réseau unique suffit compte tenu de la surface.",
  },
  {
    space_id: "SP-00-102",
    facts: { room_name: "Salle serveurs B", room_number: "102", level: "00", building: "DT01", surface_m2: 245.3, volume_m3: 981.2, height_m: 4.0, ceiling_type: "Faux-plafond technique", ceiling_slope_deg: 0, zones: { ZD: ["ZD-DT01-00-002"], ZMS: ["ZMS-DT01-001"], ZE: ["ZE-DT01-GAZ-002"] } },
    risk_characterization: { local_type: "Salle informatique haute densité", activity: "Hébergement d'équipements IT critiques 24/7", risk_type: "Incendie couvant lent en air conditionné à haut débit", surveillance_type: "Très-haute sensibilité", confidence: "high", to_validate: true },
    technical_proposal: {
      detector_type: "Détection par aspiration",
      detection_technology: "Très-haute sensibilité, adressable",
      theoretical_quantity: { value: 1, unit: "réseau d'aspiration", calculation_basis: "Local identique à SP-00-101", assumptions: ["Vitesse d'air > 1 m/s", "Configuration symétrique à la salle A"] },
      complementary_equipment: ["Déclencheur manuel à chaque issue (2 issues relevées)", "Indicateur d'action à l'entrée du local", "Buses d'extinction gaz — quantité issue de l'Agent 10"],
      to_validate: true,
    },
    applicable_references: { cctp: "non fourni", ccfssi: "non fourni", standards: ["NF S 61-970", "EN 54-20", "R7 APSAD"] },
    justification: "Même analyse que la salle A : configuration et usage identiques, même stratégie de détection retenue pour homogénéiser l'exploitation et la maintenance.",
  },
  {
    space_id: "SP-00-103",
    facts: { room_name: "Local onduleurs", room_number: "103", level: "00", building: "DT01", surface_m2: 62.0, volume_m3: 217.0, height_m: 3.5, ceiling_type: "Dalle brute", ceiling_slope_deg: 0, zones: { ZD: ["ZD-DT01-00-003"], ZMS: ["ZMS-DT01-001"], ZE: [] } },
    risk_characterization: { local_type: "Local électrique", activity: "Onduleurs et batteries", risk_type: "Risque électrique — dégagement gazeux possible en cas de défaut batterie", surveillance_type: "Généralisée", confidence: "high", to_validate: true },
    technical_proposal: {
      detector_type: "Détecteur optique de fumée",
      detection_technology: "Adressable",
      theoretical_quantity: { value: 2, unit: "détecteurs", calculation_basis: "62 m² sous 3,5 m en ambiance calme, couverture usuelle de 40 à 60 m² par détecteur", assumptions: ["Pas de faux-plafond, détection en sous-face de dalle", "Absence d'obstacle majeur au plafond"] },
      complementary_equipment: ["Déclencheur manuel à l'issue", "Indicateur d'action à l'entrée"],
      to_validate: true,
    },
    applicable_references: { cctp: "non fourni", ccfssi: "non fourni", standards: ["NF S 61-970", "R7 APSAD"] },
    justification: "Ambiance calme sans brassage d'air significatif : la détection optique ponctuelle est adaptée. Le risque batterie justifierait une détection gaz complémentaire — à arbitrer par le projeteur selon la technologie des batteries retenue, information absente des entrées.",
  },
  {
    space_id: "SP-00-104",
    facts: { room_name: "Local TGBT", room_number: "104", level: "00", building: "DT01", surface_m2: 48.0, volume_m3: 168.0, height_m: 3.5, ceiling_type: "Dalle brute", ceiling_slope_deg: 0, zones: { ZD: ["ZD-DT01-00-004"], ZMS: ["ZMS-DT01-001"], ZE: [] } },
    risk_characterization: { local_type: "Local électrique", activity: "Tableau général basse tension", risk_type: "Risque électrique — échauffement, arc", surveillance_type: "Généralisée", confidence: "medium", to_validate: true },
    technical_proposal: {
      detector_type: "Détecteur thermovélocimétrique",
      detection_technology: "Adressable",
      theoretical_quantity: { value: 2, unit: "détecteurs", calculation_basis: "48 m² sous 3,5 m, couverture thermique réduite par rapport à l'optique", assumptions: ["Poussières de chantier possibles — l'optique génèrerait des alarmes intempestives", "Pas de flamme ouverte attendue"] },
      complementary_equipment: ["Déclencheur manuel à l'issue", "Indicateur d'action à l'entrée"],
      to_validate: true,
    },
    applicable_references: { cctp: "non fourni", ccfssi: "non fourni", standards: ["NF S 61-970", "R7 APSAD"] },
    justification: "Le risque dominant est l'échauffement plutôt que la fumée froide. La détection thermovélocimétrique évite les déclenchements intempestifs liés à l'empoussièrement du local. Confiance moyenne : un CCTP imposant l'optique dans tous les locaux techniques primerait sur cette logique.",
  },
  {
    space_id: "SP-00-105",
    facts: { room_name: "Local télécom", room_number: "105", level: "00", building: "DT01", surface_m2: 24.0, volume_m3: 84.0, height_m: 3.5, ceiling_type: "Dalle brute", ceiling_slope_deg: 0, zones: { ZD: ["ZD-DT01-00-005"], ZMS: ["ZMS-DT01-001"], ZE: [] } },
    risk_characterization: { local_type: "Local technique IT", activity: "Baies de brassage", risk_type: "Incendie couvant d'origine électrique", surveillance_type: "Généralisée", confidence: "high", to_validate: true },
    technical_proposal: {
      detector_type: "Détecteur optique de fumée",
      detection_technology: "Adressable",
      theoretical_quantity: { value: 1, unit: "détecteur", calculation_basis: "24 m² sous 3,5 m, un détecteur couvre la totalité du local", assumptions: ["Local de petite surface sans cloisonnement interne"] },
      complementary_equipment: ["Indicateur d'action à l'entrée"],
      to_validate: true,
    },
    applicable_references: { cctp: "non fourni", ccfssi: "non fourni", standards: ["NF S 61-970"] },
    justification: "Petit local en ambiance calme : un détecteur optique couvre la surface. Pas de déclencheur manuel proposé, le local donne directement sur la circulation technique qui en est équipée — à confirmer par le projeteur.",
  },
  {
    space_id: "SP-00-106",
    facts: { room_name: "Circulation technique", room_number: "106", level: "00", building: "DT01", surface_m2: 86.0, volume_m3: 292.4, height_m: 3.4, ceiling_type: "Faux-plafond acoustique", ceiling_slope_deg: 0, zones: { ZD: ["ZD-DT01-00-006"], ZMS: ["ZMS-DT01-001"], ZE: [] } },
    risk_characterization: { local_type: "Circulation", activity: "Dégagement et cheminement d'évacuation", risk_type: "Incendie ordinaire — enjeu d'évacuation", surveillance_type: "Généralisée", confidence: "high", to_validate: true },
    technical_proposal: {
      detector_type: "Détecteur optique de fumée",
      detection_technology: "Adressable",
      theoretical_quantity: { value: 4, unit: "détecteurs", calculation_basis: "Circulation de 86 m², espacement maximal de 10 m le long du cheminement", assumptions: ["Circulation linéaire", "Faux-plafond continu"] },
      complementary_equipment: ["Déclencheurs manuels aux 2 issues du dégagement"],
      to_validate: true,
    },
    applicable_references: { cctp: "non fourni", ccfssi: "non fourni", standards: ["NF S 61-970"] },
    justification: "Surveillance d'un cheminement d'évacuation : détection ponctuelle régulièrement répartie, déclencheurs manuels aux issues conformément aux règles générales.",
  },
  {
    space_id: "SP-00-107",
    facts: { room_name: "Local de stockage", room_number: "107", level: "00", building: "DT01", surface_m2: 35.0, volume_m3: 119.0, height_m: 3.4, ceiling_type: null, ceiling_slope_deg: null, zones: { ZD: ["ZD-DT01-00-007"], ZMS: ["ZMS-DT01-001"], ZE: [] } },
    risk_characterization: { local_type: "Local de stockage", activity: "Activité non précisée dans les entrées", risk_type: "Incendie ordinaire — potentiel calorifique inconnu", surveillance_type: "Généralisée", confidence: "low", to_validate: true },
    technical_proposal: {
      detector_type: "Détecteur optique de fumée",
      detection_technology: "Adressable",
      theoretical_quantity: { value: 2, unit: "détecteurs", calculation_basis: "35 m² sous 3,4 m, hypothèse d'un stockage courant", assumptions: ["Type de matières stockées inconnu", "Type de plafond non renseigné par l'Agent 2 — implantation à confirmer"] },
      complementary_equipment: ["Déclencheur manuel à l'issue", "Indicateur d'action à l'entrée"],
      to_validate: true,
    },
    applicable_references: { cctp: "non fourni", ccfssi: "non fourni", standards: ["NF S 61-970"] },
    justification: "Local générique : proposition prudente de surveillance généralisée par détection optique. Confiance basse — la nature des matières stockées change la stratégie (stockage de produits inflammables imposerait une autre technologie). À préciser par le projeteur.",
  },
  {
    space_id: "SP-00-108",
    facts: { room_name: "Accueil", room_number: "108", level: "00", building: "FOH", surface_m2: 95.0, volume_m3: 275.5, height_m: 2.9, ceiling_type: "Faux-plafond acoustique", ceiling_slope_deg: 0, zones: { ZD: ["ZD-FOH-00-001"], ZMS: ["ZMS-FOH-001"], ZE: [] } },
    risk_characterization: { local_type: "Accueil du public", activity: "Réception, attente", risk_type: "Incendie ordinaire — présence de public", surveillance_type: "Généralisée", confidence: "high", to_validate: true },
    technical_proposal: {
      detector_type: "Détecteur optique de fumée",
      detection_technology: "Adressable",
      theoretical_quantity: { value: 4, unit: "détecteurs", calculation_basis: "95 m² sous faux-plafond à 2,50 m utile", assumptions: ["Volume ouvert sans cloisonnement", "Ambiance calme"] },
      complementary_equipment: ["Déclencheurs manuels aux 2 issues", "Indicateur d'action"],
      to_validate: true,
    },
    applicable_references: { cctp: "non fourni", ccfssi: "non fourni", standards: ["NF S 61-970"] },
    justification: "Zone recevant du public : détection généralisée et déclencheurs manuels aux issues. La classification ERP éventuelle du bâtiment FOH n'est pas précisée dans les entrées — elle pourrait durcir les exigences.",
  },
  {
    space_id: "SP-01-201",
    facts: { room_name: "Bureau exploitation", room_number: "201", level: "01", building: "FOH", surface_m2: 54.0, volume_m3: 156.6, height_m: 2.9, ceiling_type: "Faux-plafond acoustique", ceiling_slope_deg: 0, zones: { ZD: ["ZD-FOH-01-001"], ZMS: ["ZMS-FOH-001"], ZE: [] } },
    risk_characterization: { local_type: "Bureau", activity: "Supervision d'exploitation", risk_type: "Incendie ordinaire", surveillance_type: "Généralisée", confidence: "high", to_validate: true },
    technical_proposal: {
      detector_type: "Détecteur optique de fumée",
      detection_technology: "Adressable",
      theoretical_quantity: { value: 3, unit: "détecteurs", calculation_basis: "54 m² sous faux-plafond", assumptions: ["Bureau paysager sans cloisonnement toute hauteur"] },
      complementary_equipment: ["Déclencheur manuel à l'issue", "Indicateur d'action"],
      to_validate: true,
    },
    applicable_references: { cctp: "non fourni", ccfssi: "non fourni", standards: ["NF S 61-970"] },
    justification: "Bureau en ambiance calme : détection optique ponctuelle, répartition régulière sous faux-plafond.",
  },
  {
    space_id: "SP-01-202",
    facts: { room_name: "Local CTA", room_number: "202", level: "01", building: "DT01", surface_m2: 78.0, volume_m3: 296.4, height_m: 3.8, ceiling_type: "Dalle brute", ceiling_slope_deg: 0, zones: { ZD: ["ZD-DT01-01-001"], ZMS: ["ZMS-DT01-001"], ZE: [] } },
    risk_characterization: { local_type: "Local technique CVC", activity: "Centrales de traitement d'air", risk_type: "Échauffement mécanique, brassage d'air important", surveillance_type: "Généralisée", confidence: "medium", to_validate: true },
    technical_proposal: {
      detector_type: "Détecteur thermovélocimétrique",
      detection_technology: "Adressable",
      theoretical_quantity: { value: 2, unit: "détecteurs", calculation_basis: "78 m² sous 3,8 m, brassage d'air défavorable à la détection optique", assumptions: ["Flux d'air important au droit des CTA", "Pas de source de fumée froide identifiée"] },
      complementary_equipment: ["Déclencheur manuel à l'issue", "Indicateur d'action"],
      to_validate: true,
    },
    applicable_references: { cctp: "non fourni", ccfssi: "non fourni", standards: ["NF S 61-970"] },
    justification: "Le brassage d'air du local CTA dilue les fumées et rend la détection optique peu fiable. La détection thermique est retenue. Confiance moyenne : une détection dans les gaines pourrait être exigée par le CCFSSI, non fourni.",
  },
  {
    space_id: "SP-01-203",
    facts: { room_name: "Circulation étage", room_number: "203", level: "01", building: "FOH", surface_m2: 62.0, volume_m3: 179.8, height_m: 2.9, ceiling_type: "Faux-plafond acoustique", ceiling_slope_deg: 0, zones: { ZD: ["ZD-FOH-01-002"], ZMS: ["ZMS-FOH-001"], ZE: [] } },
    risk_characterization: { local_type: "Circulation", activity: "Dégagement d'évacuation", risk_type: "Incendie ordinaire — enjeu d'évacuation", surveillance_type: "Généralisée", confidence: "high", to_validate: true },
    technical_proposal: {
      detector_type: "Détecteur optique de fumée",
      detection_technology: "Adressable",
      theoretical_quantity: { value: 3, unit: "détecteurs", calculation_basis: "62 m² de circulation, espacement maximal de 10 m", assumptions: ["Circulation linéaire desservant les bureaux"] },
      complementary_equipment: ["Déclencheurs manuels aux 2 issues"],
      to_validate: true,
    },
    applicable_references: { cctp: "non fourni", ccfssi: "non fourni", standards: ["NF S 61-970"] },
    justification: "Même logique que la circulation du niveau 00 : surveillance du cheminement d'évacuation avec déclencheurs manuels aux issues.",
  },
  {
    space_id: "SP-01-204",
    facts: { room_name: "Local ECS / SSI", room_number: "204", level: "01", building: "DT01", surface_m2: 28.0, volume_m3: 98.0, height_m: 3.5, ceiling_type: "Dalle brute", ceiling_slope_deg: 0, zones: { ZD: ["ZD-DT01-01-002"], ZMS: ["ZMS-DT01-001"], ZE: [] } },
    risk_characterization: { local_type: "Local technique SSI", activity: "Équipement de contrôle et de signalisation", risk_type: "Risque électrique faible — local à protéger en priorité", surveillance_type: "Généralisée", confidence: "high", to_validate: true },
    technical_proposal: {
      detector_type: "Détecteur optique de fumée",
      detection_technology: "Adressable",
      theoretical_quantity: { value: 1, unit: "détecteur", calculation_basis: "28 m² sous 3,5 m", assumptions: ["Local abritant l'ECS — surveillance obligatoire du local du SSI"] },
      complementary_equipment: ["Déclencheur manuel à l'issue", "Indicateur d'action"],
      to_validate: true,
    },
    applicable_references: { cctp: "non fourni", ccfssi: "non fourni", standards: ["NF S 61-970"] },
    justification: "Le local abritant l'ECS doit lui-même être surveillé. Un détecteur optique suffit à couvrir la surface.",
  },
];

export const agent04: DemoAgentResponse = {
  summary:
    "12 fiches d'analyse produites, une par espace validé. 9 avec confidence: high, 2 medium " +
    "(locaux TGBT et CTA — arbitrage thermique/optique), 1 low (local de stockage, activité non " +
    "précisée). Aucun CCTP ni CCFSSI fourni : toutes les propositions restent en to_validate: true " +
    "et s'appuient sur les règles générales SSI. Total proposé : 64 équipements.",
  files: {
    "risk_analysis.json": {
      risk_analysis: analysis,
      warnings: [
        "CCTP et CCFSSI non fournis : toutes les propositions sont marquées to_validate: true et fondées sur les règles générales.",
        "SP-00-107 (Local de stockage) : activité non précisée, confidence: low. La nature des matières stockées peut changer la technologie de détection.",
        "SP-00-103 (Local onduleurs) : une détection gaz complémentaire pourrait être requise selon la technologie des batteries — information absente des entrées.",
        "Classification ERP du bâtiment FOH non renseignée : les exigences applicables à l'accueil pourraient être plus strictes.",
      ],
      qa_report: {
        total_spaces_analyzed: 12,
        spaces_with_high_confidence: 9,
        spaces_requiring_projeteur_input: 3,
        spaces_missing_data: 1,
        total_equipment_proposed: 64,
        ready_for_next_agent: true,
      },
    },
  },
};
