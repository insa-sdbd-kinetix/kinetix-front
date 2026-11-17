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
- `archive/maquette/` : maquette HTML/CSS/JS validée, sous l'ancien nom « Tracéo ». **Lecture seule**, référence pour la reprise des écrans. À supprimer à la fin de la migration, avec l'agent `migration-ecran`.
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
- Les valeurs fictives de la maquette (statistiques, distances, vitesses, lancers francs…) ne sont pas validées par l'équipe : ce sont des données de test, pas des règles métier.

## État de la migration

Plan détaillé, jalons, protocole de coordination des agents et tableau de suivi : `PLAN-MIGRATION.md`. Le lire avant de reprendre la migration.

Fait (jalons 0 à 8) : socle (routes, panneau latéral, thèmes), utilitaires et composants communs (`src/lib/`, `src/components/`), contrat d'API et couche `src/api/` (contrat : `kinetix/docs/api.md`), et les 6 écrans. Reste le jalon 9 : la recette est faite et les défauts hérités de la maquette sont corrigés (les écrans s'écartent donc de la maquette sur ces points) ; les suppressions de clôture (`archive/`, agent `migration-ecran`, `EnConstruction.tsx`, `PLAN-MIGRATION.md`) attendent l'accord de l'utilisateur. Tenir cette section à jour.

Backend : pas de MSW. Les fonctions de `src/api/` renvoient des données en dur (`src/api/simulation/`) et portent en commentaire `BACKEND` l'appel réel à activer quand les services existeront. Les écrans ne passent que par `src/api/requetes.ts`.

## Délégation

- `art-direction` : toute modification de la direction artistique ou des thèmes. Ne touche qu'à `kinetix/docs/direction-artistique.md` et `kinetix/themes/`.
- `designer-front` : toute tâche d'interface ou de style dans `kinetix/src/`.
- `migration-ecran` : reprise à l'identique d'un écran ou d'un utilitaire de la maquette. Temporaire.

Modèle : chaque agent a un modèle par défaut dans son en-tête, choisi selon son travail habituel. À chaque appel, adapter le modèle à la tâche confiée, d'Opus à Sonnet : rétrograder en Sonnet pour une tâche simple (retouche de texte ou de style, petit utilitaire, valeur de thème), garder ou passer en Opus pour une tâche longue ou avec de la logique.

Après le travail d'un agent, vérifier soi-même : `npm run lint`, `npm run build` et affichage dans un navigateur.
