# -*- coding: utf-8 -*-
"""Faux serveur pyRevit — banc d'essai du pont, sans Revit.

Il rejoue le contrat côté script en réutilisant les **vrais** modules livrés
dans `bridge-scripts/` : `job.py` (lecture du travail et vérification des
empreintes) et `report.py` (forme du rapport). Seuls les appels à l'API Revit
sont simulés — c'est la seule partie qu'aucun poste macOS ne peut exécuter.

Scénarios, pilotés par la variable d'environnement SSI_FAKE_SCENARIO :
  conforme   — la maquette reflète exactement le plan d'adressage
  ecarts     — une adresse manquante, une valeur divergente, une orpheline,
               un paramètre non écrit et une collision
  menteur    — le script se déclare `ok` en portant des échecs
  vide       — aucun document ouvert dans Revit
"""

import json
import os
import sys

from http.server import BaseHTTPRequestHandler, HTTPServer

EXTENSION = os.environ.get("SSI_EXTENSION_LIB") or os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    os.pardir, "pyrevit-extension", "SSI.extension", "lib",
)
sys.path.insert(0, os.path.abspath(EXTENSION))

from ssi_bridge.job import Job, JobError          # noqa: E402  (vrai module livré)
from ssi_bridge.report import Report              # noqa: E402  (vrai module livré)

SCENARIO = os.environ.get("SSI_FAKE_SCENARIO", "conforme")

DOCUMENT = {"title": "DC-DEMO-SSI.rvt", "path": r"C:\projets\DC-DEMO-SSI.rvt", "workshared": True}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path.rstrip("/") != "/ssi/status":
            return self._send(404, {"error": "route inconnue"})
        self._send(200, {
            "ok": True,
            "revit_version": "Autodesk Revit 2024 24.0.4",
            "pyrevit_version": "5.0.1",
            "document": None if SCENARIO == "vide" else DOCUMENT,
            "operations": ["prepare_model", "control_export"],
        })

    def do_POST(self):
        if self.path.rstrip("/") != "/ssi/execute":
            return self._send(404, {"error": "route inconnue"})

        taille = int(self.headers.get("content-length") or 0)
        corps = json.loads(self.rfile.read(taille).decode("utf-8"))

        if SCENARIO == "vide":
            return self._send(200, _refus("Aucun document ouvert dans Revit."))

        try:
            travail = Job(corps)
            specs = travail.load_specs()
        except JobError as error:
            return self._send(200, _refus(u"{0}".format(error)))

        rapport = Report(travail.job_id, travail.dry_run)

        if travail.operation in LECTURES:
            inventaire = LECTURES[travail.operation](travail, specs, rapport)
            return self._send(200, rapport.to_dict(document=DOCUMENT, export=inventaire))

        rejeu = ECRITURES.get(travail.operation)
        if rejeu is None:
            return self._send(200, _refus(
                u"Opération « {0} » inconnue du banc d'essai.".format(travail.operation)))

        rejeu(travail, specs, rapport)
        payload = rapport.to_dict(document=DOCUMENT)
        if SCENARIO == "menteur":
            payload["ok"] = True          # le script ment sur son propre résultat
        return self._send(200, payload)

    def _send(self, code, payload):
        corps = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(corps)))
        self.end_headers()
        self.wfile.write(corps)


def _refus(message):
    return {
        "job_id": "", "ok": False, "dry_run": False, "at": None, "document": None,
        "created": [], "skipped": [], "failed": [], "trace": [], "error": message,
    }


