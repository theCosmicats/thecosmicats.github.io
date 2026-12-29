# Site de The Cosmicats

Adresse : https://thecosmicats.github.io/ - Administration : https://thecosmicats.github.io/admin/

Aucun serveur, aucune base de données, aucun abonnement. Photos, extraits audio et polices sont dans ce dépôt ; seules les vidéos sont lues depuis YouTube.

## Mettre le site à jour
Ouvrir la page d'administration, sur téléphone ou ordinateur : dates, extraits, vidéos, photos, musiciens, textes et réglages, avec aperçu avant publication.

Pour publier, l'appareil a besoin d'une clé GitHub limitée à ce dépôt (la page explique comment la créer). La clé reste sur l'appareil. Elle se supprime à tout moment dans GitHub, Settings > Developer settings > Fine-grained tokens.

## Comment ça marche
- `contenu.json` : tout le contenu du site.
- `rendu.js` : fabrique la page à partir de ce contenu.
- `index.html` : la page fabriquée. Ne pas la modifier à la main, la prochaine publication la remplace.
- `style.css`, `site.js` : apparence, lecteur audio et formulaires.
- `admin/` : la page d'administration. Elle enregistre directement dans ce dépôt, sans passer par un autre service.

## Mise en ligne
Settings > Pages > Deploy from a branch > `main` / `/ (root)`.
