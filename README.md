# Site de The Cosmicats

Site statique : aucune base de données, aucun abonnement. Photos, extraits audio et polices sont dans ce dépôt ; seules les vidéos sont lues depuis YouTube.

## Changer les dates, les chiffres, les vidéos ou le formulaire
Tout est dans `contenu.js`. Sur GitHub : ouvrir le fichier, crayon « Edit », modifier, « Commit changes ». Le site se met à jour en quelques minutes.

## Changer la bio, les membres ou les extraits audio
Dans `index.html`, directement dans le texte. Les fichiers audio sont dans `audio/`, les photos dans `images/`
(`fond-scene.jpg` et `fond-groupe.jpg` : photo d'ouverture, sur ordinateur et sur téléphone, `live1.jpg` et `live2.jpg` : photos sous les vidéos, `partage.jpg` : aperçu sur les réseaux).

## Mise en ligne
Dépôt `thecosmicats.github.io`, puis Settings > Pages > Deploy from a branch > `main` / `/ (root)`.
Si l'adresse change, la mettre à jour dans les 3 lignes `canonical`, `og:url` et `og:image` de `index.html`.
