# -*- coding: utf-8 -*-
"""Agent 4 — publication de l'analyse de risques sur les espaces.

── Cette opération n'était pas nécessaire, elle est utile ───────────────
L'analyse de risques est une **étude** : elle nourrit l'implantation, et la
chaîne fonctionne sans qu'elle atteigne jamais la maquette. Elle n'y écrit donc
rien d'indispensable. Ce qu'elle apporte est autre chose : une fois le type de
surveillance porté par les espaces, le projeteur peut colorier un plan par
sensibilité de détection, sortir une nomenclature des locaux avec leur risque,
et surtout **relire l'implantation contre l'analyse qui l'a motivée** sans
ouvrir deux fichiers JSON.

C'est ce qui justifie d'inventer quatre noms de paramètres, ce que le pont
évite partout ailleurs. Ils sont regroupés dans ``model.SUFFIXES_RISQUE`` — un
seul endroit à changer si le bureau d'études les nomme autrement.

── Ce qui ne passe pas, et c'est le même manque qu'ailleurs ─────────────
``complementary_equipment`` est une liste de phrases : « Déclencheur manuel à
chaque issue (2 issues relevées) ». Aucun nombre, aucun type d'équipement
exploitable. Le script ne l'écrit pas et le signale — c'est exactement la
raison pour laquelle le troisième pied du contrôle triangulaire du §14 n'est
pas calculable. La quantité théorique, elle, est un entier : elle passe.

── Sur le statut de ce qu'on écrit ──────────────────────────────────────
Chaque fiche porte ``to_validate: true``. C'est une **proposition**, et elle le
reste jusqu'à ce que le projeteur valide la sortie dans la plateforme. Le pont
ne rejoue pas ce contrôle — la porte de validation est en amont, et le panneau
d'exécution prévient quand une sortie n'est pas validée.
"""

from Autodesk.Revit import DB

from ssi_bridge import model


def run(doc, job, specs, report):
    fiches = (specs.get("risk_analysis.json") or {}).get("risk_analysis") or []
    if not fiches:
        report.failed("risk", "risk_analysis.json", u"Aucune fiche dans la spécification.")
        return

    espaces = model.spaces_by_ref(doc, job.prefix)
    if not espaces:
        report.failed(
            "risk", "spaces",
            u"Aucun espace ne porte « {0}{1} ». Lancez d'abord la création des espaces "
            u"(Agent 2).".format(job.prefix, model.SUFFIXE_ESPACE),
        )
        return

    plan = _resolve(fiches, espaces, job.prefix, report)

    if job.dry_run:
        # report.counts() ne compte les créations que dans la passe d'écriture,
        # qu'un essai à blanc n'atteint jamais : le nombre « annotés » vient
        # donc du plan résolu, pas du rapport.
        _, sautes, echecs = report.counts()
        report.note(
            u"Essai à blanc : rien n'a été écrit. {0} espace(s) seraient annotés, "
            u"{1} sautés, {2} en échec.".format(len(plan), sautes, echecs)
        )
        return

    if not plan:
        report.note(u"Aucune analyse à publier.")
        return

    transaction = DB.Transaction(doc, u"SSI — publication de l'analyse de risques")
    transaction.Start()
    try:
        for item in plan:
            refus = model.set_parameters(item["space"], item["values"])
            if refus:
                report.failed(
                    "risk", item["id"],
                    u"{0}. Ces paramètres sont une convention du pont : ils doivent être "
                    u"chargés au projet.".format(u" ; ".join(refus)),
                )
            else:
                report.created("risk", item["id"], name=item["label"],
                               element_id=item["space"].Id.IntegerValue)
        transaction.Commit()
    except Exception:
        transaction.RollBack()
        raise


def _resolve(fiches, espaces, prefix, report):
    plan = []
    a_valider = 0
    confiance_faible = []

    for fiche in fiches:
        space_ref = fiche.get("space_id") or u"?"
        space = espaces.get(space_ref)

        if space is None:
            report.failed("risk", space_ref, u"Espace introuvable dans la maquette.")
            continue

        caracterisation = fiche.get("risk_characterization") or {}
        proposition = fiche.get("technical_proposal") or {}

        valeurs = {
            prefix + model.SUFFIXES_RISQUE["local_type"]: caracterisation.get("local_type"),
            prefix + model.SUFFIXES_RISQUE["surveillance_type"]:
                caracterisation.get("surveillance_type"),
            prefix + model.SUFFIXES_RISQUE["detector_type"]: proposition.get("detector_type"),
            prefix + model.SUFFIXES_RISQUE["theoretical_quantity"]:
                (proposition.get("theoretical_quantity") or {}).get("value"),
        }
        valeurs = {nom: valeur for nom, valeur in valeurs.items() if valeur is not None}

        if not valeurs:
            report.skipped("risk", space_ref, u"Fiche sans donnée exploitable.")
            continue

        # Le complément d'équipement est en texte libre : rien à écrire, et
        # c'est la cause connue du troisième pied manquant du §14.
        complements = proposition.get("complementary_equipment") or []
        if complements:
            report.skipped(
                "risk_complements", space_ref,
                u"{0} équipement(s) complémentaire(s) en texte libre, non publiés : « {1} ». "
                u"Ni type ni quantité exploitables — c'est ce qui rend le troisième pied du "
                u"contrôle triangulaire non calculable.".format(
                    len(complements), complements[0][:70]),
            )

        if caracterisation.get("to_validate") or proposition.get("to_validate"):
            a_valider += 1
        if (caracterisation.get("confidence") or u"") not in ("high", u""):
            confiance_faible.append(space_ref)

        plan.append({
            "id": space_ref,
            "space": space,
            "values": valeurs,
            "label": caracterisation.get("local_type"),
        })

    if a_valider:
        report.note(
            u"{0} fiche(s) portent « à valider » : ce qui est publié dans la maquette est "
            u"une proposition de l'Agent 4, relue par le projeteur en amont.".format(a_valider)
        )
    if confiance_faible:
        report.note(
            u"Confiance déclarée non maximale sur {0} local(aux) : {1}.".format(
                len(confiance_faible), u", ".join(confiance_faible))
        )

    return plan
