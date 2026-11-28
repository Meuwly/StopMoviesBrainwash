# Installer le serveur sur ton VPS

Le serveur garde la liste des scènes à sauter. Tous les utilisateurs de l'extension la partagent.

Il faut :
- un VPS (Linux) avec **Docker** installé ;
- un **nom de domaine** (ex : `sb.monsite.com`) qui pointe vers l'IP du VPS.

## 1. Copier les fichiers

Sur le VPS :

```bash
git clone https://github.com/meuwly/StopMoviesBrainwash.git
```

```bash
cd StopMoviesBrainwash/server
```

```bash
git clone https://github.com/ajayyy/SponsorBlockServer.git
```

## 2. Régler

```bash
cp .env.example .env
```

```bash
cp config.json.example config.json
```

```bash
mkdir -p data
```

- Dans `.env` : mets ton nom de domaine.
- Dans `config.json` : remplace `REMPLACE_MOI...` par une longue phrase secrète. Ne la partage jamais.

Astuce pour créer une phrase secrète :

```bash
openssl rand -hex 32
```

## 3. Lancer

```bash
docker compose up -d --build
```

Test : ouvre `https://TON-DOMAINE/api/status` dans ton navigateur. Tu dois voir du texte (pas une erreur).

## 4. Brancher l'extension

Dans le projet de l'extension, ouvre `config.json` (copie de `config.json.example`) et remplace
`https://sb.example.com` par `https://TON-DOMAINE`. Puis reconstruis l'extension.

## 5. Addon Stremio

Il est lancé en même temps que le serveur.

Dans Stremio : **Addons** → colle cette adresse dans la barre de recherche :

```
https://TON-DOMAINE/stremio/manifest.json
```

Pendant un film : choisis le sous-titre **StopMoviesBrainwash**.
Avant une scène, tu verras « ⚠ Nudité dans 5 s — Avance à 1:23:45 ».

Un addon Stremio ne peut pas sauter une scène tout seul. Il prévient seulement.
Pour **marquer** une scène : utilise l'extension sur https://web.stremio.com.

## Mettre à jour le serveur

```bash
cd SponsorBlockServer && git pull && cd .. && docker compose up -d --build
```

## Sauvegarde

Toutes les données sont dans le dossier `data/`. Copie-le de temps en temps.
