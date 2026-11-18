# Architecture du backend Kinetix

> **Statut : proposition à valider.** Ce document sera déplacé dans le dépôt `kinetix-backend` à sa création.
>
> Les durées, tailles de fichiers et consommations de mémoire sont des **estimations à mesurer sur un premier prototype**. Les noms, scores et valeurs des exemples sont fictifs.

## Sommaire

1. [Vue d'ensemble](#1-vue-densemble)
2. [Budget de ressources](#2-budget-de-ressources)
3. [Détail des instances](#3-détail-des-instances)
4. [Détail des conteneurs](#4-détail-des-conteneurs)
5. [Les modules IA du conteneur vision](#5-les-modules-ia-du-conteneur-vision)
6. [Contrats internes](#6-contrats-internes)
7. [Correspondance avec le frontend](#7-correspondance-avec-le-frontend)
8. [Schémas d'utilisation](#8-schémas-dutilisation)
9. [Risques et décisions à prendre](#9-risques-et-décisions-à-prendre)

## 1. Vue d'ensemble

Le backend transforme une vidéo de match en données consultables. Il compte **9 conteneurs répartis sur 4 instances** OpenStack :

- 5 services écrits pour Kinetix : `api`, `auth`, `vision`, `converter`, `export` ;
- 4 briques d'infrastructure : `caddy`, `postgresql`, `redis`, `seaweedfs`.

Quatre principes guident le découpage :

- **Une seule porte d'entrée.** Le navigateur ne parle qu'à `caddy`. Tout le reste est sur le réseau privé.
- **Le calcul long est asynchrone.** L'`api` répond immédiatement et dépose une tâche dans une file. Les workers la traitent à leur rythme.
- **Chaque étape laisse un résultat stocké.** Après une panne, le traitement reprend à la dernière étape terminée. Les statistiques peuvent être recalculées sans relancer l'IA.
- **Le découpage suit la nature du calcul.** L'IA, très gourmande, est isolée pour ne jamais ralentir l'API ni la base de données.

### Diagramme de déploiement UML

```mermaid
flowchart TB
  nav(["Navigateur"]) -->|"HTTPS 443"| ip1
  equipe(["Équipe technique"]) -->|"SSH 22"| ip1
  gpu["«nœud externe» Poste GPU d'entraînement<br/>produit les poids ONNX"] -.->|"dépôt des modèles"| s3

  subgraph os["«environnement» Projet OpenStack : 24 vCPU, 24 Go RAM, 120 Go"]
    ip1[/"IP flottante 1"/]
    ip2[/"IP flottante 2 (réserve)"/]

    subgraph n1["«instance» passerelle : 4 vCPU, 4 Go"]
      caddy["«conteneur» caddy"]
      api["«conteneur» api"]
      auth["«conteneur» auth"]
    end

    subgraph n2["«instance» donnees : 4 vCPU, 4 Go"]
      pg[("«conteneur» postgresql<br/>volume 10 Go")]
      redis[["«conteneur» redis"]]
      s3[("«conteneur» seaweedfs<br/>volume 60 Go")]
    end

    subgraph n3["«instance» vision : 12 vCPU, 12 Go"]
      vision["«conteneur» vision<br/>volume de travail 10 Go"]
    end

    subgraph n4["«instance» traitement : 4 vCPU, 4 Go"]
      conv["«conteneur» converter"]
      exp["«conteneur» export"]
    end
  end

  ip1 --> caddy
  caddy -->|"/api/auth/*"| auth
  caddy -->|"/api/*"| api
  auth --> pg
  api --> pg
  api --> redis
  api --> s3
  redis -->|"file vision"| vision
  redis -->|"file conversion"| conv
  redis -->|"file export"| exp
  vision --> pg
  vision --> s3
  conv --> pg
  conv --> s3
  exp --> pg
  exp --> s3
```

## 2. Budget de ressources

| Ressource | Quota | Utilisé | Reste | Commentaire |
|---|---:|---:|---:|---|
| Instances | 6 | 4 | 2 | Le CPU et la RAM sont épuisés avant le nombre d'instances |
| vCPU | 24 | 24 | 0 | |
| RAM | 24 Go | 24 Go | 0 | |
| Volumes | 10 | 7 | 3 | 4 disques système et 3 volumes de données |
| Stockage de volumes | 120 Go | 120 Go | 0 | Voir le détail ci-dessous |
| Instantanés | 2 | 2 | 0 | Les deux dernières sauvegardes du volume PostgreSQL |
| IP flottantes | 2 | 1 | 1 | La seconde reste libre pour un environnement de test |
| GPU | 0 | 0 | 0 | Toute l'inférence tourne sur CPU |

**Répartition des 120 Go**

| Volume | Taille | Instance | Contenu |
|---|---:|---|---|
| Disques système | 4 × 10 Go | toutes | Système, Docker, images des conteneurs |
| `vol-postgresql` | 10 Go | donnees | Base de données |
| `vol-objets` | 60 Go | donnees | Vidéos, données brutes, modèles, exports |
| `vol-travail-vision` | 10 Go | vision | Images et fichiers temporaires d'une analyse |

Ce calcul suppose que les instances démarrent sur un volume. Si le gabarit OpenStack fournit son propre disque, 40 Go se libèrent et `vol-objets` peut passer à 100 Go.

**Répartition des 60 Go de `vol-objets`**

| Espace (bucket) | Budget | Contenu | Conservation |
|---|---:|---|---|
| `videos/sources` | 8 Go | Vidéos d'origine, 4 Go maximum chacune | Supprimées après la préparation |
| `videos/720p` | 33 Go | Extraits convertis, environ 1,1 Go par heure, soit **environ 30 h** | 30 jours |
| `donnees` | 3 Go | Résultats bruts de l'IA | 30 jours |
| `exports` | 12 Go | Fichiers préparés pour le téléchargement | 30 jours |
| `modeles` | 2 Go | Poids ONNX | Permanente |
| `sauvegardes` | 2 Go | Copies quotidiennes de la base | 7 jours |

## 3. Détail des instances

Les gabarits ci-dessous sont des cibles. Ils seront ajustés selon ceux que propose réellement le projet OpenStack.

### 3.1 Instance `passerelle` : 4 vCPU, 4 Go

**Rôle :** recevoir tout le trafic et répondre aux écrans.

| Élément | CPU max | RAM max |
|---|---:|---:|
| Système et Docker | 1 | 0,7 Go |
| `caddy` | 0,5 | 0,2 Go |
| `api` | 2 | 2 Go |
| `auth` | 0,5 | 0,5 Go |
| Marge | | 0,6 Go |

**Pourquoi ces paramètres**

- **4 vCPU :** l'API fait surtout des lectures en base et des transferts réseau. Le frontend interroge la progression toutes les 500 ms pendant une analyse, ce qui reste une lecture très légère.
- **4 Go :** deux processus `api` tiennent dans 2 Go. La vidéo est transmise en flux vers le stockage et n'est jamais chargée en mémoire.
- **Seule instance avec une IP publique :** elle réduit la surface exposée à une seule machine, qui sert aussi de rebond SSH vers les autres.
- **Pas de volume de données :** elle ne conserve rien. On peut la reconstruire entièrement à partir des images Docker.

### 3.2 Instance `donnees` : 4 vCPU, 4 Go

**Rôle :** conserver tout ce qui doit survivre à un redémarrage.

| Élément | CPU max | RAM max |
|---|---:|---:|
| Système et Docker | 0,5 | 0,6 Go |
| `postgresql` | 1,5 | 1,7 Go |
| `redis` | 0,5 | 0,3 Go |
| `seaweedfs` | 1,5 | 1 Go |
| Marge | | 0,4 Go |

**Pourquoi ces paramètres**

- **Instance dédiée :** quand `vision` sature ses processeurs, la base doit continuer à répondre aux écrans.
- **1,7 Go pour PostgreSQL :** les requêtes portent sur une analyse à la fois, par clé. Le cache n'a pas besoin d'être grand.
- **0,3 Go pour Redis :** la file ne contient que des messages courts, jamais de vidéo ni de résultat.
- **70 Go de volumes :** c'est là que se concentre presque tout le stockage utile.

### 3.3 Instance `vision` : 12 vCPU, 12 Go

**Rôle :** exécuter les modèles d'IA.

| Élément | CPU max | RAM max |
|---|---:|---:|
| Système et Docker | 1 | 0,8 Go |
| `vision` | 11 | 10,5 Go |
| Marge | | 0,7 Go |

**Pourquoi ces paramètres**

- **La moitié du CPU et de la RAM du projet :** sans GPU, l'inférence est le goulot d'étranglement de tout le système. Chaque vCPU ajouté ici réduit directement le temps d'attente.
- **Une seule grosse instance plutôt que deux petites :** une analyse à la fois profite de tous les cœurs, et les modèles ne sont chargés qu'une fois en mémoire.
- **10,5 Go :** environ 4 Go pour les modèles et le moteur d'exécution, 3 Go pour les images en cours de traitement, le reste en marge pour les pics du modèle d'actions.
- **Volume de travail de 10 Go :** les images décodées et les résultats intermédiaires n'encombrent pas le disque système.
- **Aucun port entrant applicatif :** l'instance va chercher ses tâches dans Redis.

### 3.4 Instance `traitement` : 4 vCPU, 4 Go

**Rôle :** calculer les résultats pour les écrans et préparer les exports.

| Élément | CPU max | RAM max |
|---|---:|---:|
| Système et Docker | 0,5 | 0,6 Go |
| `converter` | 1 | 1,4 Go |
| `export` | 2,5 | 1,6 Go |
| Marge | | 0,4 Go |

**Pourquoi ces paramètres**

- **Séparée de `passerelle` :** l'encodage d'une vidéo annotée occupe plusieurs cœurs pendant de longues minutes. L'API doit rester fluide pendant ce temps.
- **Séparée de `vision` :** un export demandé par un utilisateur n'attend pas la fin d'une analyse en cours.
- **2,5 vCPU pour `export` :** `ffmpeg` est le seul calcul lourd de cette instance.
- **1,4 Go pour `converter` :** les données d'un match tiennent en mémoire, car ce sont des positions et non des images.

### 3.5 Réseau et sécurité

| Origine | Destination | Ports | Usage |
|---|---|---|---|
| Internet | passerelle | 80, 443 | Application web |
| IP de l'équipe | passerelle | 22 | Administration |
| passerelle | donnees, vision, traitement | 22 | Rebond SSH |
| passerelle, vision, traitement | donnees | 5432, 6379, 8333 | PostgreSQL, Redis, stockage S3 |

Tout le reste est fermé par les groupes de sécurité. Chaque instance lance ses conteneurs avec Docker Compose. Kubernetes n'est pas retenu : il consommerait de la mémoire sur chaque instance sans utilité à cette échelle.

## 4. Détail des conteneurs

### Synthèse

| Conteneur | Instance | Écrit pour Kinetix | État conservé | Répliques |
|---|---|---|---|---:|
| `caddy` | passerelle | Non | Certificats HTTPS | 1 |
| `api` | passerelle | Oui | Aucun | 2 processus |
| `auth` | passerelle | Oui | Aucun | 1 |
| `postgresql` | donnees | Non | Base de données | 1 |
| `redis` | donnees | Non | File de tâches | 1 |
| `seaweedfs` | donnees | Non | Fichiers | 1 |
| `vision` | vision | Oui | Aucun | 1 tâche à la fois |
| `converter` | traitement | Oui | Aucun | 1 tâche à la fois |
| `export` | traitement | Oui | Aucun | 1 tâche à la fois |

### 4.1 `caddy` : la porte d'entrée

- **Contenu :** image Caddy 2 et fichiers compilés du frontend (`kinetix/dist`).
- **Rôle :** obtenir et renouveler le certificat HTTPS, servir l'application React, répartir les requêtes.
- **Routage :**

  | Chemin | Destination |
  |---|---|
  | `/api/auth/*` | `auth` |
  | `/api/*` | `api` |
  | Tout le reste | Application React, avec retour sur `index.html` |

- **Reçoit :** tout le trafic web. **Appelle :** `api` et `auth`.
- **Limite importante :** corps de requête plafonné à 4 Go, comme annoncé par l'écran d'import.

### 4.2 `api` : le contrat du frontend

- **Contenu :** Python 3.12, FastAPI, Uvicorn, modèles Pydantic alignés sur `kinetix/src/api/types.ts`, clients PostgreSQL, Redis et S3.
- **Rôle :** implémenter toutes les routes de `kinetix/docs/api.md`.
- **Responsabilités :**
  - vérifier le jeton de connexion à chaque requête, à l'aide de la clé publique de `auth` ;
  - contrôler qu'un utilisateur n'accède qu'à ses propres analyses ;
  - valider la vidéo et transmettre son contenu en flux vers `seaweedfs` ;
  - créer les analyses et les exports, puis déposer les tâches dans Redis ;
  - lire les résultats en base pour les écrans ;
  - fournir les fichiers exportés par un lien signé valable 5 minutes, car un lien `download` ne peut pas porter d'en-tête `Authorization`.
- **Ne fait jamais :** de calcul d'IA, de statistiques ou d'encodage.

### 4.3 `auth` : les comptes

- **Contenu :** Python 3.12, FastAPI, Argon2 pour les mots de passe, bibliothèque JWT.
- **Rôle :** gérer les comptes et délivrer les jetons.
- **Routes :** `POST /auth/connexion`, `POST /auth/rafraichir`, `POST /auth/deconnexion`, `GET /auth/moi`.
- **Jetons :** un jeton d'accès de 15 minutes signé par la clé privée, et un jeton de rafraîchissement de 7 jours dans un cookie `HttpOnly`.
- **Pourquoi pas Keycloak :** il demande à lui seul plus de 1 Go de RAM, soit le quart de l'instance `passerelle`.

### 4.4 `postgresql` : les données structurées

- **Contenu :** PostgreSQL 17 sur `vol-postgresql`.
- **Rôle :** source de vérité sur l'état des analyses et stockage des résultats affichés.

| Schéma | Tables | Écrit par | Lu par |
|---|---|---|---|
| `comptes` | `utilisateurs`, `sessions` | `auth` | `auth` |
| `analyses` | `analyses`, `etapes` | `api`, `vision`, `converter` | `api`, `vision`, `converter`, `export` |
| `resultats` | `participants`, `evenements`, `statistiques`, `statistiques_joueurs`, `segments_tracking` | `converter` | `api`, `export` |
| `exports` | `exports` | `api`, `export` | `api`, `export` |

Chaque service se connecte avec son propre rôle, limité à ces droits. Les segments de tracking sont stockés déjà compressés, ce qui représente environ 5 à 15 Mo par heure de match.

### 4.5 `redis` : la file de tâches

- **Contenu :** Redis 7, persistance activée. Les tâches sont gérées avec la bibliothèque Python Dramatiq.
- **Rôle :** transmettre les tâches entre services et absorber l'attente quand plusieurs analyses arrivent.

| File | Consommateur | Tâches |
|---|---|---|
| `vision` | `vision` | Une tâche par étape : `preparer`, `detecter_terrain`, `detecter_joueurs`… |
| `conversion` | `converter` | `calculer_statistiques`, `calculer_joueurs`, `finaliser` |
| `export` | `export` | `preparer_export` |

Un message contient seulement des identifiants, par exemple `{ "analyseId": "a42", "etape": "detecter_joueurs" }`. Découper le pipeline en tâches courtes évite qu'une tâche de plusieurs heures soit relancée par erreur, et permet de reprendre après une panne.

### 4.6 `seaweedfs` : les fichiers

- **Contenu :** SeaweedFS en mode serveur unique, avec une interface compatible S3, sur `vol-objets`.
- **Rôle :** stocker tout ce qui est trop volumineux pour la base : vidéos, résultats bruts, modèles, exports, sauvegardes.
- **Pourquoi pas MinIO :** son édition communautaire n'est plus maintenue. Les services parlent le protocole S3 : le produit reste remplaçable sans changer leur code.
- **Limite :** un seul exemplaire des fichiers. Une vidéo perdue doit être renvoyée, seule la base est sauvegardée.

### 4.7 `vision` : l'intelligence artificielle

- **Contenu :** Python 3.12, ONNX Runtime pour CPU, OpenCV, `ffmpeg`, ByteTrack, PaddleOCR, Dramatiq, et les modules décrits en [section 5](#5-les-modules-ia-du-conteneur-vision). PyTorch n'est pas installé en production.
- **Rôle :** transformer une vidéo en positions, identités et actions brutes.
- **Reçoit :** les tâches de la file `vision`.
- **Lit :** la vidéo et les modèles dans `seaweedfs`.
- **Écrit :** les `{DATA}` dans `seaweedfs`, et l'avancement dans `analyses.etapes`.
- **Déclenche :** la file `conversion` quand tout est terminé.
- **Ne calcule pas :** de statistiques, ni de score. Il décrit ce qu'il voit.

### 4.8 `converter` : du brut aux écrans

- **Contenu :** Python 3.12, Polars pour lire les fichiers Parquet, NumPy, règles métier par sport.
- **Rôle :** traduire les `{DATA}` en réponses du contrat d'API.
- **Calcule :**
  - les **événements** : une action, plus le contexte (position, ballon), donne un tir à 3 points réussi ;
  - le **score** et le tableau d'affichage au fil du match ;
  - les **statistiques générales** propres à chaque sport ;
  - les **statistiques par joueur** : distance, vitesses, carte de chaleur 16 × 9, touches de balle ;
  - les **segments de tracking** à 10 images/s, par fenêtres de 30 s, convertis dans le repère 160 × 90.
- **Atout :** corriger une règle de calcul ne demande pas de relancer l'IA, il suffit de relancer `converter`.

### 4.9 `export` : les fichiers à télécharger

- **Contenu :** Python 3.12, `ffmpeg`, Polars, bibliothèque XLSX.
- **Rôle :** produire les fichiers CSV, JSON, XLSX et les vidéos MP4 annotées.
- **Reçoit :** les tâches de la file `export`.
- **Lit :** les résultats en base, les `{DATA}` et la vidéo 720p.
- **Écrit :** le fichier dans `exports`, puis l'avancement dans `exports.exports`.
- **Nettoie :** une tâche quotidienne supprime les fichiers de plus de 30 jours.

## 5. Les modules IA du conteneur vision

MultiSports est un **jeu de données**, pas un modèle. Il sert à entraîner le module d'actions, hors de ce projet. Il ne fournit ni le ballon, ni le terrain, ni l'identité des joueurs sur un match entier, ni le tennis : d'où les modules complémentaires.

```mermaid
flowchart LR
  v["Vidéo"] --> p["Module 1 : préparation<br/>ffmpeg"]
  p --> t["Module 2 : terrain<br/>points clés et homographie"]
  p --> j["Module 3 : joueurs<br/>RTMDet-tiny"]
  j --> e["Module 4 : équipes<br/>couleur des maillots"]
  e --> s["Module 5 : suivi<br/>ByteTrack"]
  p --> b["Module 6 : ballon<br/>modèle type TrackNet"]
  t --> r["Module 7 : trajectoires<br/>pixels vers terrain"]
  s --> r
  b --> r
  r --> a["Module 8 : actions<br/>SlowFast sur MultiSports"]
  a --> d[("{DATA}")]
```

| # | Module | Technique pressentie | Entrée | Sortie | Sports |
|---:|---|---|---|---|---|
| 1 | Préparation | `ffmpeg` : découpe de l'extrait, 720p, 10 images/s pour l'analyse | Vidéo source | Vidéo 720p | Tous |
| 2 | Terrain | Détection de points clés du terrain, à entraîner | Images espacées | Homographies | Tous |
| 3 | Joueurs | RTMDet-tiny, exporté en ONNX | Chaque image | Boîtes des personnes | Tous |
| 4 | Équipes | Regroupement des couleurs de maillot, sans modèle lourd | Boîtes | Équipe `a`, `b` ou autre (arbitre, public) | Tous |
| 5 | Suivi | ByteTrack, puis lecture des numéros avec PaddleOCR | Boîtes et équipes | Pistes continues, numéros | Tous |
| 6 | Ballon | Réseau à cartes de chaleur type TrackNet, à entraîner | Trois images successives | Position du ballon | Tous |
| 7 | Trajectoires | Homographie, lissage, comblement des trous | Pistes, ballon, terrain | Positions sur le terrain | Tous |
| 8 | Actions | SlowFast entraîné sur MultiSports | Tubes autour des joueurs | Action et confiance | Basket (18 classes), foot (15), volley (12) |

**Comment tenir sur CPU**

- Analyse à **10 images/s en 720p**, soit la cadence déjà utilisée par le frontend.
- Modèles **légers**, exportés en ONNX.
- Module d'actions lancé **uniquement sur des fenêtres candidates** : le joueur proche du ballon, ou un changement brusque de trajectoire du ballon.
- **Une seule analyse à la fois** : les suivantes patientent dans la file.

Chaque module respecte la même interface : il lit les résultats des modules précédents, écrit les siens, et peut être remplacé ou désactivé selon le sport.

## 6. Contrats internes

### Les `{DATA}`

C'est la frontière entre `vision` et `converter`. Les fichiers sont rangés dans `donnees/{analyseId}/v1/`.

| Fichier | Contenu | Colonnes principales |
|---|---|---|
| `manifest.json` | Version du format, sport, cadence, version de chaque modèle | |
| `terrain.json` | Homographies par plage de temps | `debut`, `fin`, `matrice` |
| `pistes.parquet` | Position de chaque joueur à chaque image | `t`, `piste`, `x`, `y`, `z`, `boite`, `confiance` |
| `identites.parquet` | Identité de chaque piste | `piste`, `joueur`, `equipe`, `numero`, `confiance` |
| `ballon.parquet` | Position du ballon | `t`, `x`, `y`, `z`, `confiance`, `visible` |
| `actions.parquet` | Actions reconnues | `debut`, `fin`, `piste`, `classe`, `confiance` |

Le numéro de version `v1` permet de faire évoluer `vision` et `converter` séparément.

### États d'une analyse

```mermaid
stateDiagram-v2
  [*] --> en_attente: POST /analyses
  en_attente --> en_cours: vision prend la tâche
  en_cours --> en_cours: étape terminée
  en_cours --> terminee: converter finalise
  en_cours --> erreur: échec définitif
  erreur --> en_attente: relance
  terminee --> [*]
```

## 7. Correspondance avec le frontend

### Étapes affichées sur l'écran « Nouvelle analyse »

L'écran affiche les libellés reçus de l'API. Ajouter la reconnaissance des actions, absente de la simulation, ne demande donc aucune modification du frontend.

| # | Libellé (`Progression.etapes`) | Service | Durée estimée pour 20 min de vidéo |
|---:|---|---|---:|
| 1 | Préparation de la vidéo… | `vision` | 4 min |
| 2 | Détection du terrain… | `vision` | 2 min |
| 3 | Détection des joueurs… | `vision` | 12 min |
| 4 | Identification des équipes… | `vision` | 2 min |
| 5 | Suivi des joueurs… | `vision` | 1 min |
| 6 | Suivi du ballon… | `vision` | 10 min |
| 7 | Reconstruction des trajectoires… | `vision` | 1 min |
| 8 | **Reconnaissance des actions…** (nouveau) | `vision` | 20 min |
| 9 | Calcul des statistiques générales… | `converter` | 1 min |
| 10 | Calcul des statistiques par joueur… | `converter` | 1 min |
| 11 | Finalisation de l'analyse… | `converter` | 1 min |
| | **Total** | | **environ 55 min** |

### Routes du contrat

| Route | Répond | Données issues de |
|---|---|---|
| `POST /analyses` | `api` | Vidéo vers `seaweedfs`, tâche vers `vision` |
| `GET /analyses`, `GET /analyses/{id}` | `api` | `analyses.analyses` |
| `GET /analyses/{id}/progression` | `api` | `analyses.etapes` |
| `GET /analyses/{id}/participants` | `api` | `resultats.participants` |
| `GET /analyses/{id}/evenements` | `api` | `resultats.evenements` |
| `GET /analyses/{id}/tracking` | `api` | `resultats.segments_tracking` |
| `GET /analyses/{id}/statistiques` | `api` | `resultats.statistiques` |
| `GET /analyses/{id}/joueurs/{joueurId}/statistiques` | `api` | `resultats.statistiques_joueurs` |
| `GET /analyses/{id}/joueurs/{joueurId}/trajectoire` | `api` | `resultats.segments_tracking` |
| `GET`, `POST /exports`, `GET /exports/{id}` | `api` | `exports.exports`, tâche vers `export` |

## 8. Schémas d'utilisation

Tous les scénarios suivent le même exemple : **Camille, entraîneuse, analyse le match de basket U17 contre Lyon**.

- Fichier : `match_u17_vs_lyon.mp4`, 42 min 18 s, 3,2 Go.
- Extrait choisi : de 00:10:00 à 00:30:00, soit 20 minutes.
- Identifiant de l'analyse : `a42`.

### Scénario 1 : se connecter

```mermaid
sequenceDiagram
  actor U as Camille
  participant F as Frontend
  participant C as caddy
  participant Au as auth
  participant P as postgresql

  U->>F: Saisit e-mail et mot de passe
  F->>C: POST /api/auth/connexion
  C->>Au: Transmet la requête
  Au->>P: Cherche le compte
  P-->>Au: Empreinte du mot de passe
  Au->>Au: Vérifie avec Argon2 et signe le jeton
  Au->>P: Enregistre la session
  Au-->>F: Jeton d'accès 15 min et cookie de session
  F-->>U: Ouvre l'historique
```

| Service | Ce qu'il fait |
|---|---|
| `caddy` | Déchiffre le HTTPS et oriente `/api/auth/*` vers `auth` |
| `auth` | Vérifie le mot de passe, crée la session, signe le jeton |
| `postgresql` | Conserve le compte et la session |
| `api` | N'intervient pas. Il vérifiera ensuite seul la signature du jeton |

### Scénario 2 : analyser le match

```mermaid
sequenceDiagram
  actor U as Camille
  participant F as Frontend
  participant A as api
  participant S as seaweedfs
  participant P as postgresql
  participant R as redis
  participant V as vision
  participant C as converter

  U->>F: Choisit la vidéo et l'extrait
  F->>A: POST /analyses (vidéo 3,2 Go)
  A->>A: Vérifie le jeton et le format
  A->>S: Envoie la vidéo en flux
  A->>P: Crée a42 en_attente
  A->>R: Tâche preparer(a42)
  A-->>F: 201 Analyse a42

  par Suivi par le frontend
    loop toutes les 500 ms
      F->>A: GET /analyses/a42/progression
      A->>P: Lit les étapes
      A-->>F: 3 étapes terminées sur 11
    end
  and Traitement
    loop étapes 1 à 8
      R->>V: Tâche de l'étape
      V->>S: Lit les résultats précédents
      V->>V: Exécute le module IA
      V->>S: Écrit le résultat
      V->>P: Marque l'étape terminée
      V->>R: Tâche de l'étape suivante
    end
    V->>R: Tâche calculer_statistiques(a42)
    R->>C: Étapes 9 à 11
    C->>S: Lit les données brutes
    C->>P: Écrit événements, statistiques, segments
    C->>P: Passe a42 à terminee
  end

  F-->>U: Ouvre le tracking de a42
```

#### Ce qui se passe dans chaque service

| Ordre | Service | Entrée | Traitement | Sortie |
|---:|---|---|---|---|
| 1 | `caddy` | Requête de 3,2 Go | Vérifie la limite de 4 Go | Flux vers `api` |
| 2 | `api` | Vidéo, titre, sport, `debut=600`, `fin=1800` | Vérifie le jeton, le format et les bornes | `videos/sources/a42.mp4`, ligne `a42`, tâche `preparer` |
| 3 | `vision` : préparation | Source de 3,2 Go | Découpe 20 minutes, convertit en 720p | `videos/720p/a42.mp4` (environ 370 Mo), source supprimée |
| 4 | `vision` : terrain | Une image toutes les quelques secondes | Repère les lignes du terrain | `terrain.json` |
| 5 | `vision` : joueurs | 12 000 images | Détecte les personnes | Environ 15 boîtes par image |
| 6 | `vision` : équipes | Boîtes | Regroupe les couleurs | Équipes `a`, `b`, arbitres écartés |
| 7 | `vision` : suivi | Boîtes et équipes | Relie les boîtes d'une image à l'autre, lit les numéros | 10 joueurs suivis, dont `J4` |
| 8 | `vision` : ballon | 12 000 images | Localise le ballon | `ballon.parquet` |
| 9 | `vision` : trajectoires | Pixels et homographies | Convertit en coordonnées du terrain | `pistes.parquet` |
| 10 | `vision` : actions | Fenêtres candidates | Reconnaît les actions | `actions.parquet` |
| 11 | `converter` | Tous les `{DATA}` | Applique les règles du basket | Événements, statistiques, segments |
| 12 | `api` | Lignes en base | Sert les écrans | Réponses JSON |

#### Suivre un seul tir de bout en bout

À **12 min 34 s de l'extrait** (`t = 754`, soit 00:22:34 dans la vidéo), le joueur n° 4 marque à 3 points.

```mermaid
flowchart TB
  a["<b>Image 7540</b><br/>Vidéo 720p à t = 754 s"]
  b["<b>Joueurs</b><br/>boîte [612, 288, 668, 430]<br/>confiance 0,91"]
  c["<b>Équipes et suivi</b><br/>piste 17, équipe a, n° 4<br/>devient J4"]
  d["<b>Trajectoires</b><br/>pieds (640, 430) en pixels<br/>deviennent (108,6 ; 33,5) sur le terrain"]
  e["<b>Ballon</b><br/>quitte les mains à 754,0 s<br/>traverse le panier à 755,1 s"]
  f["<b>Actions</b><br/>tir de J4 entre 753,2 et 754,4 s<br/>confiance 0,84"]
  g["<b>converter : règles du basket</b><br/>tir + 7,2 m du panier = 3 points<br/>ballon dans le panier = réussi"]
  h["<b>Événement en base</b><br/>3 PTS, J4, score 38 – 35"]
  i["<b>Écrans</b><br/>fil d'événements, tableau, carte des tirs,<br/>statistiques de J4"]

  a --> b --> c --> d --> g
  a --> e --> g
  c --> f --> g
  g --> h --> i
```

Le frontend reçoit finalement cet objet dans `GET /analyses/a42/evenements` :

```json
{
  "indice": 41,
  "t": 754,
  "type": "panier",
  "code": "3 PTS",
  "libelle": "Tir à 3 points réussi",
  "equipe": "a",
  "joueurId": "J4",
  "majeur": true,
  "score": "38 – 35",
  "tableau": "VBS 38 – 35 LYO"
}
```

### Scénario 3 : consulter le tracking

Camille clique sur l'événement « 3 PTS » du fil rouge pour revoir l'action.

```mermaid
sequenceDiagram
  actor U as Camille
  participant F as Frontend
  participant A as api
  participant P as postgresql

  U->>F: Clique sur l'événement à t = 754
  F->>F: Calcule la fenêtre de 30 s : 750 à 780
  F->>A: GET /analyses/a42/tracking?debut=750&fin=780
  A->>A: Vérifie le jeton et le propriétaire
  A->>P: Lit le segment 750-780
  P-->>A: Segment déjà compressé
  A-->>F: 301 images à 10 images/s
  F->>F: Interpole les positions et anime le terrain
  F-->>U: Affiche l'action
  Note over F,A: Le segment suivant est demandé en approchant de 780 s
```

| Service | Ce qu'il fait |
|---|---|
| Frontend | Découpe le temps en fenêtres de 30 s, met en cache et interpole l'animation |
| `api` | Contrôle l'accès, puis renvoie le segment sans recalcul |
| `postgresql` | Fournit le segment préparé par `converter` |
| `vision`, `converter` | N'interviennent pas : tout a été calculé pendant l'analyse |

### Scénario 4 : exporter une vidéo annotée

Camille exporte la séquence de 12:00 à 13:00 en MP4 pour la montrer à son équipe.

```mermaid
sequenceDiagram
  actor U as Camille
  participant F as Frontend
  participant A as api
  participant P as postgresql
  participant R as redis
  participant E as export
  participant S as seaweedfs

  U->>F: Choisit Vidéo annotée, MP4, 720 à 780 s
  F->>A: POST /exports
  A->>P: Crée e7 en_cours
  A->>R: Tâche preparer_export(e7)
  A-->>F: 202 Export e7
  R->>E: preparer_export(e7)
  E->>S: Lit la vidéo 720p et les positions
  E->>P: Lit les événements
  loop pendant l'encodage
    E->>E: Dessine les annotations et encode avec ffmpeg
    E->>P: Met à jour la progression
    F->>A: GET /exports/e7
    A-->>F: Progression
  end
  E->>S: Écrit le fichier MP4
  E->>P: Passe e7 à pret
  F->>A: GET /exports/e7
  A-->>F: pret et lien signé 5 min
  F->>A: Télécharge le fichier
  A->>S: Lit le fichier
  A-->>U: match_u17_vs_lyon.mp4
```

| Service | Ce qu'il fait |
|---|---|
| `api` | Valide la demande, crée l'export, signe le lien de téléchargement |
| `redis` | Met l'export en attente si un autre est en cours |
| `export` | Assemble la vidéo, les positions et les événements, puis encode |
| `seaweedfs` | Fournit les sources et conserve le fichier 30 jours |
| `vision` | N'intervient pas et peut analyser un autre match en même temps |

### Scénario 5 : analyser un match de tennis

MultiSports ne couvre pas le tennis. Le pipeline reste identique, mais l'étape 8 change de méthode.

```mermaid
flowchart LR
  subgraph commun["Étapes communes"]
    a["Préparation, terrain, joueurs,<br/>suivi, ballon, trajectoires"]
  end
  a --> q{"Sport ?"}
  q -->|"basket, foot, volley"| m["Module d'actions<br/>SlowFast sur MultiSports"]
  q -->|"tennis"| r["Module de règles<br/>rebonds et changements de direction de la balle"]
  m --> d[("actions.parquet")]
  r --> d
  d --> c["converter<br/>règles du sport"]
```

Exemple : la balle change brusquement de direction à côté d'un joueur. Le module de règles écrit une frappe dans `actions.parquet`, au même format que le modèle d'actions. `converter` n'a pas à savoir d'où vient l'information. Distinguer un coup droit d'un revers demandera un modèle supplémentaire.

### Scénario 6 : une panne pendant l'analyse

L'instance `vision` redémarre à l'étape 6, alors que l'analyse `a43` d'un autre utilisateur attend déjà dans la file.

```mermaid
sequenceDiagram
  participant F as Frontend
  participant A as api
  participant P as postgresql
  participant R as redis
  participant V as vision
  participant S as seaweedfs

  V->>P: Étapes 1 à 5 de a42 terminées
  R->>V: Tâche suivre_ballon(a42)
  Note over V: Panne de l'instance
  F->>A: GET /analyses/a42/progression
  A-->>F: 5 étapes terminées, toujours en_cours
  Note over V: Redémarrage automatique du conteneur
  R->>V: Tâche suivre_ballon(a42) renvoyée
  V->>P: Vérifie les étapes déjà terminées
  V->>S: Relit les résultats des étapes 1 à 5
  V->>V: Reprend le suivi du ballon
  V->>P: Étape 6 terminée
  Note over V,R: L'analyse se termine, puis a43 démarre

  alt Trois échecs de suite
    V->>P: a42 passe à erreur avec un message lisible
    F->>A: GET /analyses/a42/progression
    A-->>F: erreur et messageErreur
  end
```

Seule l'étape interrompue est perdue, pas toute l'analyse. L'utilisateur voit la progression se figer quelques minutes, sans message d'erreur. Si une vidéo est illisible, l'analyse passe directement à l'état `erreur` dès l'étape 1.

## 9. Risques et décisions à prendre

### Risques techniques

| Risque | Conséquence | Réponse prévue |
|---|---|---|
| Lenteur sur CPU | Environ 55 min pour 20 min de vidéo, un match entier prend plusieurs heures | Mesurer tôt, limiter la durée d'un extrait, réduire les fenêtres d'actions |
| Export ONNX de SlowFast à valider | Le modèle pourrait ne pas s'exporter directement | Prototype dès le début, repli sur PyTorch CPU (image plus lourde) |
| Modèles du ballon et du terrain à entraîner | Il faut annoter des images par sport | Prévoir ce travail dans le calendrier |
| Caméra mobile | Homographie moins fiable sur une captation de télévision | Recalibrer régulièrement, conseiller une caméra fixe |
| Hauteur `z` estimée avec une seule caméra | Valeurs approximatives pour les sauts et le ballon | Présenter ces valeurs comme relatives |
| Aucune marge de CPU et de RAM | Pas de place pour un service de plus | Demander une hausse de quota si le besoin apparaît |
| Un seul exemplaire des fichiers | Une panne de volume perd les vidéos | Base sauvegardée, vidéos à renvoyer |

### Décisions à prendre

1. **Noms des joueurs et des équipes.** La vidéo ne donne que des numéros et des couleurs. Il faut ajouter à l'écran d'import une saisie de l'effectif, ou afficher « Joueur 4 ».
2. **Durée maximale d'un extrait.** Proposition : 30 minutes au départ, soit environ 1 h 30 de traitement estimé.
3. **Création des comptes.** Inscription libre, ou comptes créés par un administrateur ? La seconde option est recommandée pour un projet à accès restreint.
4. **Nom de domaine.** Il est nécessaire pour obtenir un certificat HTTPS automatique.
5. **Cadence de l'export « Positions ».** Elle passe de 25 à 10 images/s, à reporter dans `kinetix/docs/api.md`.
6. **Authentification dans le frontend.** Il faudra un écran de connexion et l'ajout du jeton dans `requete()`. Le contrat `kinetix/docs/api.md` devra aussi décrire ces routes.
7. **Statistiques difficiles à obtenir.** Réceptions positives, duels aériens ou passes clés pourront être absentes au début. Le contrat devra les rendre facultatives.
