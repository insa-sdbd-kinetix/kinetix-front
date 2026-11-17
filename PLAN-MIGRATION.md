# Plan de migration de la maquette vers le frontend Kinetix

Support de travail de l'agent coordinateur (session principale, Fable 5.2). Le coordinateur délègue aux agents `migration-ecran`, `designer-front` et `art-direction` (voir `.claude/agents/`), puis vérifie leur travail. Fichier temporaire : à supprimer au jalon 9, avec `archive/`.

## Reprise (état au 16/11/2026)

**Jalons 0 à 8 faits et vérifiés. Jalon 9 : recette faite, défauts hérités de la maquette corrigés. Reste la clôture, en attente de l'utilisateur.**

- État du code : `npm run lint`, `npm run build` et `npm run test` (191 tests) passent. Aucun commit n'a été fait (non demandé).
- Recette automatique : 13 pages × 3 DA × 2 modes × 2 largeurs (1440 et 420 px), soit 156 affichages : aucune erreur de console, aucun débordement.
- Défauts hérités de la maquette (colonne « Défauts » du tableau de suivi) : corrigés par `designer-front` le 16/11/2026 à la demande de l'utilisateur. Les écrans ne sont donc plus strictement identiques à la maquette sur ces points ; au-dessus de 900 px le rendu reste le même, sauf l'écran Export (séparateurs de sections : 12 px de plus par section). Les tests gardent la comparaison à la maquette et appliquent chaque correction de façon explicite (« corrigé par rapport à la maquette »).
  - Non corrigé car non reproduit : plage collée au libellé « Toute l'analyse » (Export).
  - Laissés tels quels, limites des données simulées : analyses d'entraînement affichées avec les équipes du match de démonstration ; indicateurs d'un extrait partiel calculés sur tout le jeu de démo.
  - Repérés pendant la correction, non traités : pastille « Manqué » de la carte des tirs toujours en couleur primaire ; fond du tableau d'affichage du tracking non remesuré au changement de DA ; grille du score sensible à un mot très long.
- Contrat d'API : champ ajouté `Score.setEnCours` (indice du set en cours, ou `null`), documenté dans `kinetix/docs/api.md`.

En attente de l'utilisateur, qui teste le frontend avant de valider :

- **Suppressions de clôture**, sur accord explicite : `archive/`, `.claude/agents/migration-ecran.md`, `kinetix/src/pages/EnConstruction.tsx` (plus importé nulle part), ce fichier. Les tests ne dépendent pas de `archive/` (références JSON enregistrées dans `kinetix/src/`), mais la maquette ne pourra plus servir de comparaison visuelle.
- Ensuite : retirer de `CLAUDE.md` et `README.md` les mentions de la maquette et de la migration.

## Objectif

Les 6 écrans de la maquette (`archive/maquette/`) fonctionnent dans `kinetix/` en React + TypeScript, branchés sur une couche d'API prête pour le backend FastAPI. Tant que le backend n'existe pas, cette couche renvoie des données en dur ; le vrai code d'appel est écrit en commentaire, à l'endroit où il devra être activé.

## Point de départ

