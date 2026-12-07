# Faire tourner les agents sur un modèle local

La plateforme peut appeler un modèle servi par **Ollama**, **llama-server** (llama.cpp) ou
LM Studio, à travers leur API compatible OpenAI. Rien n'est facturé, rien ne sort du réseau.
Le code est dans `platform/src/lib/localModel.ts`.

Ce document décrit le cas d'un Mac qui sert le modèle et d'un poste de test qui fait
tourner la plateforme, sur le même Wi-Fi.

## Ce qu'il faut savoir avant

- **La qualité n'est pas celle d'Opus.** Les agents raisonnent sur de la réglementation en
  français et rendent un JSON strict de plusieurs milliers de lignes. Comparez une sortie
  locale à une sortie de référence dans l'historique des versions de l'agent avant de vous
  y fier, en commençant par les agents qui arbitrent le moins (7, 8).
- **C'est lent.** Une grosse sortie prend des dizaines de minutes sur un Mac. La plateforme
  attend jusqu'à 45 minutes.
- **La fenêtre de contexte est le réglage critique.** Un agent qui lit le CCTP reçoit
  plusieurs dizaines de milliers de jetons. Un serveur réglé trop court tronque l'entrée
  **sans le dire**, et l'agent répond quand même, sur le début de son entrée. La
  plateforme contrôle les deux bouts : elle refuse d'envoyer une entrée qui ne tient pas
  dans la fenêtre déclarée, et refuse une réponse dont l'entrée a visiblement été coupée.
  Encore faut-il que la fenêtre déclarée soit la vraie.

## Sur le Mac : servir le modèle

Avec Ollama, la fenêtre se règle au lancement du serveur :

```bash
OLLAMA_CONTEXT_LENGTH=65536 ollama serve
```

Puis, dans un autre terminal, téléchargez le modèle choisi (`ollama pull …`). Le choix
dépend de la mémoire du Mac : un modèle de 70 milliards de paramètres quantifié demande
de l'ordre de 40 à 50 Go, plus la mémoire de la fenêtre de contexte.

Avec llama-server, c'est l'option `-c 65536`.

## Relier le poste de test : par un tunnel, pas par le Wi-Fi ouvert

Ollama n'écoute par défaut que sur le Mac lui-même, et **c'est voulu** : il n'a aucune
authentification. Le rendre accessible sur le Wi-Fi (`OLLAMA_HOST=0.0.0.0`) le livre à
tout appareil du réseau, et le CCTP et le CCFSSI y circuleraient en clair. C'est la même
règle que le pont Revit, qui n'écoute que sur `127.0.0.1`.

Passez plutôt par un tunnel SSH, chiffré et limité au poste qui l'ouvre :

1. Sur le Mac : Réglages Système > Général > Partage > **Session à distance**, activée pour
   votre compte.
2. Sur le poste de test (OpenSSH est livré avec Windows 10 et 11), laissez tourner :

   ```bash
   ssh -N -L 11434:localhost:11434 votre-compte@nom-du-mac.local
   ```

Le modèle du Mac répond alors sur `127.0.0.1:11434` du poste de test.

Si un tunnel n'est pas possible, deux replis, moins bons : limiter l'accès au port 11434
à la seule adresse du poste de test dans le pare-feu du Mac, ou placer un reverse proxy
qui exige un jeton (que la plateforme présente avec `SSI_LOCAL_TOKEN`).

## Sur le poste de test : régler la plateforme

Dans `platform/.env.local` :

```
SSI_PROVIDER=local
SSI_LOCAL_URL=http://127.0.0.1:11434/v1
SSI_LOCAL_CONTEXT=65536
SSI_LOCAL_MODEL=nom-du-modele
```

- `SSI_LOCAL_CONTEXT` doit être **la fenêtre réellement réglée sur le serveur**. Il n'a pas
  de valeur par défaut : la plateforme refuse de partir sans lui.
- `SSI_LOCAL_MODEL` sert à tous les agents. Pour donner un modèle plus fort aux agents du
  palier `opus` (3, 4, 5…) et un plus rapide aux autres : `SSI_LOCAL_MODEL_OPUS=…` et
  `SSI_LOCAL_MODEL_SONNET=…`.
- `SSI_MODEL` force un seul modèle sur toute la chaîne, comme avec l'API.

Le modèle utilisé et les jetons lus et écrits vont à `_usage.json`, puis au dossier de
traçabilité, comme pour un appel facturé.
