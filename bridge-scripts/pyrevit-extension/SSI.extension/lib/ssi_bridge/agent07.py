# -*- coding: utf-8 -*-
"""Agent 7 — écriture des adresses.

Le script le plus simple du pont, et c'est voulu. Tout le travail difficile a
été fait en amont : `addressing.ts` a attribué les adresses, sauté les plages
réservées, contrôlé l'unicité et le format. Il ne reste qu'à recopier.

Chaque point d'adressage porte ses ``shared_parameters`` complets — adresse,
boucle, BUS, ligne, zone de détection. Le script les écrit **tels quels**. Il
ne recalcule rien, ne complète rien, ne reformate rien : une adresse retouchée
au passage cesserait de correspondre à celle du plan et du synoptique.

── Un équipement introuvable est un échec ───────────────────────────────
Si le repère d'un point ne se retrouve pas dans la maquette, le script ne
cherche pas d'équipement « ressemblant » dans le même local. Une adresse posée
sur le mauvais détecteur ne se voit pas à la lecture — elle se découvre à la
mise en service, quand la centrale annonce un feu dans le mauvais local.
"""

from Autodesk.Revit import DB

from ssi_bridge import model


def run(doc, job, specs, report):
    boucles = (specs.get("addressing.json") or {}).get("addressing") or []
    if not boucles:
        report.failed("address", "addressing.json", u"Aucune boucle dans la spécification.")
        return

    instances = model.instances_by_ref(doc, job.prefix)
    if not instances:
        report.failed(
            "address", "equipment",
            u"Aucun équipement ne porte « {0}{1} » dans la maquette. Lancez d'abord "
            u"l'écriture du câblage (Agent 6) : c'est elle qui pose les repères.".format(
                job.prefix, model.SUFFIXE_REPERE
            ),
        )
        return

    plan = _resolve(boucles, instances, report)

    if job.dry_run:
        # report.counts() ne compte les créations que dans la passe d'écriture,
        # qu'un essai à blanc n'atteint jamais : le nombre « posées » vient
        # donc du plan résolu, pas du rapport.
        _, sautees, echecs = report.counts()
        report.note(
            u"Essai à blanc : rien n'a été écrit. {0} adresse(s) seraient posées, "
            u"{1} sautées, {2} en échec.".format(len(plan), sautees, echecs)
        )
        return

    if not plan:
        report.note(u"Aucune adresse à écrire.")
        return

    transaction = DB.Transaction(doc, u"SSI — écriture des adresses")
    transaction.Start()
    try:
        for item in plan:
            refus = model.set_parameters(item["instance"], item["values"])
            if refus:
                report.failed("address", item["address"], u" ; ".join(refus), name=item["ref"])
            else:
                report.created("address", item["address"], name=item["ref"],
                               element_id=item["instance"].Id.IntegerValue)
        transaction.Commit()
    except Exception:
        transaction.RollBack()
        raise


def _resolve(boucles, instances, report):
    plan = []
    vues = set()

    for boucle in boucles:
        loop_id = boucle.get("loop_id") or u"?"

        for point in boucle.get("points") or []:
            ref = point.get("equipment_ref")
            adresse = point.get("address")

            if not ref or not adresse:
                report.failed("address", ref or loop_id,
                              u"Point sans repère ou sans adresse dans la spécification.")
                continue

            # L'unicité est déjà contrôlée par `addressing.ts`. La revérifier
            # ici coûte trois lignes et couvre le cas d'une spécification
            # éditée à la main entre les deux.
            if adresse in vues:
                report.failed("address", adresse,
                              u"Adresse en double dans la spécification.", name=ref)
                continue
            vues.add(adresse)

            instance = instances.get(ref)
            if instance is None:
                report.failed(
                    "address", adresse,
                    u"Repère « {0} » absent de la maquette. Le script ne pose pas cette "
                    u"adresse sur un équipement approchant.".format(ref),
                    name=ref,
                )
                continue

            valeurs = point.get("shared_parameters") or {}
            if not valeurs:
                report.failed("address", adresse,
                              u"Aucun paramètre partagé déclaré pour ce point.", name=ref)
                continue

            plan.append({
                "ref": ref,
                "address": adresse,
                "instance": instance,
                "values": valeurs,
            })

    return plan
