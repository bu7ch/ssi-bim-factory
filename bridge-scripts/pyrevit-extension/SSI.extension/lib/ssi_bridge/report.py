# -*- coding: utf-8 -*-
"""Rapport d'exécution renvoyé à la plateforme.

Trois listes, et la distinction entre elles porte tout le sens du rapport :

* ``created`` — l'élément n'existait pas, il existe maintenant.
* ``skipped`` — l'élément existait déjà, à l'identique. Rien n'a été fait, et
  c'est le résultat attendu d'une seconde exécution.
* ``failed``  — l'élément n'a pas pu être créé, avec le motif. **Un seul
  échec suffit à rendre l'exécution non conforme** : la plateforme refuse un
  rapport qui se déclare bon en portant des échecs.

La trace est en français, lisible par le projeteur. Elle finit dans le dossier
de traçabilité du projet : ce n'est pas un journal de développeur.
"""

import datetime


class Report(object):
    def __init__(self, job_id, dry_run):
        self.job_id = job_id
        self.dry_run = dry_run
        self._created = []
        self._skipped = []
        self._failed = []
        self._trace = []

    # ── Constats ─────────────────────────────────────────────────────────
    def created(self, kind, ident, name=None, element_id=None):
        self._created.append(_item(kind, ident, name, None, element_id))

    def skipped(self, kind, ident, reason, name=None):
        self._skipped.append(_item(kind, ident, name, reason, None))

    def failed(self, kind, ident, reason, name=None):
        self._failed.append(_item(kind, ident, name, reason, None))

    def note(self, line):
        self._trace.append(line)

    # ── Lecture ──────────────────────────────────────────────────────────
    @property
    def has_failures(self):
        return len(self._failed) > 0

    def counts(self):
        return len(self._created), len(self._skipped), len(self._failed)

    def to_dict(self, document=None, error=None, export=None):
        """Le rapport tel que la plateforme le lira.

        ``ok`` n'est pas déclaratif : il est calculé. Un rapport ne peut pas
        se dire bon en portant des échecs, et la plateforme le revérifie de
        son côté — deux gardes valent mieux qu'une sur la seule information
        qui décide si la maquette est réputée à jour.
        """
        payload = {
            "job_id": self.job_id,
            "ok": (not self.has_failures) and error is None,
            "dry_run": self.dry_run,
            "at": datetime.datetime.now().isoformat(),
            "document": document,
            "created": self._created,
            "skipped": self._skipped,
            "failed": self._failed,
            "trace": self._trace,
            "error": error,
        }
        if export is not None:
            payload["export"] = export
        return payload


def _item(kind, ident, name, reason, element_id):
    return {
        "kind": kind,
        "id": ident,
        "name": name,
        "reason": reason,
        "element_id": element_id,
    }
