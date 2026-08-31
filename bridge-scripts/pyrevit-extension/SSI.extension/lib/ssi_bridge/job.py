# -*- coding: utf-8 -*-
"""Lecture du travail envoyé par la plateforme, et des spécifications qu'il vise.

La requête ne transporte pas les JSON : elle transporte leur chemin et leur
empreinte SHA-256. Ce module relit les fichiers sur le disque et **vérifie les
empreintes** avant de rendre la main.

Pourquoi cette vérification, alors que les deux processus tournent sur le même
poste : entre le clic du projeteur et l'ouverture de la transaction, un agent a
pu être relancé et réécrire ses sorties. Sans contrôle, la maquette recevrait
une spécification que personne n'a regardée à l'écran. Le rapport doit pouvoir
dire non seulement « le script a tourné », mais « sur ces octets-là ».
"""

import hashlib
import io
import json
import os


class JobError(Exception):
    """Refus de démarrer. Levée avant toute transaction, jamais pendant."""


class Job(object):
    def __init__(self, data):
        if not isinstance(data, dict):
            raise JobError("Travail illisible : un objet JSON était attendu.")

        self.job_id = _require(data, "job_id")
        self.agent = _require(data, "agent")
        self.operation = _require(data, "operation")
        self.client = data.get("client") or ""
        self.project = data.get("project") or ""
        self.outputs_dir = _require(data, "outputs_dir")
        # Racine des sorties du projet : une opération consomme parfois la
        # sortie d'un autre agent que le sien — implanter demande les règles de
        # l'Agent 5 *et* la géométrie des locaux de l'Agent 2.
        # À défaut, le dossier de l'agent lui-même : un travail qui ne déclare
        # qu'un dossier ne vise que ses propres fichiers.
        self.outputs_root = data.get("outputs_root") or self.outputs_dir
        self.prefix = data.get("shared_parameter_prefix") or ""
        self.dry_run = data.get("dry_run") is True
        self.specs = data.get("specs") or []

        if not os.path.isdir(self.outputs_dir):
            raise JobError(
                u"Dossier de sortie introuvable : {0}. La plateforme et Revit "
                u"doivent tourner sur le même poste.".format(self.outputs_dir)
            )

    def load_specs(self):
        """Relit les spécifications et contrôle leurs empreintes.

        Rend un dictionnaire ``{nom de fichier: contenu JSON}``.
        """
        loaded = {}

        for spec in self.specs:
            name = spec.get("name")
            expected = spec.get("sha256")
            if not name or not expected:
                raise JobError(u"Spécification mal déclarée dans le travail.")

            relative = spec.get("path") or name
            path = os.path.join(self.outputs_root, relative)
            if not os.path.isfile(path):
                raise JobError(u"Spécification introuvable : {0}.".format(relative))

            with open(path, "rb") as handle:
                raw = handle.read()

            actual = hashlib.sha256(raw).hexdigest()
            if actual != expected:
                raise JobError(
                    u"{0} a changé depuis que la plateforme l'a lu "
                    u"(empreinte {1}, attendue {2}). Rien n'a été écrit dans la "
                    u"maquette : rechargez la page et relancez.".format(
                        name, actual[:12], expected[:12]
                    )
                )

            with io.open(path, "r", encoding="utf-8") as handle:
                try:
                    loaded[name] = json.load(handle)
                except ValueError as error:
                    raise JobError(u"{0} n'est pas du JSON valide : {1}".format(name, error))

        return loaded


def _require(data, key):
    value = data.get(key)
    if not value:
        raise JobError(u"Champ obligatoire absent du travail : {0}.".format(key))
    return value