def _prepare(travail, specs, rapport):
    """Rejoue ce que ferait `agent01.run` sur une maquette neuve."""
    vues = specs.get("views.json") or {}

    for entree in vues.get("views") or []:
        rapport.created("view", entree["id"], name=entree.get("name"), element_id=1000)
    for entree in vues.get("drafting_views") or []:
        rapport.created("drafting_view", entree["id"], name=entree.get("name"), element_id=1001)

    # Les filtres « parameter=… » ne sont pas exécutables : c'est le constat
    # que fait le vrai script, on le rejoue pour éprouver la remontée d'échec.
    for entree in vues.get("filters") or []:
        regle = entree.get("rule") or ""
        if regle.startswith("category="):
            rapport.created("filter", entree["id"], element_id=1002)
        else:
            rapport.failed("filter", entree["id"], u"Règle « {0} » non exécutable.".format(regle))

    feuilles = (specs.get("sheets.json") or {}).get("sheets") or []
    numeros = {}
    for entree in feuilles:
        numeros[entree.get("number")] = numeros.get(entree.get("number"), 0) + 1
    for entree in feuilles:
        if numeros.get(entree.get("number"), 0) > 1:
            rapport.failed("sheet", entree["id"],
                           u"Numéro « {0} » porté par plusieurs feuilles.".format(entree.get("number")))
        else:
            rapport.created("sheet", entree["id"], element_id=1003)

    rapport.note(u"Banc d'essai : aucune transaction Revit n'a été ouverte.")


def _export(travail, specs, rapport):
    """Inventaire dérivé du plan d'adressage réel du projet."""
    chemin = os.path.join(travail.outputs_root, "07-adressage", "addressing.json")
    with open(chemin, "r", encoding="utf-8") as handle:
        plan = json.load(handle)

    equipements = []
    element_id = 5000
    points = [p for boucle in plan["addressing"] for p in boucle["points"]]

    for index, point in enumerate(points):
        element_id += 1
        params = dict(point["shared_parameters"])

        if SCENARIO == "ecarts":
            if index == 0:
                continue                                   # adresse absente de la maquette
            if index == 1:
                params[_suffixed(params, "_Zone_Detection")[0]] = "ZD-FAUSSE-001"
            if index == 2:
                params.pop(_suffixed(params, "_Boucle")[0], None)

        equipements.append({
            "element_id": element_id,
            "category": "Appareils de sécurité",
            "family": "SSI_Detection",
            "type": "DO",
            "level": "Niveau 00",
            "space": point.get("space_id"),
            "parameters": params,
            "address": point["address"],
            "loop": params.get(_first(params, "_Boucle")),
            "zone_detection": params.get(_first(params, "_Zone_Detection")),
        })

    collisions = []
    if SCENARIO == "ecarts":
        equipements.append({
            "element_id": 9999, "category": "Appareils de sécurité", "family": "SSI_Detection",
            "type": "DO", "level": "Niveau 00", "space": None,
            "parameters": {travail.prefix + "Adresse": "L99-999"},
            "address": "L99-999", "loop": None, "zone_detection": None,
        })
        collisions.append({
            "a": 5002, "b": 7001,
            "a_label": "Appareils de sécurité — L01-012",
            "b_label": "Gaines — Souche extraction",
        })

    rapport.note(u"Banc d'essai : inventaire dérivé du plan d'adressage.")

    return {
        "exported_at": "2026-08-17T10:00:00",
        "document": DOCUMENT,
        "shared_parameter_prefix": travail.prefix,
        "scanned_elements": 4021,
        "equipment": equipements,
        "collisions": collisions,
        "collision_scope": "Équipements SSI confrontés aux éléments de modèle qui les recoupent.",
    }


def _create_spaces(travail, specs, rapport):
    """Rejoue `agent02.run` sur une maquette dont tous les locaux existent."""
    for entree in (specs.get("spaces.json") or {}).get("spaces") or []:
        rapport.created("space", entree["id"], name=entree.get("room_name"), element_id=2000)
    for entree in (specs.get("spaces.json") or {}).get("excluded_rooms") or []:
        rapport.skipped("space", entree.get("room_number") or "?",
                        u"Écarté par l'Agent 2 : {0}".format(entree.get("reason")))


