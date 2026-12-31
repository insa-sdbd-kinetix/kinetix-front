# Contrat d'API de Kinetix

Ce document décrit les échanges entre le frontend Kinetix et les services d'analyse (Python + FastAPI). Il s'adresse à l'équipe backend et aux développeurs du frontend.

Les formes exactes des données sont les types TypeScript de [`src/api/types.ts`](../src/api/types.ts) : ce document y renvoie au lieu de les recopier. Côté FastAPI, chaque type correspond à un modèle Pydantic de mêmes noms de champs (en français, en camelCase).

> **Les valeurs simulées sont des données de test, pas des règles métier.** Statistiques, distances, vitesses, hauteurs de saut, taux de réussite, tailles de fichiers, durées des étapes : tout ce que renvoie la simulation vient de la maquette et n'a pas été validé par l'équipe. Le backend calcule les vraies valeurs ; seules les formes de réponse font contrat.

## État actuel

L’historique, le suivi 2D et les deux écrans de données lisent l’API. Les neuf fonctions actives sont `listerAnalyses`, `lireAnalyse`, `lireAnalyseParDefaut`, `lireParticipants`, `lireEvenements`, `lireSegmentTracking`, `lireStatistiques`, `lireStatistiquesJoueur` et `lireTrajectoire`. Sans identifiant, `/tracking`, `/donnees-generales` et `/donnees-specifiques` ouvrent la dernière analyse de foot terminée, à partir de la seconde zéro pour le suivi. Une erreur de l’API reste visible, sans basculement automatique sur la démo.

La création, les exports et les sports autres que le foot restent simulés. Avec `demo=1`, le suivi et les écrans de données sont entièrement simulés. Sur les écrans de données, `?sport=` avec un autre sport que le foot, sans `?analyse=`, ouvre aussi la démonstration, comme le choix d’un sport dans la liste. Le bandeau « Données de démonstration » signale tous ces cas, et les liens vers le lecteur y incluent `demo=1`. Les clés de cache de démonstration portent le préfixe `demo`, même si un identifiant est identique à celui du service. Le lecteur réel présente uniquement le terrain 2D, sans vidéo simulée ni export, avec des liens vers les deux écrans de données.

Les écrans n'importent que `src/api/requetes.ts` (hooks TanStack Query), `src/api/types.ts` et `src/lib/`. Jamais `src/api/simulation/`, jamais `fetch`.

## Unités et repères

| Grandeur | Convention |
|---|---|
| Terrain | Vue de dessus de **160 × 90 unités**, origine en haut à gauche, x vers la droite, y vers le bas. Les lignes de chaque terrain sont dessinées dans ce repère (`src/lib/terrains.ts`, `src/components/Terrain.tsx`). Le camp `a` attaque vers la droite (foot) ou occupe la moitié gauche (volley, tennis). |
| Distances | `Participants.metresParUnite` contient deux nombres `{ x, y }` en mètres par unité. Pour un déplacement dans la vue, calculer `hypot(dx * x, dy * y)`. Les distances déjà calculées sont en km (`distanceKm`) ou en m (`distanceM`). |
| Temps | Secondes, **relatives au début de l'extrait analysé** : 0 = `Analyse.debut` dans la vidéo source. Seuls `Analyse.debut` et `Analyse.fin` sont exprimés dans la vidéo source. L'écran affiche `Analyse.debut + t` en timecode `HH:MM:SS`. |
| Hauteur | `z` de **0 (au sol) à 1** (hauteur maximale relative), pour les joueurs (sauts) et le ballon. La vue 2D en déduit la taille des points (CU-C21). |
| Vitesses | km/h. |
| Taux | De 0 à 1 (`tauxPassesReussies`…), sauf `possession` et `zonesPossession` en % (0 à 100) et `confiance` en %. |
| Dates | ISO 8601 en heure locale du club : `AAAA-MM-JJ` (`Analyse.date`) ou `AAAA-MM-JJTHH:MM:SS` (`Export.creeLe`). |
| Tailles | Octets (`tailleOctets`) ; l'écran les affiche en Ko, Mo, Go (1 Ko = 1 000 octets). |
| Équipes | `"a"` et `"b"`. Au tennis, chaque « équipe » est un joueur. |

