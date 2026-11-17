# Maquette statique (archive, lecture seule)

Maquette HTML/CSS/JS qui a servi à valider l'interface avant le développement de Kinetix. Elle porte encore l'ancien nom « Tracéo ».

- **Ne pas modifier.** Elle sert uniquement de référence pendant la reprise des écrans dans `kinetix/`.
- **À supprimer** une fois la migration terminée, avec l'agent `.claude/agents/migration-ecran.md`.

## Consulter

Aucune installation : ouvrir `pages/*.html` directement dans un navigateur.

## Contenu

- `pages/` : les 6 écrans (nouvelle analyse, historique, tracking, données générales, données spécifiques, export).
- `scripts/app.js` : utilitaires communs ; `scripts/demo-data.js` : données fictives des 4 sports ; `scripts/theme.js` : application du thème.
- `styles/tokens.css` et `styles/base.css` : état du design au moment de l'archivage. Les versions à jour sont dans `kinetix/src/styles/`.
- `docs/` : direction artistique et thèmes au moment de l'archivage. Les versions à jour sont dans `kinetix/docs/` et `kinetix/themes/`.
