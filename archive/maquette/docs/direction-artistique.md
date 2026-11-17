# Direction artistique

## Intention
Application web d'analyse vidéo de sport (tracking des joueurs et du ballon) : l'utilisateur importe une vidéo de match (basket, foot, tennis, volley), choisit un extrait, lance l'analyse, puis consulte le tracking et les données.
Public : coachs, analystes vidéo, clubs amateurs et semi-pro.
Ambiance commune : interface d'outil d'analyse dense, centrée sur l'image, beaucoup de chiffres et de timecodes. La couleur primaire évoque le marquage terrain et les tracés de tracking.
Adjectifs communs : technique, précis, lisible.

## Thèmes : 3 DA × 2 modes
L'application propose 3 directions artistiques, chacune en mode sombre et en mode clair. Deux sélecteurs indépendants : un pour la DA, un pour le mode jour/nuit.
Source des valeurs : `docs/themes/<id>.json` (schéma identique pour les 3 fichiers ; clés de `couleurs` = noms des variables de `styles/tokens.css` sans le préfixe `--`). Ce document fixe les rôles et les règles ; les JSON fixent les valeurs.
Par défaut : DA « Tracéo », mode sombre.

- **Tracéo** (`docs/themes/traceo.json`) : salle vidéo / logiciel de montage. Sombre bleu-gris #0E1116, primaire vert citron #C6F432, secondaire bleu ciel #38BDF8. Arrondis 6 / 10 / 999 px. Mode clair : fond #F4F6F8, primaire vert olive #4D7C0F, secondaire bleu #0369A1.
- **Parquet** (`docs/themes/parquet.json`) : habillage de retransmission sportive, tableau d'affichage. Brun-noir chaud #15120F, primaire orange ballon #FF8A3D, secondaire pervenche #8B9CFF. Formes anguleuses : arrondis 2 / 4 / 4 px. Police Bahnschrift (DIN, fournie avec Windows), titres en graisse 700. Mode clair : fond papier #F7F4EF, primaire #C2410C, secondaire #4F5BD5.
- **Labo** (`docs/themes/labo.json`) : laboratoire de données, calme et analytique. Bleu nuit #0D1321, primaire cyan #22D3EE, secondaire rose #F472B6. Formes douces : arrondis 8 / 14 / 999 px. Mode clair : fond #F3F5FA, primaire #0E7490, secondaire #BE185D.

## Couleurs
Chaque DA et chaque mode définissent les mêmes rôles (valeurs dans les JSON) :
- Fond application : `color-bg`
- Surface (panneaux, side panel, cartes) : `color-surface`
- Surface surélevée (champs, survol, élément actif) : `color-surface-raised`
- Bordures : `color-border` ; bordure marquée (bouton secondaire, contrôles interactifs) : `color-border-strong`
- Texte principal / secondaire : `color-text` / `color-text-muted`
- Primaire (actions, élément actif, barre de progression, tracés, équipe A) : `color-primary` ; texte posé dessus : `color-on-primary` ; survol : `color-primary-hover`
- Secondaire (infos, second tracé de tracking, équipe B) : `color-secondary`
- Succès / erreur / avertissement : `color-success` / `color-danger` / `color-warning`
- Variantes légères pour états et messages : `-soft` ; halo de focus : `color-primary-halo` ; voile (menu mobile, étiquettes sur la vidéo) : `color-overlay`

Exigences pour toute DA :
- Contraste au moins 4,5:1 pour `color-text` et `color-text-muted` sur `color-bg` et `color-surface`, et pour `color-on-primary` sur `color-primary`.
- Primaire et secondaire distinguent les deux équipes : teintes nettement différentes, lisibles sur le fond dans les deux modes.
- En mode clair, le primaire est une version foncée de l'accent du mode sombre (un accent vif sur fond clair ne serait pas lisible en tracé).

## Typographie
Aucune police externe : piles système uniquement (sans dépendance). Piles `font-sans` et `font-mono` propres à chaque DA (voir JSON).
- Titres : `font-sans`, graisse `font-weight-semibold` (600 ; 700 pour Parquet)
- Texte courant : `font-sans`, graisse 400 ; taille de base 14 px (outil dense)
- Libellés de navigation : `font-sans`, graisse 500
- Données chiffrées et timecodes : `font-mono` ; chiffres tabulaires (font-variant-numeric: tabular-nums)
- Petits libellés de section du side panel : 12 px, majuscules, interlettrage 0.08em, couleur texte secondaire
- Échelle commune aux 3 DA : 12 / 14 / 16 / 20 / 24 / 32 px

## Espacements et formes
- Unité de base : 4 px ; espacements usuels 4 / 8 / 12 / 16 / 24 / 32 / 48 px (communs aux 3 DA)
- Arrondis par DA (`radius-control` boutons, champs, miniatures / `radius-card` cartes et panneaux / `radius-pill` pastilles) : Tracéo 6 / 10 / 999 px, Parquet 2 / 4 / 4 px, Labo 8 / 14 / 999 px
- Ombres : aucune ; séparation par les surfaces et des bordures de 1 px `color-border`. Seul effet autorisé : halo `color-primary-halo` sur le focus

## Composants
Règles valables pour les 3 DA et les 2 modes.
- Side panel : fixe à gauche, largeur 240 px, fond surface, groupes de navigation titrés (libellés de section 12 px majuscules). Élément actif : fond surélevé + barre verticale 3 px primaire à gauche + texte principal.
- Bouton primaire : fond primaire, texte `color-on-primary`, graisse semibold, hauteur 36 px, arrondi `radius-control`.
- Bouton secondaire : contour 1 px `color-border-strong`, fond transparent, texte principal, hauteur 36 px, arrondi `radius-control`.
- Champs et listes déroulantes : fond surélevé, bordure 1 px `color-border`, arrondi `radius-control` ; focus : bordure primaire + halo primaire.
- Cartes : fond surface, bordure 1 px `color-border`, arrondi `radius-card`.
- Miniatures vidéo : format 16:9, arrondi `radius-control`.
- Contrôles segmentés (choix d'affichage) : pastille active en fond primaire, texte `color-on-primary`.
- Pastilles de sport : petite étiquette arrondie `radius-pill`, fond surélevé, texte secondaire.
- Équipes : équipe A en primaire, équipe B en secondaire (cartes, tracés, légendes).
- Sélecteurs de DA et de mode : changent uniquement les variables, sans recharger la mise en page.
- Animations : courtes (150 à 200 ms), sobres. Illustrations animées en traits simples 2D, monochromes avec la couleur primaire.

## À éviter
- Dégradés
- Ombres portées marquées
- Couleurs saturées multiples en dehors du primaire et du secondaire
- Iconographie illustrative chargée
- Valeurs de couleur en dur hors des JSON de thème et de `tokens.css`
- Emojis dans l'interface

## Références
Aucune image de référence pour l'instant : docs/references/ est vide.