## Conventions

- Corps et réponses en JSON (`application/json`), sauf l'envoi de vidéo (`multipart/form-data`).
- Préfixe des routes : la valeur de `VITE_API_URL` (par défaut `/api` sur la même origine). Les chemins ci-dessous sont relatifs à ce préfixe.
- Identifiants opaques (chaînes). La simulation utilise `a1`… pour les analyses, `e1`… pour les exports ; les joueurs ont un identifiant affiché, unique dans l'analyse (`J4`).
- Erreurs : code HTTP et corps FastAPI habituel, `{ "detail": "message lisible en français" }` ou, pour une validation, `{ "detail": [{ "loc": [...], "msg": "...", "type": "..." }] }`. Un champ facultatif `"code"` (`"analyse_introuvable"`, `"validation"`…) peut préciser la cause. Le frontend transforme toute erreur en `ErreurApi { statut, message, code }` ; `statut` vaut 0 si le service est injoignable.

| Code | Sens |
|---|---|
| 200 | Lecture réussie |
| 201 | Analyse créée |
| 202 | Export accepté, en préparation |
| 404 | Analyse, joueur ou export inconnu |
| 413 | Vidéo trop volumineuse (4 Go maximum annoncés par l'écran d'import) |
| 415 | Fichier qui n'est pas une vidéo |
| 422 | Paramètres ou corps invalides |
| 500 | Erreur interne |

## Routes

| Méthode | Chemin | Fonction (`src/api/`) | Réponse |
|---|---|---|---|
| GET | `/analyses` | `listerAnalyses()` | `Analyse[]` |
| GET | `/analyses/{id}` | `lireAnalyse(id)` | `Analyse` |
| GET | `/analyses?sport=&etat=terminee&limite=1` | `lireAnalyseParDefaut(sport)` | `Analyse[]` (0 ou 1) |
| POST | `/analyses` | `creerAnalyse(demande)` | `Analyse` |
| GET | `/analyses/{id}/progression` | `lireProgression(id)` | `Progression` |
| GET | `/analyses/{id}/participants` | `lireParticipants(id)` | `Participants` |
| GET | `/analyses/{id}/evenements` | `lireEvenements(id)` | `JournalEvenements` |
| GET | `/analyses/{id}/tracking?debut=&fin=` | `lireSegmentTracking(id, debut, fin)` | `SegmentTracking` |
| GET | `/analyses/{id}/statistiques` | `lireStatistiques(id)` | `Statistiques` |
| GET | `/analyses/{id}/joueurs/{joueurId}/statistiques` | `lireStatistiquesJoueur(id, joueurId)` | `StatistiquesJoueur` |
| GET | `/analyses/{id}/joueurs/{joueurId}/trajectoire?debut=&fin=` | `lireTrajectoire(id, joueurId, debut, fin)` | `Trajectoire` |
| GET | `/exports` | `listerExports()` | `Export[]` |
| POST | `/exports` | `creerExport(demande)` | `Export` |
| GET | `/exports/{id}` | `lireExport(id)` | `Export` |
| GET | `{Export.urlTelechargement}` | (lien de téléchargement) | fichier |

### Analyses

**`GET /analyses`** : toutes les analyses, les plus récentes d'abord. Réponse `Analyse[]`. Utilisé par l'historique (recherche et filtre par sport côté écran) et par la liste déroulante de l'export.

**`GET /analyses/{id}`** : une analyse. 404 si inconnue. Les écrans de données reçoivent l'identifiant par `?analyse=<id>`.

**`GET /analyses?sport={sport}&etat=terminee&limite=1`** : analyse ouverte quand l'URL ne précise pas d'analyse (voir « Questions ouvertes »). Le frontend renvoie une 404 locale si la liste est vide.

**`POST /analyses`** : crée une analyse et lance le traitement. Corps `multipart/form-data` (type `DemandeAnalyse`) :

