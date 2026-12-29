/* Les outils avaient leur propre page. Un ancien lien, par exemple « trouver/#agenda », ouvre la même rubrique dans l'espace du groupe. */
location.replace('../' + (location.hash.length > 1 ? location.hash : '#trouver'));
