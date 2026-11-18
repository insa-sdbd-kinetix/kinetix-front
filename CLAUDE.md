# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Kinetix (frontend)

Application web d'analyse vidéo de sport (basket, football, volley, tennis) : import d'une vidéo, analyse, puis consultation du tracking et des données. Web d'abord, application de bureau (Tauri) plus tard. Les services d'analyse (Python + FastAPI, containerisés) n'existent pas encore : le frontend travaille sur des données simulées.

## Structure

- `kinetix/` : l'application. React 19 + TypeScript + Vite, React Router, TanStack Query.
  - `src/styles/tokens.css` : seule source des tailles, espacements et dimensions ; `src/styles/base.css` : styles communs.
  - `themes/*.json` : valeurs des DA (3 DA × modes sombre et clair). `scripts/build-themes.mjs` en génère `src/styles/themes.generated.css` et `src/theme/themes.generated.ts` : ne jamais modifier ces deux fichiers à la main.
  - `docs/direction-artistique.md` : source de vérité visuelle (rôles et règles, communs aux DA).
  - `src/theme/` : choix de la DA et du mode (attributs `data-da` et `data-mode` sur `<html>`, clés `kinetix.da` et `kinetix.mode`). Le script en ligne de `index.html` applique la même logique avant le rendu : garder les deux en accord.
  - `src/layout/` : mise en page et panneau latéral ; `src/pages/` : un écran par route.
- `SVAAT-Cas d'utilisations-*.pdf` : cas d'utilisation et priorités (identifiants `CU-…`).

## Commandes

Depuis `kinetix/` :

- `npm install` puis `npm run dev` : serveur de développement (http://localhost:5173).
- `npm run build` : génération des thèmes, vérification TypeScript, build de production.
- `npm run lint` (oxlint), `npm run format` (Prettier), `npm run themes` (régénère les thèmes).
- `npm run test` : Vitest, lancé par `scripts/vitest.mjs` (corrige un échec sous Windows quand le terminal est ouvert sur `d:\…` en minuscule).

## Règles

- Aucune valeur de design en dur dans les composants : tout passe par les variables de `tokens.css`. Chaque écran doit rester correct dans toutes les DA et les deux modes.
- Changer une DA = modifier `themes/*.json`, pas le CSS.
- Interface en français, sans emoji. Contenus de démonstration réalistes, pas de lorem ipsum.
- Les valeurs fictives des données simulées (statistiques, distances, vitesses, lancers francs…) ne sont pas validées par l'équipe : ce sont des données de test, pas des règles métier.

## Backend

Le backend sera fait de micro-services containerisés (Python + FastAPI). Le contrat d'API est `kinetix/docs/api.md`.

Dépôts de l'organisation GitHub `insa-sdbd-kinetix` :

- `kinetix-front` : ce dépôt.
- `kinetix-backend` : services `api`, `auth`, `converter` et `export`, contrats partagés, migrations. L'architecture validée y est décrite dans `docs/architecture.md`.
- `kinetix-vision` : modules d'IA et entraînement des modèles.
- `kinetix-infra` : déploiement, une configuration par instance.
- `.github` : modèle de pull request commun et page de l'organisation.

En attendant : pas de MSW. Les fonctions de `src/api/` renvoient des données en dur (`src/api/simulation/`) et portent en commentaire `BACKEND` l'appel réel à activer quand les services existeront. Les écrans ne passent que par `src/api/requetes.ts`, jamais par `src/api/simulation/`.

## Délégation

- `art-direction` : toute modification de la direction artistique ou des thèmes. Ne touche qu'à `kinetix/docs/direction-artistique.md` et `kinetix/themes/`.
- `designer-front` : toute tâche d'interface ou de style dans `kinetix/src/`.

Modèle : chaque agent a un modèle par défaut dans son en-tête, choisi selon son travail habituel. À chaque appel, adapter le modèle à la tâche confiée, d'Opus à Sonnet : rétrograder en Sonnet pour une tâche simple (retouche de texte ou de style, valeur de thème), garder ou passer en Opus pour une tâche longue ou avec de la logique.

Après le travail d'un agent, vérifier soi-même : `npm run lint`, `npm run build` et affichage dans un navigateur.