| Champ | Type | Contenu |
|---|---|---|
| `fichier` | fichier | La vidéo (MP4, MOV, MKV, AVI, WebM). Absent pour la vidéo de démonstration. |
| `nomFichier` | texte | Nom du fichier d'origine (utile sans `fichier`). |
| `titre` | texte | Obligatoire, non vide. |
| `sport` | texte | `basket`, `foot`, `volley` ou `tennis`. |
| `debut`, `fin` | nombre | Extrait à analyser, en secondes dans la vidéo source ; `0 ≤ debut < fin ≤ durée de la vidéo`. |

Réponse 201 `Analyse` (`etat` = `en_attente` ou `en_cours`). Erreurs 413, 415, 422.

**`GET /analyses/{id}/progression`** : réponse `Progression` : `etat` (`en_attente`, `en_cours`, `terminee`, `erreur`, soit « En attente », « En cours », « Terminée », « Erreur » des cas d'utilisation), `etapesTerminees` sur `totalEtapes`, libellés `etapes` dans l'ordre, `messageErreur` si `etat` = `erreur`. L'écran « Nouvelle analyse » la consulte toutes les 500 ms (`INTERVALLE_SUIVI_MS`) jusqu'à `terminee` ou `erreur`. La simulation reprend les 10 libellés de la maquette, une étape toutes les 2,2 s.

### Tracking

#### Conversion des résultats de vision pour le POC foot

La conversion relève de l’API. Le front reçoit les positions dans le repère du dessin et les temps dans celui de l’extrait, y compris pour les fenêtres suivantes.

- **Terrain.** Lire `length` et `width` dans `metadata.pitch_dimensions_m`. Les lignes du terrain occupent 144 × 78 unités à partir de (8, 6). Renvoyer `metresParUnite = { x: length / 144, y: width / 78 }` (valeurs numériques). Pour chaque `position_m = [xm, ym]`, renvoyer `[8 + xm * 144 / length, 6 + ym * 78 / width, 0]`. Sur 105 × 68 m, les coins opposés donnent (8, 6) et (152, 84), le centre (80, 45). La vision ne mesure pas la hauteur. Le zéro de `z` est une convention d’affichage.
- **Temps.** Pour les images de `construire_resultat` et les événements de `analyser`, calculer `t = timestamp_s - Analyse.debut` avant le découpage en fenêtres. Si le début de l’extrait est inconnu, prendre le premier `frames[].timestamp_s` comme origine commune. Un événement à 124,5 s dans un extrait démarrant à 120 s est à 4,5 s. Les horodatages des images et des événements ont des précisions différentes. À `frame_index` identique, privilégier le temps de l’image.
- **Équipes.** Le camp `a` est l’équipe dont `teams.<équipe>.attacks_towards` vaut `"right"`. Le camp `b` est l’autre équipe. Établir cette correspondance une seule fois par analyse et l’appliquer aux participants et aux événements. Si `away` attaque vers la droite, `away` devient `a` et `home` devient `b`.
- **Participants.** Associer `players[].id` aux objets `player` par identifiant. Pour le POC, ignorer les objets `referee`. Utiliser `players[].shirt_number` pour `numero` ou `null` si inconnu. Ne pas déduire le numéro de l’identifiant. La confiance affichée est le pourcentage d’images où le joueur est présent, distinct du score de détection `confidence`.
- **Événements.** Convertir `events[].team` en `equipe` et `events[].player` en `joueurId`. Ces deux champs sont obligatoires et peuvent valoir `null` indépendamment. Conserver l’événement dans le fil et sur la barre de lecture. Sans équipe, omettre la pastille et garder un repère neutre. Sans joueur, conserver le libellé de l’action sans inventer d’identité.
- **Absences.** Garder un emplacement fixe par joueur même si l’ordre des objets change. Une position fournie par la vision, y compris à l’état `interpolated`, est exploitable. Sans objet ou sans position, renvoyer `null` à cet emplacement. Appliquer la même règle à l’objet `ball`. Lors du rééchantillonnage et de la lecture, conserver les valeurs aux instants exacts et interpoler uniquement entre deux positions présentes. Une absence coupe la traînée.

Exemple pour l’ordre `["player_7", "player_12"]` avec le premier joueur absent et le second au centre du terrain.

```json
{ "t": 4.5, "joueurs": [null, [80, 45, 0]], "ballon": null }
```

#### Routes de lecture

**`GET /analyses/{id}/participants`** : équipes (nom, abréviation) et joueurs suivis (identifiant affiché, numéro, nom, poste, équipe, part du temps suivi), plus `metresParUnite`. Type `Participants`.

**`GET /analyses/{id}/evenements`** : type `JournalEvenements` : les types d'événements du sport avec leur nombre (filtres du fil rouge), les événements triés par temps, et `tableauInitial`. Chaque `Evenement` porte `score` (texte court affiché dans le fil, ou null) et `tableau` (tableau d'affichage après l'événement, ou null s'il ne change pas). L'écran déduit le tableau et le score à un instant avec `tableauA()` et `scoreA()` de `src/lib/tracking.ts`.

