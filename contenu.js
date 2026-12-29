/* ------------------------------------------------------------------
   LE FICHIER À MODIFIER AU QUOTIDIEN
   Sur GitHub : ouvrez ce fichier, crayon « Edit », puis « Commit changes ».
   Le site se met à jour tout seul en quelques minutes.
------------------------------------------------------------------- */

window.CONTENU = {

  /* LES CHIFFRES, affichés en une phrase dans « Où nous voir » */
  chiffres: [
    { nombre: "21",   texte: "morceaux au répertoire" },
    { nombre: "18",   texte: "concerts joués" },
    { nombre: "2023", texte: "sur scène depuis" },
  ],

  /* CONCERTS
     Une ligne par date. La section « Prochaines dates » apparaît dès qu'il y a une date à venir,
     et les dates passées disparaissent toutes seules.
     Retirez les // devant la ligne d'exemple et remplissez-la.
     « heure » et « lien » sont facultatifs. */
  concerts: [
    // { date: "2027-06-21", heure: "20h30", lieu: "Nom du lieu", ville: "Nantes", lien: "https://..." },
  ],

  /* VIDÉOS
     « id » : ce qui suit « v= » dans l'adresse YouTube.
     Exemple : https://www.youtube.com/watch?v=_1VvSMj3n5o  ->  id: "_1VvSMj3n5o" */
  videos: [
    { id: "_1VvSMj3n5o", titre: "Freed from desire par The Cosmicats" },
    { id: "QIqKNnR_EvA", titre: "À celle qui dure de M par The Cosmicats" },
    { id: "ydjVZAUCcGc", titre: "The Cosmicats en live" },
  ],

  /* FORMULAIRES (demande de concert et inscription aux news)
     Vide : le bouton ouvre la messagerie du visiteur, avec un e-mail déjà rempli.
     Avec une clé gratuite Web3Forms (https://web3forms.com) : le message part
     directement du site vers la boîte mail du groupe. */
  cleFormulaire: "",
};
