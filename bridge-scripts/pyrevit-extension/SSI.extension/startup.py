# -*- coding: utf-8 -*-
"""Serveur de routes du pont SSI, à l'intérieur de Revit.

pyRevit expose un serveur HTTP dans le processus Revit. C'est le seul endroit
d'où l'on peut ouvrir une transaction : la plateforme web, elle, ne peut rien
faire d'autre que demander.

    http://127.0.0.1:48884/ssi/status     → l'état du poste
    http://127.0.0.1:48884/ssi/execute    → exécuter un travail

Le serveur n'écoute que sur la boucle locale. La plateforme n'a **aucune
authentification** : exposer ces routes au réseau reviendrait à laisser
n'importe quel poste écrire dans la maquette du bureau d'études.
"""

import traceback

from pyrevit import routes

from ssi_bridge import (
    agent01, agent02, agent03, agent04, agent05, agent06, agent07, agent08,
    agent09, agent10, control_export, revit,
)
from ssi_bridge.job import Job, JobError
from ssi_bridge.report import Report


api = routes.API("ssi")

# Les opérations d'écriture : la spécification entre, la maquette change.
ECRITURES = {
    "prepare_model": agent01.run,
    "create_spaces": agent02.run,
    "apply_zoning": agent03.run,
    "annotate_risk": agent04.run,
    "place_equipment": agent05.run,
    "apply_wiring": agent06.apply_wiring,
    "write_addresses": agent07.run,
    "populate_deliverables": agent08.run,
    "draw_synoptics": agent09.run,
    "write_power_data": agent10.run,
}

# Les opérations de lecture : la maquette sort, rien n'y entre. Elles rendent
# un inventaire que la plateforme écrit à côté des sorties d'agents.
LECTURES = {
    "export_rooms": lambda doc, job, specs, report: agent02.export_rooms(doc, job, report),
    "export_cable_paths": lambda doc, job, specs, report: agent06.export_paths(doc, job, report),
    "control_export": lambda doc, job, specs, report: control_export.run(doc, job, report),
}

# Une opération inconnue est refusée ici, pas plus loin : le pont ne fait que
# ce que la plateforme et lui connaissent tous les deux.
OPERATIONS = tuple(sorted(list(ECRITURES.keys()) + list(LECTURES.keys())))


@api.route("/status", methods=["GET"])
def status(uiapp):
    """Ce que la plateforme a besoin de savoir avant de proposer un bouton."""
    document = None
    try:
        uidoc = uiapp.ActiveUIDocument
        if uidoc is not None:
            document = revit.document_info(uidoc.Document)
    except Exception:
        document = None

    return {
        "ok": True,
        "revit_version": _version(uiapp),
        "pyrevit_version": _pyrevit_version(),
        "document": document,
        "operations": list(OPERATIONS),
    }


@api.route("/execute", methods=["POST"])
def execute(uiapp, request):
    """Exécute un travail envoyé par la plateforme.

    Aucune exception ne remonte au client : une pile Python dans une fenêtre
    de navigateur n'aide personne. Tout devient un rapport, avec un motif en
    français et la trace complète en pièce jointe.
    """
    try:
        travail = Job(_body(request))
    except JobError as error:
        return _refus(u"{0}".format(error))

    if travail.operation not in OPERATIONS:
        return _refus(
            u"Opération « {0} » inconnue du pont. Connues : {1}.".format(
                travail.operation, u", ".join(OPERATIONS)
            )
        )

    document = _document(uiapp)
    if document is None:
        return _refus(
            u"Aucun document ouvert dans Revit. Ouvrez la maquette du projet "
            u"avant de lancer l'exécution."
        )

    rapport = Report(travail.job_id, travail.dry_run)
    infos = revit.document_info(document)

    try:
        specs = travail.load_specs()
    except JobError as error:
        return _refus(u"{0}".format(error), job_id=travail.job_id, document=infos)

    try:
        if travail.operation in ECRITURES:
            ECRITURES[travail.operation](document, travail, specs, rapport)
            return rapport.to_dict(document=infos)

        inventaire = LECTURES[travail.operation](document, travail, specs, rapport)
        return rapport.to_dict(document=infos, export=inventaire)

    except Exception as error:
        rapport.note(traceback.format_exc())
        return rapport.to_dict(
            document=infos,
            error=u"Le script s'est interrompu : {0}".format(error),
        )


# ─────────────────────────────────────────────────────────────────────────
#  Utilitaires
# ─────────────────────────────────────────────────────────────────────────

def _body(request):
    """Corps de la requête, que pyRevit rende un dictionnaire ou du texte."""
    donnees = getattr(request, "data", None)
    if isinstance(donnees, dict):
        return donnees
    if donnees:
        import json
        return json.loads(donnees)
    raise JobError(u"Requête sans corps : aucun travail à exécuter.")


def _document(uiapp):
    try:
        uidoc = uiapp.ActiveUIDocument
        return uidoc.Document if uidoc is not None else None
    except Exception:
        return None


def _refus(message, job_id=u"", document=None):
    """Un refus est un rapport comme un autre — vide, motivé, non conforme."""
    return {
        "job_id": job_id,
        "ok": False,
        "dry_run": False,
        "at": None,
        "document": document,
        "created": [],
        "skipped": [],
        "failed": [],
        "trace": [],
        "error": message,
    }


def _version(uiapp):
    try:
        return u"{0} {1}".format(
            uiapp.Application.VersionName, uiapp.Application.VersionBuild
        )
    except Exception:
        return None


def _pyrevit_version():
    try:
        from pyrevit import versionmgr
        return u"{0}".format(versionmgr.get_pyrevit_version().get_formatted())
    except Exception:
        return None
