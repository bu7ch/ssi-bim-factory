import type { DemoAgentResponse } from "@/data/demo/types";

/** Agent 1 — contenants vides créés à partir de la convention BIM et de la liste des livrables. */
export const agent01: DemoAgentResponse = {
  summary:
    "J'ai identifié 2 niveaux (00, 01) et 2 bâtiments (DT01, FOH) dans la maquette architecturale, " +
    "et 8 plans attendus dans la liste des livrables. Je propose l'arborescence SSI correspondante : " +
    "8 vues de plan, 4 vues de dessin pour les synoptiques, 8 feuilles et 3 nomenclatures. " +
    "Un warning bloquant subsiste : la convention BIM du projet ne fixe aucun code discipline pour le " +
    "lot SSI — le numéro de plan reste en XXXXX tant que le BIM Manager n'a pas tranché.",
  files: {
    "project_tree.json": {
      project_tree: [
        { discipline: "SSI", theme: "Zoning", level: "00", path: "SSI/Zoning/00" },
        { discipline: "SSI", theme: "Zoning", level: "01", path: "SSI/Zoning/01" },
        { discipline: "SSI", theme: "SDI", level: "00", path: "SSI/SDI/00" },
        { discipline: "SSI", theme: "SDI", level: "01", path: "SSI/SDI/01" },
        { discipline: "SSI", theme: "SMSI", level: "00", path: "SSI/SMSI/00" },
        { discipline: "SSI", theme: "Extinction", level: "00", path: "SSI/Extinction/00" },
        { discipline: "SSI", theme: "Aspiration", level: "00", path: "SSI/Aspiration/00" },
        { discipline: "SSI", theme: "Cablage", level: "00", path: "SSI/Cablage/00" },
        { discipline: "SSI", theme: "Synoptiques", level: "ZZ", path: "SSI/Synoptiques" },
      ],
      warnings: [
        "Thème « Plans DOE » non décliné : hors périmètre de la phase courante (voir roadmap Agent 12).",
      ],
    },

    "views.json": {
      views: [
        {
          id: "V-ZON-00",
          name: "SHA_SSI_00_XXXXX_100_Zoning",
          state: "SHA",
          discipline: "SSI",
          theme: "Zoning",
          level: "00",
          drawing_number: "XXXXX",
          view_template: "DEMO_SSI_Plan Zoning 00",
          filters: ["DEMO_SSI_ZoneDetection"],
          scale: "1:100",
        },
        {
          id: "V-ZON-01",
          name: "SHA_SSI_01_XXXXX_100_Zoning",
          state: "SHA",
          discipline: "SSI",
          theme: "Zoning",
          level: "01",
          drawing_number: "XXXXX",
          view_template: "DEMO_SSI_Plan Zoning 01",
          filters: ["DEMO_SSI_ZoneDetection"],
          scale: "1:100",
        },
        {
          id: "V-SDI-00",
          name: "SHA_SSI_00_XXXXX_100_SDI_Detection",
          state: "SHA",
          discipline: "SSI",
          theme: "SDI",
          level: "00",
          drawing_number: "XXXXX",
          view_template: "DEMO_SSI_Plan SDI 00",
          filters: ["DEMO_SSI_Detection"],
          scale: "1:100",
        },
        {
          id: "V-SDI-01",
          name: "SHA_SSI_01_XXXXX_100_SDI_Detection",
          state: "SHA",
          discipline: "SSI",
          theme: "SDI",
          level: "01",
          drawing_number: "XXXXX",
          view_template: "DEMO_SSI_Plan SDI 01",
          filters: ["DEMO_SSI_Detection"],
          scale: "1:100",
        },
        {
          id: "V-SMSI-00",
          name: "SHA_SSI_00_XXXXX_100_SMSI",
          state: "SHA",
          discipline: "SSI",
          theme: "SMSI",
          level: "00",
          drawing_number: "XXXXX",
          view_template: "DEMO_SSI_Plan SMSI 00",
          filters: ["DEMO_SSI_MiseEnSecurite"],
          scale: "1:100",
        },
        {
          id: "V-EXT-00",
          name: "SHA_SSI_00_XXXXX_100_Extinction",
          state: "SHA",
          discipline: "SSI",
          theme: "Extinction",
          level: "00",
          drawing_number: "XXXXX",
          view_template: "DEMO_SSI_Plan Extinction 00",
          filters: ["DEMO_SSI_Extinction"],
          scale: "1:100",
        },
        {
          id: "V-ASP-00",
          name: "SHA_SSI_00_XXXXX_100_Aspiration",
          state: "SHA",
          discipline: "SSI",
          theme: "Aspiration",
          level: "00",
          drawing_number: "XXXXX",
          view_template: "DEMO_SSI_Plan Aspiration 00",
          filters: ["DEMO_SSI_Aspiration"],
          scale: "1:100",
        },
        {
          id: "V-CAB-00",
          name: "SHA_SSI_00_XXXXX_100_Cablage",
          state: "SHA",
          discipline: "SSI",
          theme: "Cablage",
          level: "00",
          drawing_number: "XXXXX",
          view_template: "DEMO_SSI_Plan Cablage 00",
          filters: ["DEMO_SSI_Cablage"],
          scale: "1:100",
        },
      ],
      drafting_views: [
        { id: "DV_SYN_SDI_DEMO", name: "DV_SYN_SDI_DEMO_C01", purpose: "Synoptique SDI" },
        { id: "DV_SYN_SMSI_DEMO", name: "DV_SYN_SMSI_DEMO_C01", purpose: "Synoptique SMSI" },
        { id: "DV_SYN_EXT_DEMO", name: "DV_SYN_EXT_DEMO_C01", purpose: "Synoptique extinction" },
        { id: "DV_SYN_ASP_DEMO", name: "DV_SYN_ASP_DEMO_C01", purpose: "Synoptique aspiration" },
      ],
      view_templates: [
        { id: "DEMO_SSI_Plan Zoning 00", applies_to: ["Zoning"], graphic_overrides_source: "convention_bim" },
        { id: "DEMO_SSI_Plan SDI 00", applies_to: ["SDI"], graphic_overrides_source: "convention_bim" },
        { id: "DEMO_SSI_Plan SMSI 00", applies_to: ["SMSI"], graphic_overrides_source: "convention_bim" },
        { id: "DEMO_SSI_Plan Extinction 00", applies_to: ["Extinction"], graphic_overrides_source: "convention_bim" },
        { id: "DEMO_SSI_Plan Aspiration 00", applies_to: ["Aspiration"], graphic_overrides_source: "convention_bim" },
        { id: "DEMO_SSI_Plan Cablage 00", applies_to: ["Cablage"], graphic_overrides_source: "convention_bim" },
      ],
      filters: [
        {
          id: "DEMO_SSI_ZoneDetection",
          rule: "parameter=DEMO_Zone_Detection",
          description: "Filtre par zone de détection",
        },
        {
          id: "DEMO_SSI_Detection",
          rule: "category=Détecteurs OR category=Déclencheurs manuels",
          description: "Équipements de détection incendie",
        },
        {
          id: "DEMO_SSI_MiseEnSecurite",
          rule: "parameter=DEMO_Zone_MiseEnSecurite",
          description: "Dispositifs de mise en sécurité",
        },
        {
          id: "DEMO_SSI_Extinction",
          rule: "parameter=DEMO_Extinction_Zone",
          description: "Équipements d'extinction automatique",
        },
        {
          id: "DEMO_SSI_Aspiration",
          rule: "category=Détection par aspiration",
          description: "Réseaux et points d'échantillonnage",
        },
        {
          id: "DEMO_SSI_Cablage",
          rule: "parameter=DEMO_Boucle",
          description: "Câbles et boucles SSI",
        },
      ],
      warnings: [],
    },

    "sheets.json": {
      sheets: [
        { id: "SH-ZON-00", number: "XXXXX", title: "Plan de zoning — Niveau 00", views: ["V-ZON-00"], source_deliverable: "deliverables-list.json#ZON-00" },
        { id: "SH-ZON-01", number: "XXXXX", title: "Plan de zoning — Niveau 01", views: ["V-ZON-01"], source_deliverable: "deliverables-list.json#ZON-01" },
        { id: "SH-SDI-00", number: "XXXXX", title: "Plan SDI — Niveau 00", views: ["V-SDI-00"], source_deliverable: "deliverables-list.json#SDI-00" },
        { id: "SH-SDI-01", number: "XXXXX", title: "Plan SDI — Niveau 01", views: ["V-SDI-01"], source_deliverable: "deliverables-list.json#SDI-01" },
        { id: "SH-SMSI-00", number: "XXXXX", title: "Plan SMSI — Niveau 00", views: ["V-SMSI-00"], source_deliverable: "deliverables-list.json#SMSI-00" },
        { id: "SH-EXT-00", number: "XXXXX", title: "Plan extinction — Niveau 00", views: ["V-EXT-00"], source_deliverable: "deliverables-list.json#EXT-00" },
        { id: "SH-ASP-00", number: "XXXXX", title: "Plan détection par aspiration — Niveau 00", views: ["V-ASP-00"], source_deliverable: "deliverables-list.json#ASP-00" },
        { id: "SH-CAB-00", number: "XXXXX", title: "Plan de câblage — Niveau 00", views: ["V-CAB-00"], source_deliverable: "deliverables-list.json#CAB-00" },
      ],
      warnings: [
        "Numéros de feuille laissés en XXXXX : la codification de la Volume Strategy ne couvre pas le lot SSI. Confirmation BIM Manager requise avant diffusion.",
      ],
    },

    "schedules.json": {
      schedules: [
        {
          id: "NOM-SDI-EQUIPEMENTS",
          name: "Nomenclature équipements SDI",
          category: "Détecteurs",
          fields: ["Type", "DEMO_Zone_Detection", "DEMO_Adresse", "DEMO_Boucle", "Niveau"],
        },
        {
          id: "NOM-EXT-EQUIPEMENTS",
          name: "Nomenclature équipements extinction",
          category: "Extinction",
          fields: ["Type", "DEMO_Extinction_Zone", "Niveau", "Volume protégé"],
        },
        {
          id: "NOM-ESPACES",
          name: "Nomenclature des espaces SSI",
          category: "Espaces",
          fields: ["Numéro", "Nom", "Surface", "Volume", "DEMO_Zone_Detection"],
        },
      ],
      qa_report: {
        total_views: 8,
        total_drafting_views: 4,
        total_sheets: 8,
        total_schedules: 3,
        ready_for_next_agent: true,
      },
      warnings: [
        "Aucun code originator/rôle SSI dans la Volume Strategy de la convention BIM — à confirmer auprès du BIM Manager avant nommage définitif des fichiers.",
        "Le préfixe DEMO_ suppose que l'entreprise responsable du lot SSI est celle déclarée dans project.md — à confirmer.",
      ],
    },
  },
};