**`GET /analyses/{id}/tracking?debut={s}&fin={s}`** : positions échantillonnées, type `SegmentTracking`.

- Paramètres : `0 ≤ debut < fin`, `fin - debut ≤ 60` s, `debut` inférieur à la durée de l'extrait ; `fin` est ramenée à la durée de l'extrait. 422 sinon.
- `frequence` : **10 images par seconde**. Images aux instants `debut + k / frequence`, la dernière exactement à `fin` (bornes incluses : deux segments contigus partagent une image, l'interpolation n'a pas de trou).
- `joueurs` fixe l'ordre des identifiants. Chaque `joueurs[j]` et le champ `ballon` valent `[x, y, z]` ou `null`. La longueur du tableau reste constante.
- Arrondis de la simulation : x et y à 0,01 unité (2 mm au basket, 7 mm au foot), z à 0,001.

Choix de la fréquence et de la fenêtre :

- Les mouvements les plus brefs du rendu sont les sauts (impulsion de 0,9 s) et les vols de ballon (0,4 à 1,4 s). À 10 i/s, un saut compte 9 images et un vol au moins 4 : après interpolation linéaire, l'animation reste fluide et la hauteur maximale n'est pas écrasée. Le rebond du dribble au basket (période 0,4 s, amplitude 0,08) est le seul détail un peu lissé, sans effet visible.
- L'écran demande des fenêtres de **30 s alignées** (`fenetreTracking()` de `src/lib/tracking.ts`) : une requête par demi-minute de lecture, mises en cache par TanStack Query, et le segment précédent pour les traînées (2,2 s d'historique). Mesures sur la simulation : 30 s de foot (22 joueurs + ballon, 301 images) = 121 Ko de JSON, 38 Ko compressé ; 30 s de basket = 63 Ko, 19 Ko compressé. Un extrait de 1 h 48 (volley) représente 217 fenêtres, chargées seulement à la lecture.
- 25 i/s (la cadence de la vidéo et de l'export « Positions ») multiplierait le volume par 2,5 sans gain visible ; le backend peut garder sa cadence interne et rééchantillonner.

L'interpolation est faite par `interpolerTracking()` / `interpolerSegment()` de `src/lib/tracking.ts`.

### Statistiques

**Mesures absentes.** Au foot, une mesure que la vision ne fournit pas vaut `null`, jamais 0. L'écran affiche alors « – » et masque les graphiques sans données. Un vrai zéro reste `0`. Peuvent valoir `null` :

- score : `a`, `b`, `texte`, `detail` et `derniereMiseAJour` ;
- données physiques : `distanceTotaleKm`, `plusRapide` et, par équipe, `distanceKm`, `vitesseMoyenneKmh`, `vitesseMax` ;
- foot par équipe : l'objet entier `equipes.a` ou `equipes.b` si le camp n'a pas de bilan, sinon chacun de ses champs ;
- joueur : chaque champ de `physique`, `touches`, `carteChaleur` et chaque champ de `specifique`, sauf `sport` ;
- trajectoire : `distanceM` et chaque élément de `points` (joueur absent à cet instant, le tracé est coupé).

**`GET /analyses/{id}/statistiques`** : type `Statistiques`, union discriminée par `sport` (`StatistiquesBasket`, `StatistiquesFoot`, `StatistiquesVolley`, `StatistiquesTennis`). Partie commune : durée, score (texte, détail, sets, indice du set en cours `setEnCours` ou null si tous les sets sont terminés, jeu en cours, dernière mise à jour du tableau), nombre d'événements, types d'événements avec leur nombre, données physiques agrégées (distance totale, joueur le plus rapide, par équipe : distance, moyenne des vitesses moyennes, vitesse maximale et son joueur). Partie propre au sport :

- basket : par équipe, points, tirs à 2 et 3 points et lancers francs (tentés, réussis), fautes, rebonds offensifs et défensifs, passes et taux de réussite, passes décisives, interceptions, pertes de balle, possessions et durées ; liste des tirs en jeu pour la carte (`TirCarte`, demi-terrain gauche, x de 0 à 84) ;
- foot : buts, tirs, cadrés, contrés, passes, taux, passes clés, récupérations (total et par tiers), entrées dans la surface, possession et zones de possession (% par tiers, dans le sens d'attaque) ;
- volley : services, aces, fautes de service, réceptions et taux de réceptions positives, passes, attaques, gagnantes, fautes, attaques par poste ; échanges (nombre, durée moyenne, plus long, durée de chacun) ;
- tennis : par joueur, services, taux de premières balles, directions de service (large, au corps, dans le T), aces, doubles fautes, coups gagnants, fautes directes, coups droits, revers, montées au filet, points gagnés ; échanges (dont frappes moyennes) ; rebonds de balle (`RebondBalle`).

**`GET /analyses/{id}/joueurs/{joueurId}/statistiques`** : type `StatistiquesJoueur` : données physiques (distance, vitesses, instant de la vitesse maximale, changements de direction), touches de balle (au tennis : frappes, services compris), **carte de chaleur** (grille de 16 × 9 cellules de 10 unités, nombre d'échantillons par cellule et position moyenne), événements du joueur, et partie propre au sport (`Specifique`) : tirs et carte (basket), passes, tirs et duels aériens (foot), sauts avec hauteur estimée en cm et attaques par poste (volley), positions de frappe et montées au filet (tennis). 404 si l'analyse ou le joueur est inconnu.

**`GET /analyses/{id}/joueurs/{joueurId}/trajectoire?debut={s}&fin={s}`** : type `Trajectoire` : positions toutes les 0,2 s de `debut` à `fin`, et distance parcourue en mètres. 422 si `debut ≥ fin`, si `fin` dépasse la durée de l'extrait ou si l'intervalle dépasse 120 s (limite de lisibilité de l'écran).

### Exports

**`GET /exports`** : exports récents (conservés 30 jours), les plus récents d'abord. Type `Export[]`.

**`POST /exports`** : corps JSON `DemandeExport` :

```json
{ "analyseId": "a1", "donnees": ["positions", "trajectoires"], "format": "csv", "debut": 0, "fin": 2538 }
```

- `donnees` : au moins un élément parmi `positions`, `trajectoires`, `stats-generales`, `stats-joueurs`, `video`. Le format `mp4` (vidéo annotée) n'accepte que `["video"]` ; les autres formats n'acceptent pas `video`.
- `format` : `csv` (un fichier par type de données, séparateur point-virgule, archive zip s'il y a plusieurs types), `json`, `xlsx` (un onglet par type), `mp4`.
- `debut`, `fin` : plage en secondes dans l'extrait, `0 ≤ debut < fin ≤ durée de l'analyse`.

Réponse 202 `Export` avec `etat` = `en_cours`, le nom de fichier et la taille estimée. 404 si l'analyse est inconnue, 422 si la demande est invalide.

**`GET /exports/{id}`** : état de l'export (`en_cours`, `pret`, `erreur`) et `progression` de 0 à 1, consulté toutes les 500 ms jusqu'à `pret`. Quand l'export est prêt, `urlTelechargement` donne l'adresse du fichier (réponse avec `Content-Disposition: attachment; filename="{nomFichier}"`) ; l'écran déclenche le téléchargement avec un lien `download`. En simulation, `urlTelechargement` reste `null` et l'écran affiche le message de la maquette.

## Hooks du frontend

Les écrans passent par `src/api/requetes.ts` ; les clés de requête sont centralisées dans `cles`.

| Hook | Fonction appelée |
|---|---|
| `useAnalyses()` | `listerAnalyses` |
| `useAnalyse(id)` | `lireAnalyse` |
| `useAnalyseOuDefaut(id, sport)` | `lireAnalyse`, ou `lireAnalyseParDefaut` sans `id` |
| `useProgression(id, intervalleMs?)` | `lireProgression`, répétée jusqu'à `terminee` ou `erreur` |
| `useCreerAnalyse()` | `creerAnalyse` (mutation) |
| `useParticipants(id)` | `lireParticipants` |
| `useEvenements(id)` | `lireEvenements` |
| `useSegmentTracking(id, debut, fin, actif?)` | `lireSegmentTracking` |
| `useStatistiques(id)` | `lireStatistiques` |
| `useStatistiquesJoueur(id, joueurId)` | `lireStatistiquesJoueur` |
| `useTrajectoire(id, joueurId, debut, fin, actif?)` | `lireTrajectoire` |
| `useExports()` | `listerExports` |
| `useExport(id, intervalleMs?)` | `lireExport`, répétée tant que `en_cours` |
| `useCreerExport()` | `creerExport` (mutation) |

`ErreurApi` et `estErreurApi` sont réexportés par `requetes.ts` pour les états d'erreur des écrans.

## Simulation

Fichiers de `src/api/simulation/` :

| Fichier | Contenu |
|---|---|
| `outils.ts`, `modele.ts` | Portage de `demo-data.js` (maquette) : générateur déterministe `rng` / `hash`, modèle de mouvement (`position`, `jumpZ`, `ball`), mise en forme commune |
| `basket.ts`, `foot.ts`, `volley.ts`, `tennis.ts` | Un match fictif par sport, mêmes graines et même ordre d'appels au générateur que la maquette |
| `jeux.ts` | Jeux construits une fois et mis en cache |
| `catalogue.ts` | Les 8 analyses de l'historique (`a1` à `a8`), les analyses créées, la progression |
| `conversion.ts` | Réponses du contrat calculées sur les jeux, dont le tracking échantillonné, les cartes de chaleur et les trajectoires |
| `exports.ts` | Exports récents, nom et taille estimés, progression |
| `stockage.ts` | Accès à `sessionStorage` |
| `reference-maquette.json` | Valeurs de référence produites en exécutant `demo-data.js` de la maquette avec Node ; utilisées par les tests de fidélité |

Comportement :

- **Délai** : 250 ms par réponse, 0 pendant les tests.
- **Forcer une erreur** (états d'erreur des écrans) : paramètre d'URL `?erreur=…` ou clé `localStorage` `kinetix.simulerErreur`. Valeur `1` ou `tout` : toutes les opérations échouent (ErreurApi 500, code `erreur_simulee`) ; sinon liste de noms de fonctions séparés par des virgules, uniquement pour les opérations simulées, par exemple `?erreur=lireStatistiques`. Supprimer la clé pour revenir à la normale.
- **Analyses par défaut** : sans `?analyse=`, chaque sport ouvre son jeu de démonstration (`a1` basket, `a2` foot, `a4` volley, `a5` tennis).
- **Extraits plus courts** : une analyse dont l'extrait n'a pas la durée du jeu de démo de son sport (`a3`, `a6`, `a7`, `a8`, analyses créées) y est ramenée par le facteur `durée de l'extrait / durée du jeu` ; toutes les réponses sont exprimées dans le repère de l'extrait.
- **Créations** : `creerAnalyse` ajoute une analyse datée du jour, adossée au jeu de démo du sport choisi, conservée dans `sessionStorage` (`kinetix.analysesCreees`) ; sa progression avance d'une étape toutes les 2,2 s. `creerExport` ajoute un export (`kinetix.exportsCrees`), prêt au bout de 2,4 s.
- **Fidélité** : `src/api/simulation/jeux.test.ts` et `src/api/api.test.ts` comparent les données à la maquette. Les points des trajectoires sont inchangés. Au foot, la distance de la trajectoire utilise désormais les deux échelles au lieu de la seule échelle horizontale. Les autres simulations conservent leur échelle sur les deux axes.

## Tester le suivi en local

1. Démarrer l’API avec un dossier de résultats monté en lecture seule (voir `kinetix-backend/services/api/README.md`).
2. Depuis `kinetix/`, lancer `npm run dev`. Le proxy Vite transmet `/api` à `http://127.0.0.1:8000`. Pour un conteneur publié sur le port 18000, définir `$env:KINETIX_API_PROXY = "http://127.0.0.1:18000"` dans PowerShell avant de lancer Vite.
3. Ouvrir `/historique` puis sélectionner une analyse, ou ouvrir `/tracking?analyse=<id>&t=28` pour tester le passage entre deux fenêtres. Le temps `t` est relatif à l’extrait.
4. Pour tester la démo indépendamment du backend, ouvrir `/tracking?demo=1&sport=foot`.

En production, le client utilise `/api` sur la même origine. Une base différente peut être définie avec `VITE_API_URL` à la construction du front. Le proxy de développement ne s’applique pas au site construit.

## Questions ouvertes

La maquette ne tranche pas les points suivants ; la simulation fait un choix provisoire.

1. **Analyse par défaut d'un sport.** Sans `?analyse=`, la maquette ouvre le jeu de démo du sport. Proposition pour le backend : la dernière analyse terminée du sport (`GET /analyses?sport=…&etat=terminee&limite=1`) ; à confirmer, ou supprimer ce cas et exiger `?analyse=`.
2. **Miniatures.** L'historique dessine un terrain avec des joueurs décalés selon `graineMiniature`. Le backend fournira-t-il une image extraite de la vidéo (`miniatureUrl`) ? Le champ `graineMiniature` disparaîtrait alors.
3. **Vidéo de démonstration.** L'écran d'import propose « Utiliser une vidéo de démonstration » (`match_u17_vs_lyon.mp4`, 42 min 18 s). Le contrat prévoit `fichier` absent ; le service doit-il disposer de cette vidéo, ou l'option disparaît-elle en production ?
4. **Envoi de gros fichiers.** Jusqu'à 4 Go : un envoi `multipart` unique est fragile. Un envoi reprenable (tus, prévu dans le README) changerait `POST /analyses` en deux temps (téléversement, puis création avec l'identifiant du fichier).
5. **Durée de la vidéo et métadonnées.** L'écran lit durée et résolution dans le navigateur. Le service doit-il les vérifier, et que faire si le codec n'est pas lisible par le navigateur (durée inconnue) ?
6. **Étapes de traitement.** Les 10 libellés et leur nombre viennent de la maquette. Le service renverra-t-il ses propres étapes ? Faut-il un pourcentage plus fin que `etapesTerminees / totalEtapes` ?
7. **Fréquence du tracking.** 10 i/s proposé (voir plus haut) ; l'export « Positions » annonce 25 fois par seconde. Confirmer la cadence de calcul et le volume acceptable.
8. **Valeurs sans source dans la vidéo.** Tranché pour le foot : le service renvoie `null` et l'écran affiche « – » (voir « Statistiques »). Reste ouvert pour les autres sports : passes totales et taux de réussite (basket), réceptions positives et hauteurs de saut en cm (volley).
9. **Analyses d'entraînement.** Les analyses `a3`, `a6`, `a7`, `a8` (séances d'entraînement) affichent en simulation les équipes et joueurs du match de démonstration du sport (« Travail du service – Léa Marchand » montre Antoine Roux contre Karim Haddad). Comment le service identifie-t-il les joueurs d'une séance (effectif du club, saisie manuelle) ?
10. **Expiration des exports.** `expireBientot` est fourni par le service : à partir de combien de jours avant la fin des 30 jours ? Faut-il plutôt une date `expireLe` ?
11. **Limites de requête.** Fenêtre de tracking de 60 s au plus, trajectoire de 120 s au plus : à ajuster selon les performances du service.
12. **Erreur de traitement.** La maquette n'a pas d'écran pour une analyse en échec (`etat` = `erreur`). Texte de `messageErreur` et conduite à tenir (relancer, supprimer) à définir.
