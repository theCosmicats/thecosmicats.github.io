/* Mot de passe de l'administration.
   La clé GitHub du site est chiffrée avec le mot de passe (PBKDF2, puis AES-GCM). Seul le résultat chiffré
   est enregistré dans acces.json : sans le mot de passe, il ne sert à rien. Rien ici n'est secret. */
(() => {
  "use strict";
  const TOURS = 1000000, LIE = new TextEncoder().encode("cosmicats-admin-1");
  const MOTS = "abeille abricot accord acier agneau aigle album algue amande amarre ampoule ananas ancre anneau antenne arbre arche ardoise argile armoire arrosoir asperge assiette atelier atlas aurore autruche averse avion avocat balade balai balcon baleine ballon bambou banane bandeau banquet barrage bascule bassin bateau batterie baudrier belette beurre biche bijou billard biscuit bison blaireau bobine botte boucle bougie boulon bouton bracelet brebis bretelle brioche brique brocoli brosse brouette buffet buisson bulle bureau cabane cabine cacao cadeau cadran calamar calcaire campagne canape canard canevas cannelle caprice capuche carafe caramel caravane cargo carillon carnet carotte cartable carton cascade casque castor ceinture cendre cerceau cerfeuil cerise chalet chaloupe chameau chanson chapeau charbon chariot charrue chausson chenille cheval chevron chocolat chouette cigale cigogne ciment cirque ciseaux citron clairon clavier cloison clown cobalt colibri colline colombe comptoir copeau coquille corail corbeau corde cornet cortege costume coude coupole courge coussin couteau crabe craie crayon crevette cuillere cuivre cumulus curseur cyclone cygne dauphin dentelle dessert detour dindon disque dragon drapeau duvet ebene echarpe eclair ecorce ecran ecureuil edredon elephant emeraude enclume encrier epinard eponge equerre escalier escargot espadon estrade etable etagere etoile etrier fable facade falaise fanfare farine faucon fenouil festin ficelle figue filet flacon flamme flanelle flocon flotte flute fontaine foret forge fougere foulard fourmi fraise frelon fromage fumee fusain galaxie galet garage gazelle gazon genet genou gerbe girafe givre glacier glacon gobelet goeland gondole gouache goudron goupille gourde granit grelot grenade grenier grotte grue guidon guitare hamac hameau hamster hanneton haricot harpe helice herisson heron hibou horloge hublot igloo insigne iris ivoire jacinthe jaguar jardin jasmin javelot jongleur jungle jupon kayak kepi kiosque kiwi koala laine lampion lanterne lapin lavoir legume lessive levier lezard licorne liege lierre lilas limonade linotte lionne litiere logis losange loupe lucarne luge lundi lune lutin luzerne lynx machine maillot manege marbre maree marelle marmotte marron mascotte matelas meleze melon menthe menuet merle mesange meteore meule miel minuit miroir mitaine montagne montre mosaique moteur mouette moulin mouton muguet muraille musette myrtille nacelle nappe narval natte navette navire nectar neige nichoir noisette nomade nougat nuage oasis ocean octave ombrelle opera orage orange orbite oreiller orgue ortie otarie ourson outarde ovale pagaie palette palmier panache panier panneau panthere papaye papillon paprika parquet pasteque patin pecheur peigne peluche pendule peniche pepite perchoir persil phare phoque pianiste pilier pinceau pingouin pirogue pistache pivoine plafond plage planete platane poelon poireau poivre pollen pompon poney potager poterie poulain poulpe prairie prune puits pupitre quai quartz quiche radeau radis raisin rameau raquette recif refrain regate renard requin reveil rideau rivage riviere robinet rocher romarin ronce roseau rouage ruban ruche rugby ruisseau saladier sapin sardine sarment satin sauge saule saumon savane savon scarabee serrure sesame sifflet silex sirene sirop soleil sonnette sorbet soupiere source sureau tabouret talon tambour tamis tapis tartine taureau teinture tempo terrasse thym tilleul timbale toboggan toison tomate tonneau topaze torche tortue toucan toupie tourelle tracteur traineau trapeze tremplin tricot triton truelle truffe tulipe tunnel turbine valise vallon vanille velours vendange verger verrou vertige violette violon vitrail voilier volcan voliere voltige voyage wagon wapiti yaourt zebre zenith zeste zigzag".split(" ");
  const b64 = (t) => btoa(String.fromCharCode(...new Uint8Array(t)));
  const octets = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const propre = (m) => m.normalize("NFC").trim();

  async function derive(mdp, sel, tours) {
    const m = await crypto.subtle.importKey("raw", new TextEncoder().encode(propre(mdp)), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sel, iterations: tours }, m, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function chiffrer(mdp, cle) {
    const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const c = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: LIE }, await derive(mdp, sel, TOURS), new TextEncoder().encode(cle));
    return { version: 1, tours: TOURS, sel: b64(sel), iv: b64(iv), cle: b64(c) };
  }
  /* rend la clé, ou null si le mot de passe n'est pas le bon */
  async function dechiffrer(mdp, a) {
    const k = await derive(mdp, octets(a.sel), a.tours);
    try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: octets(a.iv), additionalData: LIE }, k, octets(a.cle))); } catch { return null; }
  }
  const proposer = () => [...crypto.getRandomValues(new Uint16Array(5))].map((n) => MOTS[n % 512]).join("-");
  /* Le fichier chiffré est public : le mot de passe doit résister à des essais en masse */
  function faiblesse(mdp) {
    const m = propre(mdp), reste = m.toLowerCase().replace(/the|cosmicats?|mot ?de ?passe|password|azerty|qwerty|nantes|admin|(19|20)\d\d|0?123\d*/g, "");
    if (m.length < 14) return "Ce mot de passe est trop court : il faut au moins 14 caractères.";
    if (reste.length < 10 || new Set(reste).size < 7) return "Ce mot de passe est trop facile à deviner. Évitez le nom du groupe, les années et les suites.";
    return "";
  }
  window.ACCES = { chiffrer, dechiffrer, proposer, faiblesse };
})();
