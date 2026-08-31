# -*- coding: utf-8 -*-
"""Contrôles de `job.py` — la porte d'entrée du pont.

Ce module décide si le script a le droit de démarrer. Tout ce qu'il refuse est
refusé **avant** qu'une transaction ne s'ouvre : c'est la garantie qu'un travail
mal formé ne laisse pas la maquette à moitié faite.

    python3 bridge-scripts/tests/test_job.py
"""

import hashlib
import json
import os
import sys
import tempfile

sys.path.insert(0, os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    os.pardir, "pyrevit-extension", "SSI.extension", "lib",
))

from ssi_bridge.job import Job, JobError  # noqa: E402

ECHECS = []


def verifie(condition, intitule, detail=""):
    print(u"  {0} {1}{2}".format(
        u"ok   " if condition else u"ÉCHEC",
        intitule,
        u" — {0}".format(detail) if detail and not condition else u"",
    ))
    if not condition:
        ECHECS.append(intitule)


def main():
    dossier = tempfile.mkdtemp()
    contenu = json.dumps({"views": []}).encode("utf-8")
    with open(os.path.join(dossier, "views.json"), "wb") as handle:
        handle.write(contenu)
    empreinte = hashlib.sha256(contenu).hexdigest()

    base = {
        "job_id": "001", "agent": "agent1", "operation": "prepare_model",
        "outputs_dir": dossier, "shared_parameter_prefix": "DEMO_", "dry_run": False,
    }

    travail = Job(dict(base, specs=[
        {"name": "views.json", "sha256": empreinte, "bytes": len(contenu)}]))
    verifie(travail.load_specs()["views.json"] == {"views": []},
            u"empreinte juste : la spécification est chargée")

    # Le cas qui justifie tout le mécanisme : un agent relancé entre
    # l'affichage de la page et le clic du projeteur.
    try:
        Job(dict(base, specs=[
            {"name": "views.json", "sha256": "0" * 64, "bytes": 1}])).load_specs()
        verifie(False, u"spécification modifiée depuis l'affichage : refus")
    except JobError as error:
        verifie(True, u"spécification modifiée depuis l'affichage : refus")
        verifie(u"Rien n'a" in u"{0}".format(error),
                u"… et le motif garantit que la maquette est intacte", error)

    try:
        Job(dict(base, specs=[
            {"name": "absent.json", "sha256": empreinte, "bytes": 1}])).load_specs()
        verifie(False, u"spécification absente : refus")
    except JobError:
        verifie(True, u"spécification absente : refus")

    # Une opération consomme parfois la sortie d'un autre agent : implanter
    # demande les règles de l'Agent 5 *et* la géométrie des locaux de l'Agent 2.
    racine = tempfile.mkdtemp()
    sien = os.path.join(racine, "05-implantation")
    autre = os.path.join(racine, "02-espaces")
    os.makedirs(sien)
    os.makedirs(autre)
    voisin = json.dumps({"spaces": [{"id": "SP-00-101"}]}).encode("utf-8")
    with open(os.path.join(autre, "spaces.json"), "wb") as handle:
        handle.write(voisin)

    croise = Job({
        "job_id": "002", "agent": "agent5", "operation": "place_equipment",
        "outputs_root": racine, "outputs_dir": sien,
        "shared_parameter_prefix": "DEMO_", "dry_run": True,
        "specs": [{
            "name": "spaces.json",
            "path": os.path.join("02-espaces", "spaces.json"),
            "sha256": hashlib.sha256(voisin).hexdigest(),
            "bytes": len(voisin),
        }],
    })
    charge = croise.load_specs()
    verifie("spaces.json" in charge,
            u"spécification d'un autre agent : chargée sous son nom de fichier")
    verifie(charge.get("spaces.json", {}).get("spaces", [{}])[0].get("id") == "SP-00-101",
            u"… avec le bon contenu")

    try:
        Job(dict(base, outputs_dir=os.path.join(dossier, "nexistepas"), specs=[]))
        verifie(False, u"dossier de sortie introuvable : refus")
    except JobError as error:
        verifie(True, u"dossier de sortie introuvable : refus")
        verifie(u"même poste" in u"{0}".format(error),
                u"… et le motif nomme la cause probable", error)

    try:
        Job({"agent": "agent1"})
        verifie(False, u"travail incomplet : refus")
    except JobError:
        verifie(True, u"travail incomplet : refus")

    try:
        Job("pas un objet")
        verifie(False, u"travail illisible : refus")
    except JobError:
        verifie(True, u"travail illisible : refus")

    print(u"\n  → {0}\n".format(
        u"job.py OK" if not ECHECS else u"{0} ÉCHEC(S)".format(len(ECHECS))))
    return 1 if ECHECS else 0


if __name__ == "__main__":
    sys.exit(main())
