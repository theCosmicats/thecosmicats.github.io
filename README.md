# Site de The Cosmicats

Adresse : https://thecosmicats.github.io/ - Espace du groupe : https://thecosmicats.github.io/admin/

Aucun serveur, aucune base de données, aucun abonnement. Photos, extraits audio et polices sont dans ce dépôt ; seules les vidéos sont lues depuis YouTube.

## Mettre le site à jour
Ouvrir l'espace du groupe, partie « Le site web », sur téléphone ou ordinateur : dates, extraits, vidéos, photos, musiciens, textes et réglages, avec aperçu avant publication.

La page demande un mot de passe. Il se choisit une fois, en même temps qu'une clé GitHub limitée à ce dépôt et au dépôt privé `trouver-des-dates` (la page explique comment la créer). Ensuite, le mot de passe suffit sur tous les appareils.

La clé est enregistrée chiffrée dans `admin/acces.json` (PBKDF2, 1 million de tours, puis AES-GCM). Ce fichier est public : la protection repose sur la solidité du mot de passe. Si le mot de passe fuite, le changer dans Réglages, puis supprimer l'ancienne clé sur https://github.com/settings/personal-access-tokens. L'effacement de la clé bloque aussitôt toute publication.

## S'organiser
Dans le même espace, avec la même connexion : trouver des dates, calendrier, répertoire, setlists. Le code est ici, dans `admin/trouver/`. Les données (contacts, pistes, présences…) et les MP3 du répertoire (dossier `audio/`) sont dans le dépôt privé `theCosmicats/trouver-des-dates`, jamais ici : ce dépôt est public. L'import depuis Spotify passe par l'interface officielle de Spotify : chacun se connecte à son compte, avec l'identifiant de l'app créée une fois pour le groupe. Dans le calendrier, chacun note ses absences et ses dispos (bouton « Dispos »), ou celles d'un autre membre : le démarchage ne propose que les vendredis et samedis sans concert ni absence. Les téléphones peuvent s'abonner au calendrier, et chacun peut recevoir des rappels par mail (« Dans mon agenda » et « Rappels par mail », à droite du calendrier) : voir `automate/`. Seuls les concerts que l'on choisit d'afficher sur le site passent dans `contenu.json`, au moment de publier.

## Comment ça marche
- `contenu.json` : tout le contenu du site.
- `rendu.js` : fabrique la page à partir de ce contenu.
- `index.html` : la page fabriquée. Ne pas la modifier à la main, la prochaine publication la remplace.
- `style.css`, `site.js` : apparence, lecteur audio et formulaires.
- `admin/` : la page d'administration. Elle enregistre directement dans ce dépôt, sans passer par un autre service.
- Après chaque publication, GitHub met le site à jour en une minute environ. Si rien ne change, regarder l'onglet « Actions » du dépôt : la mise à jour est en file, en échec ou terminée (coche verte).
- `automate/rappels.mjs` : lancé chaque heure en journée par le dépôt privé (`.github/workflows/rappels.yml`), jamais par le site. Il met à jour le calendrier abonné (un gist secret) et envoie les rappels depuis le Gmail du groupe. Ses deux clés, `CLE_AGENDA` et `MDP_MAIL`, sont des secrets du dépôt privé.
- `admin/versions.py` : à lancer après avoir modifié un fichier de `admin/`, pour que les navigateurs prennent la nouvelle version.

## Mise en ligne
Settings > Pages > Deploy from a branch > `main` / `/ (root)`.
