# Site de The Cosmicats

Adresse : https://thecosmicats.github.io/ - Administration : https://thecosmicats.github.io/admin/

Aucun serveur, aucune base de données, aucun abonnement. Photos, extraits audio et polices sont dans ce dépôt ; seules les vidéos sont lues depuis YouTube.

## Mettre le site à jour
Ouvrir la page d'administration, sur téléphone ou ordinateur : dates, extraits, vidéos, photos, musiciens, textes et réglages, avec aperçu avant publication.

La page demande un mot de passe. Il se choisit une fois, en même temps qu'une clé GitHub limitée à ce dépôt (la page explique comment la créer). Ensuite, le mot de passe suffit sur tous les appareils.

La clé est enregistrée chiffrée dans `admin/acces.json` (PBKDF2, 1 million de tours, puis AES-GCM). Ce fichier est public : la protection repose sur la solidité du mot de passe. Si le mot de passe fuite, le changer dans Réglages, puis supprimer l'ancienne clé sur https://github.com/settings/personal-access-tokens. L'effacement de la clé bloque aussitôt toute publication.

## Comment ça marche
- `contenu.json` : tout le contenu du site.
- `rendu.js` : fabrique la page à partir de ce contenu.
- `index.html` : la page fabriquée. Ne pas la modifier à la main, la prochaine publication la remplace.
- `style.css`, `site.js` : apparence, lecteur audio et formulaires.
- `admin/` : la page d'administration. Elle enregistre directement dans ce dépôt, sans passer par un autre service.

## Mise en ligne
Settings > Pages > Deploy from a branch > `main` / `/ (root)`.
