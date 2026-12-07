Résumé : la convention BIM de PAR14 (extrait bim-convention.md) est exploitable pour les niveaux, le format des noms de vues, le nommage des filtres et gabarits et le paramètre BYES_Phase. Elle ne donne en revanche ni code de fichier, ni lettre de discipline pour le lot SSI. La liste des livrables est encore le gabarit et aucune liste de familles n'est fournie : je ne crée donc aucune feuille ni nomenclature.

Je propose une structure de travail : 23 vues de travail sur les 8 thèmes obligatoires, déclinées par niveau (00, 01, 02 ; l'aspiration seulement en 00 et 01), un gabarit par thème, un filtre par phase sur BYES_Phase et un filtre de zone de détection. Les noms définitifs des vues restent en motif tant que la lettre de discipline et les numéros de plans ne sont pas connus. La sortie n'est pas exécutable dans Revit en l'état ; 9 points sont à trancher.

```json
{
  "project_tree": [
    {
      "discipline": "SSI",
      "theme": "Zoning",
      "level": "00",
      "path": "SSI/Vues de travail/Zoning/00"
    },
    {
      "discipline": "SSI",
      "theme": "Zoning",
      "level": "01",
      "path": "SSI/Vues de travail/Zoning/01"
    },
    {
      "discipline": "SSI",
      "theme": "Zoning",
      "level": "02",
      "path": "SSI/Vues de travail/Zoning/02"
    },
    {
      "discipline": "SSI",
      "theme": "SDI",
      "level": "00",
      "path": "SSI/Vues de travail/SDI/00"
    },
    {
      "discipline": "SSI",
      "theme": "SDI",
      "level": "01",
      "path": "SSI/Vues de travail/SDI/01"
    },
    {
      "discipline": "SSI",
      "theme": "SDI",
      "level": "02",
      "path": "SSI/Vues de travail/SDI/02"
    },
    {
      "discipline": "SSI",
      "theme": "SMSI",
      "level": "00",
      "path": "SSI/Vues de travail/SMSI/00"
    },
    {
      "discipline": "SSI",
      "theme": "SMSI",
      "level": "01",
      "path": "SSI/Vues de travail/SMSI/01"
    },
    {
      "discipline": "SSI",
      "theme": "SMSI",
      "level": "02",
      "path": "SSI/Vues de travail/SMSI/02"
    },
    {
      "discipline": "SSI",
      "theme": "Extinction",
      "level": "00",
      "path": "SSI/Vues de travail/Extinction/00"
    },
    {
      "discipline": "SSI",
      "theme": "Extinction",
      "level": "01",
      "path": "SSI/Vues de travail/Extinction/01"
    },
    {
      "discipline": "SSI",
      "theme": "Extinction",
      "level": "02",
      "path": "SSI/Vues de travail/Extinction/02"
    },
    {
      "discipline": "SSI",
      "theme": "Aspiration",
      "level": "00",
      "path": "SSI/Vues de travail/Aspiration/00"
    },
    {
      "discipline": "SSI",
      "theme": "Aspiration",
      "level": "01",
      "path": "SSI/Vues de travail/Aspiration/01"
    },
    {
      "discipline": "SSI",
      "theme": "Cablage",
      "level": "00",
      "path": "SSI/Vues de travail/Cablage/00"
    },
    {
      "discipline": "SSI",
      "theme": "Cablage",
      "level": "01",
      "path": "SSI/Vues de travail/Cablage/01"
    },
    {
      "discipline": "SSI",
      "theme": "Cablage",
      "level": "02",
      "path": "SSI/Vues de travail/Cablage/02"
    },
    {
      "discipline": "SSI",
      "theme": "Synthese",
      "level": "00",
      "path": "SSI/Vues de travail/Synthese/00"
    },
    {
      "discipline": "SSI",
      "theme": "Synthese",
      "level": "01",
      "path": "SSI/Vues de travail/Synthese/01"
    },
    {
      "discipline": "SSI",
      "theme": "Synthese",
      "level": "02",
      "path": "SSI/Vues de travail/Synthese/02"
    },
    {
      "discipline": "SSI",
      "theme": "DOE",
      "level": "00",
      "path": "SSI/Vues de travail/DOE/00"
    },
    {
      "discipline": "SSI",
      "theme": "DOE",
      "level": "01",
      "path": "SSI/Vues de travail/DOE/01"
    },
    {
      "discipline": "SSI",
      "theme": "DOE",
      "level": "02",
      "path": "SSI/Vues de travail/DOE/02"
    },
    {
      "discipline": "SSI",
      "theme": null,
      "level": null,
      "path": "SSI/Vues en feuilles",
      "note": "Branche réservée aux vues insérées en feuilles (bim-convention.md §2), vide tant que la liste des livrables n'est pas renseignée."
    }
  ],
  "views": [
    {
      "id": "V-ZONING-00",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_00_{N° plan}_{Échelle}_Plan zoning",
      "working_name": "BYES_SSI_Zoning_00",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "Zoning",
      "level": "00",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan zoning",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05",
        "BYES_Zones de détection SSI"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-ZONING-01",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_01_{N° plan}_{Échelle}_Plan zoning",
      "working_name": "BYES_SSI_Zoning_01",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "Zoning",
      "level": "01",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan zoning",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05",
        "BYES_Zones de détection SSI"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-ZONING-02",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_02_{N° plan}_{Échelle}_Plan zoning",
      "working_name": "BYES_SSI_Zoning_02",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "Zoning",
      "level": "02",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan zoning",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05",
        "BYES_Zones de détection SSI"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-SDI-00",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_00_{N° plan}_{Échelle}_Plan SDI",
      "working_name": "BYES_SSI_SDI_00",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "SDI",
      "level": "00",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan SDI",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05",
        "BYES_Zones de détection SSI"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-SDI-01",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_01_{N° plan}_{Échelle}_Plan SDI",
      "working_name": "BYES_SSI_SDI_01",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "SDI",
      "level": "01",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan SDI",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05",
        "BYES_Zones de détection SSI"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-SDI-02",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_02_{N° plan}_{Échelle}_Plan SDI",
      "working_name": "BYES_SSI_SDI_02",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "SDI",
      "level": "02",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan SDI",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05",
        "BYES_Zones de détection SSI"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-SMSI-00",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_00_{N° plan}_{Échelle}_Plan SMSI",
      "working_name": "BYES_SSI_SMSI_00",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "SMSI",
      "level": "00",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan SMSI",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-SMSI-01",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_01_{N° plan}_{Échelle}_Plan SMSI",
      "working_name": "BYES_SSI_SMSI_01",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "SMSI",
      "level": "01",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan SMSI",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-SMSI-02",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_02_{N° plan}_{Échelle}_Plan SMSI",
      "working_name": "BYES_SSI_SMSI_02",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "SMSI",
      "level": "02",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan SMSI",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-EXT-00",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_00_{N° plan}_{Échelle}_Plan extinction",
      "working_name": "BYES_SSI_Extinction_00",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "Extinction",
      "level": "00",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan extinction",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-EXT-01",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_01_{N° plan}_{Échelle}_Plan extinction",
      "working_name": "BYES_SSI_Extinction_01",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "Extinction",
      "level": "01",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan extinction",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-EXT-02",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_02_{N° plan}_{Échelle}_Plan extinction",
      "working_name": "BYES_SSI_Extinction_02",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "Extinction",
      "level": "02",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan extinction",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-ASP-00",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_00_{N° plan}_{Échelle}_Plan détection par aspiration",
      "working_name": "BYES_SSI_Aspiration_00",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "Aspiration",
      "level": "00",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan détection par aspiration",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-ASP-01",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_01_{N° plan}_{Échelle}_Plan détection par aspiration",
      "working_name": "BYES_SSI_Aspiration_01",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "Aspiration",
      "level": "01",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan détection par aspiration",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-CAB-00",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_00_{N° plan}_{Échelle}_Plan câblage",
      "working_name": "BYES_SSI_Cablage_00",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "Cablage",
      "level": "00",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan câblage",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-CAB-01",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_01_{N° plan}_{Échelle}_Plan câblage",
      "working_name": "BYES_SSI_Cablage_01",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "Cablage",
      "level": "01",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan câblage",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-CAB-02",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_02_{N° plan}_{Échelle}_Plan câblage",
      "working_name": "BYES_SSI_Cablage_02",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "Cablage",
      "level": "02",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan câblage",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-SYN-00",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_00_{N° plan}_{Échelle}_Plan synthèse",
      "working_name": "BYES_SSI_Synthese_00",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "Synthese",
      "level": "00",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan synthèse",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-SYN-01",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_01_{N° plan}_{Échelle}_Plan synthèse",
      "working_name": "BYES_SSI_Synthese_01",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "Synthese",
      "level": "01",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan synthèse",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-SYN-02",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_02_{N° plan}_{Échelle}_Plan synthèse",
      "working_name": "BYES_SSI_Synthese_02",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "Synthese",
      "level": "02",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan synthèse",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-DOE-00",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_00_{N° plan}_{Échelle}_Plan DOE",
      "working_name": "BYES_SSI_DOE_00",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "DOE",
      "level": "00",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan DOE",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-DOE-01",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_01_{N° plan}_{Échelle}_Plan DOE",
      "working_name": "BYES_SSI_DOE_01",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "DOE",
      "level": "01",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan DOE",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    },
    {
      "id": "V-DOE-02",
      "name": null,
      "name_pattern": "{État}_{Discipline SSI}_02_{N° plan}_{Échelle}_Plan DOE",
      "working_name": "BYES_SSI_DOE_02",
      "placed_on_sheet": false,
      "state": null,
      "discipline": "SSI",
      "theme": "DOE",
      "level": "02",
      "drawing_number": null,
      "view_template": "BYES_SSI_Plan DOE",
      "filters": [
        "BYES_SSI PAR14.01",
        "BYES_SSI PAR14.02",
        "BYES_SSI PAR14.03",
        "BYES_SSI PAR14.04",
        "BYES_SSI PAR14.05"
      ],
      "scale": null,
      "naming_convention_source": "bim-convention.md §2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue (vues insérées en feuilles)"
    }
  ],
  "view_templates": [
    {
      "id": "BYES_SSI_Plan zoning",
      "applies_to": [
        "Zoning"
      ],
      "graphic_overrides_source": null,
      "graphic_overrides_note": "La convention ne définit aucun réglage graphique SSI : gabarit à paramétrer par le projeteur.",
      "naming_convention_source": "bim-convention.md §5 — [Entreprise]_[Discipline]_[Description], discipline en toutes lettres par analogie avec ENT_CVC_ / ENT_ELE_"
    },
    {
      "id": "BYES_SSI_Plan SDI",
      "applies_to": [
        "SDI"
      ],
      "graphic_overrides_source": null,
      "graphic_overrides_note": "La convention ne définit aucun réglage graphique SSI : gabarit à paramétrer par le projeteur.",
      "naming_convention_source": "bim-convention.md §5 — [Entreprise]_[Discipline]_[Description], discipline en toutes lettres par analogie avec ENT_CVC_ / ENT_ELE_"
    },
    {
      "id": "BYES_SSI_Plan SMSI",
      "applies_to": [
        "SMSI"
      ],
      "graphic_overrides_source": null,
      "graphic_overrides_note": "La convention ne définit aucun réglage graphique SSI : gabarit à paramétrer par le projeteur.",
      "naming_convention_source": "bim-convention.md §5 — [Entreprise]_[Discipline]_[Description], discipline en toutes lettres par analogie avec ENT_CVC_ / ENT_ELE_"
    },
    {
      "id": "BYES_SSI_Plan extinction",
      "applies_to": [
        "Extinction"
      ],
      "graphic_overrides_source": null,
      "graphic_overrides_note": "La convention ne définit aucun réglage graphique SSI : gabarit à paramétrer par le projeteur.",
      "naming_convention_source": "bim-convention.md §5 — [Entreprise]_[Discipline]_[Description], discipline en toutes lettres par analogie avec ENT_CVC_ / ENT_ELE_"
    },
    {
      "id": "BYES_SSI_Plan détection par aspiration",
      "applies_to": [
        "Aspiration"
      ],
      "graphic_overrides_source": null,
      "graphic_overrides_note": "La convention ne définit aucun réglage graphique SSI : gabarit à paramétrer par le projeteur.",
      "naming_convention_source": "bim-convention.md §5 — [Entreprise]_[Discipline]_[Description], discipline en toutes lettres par analogie avec ENT_CVC_ / ENT_ELE_"
    },
    {
      "id": "BYES_SSI_Plan câblage",
      "applies_to": [
        "Cablage"
      ],
      "graphic_overrides_source": null,
      "graphic_overrides_note": "La convention ne définit aucun réglage graphique SSI : gabarit à paramétrer par le projeteur.",
      "naming_convention_source": "bim-convention.md §5 — [Entreprise]_[Discipline]_[Description], discipline en toutes lettres par analogie avec ENT_CVC_ / ENT_ELE_"
    },
    {
      "id": "BYES_SSI_Plan synthèse",
      "applies_to": [
        "Synthese"
      ],
      "graphic_overrides_source": null,
      "graphic_overrides_note": "La convention ne définit aucun réglage graphique SSI : gabarit à paramétrer par le projeteur.",
      "naming_convention_source": "bim-convention.md §5 — [Entreprise]_[Discipline]_[Description], discipline en toutes lettres par analogie avec ENT_CVC_ / ENT_ELE_"
    },
    {
      "id": "BYES_SSI_Plan DOE",
      "applies_to": [
        "DOE"
      ],
      "graphic_overrides_source": null,
      "graphic_overrides_note": "La convention ne définit aucun réglage graphique SSI : gabarit à paramétrer par le projeteur.",
      "naming_convention_source": "bim-convention.md §5 — [Entreprise]_[Discipline]_[Description], discipline en toutes lettres par analogie avec ENT_CVC_ / ENT_ELE_"
    }
  ],
  "filters": [
    {
      "id": "BYES_Zones de détection SSI",
      "rule": "parameter=BYES_Zone_Detection",
      "categories": null,
      "description": "Filtre par zone de détection. Paramètre partagé attendu de l'Agent 3 ; nom à confirmer, il n'existe pas encore au projet."
    },
    {
      "id": "BYES_SSI PAR14.01",
      "rule": "parameter=BYES_Phase equals PAR14.01",
      "categories": null,
      "description": "Éléments SSI de la phase PAR14.01. BYES_Phase existe au projet (convention §7.3.5)."
    },
    {
      "id": "BYES_SSI PAR14.02",
      "rule": "parameter=BYES_Phase equals PAR14.02",
      "categories": null,
      "description": "Éléments SSI de la phase PAR14.02. BYES_Phase existe au projet (convention §7.3.5)."
    },
    {
      "id": "BYES_SSI PAR14.03",
      "rule": "parameter=BYES_Phase equals PAR14.03",
      "categories": null,
      "description": "Éléments SSI de la phase PAR14.03. BYES_Phase existe au projet (convention §7.3.5)."
    },
    {
      "id": "BYES_SSI PAR14.04",
      "rule": "parameter=BYES_Phase equals PAR14.04",
      "categories": null,
      "description": "Éléments SSI de la phase PAR14.04. BYES_Phase existe au projet (convention §7.3.5)."
    },
    {
      "id": "BYES_SSI PAR14.05",
      "rule": "parameter=BYES_Phase equals PAR14.05",
      "categories": null,
      "description": "Éléments SSI de la phase PAR14.05. BYES_Phase existe au projet (convention §7.3.5)."
    }
  ],
  "sheets": [],
  "schedules": [],
  "warnings": [
    {
      "statement": "Aucune feuille ni nomenclature n'est proposée : deliverables-list.json est le gabarit, sans aucun livrable renseigné, et aucune liste de familles n'est fournie. Les vues sont proposées comme vues de travail, sans numéro de plan, sans échelle et sans état.",
      "impact": "La sortie n'est pas exécutable dans Revit en l'état. Dès que la liste des livrables est fournie, chaque vue reçoit son numéro de plan, son échelle et son état, et les feuilles et nomenclatures sont créées."
    },
    {
      "statement": "Aucun nom de fichier n'est proposé pour la maquette SSI : la Volume Strategy d'exemple de la convention (§7.2) n'attribue ni originateur, ni type, ni rôle, ni numéro au lot SSI. L'indice du CCTP SSI (rôle E, plage 64000) n'est pas retenu comme règle.",
      "impact": "Le nom de la maquette SSI et toutes les références de fichiers restent à fixer par le BIM Manager de Bouygues E&S. S'il retient le rôle E, la plage 64000 devient celle des numéros de plans SSI."
    },
    {
      "statement": "Les noms définitifs des vues sont laissés en motif, la lettre de discipline SSI n'étant pas définie par la convention (A et M seulement en exemple). Les vues de travail portent un nom provisoire BYES_SSI_{Thème}_{Niveau}.",
      "impact": "Toutes les vues insérées en feuilles devront être renommées une fois la lettre connue ; aucune n'est encore posée sur une feuille, donc rien n'est à défaire."
    },
    {
      "statement": "Les gabarits de vue sont nommés BYES_SSI_{Description}, avec la discipline en toutes lettres par analogie avec les exemples français de la convention (ENT_CVC_, ENT_ELE_). Un gabarit par thème, commun à tous les niveaux.",
      "impact": "Si le BIM Manager retient une lettre (ENT_M_ dans les exemples anglais) ou des gabarits propres à un niveau (plage de vue), les 8 gabarits sont à renommer avec le niveau en suffixe."
    },
    {
      "statement": "Le préfixe BYES_ est appliqué aux gabarits, filtres et paramètres : il suppose que le lot SSI est modélisé pour le compte de Bouygues Energies & Services.",
      "impact": "Si l'entreprise SSI a son propre code, chaque gabarit, filtre et paramètre partagé SSI change de nom, y compris ceux déjà écrits dans la maquette."
    },
    {
      "statement": "Découpage retenu par niveau (00, 01, 02), pas par bloc ni par phase. Les cinq phases sont distinguées par des filtres sur BYES_Phase (PAR14.01 à PAR14.05) appliqués à toutes les vues.",
      "impact": "Si les livrables sont attendus par bloc DT01 à DT05, chaque vue de niveau devra être découpée en vues dépendantes par bloc, selon les zones de cadrage communes à définir (convention §7.3.3)."
    },
    {
      "statement": "Pas de vue de détection par aspiration au niveau 02 : le CCFSSI (§1.2) ne place de salles informatiques qu'au RDC et au R+1, et le CCTP n'y prévoit de DFA qu'en salle serveur.",
      "impact": "Si des locaux du R+2 reçoivent une DFA, une vue V-ASP-02 et son gabarit sont à ajouter."
    },
    {
      "statement": "Aucune vue n'est proposée pour la terrasse technique, la convention ayant deux niveaux de toiture (R01, R02) sans dire lequel porte les installations techniques.",
      "impact": "Si des équipements SSI sont posés en terrasse (commandes de désenfumage, DENFC, détection), les vues SMSI et câblage du niveau de toiture concerné sont à ajouter."
    },
    {
      "statement": "Les filtres portent une règle sur un paramètre mais aucune catégorie Revit, que le schéma de sortie ne prévoit pas. Le paramètre BYES_Zone_Detection n'existe pas encore au projet.",
      "impact": "Le pont refusera de créer ces filtres tant que les catégories ne sont pas précisées ; le nom du paramètre de zone doit être aligné sur celui que l'Agent 3 écrira."
    }
  ],
  "qa_report": {
    "ready_for_next_agent": false,
    "executable_in_revit": false,
    "blocking_inputs": [
      "deliverables-list.json non renseigné",
      "liste des familles Revit absente",
      "code de fichier SSI absent de la convention"
    ]
  }
}
```
