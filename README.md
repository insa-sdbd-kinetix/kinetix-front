# kinetix-front

Frontend de **Kinetix**, application web d'analyse vidéo de sport (basket, football, volley, tennis) : import d'une vidéo de match, analyse, puis consultation du tracking des joueurs et du ballon, des statistiques et des exports.

> **État du projet.** Les 6 écrans sont en place (nouvelle analyse, historique, tracking, données générales, données spécifiques, export), avec 3 directions artistiques en mode jour et nuit. Les services d'analyse n'existent pas encore : l'application affiche des données simulées et aucun backend n'est nécessaire pour la lancer. Les appels réels sont déjà écrits, en commentaire, dans `kinetix/src/api/` ; la marche à suivre pour les activer est dans `kinetix/docs/api.md`, section « Brancher le backend ».

## Prérequis

- **Node.js 22 ou plus récent** (testé avec 22.19) et npm, fourni avec Node. Vérifier avec `node -v` et `npm -v`.
- Git.

Aucune base de données, aucun conteneur ni variable d'environnement à configurer pour l'instant.

## Lancer l'application

```bash
# 1. Récupérer le projet
git clone <url-du-dépôt> kinetix-front
cd kinetix-front
# ou, si le projet est déjà cloné : git pull

# 2. Aller dans l'application
cd kinetix

# 3. Installer les dépendances (à refaire après chaque pull qui modifie package.json)
npm install

# 4. Démarrer le serveur de développement
npm run dev
```

Ouvrir ensuite **http://localhost:5173** dans un navigateur. Si le port est déjà pris, Vite en choisit un autre et l'affiche dans le terminal. La page se recharge seule à chaque modification du code.

`npm run dev` régénère d'abord les thèmes à partir de `kinetix/themes/*.json`, puis démarre Vite.

## Contribuer

Installer une fois les vérifications lancées à chaque commit, depuis la racine du dépôt :

```bash
pip install pre-commit
pre-commit install
```

## Autres commandes

À lancer depuis `kinetix/` :

| Commande | Effet |
|---|---|
| `npm run build` | Régénère les thèmes, vérifie les types TypeScript et produit la version de production dans `dist/` |
| `npm run preview` | Sert la version de production en local, après un `npm run build` |
| `npm run lint` | Analyse le code avec oxlint |
| `npm run format` | Met en forme `src/` avec Prettier |
| `npm run themes` | Régénère le CSS des thèmes après une modification d'un JSON de `themes/` |
| `npm run test` | Lance les tests Vitest |

## Organisation du dépôt

```
kinetix-front/
├── kinetix/                 L'application (React 19 + TypeScript + Vite)
│   ├── src/
│   │   ├── api/             Couche d'API : contrat (types.ts), hooks (requetes.ts), simulation
│   │   ├── lib/             Utilitaires purs (timecodes, formats, tracking…)
│   │   ├── components/      Composants partagés
│   │   ├── layout/          Mise en page et panneau latéral
│   │   ├── pages/           Un écran par route
│   │   ├── theme/           Choix de la direction artistique et du mode jour/nuit
│   │   └── styles/          tokens.css (variables de design), base.css (styles communs)
│   ├── themes/              Valeurs des 3 directions artistiques : kinetix, parquet, labo
│   ├── scripts/             build-themes.mjs : génère le CSS des thèmes depuis themes/
│   └── docs/                direction-artistique.md, api.md (contrat d'API pour le backend)
├── .claude/agents/          Agents Claude Code du projet
└── CLAUDE.md                Consignes pour Claude Code
```

## Directions artistiques

L'application propose 3 directions artistiques (Kinetix, Parquet, Labo), chacune en mode sombre et clair. Le choix se fait en bas du panneau latéral, section « Apparence », et il est conservé dans le navigateur.

Pour modifier une direction artistique, changer les valeurs dans `kinetix/themes/<nom>.json` puis relancer `npm run dev` ou `npm run themes`. Ne pas modifier `src/styles/themes.generated.css` : ce fichier est généré.

## Maquette d'origine

L'interface a été reprise d'une maquette statique HTML/CSS/JS, sous l'ancien nom « Tracéo ». Elle a été retirée du dépôt une fois la migration terminée ; elle reste disponible dans le premier commit (`git checkout 2312e57 -- archive/`).

## Stack

- **Frontend** : React 19, TypeScript, Vite, React Router, TanStack Query. Styles en CSS avec variables, sans bibliothèque de composants.
- **Données** : en attendant les services, la couche `kinetix/src/api/` renvoie des données simulées ; les appels réels y sont écrits en commentaire (voir `kinetix/docs/api.md`). Tests avec Vitest.
- **Prévu** : envoi reprenable des vidéos (tus), tests de bout en bout avec Playwright.
- **Backend, à venir** : micro-services containerisés en Python + FastAPI, appelés par API. Le code est réparti entre les dépôts `kinetix-backend`, `kinetix-vision` et `kinetix-infra` de la même organisation ; l'architecture est décrite dans `docs/architecture.md` de `kinetix-backend`.
- **Plus tard** : application de bureau avec Tauri autour du même frontend.