def _apply_zoning(travail, specs, rapport):
    mapping = (specs.get("space_zone_mapping.json") or {}).get("space_zone_mapping") or {}
    for space_ref, appartenances in sorted(mapping.items()):
        multiples = [t for t, ids in appartenances.items() if len(ids or []) > 1]
        for type_zone in multiples:
            rapport.failed("zoning", u"{0}/{1}".format(space_ref, type_zone),
                           u"Ce local relève de plusieurs zones {0}.".format(type_zone))
        if any(appartenances.get(t) for t in appartenances):
            rapport.created("zoning", space_ref, element_id=3000)
        else:
            rapport.skipped("zoning", space_ref, u"Aucune zone rattachée à ce local.")


def _annotate_risk(travail, specs, rapport):
    """Rejoue `agent04.run`, refus des compléments en texte libre compris."""
    for fiche in (specs.get("risk_analysis.json") or {}).get("risk_analysis") or []:
        space_ref = fiche["space_id"]
        complements = (fiche.get("technical_proposal") or {}).get("complementary_equipment") or []
        if complements:
            rapport.skipped("risk_complements", space_ref,
                            u"{0} équipement(s) complémentaire(s) en texte libre, non "
                            u"publiés.".format(len(complements)))
        rapport.created("risk", space_ref,
                        name=(fiche.get("risk_characterization") or {}).get("local_type"),
                        element_id=10000)


def _write_power_data(travail, specs, rapport):
    """Rejoue `agent10.run`, y compris le saut des équipements passifs."""
    bilan = specs.get("power_balance_smsi.json") or {}
    aes = specs.get("aes_dimensioning.json") or {}

    for ligne in bilan.get("equipment_inventory") or []:
        ident = ligne.get("revit_type")
        if not ligne.get("standby_current_ma_unit") and not ligne.get("alarm_current_ma_unit"):
            rapport.skipped("power", ident, u"Équipement passif, aucune consommation propre.")
            continue
        rapport.created("power", ident, name=ligne.get("constructor_reference"),
                        element_id=11000)

    calcul = aes.get("computation") or {}
    if calcul.get("aes_model_recommended"):
        rapport.skipped("power_equipment", calcul["aes_model_recommended"],
                        u"L'AES retenue n'est pas posée : aucun local d'accueil désigné.")
    rapport.skipped("power_exports", "aspire",
                    u"Les exports ASPIRE ne correspondent à aucun objet Revit.")
    rapport.skipped("power_notes", "technical_notes",
                    u"Les notes techniques ne s'inscrivent pas dans la maquette.")
    rapport.created("power_project", "aes", name=calcul.get("aes_model_recommended"),
                    element_id=11100)


def _place_equipment(travail, specs, rapport):
    """Rejoue `agent05.run`, refus du réseau d'aspiration compris."""
    for spec in (specs.get("placement_specifications.json") or {}).get(
            "placement_specifications") or []:
        space_ref = spec.get("space_id")
        for ligne in spec.get("equipment") or []:
            ident = u"{0}/{1}".format(space_ref, ligne.get("equipment_type"))
            regles = ligne.get("placement_rules") or {}

            if regles.get("detector_unit_location"):
                rapport.failed("equipment", ident,
                               u"La centrale d'aspiration est déclarée dans « {0} » : ce "
                               u"n'est pas un repère de local.".format(
                                   regles["detector_unit_location"]))
                continue

            for index in range(1, int(ligne.get("quantity") or 0) + 1):
                rapport.created("equipment", u"{0}-{1}".format(ident, index),
                                name=ligne.get("equipment_type"), element_id=4000 + index)