- Fait : routes, panneau latéral, thèmes (3 DA × 2 modes), `src/styles/base.css` repris à l'identique de la maquette. Les 6 routes affichent `src/pages/EnConstruction.tsx`.
- À reprendre : `scripts/app.js` (330 lignes d'utilitaires), `scripts/demo-data.js` (1 043 lignes, générateur de données déterministe pour 4 sports), 6 pages de 246 à 1 093 lignes.
- Absents : `src/lib/`, `src/components/`, `src/api/`, tout test.

## Décisions

- **Pas de MSW.** Chaque fonction d'API renvoie directement des données simulées, avec l'appel réel en commentaire. MSW (installé, jamais utilisé) est retiré de `package.json` au jalon 2, et le README corrigé.
- **Identifiant d'analyse dans l'URL.** La maquette passe `titre`, `sport`, `debut`, `fin`, `date` dans l'URL de `tracking.html`. Un backend réel a besoin d'un identifiant : les écrans utilisent `?analyse=<id>` et lisent le reste via l'API. Les paramètres d'état (`sport`, `joueur`, `t`) restent ceux de la maquette. C'est un écart volontaire à la règle « mêmes paramètres d'URL » de `migration-ecran` : le rappeler dans chaque brief.
- **Tracking par segments échantillonnés.** La maquette calcule les positions par une formule continue (`Demo.position(ds, p, t)`). L'API renvoie des positions échantillonnées par fenêtre de temps, comme le fera le backend ; l'écran interpole. La formule reste dans la simulation.
- **Un seul agent à la fois dans `kinetix/src/`** : `base.css`, `lib/` et `components/` sont partagés. Seul `art-direction` peut tourner en parallèle, il ne touche pas à `src/`.
- **Cas d'utilisation.** Les étiquettes `CU-…` sont reprises telles quelles de la maquette. Le PDF `SVAAT-Cas d'utilisations-*.pdf` (racine du dépôt) sert de référence pour le contrat d'API : il décrit ce que le backend produira (états de traitement « En attente », « En cours », « Terminée », « Erreur » ; positions X, Y et hauteur ; export CSV ; rapport PDF).
- **Tout le code d'appel au backend est en commentaire** (demande de l'utilisateur du 16/11/2026) : envoi comme réception, y compris l'utilitaire `requete<T>()` de `client.ts`. Rien n'appelle le réseau tant que le backend n'est pas intégré.
- **Pas d'arrêt à la fin du jalon 2** (même demande : enchaîner les jalons jusqu'au bout). Le contrat est présenté à l'utilisateur dans le compte rendu, sans bloquer la suite. Seul l'arrêt avant les suppressions du jalon 9 demeure.

## Protocole du coordinateur

À appliquer à chaque jalon.

1. **Préparer.** Lire la source de la maquette concernée et l'existant dans `kinetix/src/`. Rédiger un brief : fichiers à lire, éléments à réutiliser (avec leurs chemins), fichiers attendus, écarts volontaires, modèle choisi (voir « Délégation » dans `CLAUDE.md`).
2. **Déléguer** à l'agent indiqué, un seul à la fois.
3. **Vérifier soi-même.** Depuis `kinetix/` : `npm run lint`, `npm run build`, `npm run test`. Puis affichage dans un navigateur, à côté de la page de la maquette : 3 DA × 2 modes, largeur inférieure à 900 px, navigation au clavier, états vide / chargement / erreur.
4. **Trier le compte rendu de l'agent.**
   - Écart avec la maquette : renvoyer au même agent.
   - Défaut de la maquette signalé par l'agent : le noter dans le tableau de suivi ; correction par `designer-front` seulement après accord de l'utilisateur.
   - Manque dans la direction artistique : `art-direction`.
5. **Clore.** Mettre à jour le tableau de suivi et la section « État de la migration » de `CLAUDE.md`. Proposer un commit à l'utilisateur ; ne jamais committer sans demande.

**Point d'arrêt obligatoire**, où le coordinateur attend l'utilisateur : avant les suppressions du jalon 9. Ailleurs, enchaîner les jalons et rendre compte.

## Couche d'API (cible du jalon 2)

```
kinetix/src/api/
  types.ts          Types du contrat : Sport, Analyse, Equipe, Joueur, Evenement,
                    Statistiques (par sport), SegmentTracking, TacheAnalyse, DemandeExport…
  client.ts         simuler() pour le délai ; en commentaire : URL de base (VITE_API_URL) et requete<T>()
  analyses.ts       listerAnalyses, lireAnalyse, creerAnalyse, lireProgression
  tracking.ts       lireSegmentTracking(analyseId, debut, fin)
  statistiques.ts   lireStatistiques, lireStatistiquesJoueur
  exports.ts        creerExport, lireExport
  requetes.ts       Hooks TanStack Query : useAnalyses, useAnalyse, useTracking…
  simulation/       Portage typé de demo-data.js + les 8 analyses de l'historique
kinetix/docs/api.md Contrat pour l'équipe backend : routes, paramètres, formes des réponses
```

Forme imposée à chaque fonction d'API :

```ts
export async function lireAnalyse(id: string): Promise<Analyse> {
  // BACKEND : remplacer le bloc simulé par l'appel réel une fois le service prêt.
  // return requete<Analyse>(`/analyses/${id}`);
  return simuler(analyseSimulee(id));
}
```

Règles :

- Les écrans et composants n'importent que `api/requetes.ts` et `api/types.ts`. Jamais `simulation/`, jamais `fetch`.
- Brancher le backend doit se limiter à : activer les lignes commentées de `src/api/*.ts`, renseigner `VITE_API_URL`, supprimer `simulation/`.
- `requete<T>()` est écrit en entier (URL de base, JSON, envoi de fichier, erreurs HTTP) mais laissé en commentaire, comme tous les appels.
- Les envois (création d'analyse avec fichier vidéo, demande d'export) sont prévus au même titre que les lectures : fonction simulée, appel réel en commentaire.
- `simuler()` ajoute un délai et permet de forcer une erreur, pour tester les états de chargement et d'erreur.
- Les valeurs de la simulation sont des données de test, pas des règles métier.

## Jalons

| N° | Jalon | Agent (modèle) | Source dans `archive/maquette/` | Terminé quand |
|---|---|---|---|---|
| 0 | Préparation | coordinateur | – | Lint et build passent sur l'existant ; commit initial proposé |
| 1 | Utilitaires et composants communs | `migration-ecran` (Sonnet) | `scripts/app.js` | Modules typés et testés ; `npm run test` passe |
| 2 | Contrat d'API et simulation | coordinateur (contrat), `migration-ecran` (Opus, simulation) | `scripts/demo-data.js` | Structure ci-dessus en place ; `docs/api.md` validé par l'utilisateur |
| 3 | Historique | `migration-ecran` (Opus) | `pages/historique.html` | Liste, recherche et filtres, liens vers le tracking |
| 4 | Nouvelle analyse | `migration-ecran` (Opus) | `pages/nouvelle-analyse.html` | 3 étapes : import, configuration, progression animée |
| 5 | Tracking | `migration-ecran` (Opus) | `pages/tracking.html` | Lecture, terrain en perspective, fil d'événements, marqueurs, onglets |
| 6 | Données générales | `migration-ecran` (Opus) | `pages/donnees-generales.html` | Bloc commun et 4 sports |
| 7 | Données spécifiques | `migration-ecran` (Opus) | `pages/donnees-specifiques.html` | Choix du joueur, carte de chaleur, trajectoire, 4 sports |
| 8 | Export | `migration-ecran` (Opus) | `pages/export.html` | Formulaire, validation de l'extrait, nom et taille estimés, progression |
| 9 | Recette et clôture | coordinateur, `designer-front` | – | Voir le détail |

### 0. Préparation

- Vérifier que `npm run lint` et `npm run build` passent sur l'existant.
- Le dépôt n'a aucun commit : proposer un commit initial, pour pouvoir revenir en arrière à chaque jalon.

### 1. Utilitaires et composants communs

À porter une seule fois, typés :

- `src/lib/timecode.ts` : `formatTimecode`, `parseTimecode`.
- `src/lib/format.ts` : `fr` (nombre à virgule).
- `src/lib/sports.ts` : libellés et ordre des sports.
- `src/lib/motion.ts` : `cssDurationMs`, `prefersReducedMotion`.
- `src/components/Terrain.tsx` : terrains SVG en JSX (`COURTS`, `PLAYERS`, `jitter`, options `seed` et `players`).
- `src/components/Segmented.tsx` : contrôle segmenté (`aria-pressed`), à réutiliser dans `src/theme/ThemeControls.tsx`.
- `src/components/CuTags.tsx` et la préférence d'affichage (clé `kinetix.afficherCU`, classe `cu-hidden`), avec son interrupteur là où la maquette le place.

À ne pas porter : `esc` (JSX échappe déjà), `param` (React Router), `initSidepanel` et `initThemeControls` (déjà dans `src/layout/AppLayout.tsx` et `src/theme/`).

Premiers tests Vitest sur `timecode` et `format` : `npm run test` cesse d'échouer.

### 2. Contrat d'API et simulation

1. Le coordinateur relève ce que les 6 écrans consomment réellement (`ds.players`, `ds.events`, `ds.stats`, `boardAt`, `scoreAt`, `position`, `jumpZ`, `ball`, et les 8 analyses écrites en dur dans `historique.html`), puis écrit `types.ts`, `client.ts` et `kinetix/docs/api.md`.
2. `migration-ecran` porte `demo-data.js` dans `simulation/` (générateur déterministe `rng` / `hash`, 4 constructeurs par sport), puis écrit les fonctions d'API et les hooks de `requetes.ts`.
3. Test : pour chaque sport, la simulation donne les mêmes scores et statistiques que la maquette.
4. Retirer MSW de `package.json`, corriger le README.

Le contrat est présenté à l'utilisateur dans le compte rendu ; la suite n'attend pas sa validation.

### 3 à 8. Écrans

Un écran par jalon, dans l'ordre. Chaque brief rappelle :

- la page va dans `src/pages/` et remplace `EnConstruction` dans `src/App.tsx` ;
- les styles du bloc `<style>` de la page deviennent un fichier CSS Modules, ou rejoignent `base.css` s'ils servent à plusieurs écrans ;
- les données passent uniquement par `api/requetes.ts` ;
- l'état partageable reste dans l'URL (`analyse`, `sport`, `joueur`, `t`).

Points propres à chaque écran :

- **Historique.** Premier écran : il fixe les modèles de page, de chargement et d'erreur que les suivants réutilisent. Les liens vers le tracking passent à `?analyse=<id>`.
- **Nouvelle analyse.** L'envoi du fichier et le suivi de progression passent par `creerAnalyse` et `lireProgression` (simulés). À la fin, redirection vers `/tracking?analyse=<id>`.
- **Tracking.** Le plus long. Boucle `requestAnimationFrame` dans un hook, respect de `prefers-reduced-motion`, paramètre `t` conservé.
- **Données générales.** Extraire dans `src/components/` les blocs que la page suivante réutilise (`panel`, `kpi`, `statList`, `courtSvg`).
- **Données spécifiques.** Réutiliser ces blocs ; paramètre `joueur` conservé.
- **Export.** `creerExport` simulé : aucun fichier réel n'est produit, le commentaire `BACKEND` décrit le téléchargement attendu.

### 9. Recette et clôture

- Parcours complet (import, analyse, tracking, données, export) dans les 3 DA × 2 modes, sur mobile et au clavier.
- Vérifier qu'aucun fichier de `src/pages/` ou `src/components/` n'importe `simulation/` ni n'appelle `fetch(`.
- Traiter avec `designer-front` les défauts de la maquette notés en cours de route et acceptés par l'utilisateur.
- **Arrêt, puis sur accord explicite de l'utilisateur** : supprimer `archive/`, `.claude/agents/migration-ecran.md`, `src/pages/EnConstruction.tsx` et ce fichier.
- Mettre à jour `CLAUDE.md` et `README.md` : structure, état, marche à suivre pour brancher le backend.

## Suivi

| N° | État | Date | Écarts volontaires | Défauts de la maquette signalés | Non vérifié |
|---|---|---|---|---|---|
| 0 | fait | 16/11/2026 | | | Aucun commit : non demandé par l'utilisateur |
| 1 | fait | 16/11/2026 | Données des terrains dans `lib/terrains.ts` ; `Terrain` ne pose pas `court-placeholder` (classe absente de `base.css`) | `SPORTS` et `Demo.ORDER` n'ont pas le même ordre (repris tels quels) | Rendu navigateur de `Segmented` et de `CuToggle` (à voir avec le premier écran) |
| 2 | fait | 16/11/2026 | Fonctions ajoutées au découpage : `lireAnalyseParDefaut`, `lireParticipants`, `lireEvenements`, `lireTrajectoire`, `listerExports` ; pas d'`estimerExport`. Tracking : 10 images/s, fenêtres de 30 s. `npm run test` passe par `scripts/vitest.mjs` (lettre de lecteur en minuscule sous Windows) | Analyses d'entraînement affichées avec les équipes du match de démo ; traînées du tracking calculées en temps du jeu de démo ; pages Données qui ignorent l'extrait | Hooks de `requetes.ts` non testés en rendu ; code d'appel réel jamais exécuté. Questions ouvertes pour le backend : `kinetix/docs/api.md` |
| 3 | fait | 16/11/2026 | Cartes tirées de `useAnalyses()` ; liens `/tracking?analyse=<id>` ; recherche et filtre dans l'URL (`q`, `sport`) ; états chargement et erreur ajoutés ; `retry: 1` dans le `QueryClient` | Recherche sur tout le texte de la carte (durée, sport et date collés) ; liste vide qui garde son espace ; nom accessible du lien de carte trop long | Lecteur d'écran ; frappe rapide dans la recherche |
| 4 | fait | 16/11/2026 | Création par `useCreerAnalyse()`, progression lue par `useProgression()` (l'animation de tir tourne en boucle, la barre suit l'API) ; lien de fin `/tracking?analyse=<id>` ; messages d'erreur de création et de progression ajoutés ; bouton de lancement désactivé pendant l'envoi | Erreur d'import écrite dans une section masquée après « Changer de vidéo » ; zone de dépôt non accessible au clavier (seul son bouton l'est) ; erreur d'import non effacée par la vidéo de démonstration ; pas d'avancement pendant l'envoi d'une vraie vidéo | Glisser-déposer et aperçu d'une vraie vidéo ; mouvement réduit ; état `erreur` renvoyé par l'API (jamais produit par la simulation) |
| 5 | fait | 16/11/2026 | `?analyse=` ou analyse par défaut du sport ; temps relatifs à l'extrait ; positions lues par segments de 30 s et interpolées (fenêtres précédente, courante et suivante) ; positions écrites directement dans le DOM, hors état React ; `t` écrit dans l'URL à la pause ; états chargement et erreur ajoutés | Saut de lecture après retour sur l'onglet du navigateur ; flèches gauche et droite équivalentes sur les onglets ; repères de la barre de temps inaccessibles au clavier ; nom et poste collés dans le nom accessible d'un joueur ; score sans `aria-live` ; étiquette d'identifiant à largeur fixe | Fluidité sur une longue lecture ; vitesses ×2 et ×0,5 ; lecteur d'écran |
| 6 | fait | 16/11/2026 | `?analyse=` ou analyse par défaut du sport ; le sélecteur « Sport (démo) » retire `analyse` et pose `sport` ; extrait réel affiché ; liens `/tracking?analyse=<id>&t=` ; en-tête conservé pendant le chargement et l'erreur ; blocs communs dans `src/components/donnees/` | **Débordement horizontal en mobile (tennis : 624 px pour 420, panneau des barres)** ; volley : 4e set toujours « (en cours) » ; tennis : « 2 joueurs » en dur et colonne « Équipe » ; rebonds jamais à 100 % ; légendes foot et basket figées sur l'équipe a ; `NaN` sans échange ni service ; filtres non annoncés | Lecteur d'écran ; noms d'équipe longs dans la grille du score |
| 7 | fait | 16/11/2026 | `?analyse=` ou analyse par défaut ; sélecteur de sport qui retire `analyse` et `joueur` ; `?joueur=` en `replace` ; trajectoire lue par `useTrajectoire`, dernier tracé valide conservé ; état de chargement au changement de joueur ; en-tête conservé pendant chargement et erreur | **Débordement horizontal en mobile (basket : 547 px pour 420, en-tête « Tirs du joueur »)** ; `aria-live` sur tout le contenu ; tennis : « interactions avec le ballon » ; `aria-invalid` sur les deux champs d'intervalle ; indicateurs d'un extrait partiel calculés sur tout le jeu de démo | Clavier ; lecteur d'écran ; frappe réelle dans Début et Fin |
| 8 | fait | 16/11/2026 | Analyse par `?analyse=` ; nom et taille du fichier renvoyés par l'API ; progression lue par `useExport()` (fin en 3,1 s au lieu de 2,4 s) ; date d'un export = date de la demande ; messages d'erreur ajoutés ; pastille « Échec » ajoutée au tableau | « 1,0 Mo » au lieu de « 1000 Ko » au seuil (écart d'arrondi) ; focus perdu au lancement ; case « Vidéo annotée » qui reste cochée et grisée ; vidéo courte affichée « 0,2 Go » ; formulaire modifiable pendant la préparation ; barre sans `role="progressbar"` ; résumé annoncé à chaque frappe | Clavier ; lecteur d'écran ; état `erreur` d'un export (jamais produit par la simulation) |
| 9 | recette faite, défauts corrigés, clôture en attente de l'utilisateur | 16/11/2026 | Corrections des défauts hérités : voir « Reprise » | Voir « Reprise » | Parcours manuel au clavier et au lecteur d'écran ; avertissement de build : paquet JS de 500 kB (découpage par route possible) |