def _apply_wiring(travail, specs, rapport):
    familles = (specs.get("family_mapping.json") or {}).get("family_mapping") or {}
    for reseau in (specs.get("networks.json") or {}).get("networks") or []:
        for boucle in reseau.get("loops") or []:
            for point in boucle.get("points_sequence") or []:
                ref = point.get("equipment_ref")
                if familles.get(point.get("equipment_type")) is None:
                    rapport.failed("wiring", ref,
                                   u"Type « {0} » absent de family_mapping.json.".format(
                                       point.get("equipment_type")))
                    continue
                rapport.created("wiring", ref, name=boucle.get("loop_id"), element_id=5000)


def _write_addresses(travail, specs, rapport):
    for boucle in (specs.get("addressing.json") or {}).get("addressing") or []:
        for point in boucle.get("points") or []:
            rapport.created("address", point["address"], name=point.get("equipment_ref"),
                            element_id=6000)


def _populate_deliverables(travail, specs, rapport):
    for entree in (specs.get("sheets_populated.json") or {}).get("sheets_populated") or []:
        # Les champs sans équivalent natif ni paramètre partagé sont sautés,
        # pas rangés dans un champ voisin : c'est le constat du vrai script.
        rapport.skipped("sheet", entree["sheet_id"],
                        u"Champs sans destination dans le cartouche.")
        rapport.created("sheet", entree["sheet_id"], element_id=7000)
    for entree in (specs.get("schedules_populated.json") or {}).get(
            "schedules_populated") or []:
        contenu = entree.get("content_specification") or {}
        if contenu.get("filter"):
            rapport.failed("schedule_filter", entree["schedule_id"],
                           u"Filtre « {0} » non exécutable.".format(contenu["filter"]))
        rapport.created("schedule", entree["schedule_id"], element_id=7100)


def _draw_synoptics(travail, specs, rapport):
    for entree in (specs.get("synoptics.json") or {}).get("synoptics") or []:
        graphe = entree.get("graph") or {}
        rapport.skipped("synoptic_style", entree["synoptic_id"],
                        u"Styles de trait non appliqués.")
        rapport.created("synoptic", entree["synoptic_id"],
                        name=u"{0} nœud(s), {1} liaison(s)".format(
                            len(graphe.get("nodes") or []), len(graphe.get("edges") or [])),
                        element_id=8000)


def _export_cable_paths(travail, specs, rapport):
    """Cheminements existants — inventés ici, relevés dans la maquette en vrai."""
    chemins = [
        {"element_id": 9000 + index, "kind": "cable_tray", "mark": repere,
         "type": "CDC 200x60", "level": "Niveau 00", "size": "200x60",
         "length_m": 40.0, "shared_parameters": {}}
        for index, repere in enumerate([
            "CDC-DEMO-DT01-01", "CDC-DEMO-DT01-02",
            "CDC-DEMO-FOH-01", "CDC-DEMO-FOH-02",
        ])
    ]
    rapport.note(u"Banc d'essai : {0} tronçon(s).".format(len(chemins)))
    return {
        "exported_at": "2026-08-17T10:00:00",
        "document": DOCUMENT,
        "total_paths": len(chemins),
        "total_length_m": 160.0,
        "paths": chemins,
    }


ECRITURES = {
    "prepare_model": _prepare,
    "create_spaces": _create_spaces,
    "apply_zoning": _apply_zoning,
    "annotate_risk": _annotate_risk,
    "place_equipment": _place_equipment,
    "apply_wiring": _apply_wiring,
    "write_addresses": _write_addresses,
    "populate_deliverables": _populate_deliverables,
    "draw_synoptics": _draw_synoptics,
    "write_power_data": _write_power_data,
}

LECTURES = {
    "export_cable_paths": _export_cable_paths,
    "control_export": _export,
}


def _suffixed(params, suffix):
    return [nom for nom in params if nom.endswith(suffix)] or [suffix]


def _first(params, suffix):
    return _suffixed(params, suffix)[0]


if __name__ == "__main__":
    port = int(os.environ.get("SSI_FAKE_PORT", "48884"))
    HTTPServer(("127.0.0.1", port), Handler).serve_forever()
