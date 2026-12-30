/* L'espace du groupe : ses outils (dates, calendrier, répertoire, setlists) et l'administration du site.
   Pour le site : lit contenu.json, le modifie dans le navigateur, puis enregistre le tout sur GitHub en une seule fois.
   Pour les outils : le dossier trouver/, monté ici par ouvrir(). Leurs données vont dans un dépôt privé, voir trouver/depot.js. */
(() => {
  "use strict";
  const DEPOT = "theCosmicats/thecosmicats.github.io", BRANCHE = "main", API = "https://api.github.com/repos/" + DEPOT;
  const SITE = "https://thecosmicats.github.io/", BRUT = "https://raw.githubusercontent.com/" + DEPOT + "/" + BRANCHE + "/";
  const NOUVELLE_CLE = "https://github.com/settings/personal-access-tokens/new?name=Site+Cosmicats+" + new Date().toISOString().slice(0, 10) + "&description=Mise+%C3%A0+jour+du+site+du+groupe&target_name=theCosmicats&expires_in=366&contents=write";
  const MES_CLES = "https://github.com/settings/personal-access-tokens";
  const O = window.OUTILS, R = window.RENDU, A = window.ACCES;

  let C = null;              // contenu en cours de modification
  let BASE = null;           // contenu publié
  let TETE = null;           // dernière version connue sur GitHub
  let CLE = null, FIN_CLE = null;
  const FICHIERS = new Map(); // nouveaux fichiers : chemin -> { blob, url }
  let onglet = "agenda", ouvert = null, publie = false;

  /* ---------- petits outils ---------- */
  const $ = (s, r) => (r || document).querySelector(s);
  function h(tag, a, ...enfants) {
    const n = document.createElement(tag);
    for (const k in a || {}) {
      const v = a[k];
      if (v == null || v === false) continue;
      if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (k === "value" || k === "checked" || k === "disabled" || k === "hidden") n[k] = v;
      else n.setAttribute(k, v === true ? "" : v);
    }
    for (const e of enfants.flat(3)) if (e != null && e !== false) n.append(e);
    return n;
  }
  const I = {
    haut: "M12 19V5M5 12l7-7 7 7", bas: "M12 5v14M5 12l7 7 7-7", croix: "M6 6l12 12M18 6L6 18", plus: "M12 5v14M5 12h14",
    copie: "M9 9h11v11H9zM5 15H4V4h11v1", corbeille: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  };
  function ico(k) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", I[k]); s.append(p); return s;
  }
  const icone = (k, nom, action, inactif) => h("button", { type: "button", class: "ico", "aria-label": nom, title: nom, onclick: action, disabled: !!inactif }, ico(k));
  const bouton = (texte, action, a) => h("button", Object.assign({ type: "button", class: "btn", onclick: action }, a), texte);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const sansVersion = (c) => { const x = clone(c); delete x.version; return JSON.stringify(x); };
  const unique = () => Date.now().toString(36);
  const stock = {
    lire(k) { try { return localStorage.getItem(k) || sessionStorage.getItem(k); } catch { return null; } },
    ecrire(k, v, durable) { try { (durable ? localStorage : sessionStorage).setItem(k, v); } catch { /* navigation privée */ } },
    oublier(k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch { /* rien */ } },
  };

  let minuterie;
  function message(texte, action, nomAction, erreur) {
    const z = $("#messages"); clearTimeout(minuterie);
    ([...document.querySelectorAll("dialog[open]")].pop() || document.body).append(z); // au-dessus de la fenêtre ouverte
    z.replaceChildren(h("div", { class: "message" + (erreur ? " erreur" : "") }, h("span", {}, texte),
      action && bouton(nomAction || "Annuler", () => { z.replaceChildren(); action(); }, { class: "lien" }), icone("croix", "Fermer", () => z.replaceChildren())));
    if (!erreur) minuterie = setTimeout(() => z.replaceChildren(), action ? 9000 : 5000);
  }
  function fermer(d) { if (d.contains($("#messages"))) document.body.append($("#messages")); d.close(); d.remove(); }
  const echec = (e) => message(e && e.message ? e.message : String(e), null, null, true);

  /* ---------- brouillon, gardé sur l'appareil ---------- */
  const base = () => new Promise((ok, non) => { const r = indexedDB.open("cosmicats-admin", 1); r.onupgradeneeded = () => r.result.createObjectStore("b"); r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); });
  async function brouillon(mode, valeur) {
    try {
      const d = await base();
      return await new Promise((ok) => { const t = d.transaction("b", mode === "lire" ? "readonly" : "readwrite"), s = t.objectStore("b"); const r = mode === "lire" ? s.get("x") : mode === "effacer" ? s.delete("x") : s.put(valeur, "x"); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => ok(null); });
    } catch { return null; }
  }
  let attente;
  const sauver = () => { clearTimeout(attente); return modifie() ? brouillon("ecrire", { contenu: C, version: BASE.version, quand: Date.now(), fichiers: [...FICHIERS].map(([p, f]) => [p, f.blob]) }) : brouillon("effacer"); };
  function garder() { clearTimeout(attente); attente = setTimeout(sauver, 500); }

  /* ---------- état ---------- */
  const modifie = () => !!C && sansVersion(C) !== sansVersion(BASE);
  const RUBRIQUES = [["concerts", "dates"], ["morceaux", "extraits"], ["reprises", "reprises"], ["videos", "vidéos"], ["photos", "photos"], ["groupe", "présentation"], ["membres", "musiciens"], ["ouverture", "ouverture"], ["booker", "texte de booking"], ["contact", "contact"], ["site", "référencement"], ["sections", "sections affichées"]];
  const changees = () => RUBRIQUES.filter(([k]) => JSON.stringify(C[k]) !== JSON.stringify(BASE[k])).map(([, n]) => n);
  function change() { barre(); apercuBientot(); garder(); }
  function chemin(p) { return FICHIERS.has(p) ? FICHIERS.get(p).url : "../" + p; }
  function image(p, a) { const n = h("img", Object.assign({ src: chemin(p), alt: "" }, a)); n.addEventListener("error", () => { if (!n.dataset.r) { n.dataset.r = 1; n.src = BRUT + p; } }); return n; }
  function ajouterFichier(p, blob) { FICHIERS.set(p, { blob, url: URL.createObjectURL(blob) }); return p; }

  /* ---------- champs ---------- */
  let nid = 0;
  function champ(nom, objet, cle, a) {
    a = a || {}; const id = "c" + ++nid, long = a.lignes;
    const e = h(long ? "textarea" : "input", { id, type: long ? null : a.type || "text", rows: long, placeholder: a.exemple, inputmode: a.clavier, autocomplete: "off", value: a.lire ? a.lire(objet[cle]) : objet[cle] == null ? "" : objet[cle] });
    e.addEventListener("input", () => { objet[cle] = a.ecrire ? a.ecrire(e.value) : e.value; if (a.apres) a.apres(); change(); });
    return h("label", { class: "champ" + (a.classe ? " " + a.classe : ""), for: id }, h("span", {}, nom), e, a.aide && h("small", {}, a.aide));
  }
  function curseur(nom, objet, cle, a) {
    a = a || {}; const id = "c" + ++nid, e = h("input", { id, type: "range", min: a.min || 0, max: a.max || 100, value: objet[cle] == null ? 50 : objet[cle] });
    e.addEventListener("input", () => { objet[cle] = Number(e.value); if (a.apres) a.apres(objet[cle]); change(); });
    return h("label", { class: "champ curseur", for: id }, h("span", {}, nom), e, a.aide && h("small", {}, a.aide));
  }
  function coche(nom, objet, cle, aide) {
    const id = "c" + ++nid;
    return h("label", { class: "coche", for: id }, h("input", { id, type: "checkbox", checked: objet[cle] !== false && !!objet[cle], onchange: (e) => { objet[cle] = e.target.checked; change(); } }), h("span", {}, nom, aide && h("small", {}, aide)));
  }
  function deplacer(l, i, d) { const [x] = l.splice(i, 1); l.splice(i + d, 0, x); change(); afficher(); }
  function retirer(l, i, texte) { const [x] = l.splice(i, 1); change(); afficher(); message(texte, () => { l.splice(i, 0, x); change(); afficher(); }); }
  const ordre = (l, i, nom, texte) => h("div", { class: "ordre" }, icone("haut", "Monter " + nom, () => deplacer(l, i, -1), i === 0), icone("bas", "Descendre " + nom, () => deplacer(l, i, 1), i === l.length - 1), icone("corbeille", "Supprimer " + nom, () => retirer(l, i, texte)));
  const titre = (t, aide, ...actions) => h("div", { class: "titre" }, h("div", {}, h("h2", {}, t), aide && h("p", {}, aide)), actions);
  function choisir(accepte, plusieurs, suite) {
    const e = h("input", { type: "file", accept: accepte, multiple: plusieurs, hidden: true });
    e.addEventListener("change", async () => { const f = [...e.files]; e.remove(); try { for (const x of f) await suite(x); } catch (x) { echec(x); } });
    document.body.append(e); e.click();
  }

  /* ---------- Dates ---------- */
  function vueDates() {
    const jour = R.jourLocal(new Date()), l = C.concerts;
    const tri = (a, b) => (a.date || "9999").localeCompare(b.date || "9999") || (a.heure || "").localeCompare(b.heure || "");
    const aVenir = l.filter((x) => !x.date || x.date >= jour).sort(tri), passees = l.filter((x) => x.date && x.date < jour).sort(tri).reverse();
    const nouvelle = (x) => { const n = Object.assign({ date: "", heure: "", lieu: "", ville: "Nantes", lien: "", note: "" }, x); l.push(n); ouvert = n; change(); afficher(); viser(); const f = $(".carte.ouverte input"); if (f) { f.scrollIntoView({ block: "center" }); f.focus(); } };
    const carte = (x) => {
      const la = ouvert === x, d = x.date ? new Date(x.date + "T12:00") : null;
      const tete = h("button", { type: "button", class: "date-tete", "aria-expanded": String(la), onclick: () => { ouvert = la ? null : x; afficher(); } },
        h("span", { class: "jour" }, d ? [h("b", {}, String(d.getDate())), d.toLocaleDateString("fr-FR", { month: "short", year: "2-digit" })] : "À dater"),
        h("span", { class: "ou" }, h("b", {}, x.lieu || "Nouveau concert"), [d && d.toLocaleDateString("fr-FR", { weekday: "long" }), x.heure, x.ville].filter(Boolean).join(", ")),
        h("span", { class: "voir" }, la ? "Fermer" : "Modifier"));
      if (!la) return h("li", { class: "carte" }, tete);
      const suppr = () => { const i = l.indexOf(x); l.splice(i, 1); ouvert = null; change(); afficher(); message("Date supprimée.", () => { l.splice(i, 0, x); change(); afficher(); }); };
      return h("li", { class: "carte ouverte" }, tete, h("div", { class: "grille" },
        champ("Date", x, "date", { type: "date" }),
        champ("Heure", x, "heure", { type: "time", lire: (v) => (v || "").replace("h", ":"), ecrire: (v) => v.replace(":", "h") }),
        champ("Lieu", x, "lieu", { exemple: "Le Brocéliande" }), champ("Ville", x, "ville"),
        champ("Précision", x, "note", { exemple: "Entrée libre", aide: "Facultatif. S'affiche sous le lieu." }),
        champ("Lien", x, "lien", { type: "url", exemple: "https://…", aide: "Facultatif. Billetterie ou événement Facebook." })),
        h("div", { class: "actions" }, bouton("Terminé", () => { ouvert = null; afficher(); }, { class: "btn plein" }), bouton("Dupliquer", () => nouvelle(Object.assign({}, x, { date: "" }))), bouton("Supprimer", suppr, { class: "btn danger" })));
    };
    return [titre("Prochaines dates", "Les dates passées disparaissent du site toutes seules. Un concert du calendrier s'ajoute aussi depuis sa fiche.", bouton("Ajouter une date", () => nouvelle(), { class: "btn plein" })),
      aVenir.length ? h("ul", { class: "liste" }, aVenir.map(carte)) : h("p", { class: "vide" }, "Aucune date à venir. La section « Prochaines dates » est masquée sur le site tant que cette liste est vide."),
      passees.length > 0 && h("details", { class: "passees" }, h("summary", {}, "Dates passées (" + passees.length + ")"), h("ul", { class: "liste" }, passees.map(carte)))];
  }

  /* ---------- Extraits ---------- */
  const lecteur = new Audio(); let joue = null;
  lecteur.addEventListener("ended", () => { joue = null; majLecture(); });
  function majLecture() { for (const b of document.querySelectorAll("[data-joue]")) b.textContent = joue === b.dataset.joue ? "Arrêter" : "Écouter"; }
  function ecouter(id, src) { if (joue === id) { lecteur.pause(); joue = null; } else { joue = id; lecteur.src = src; lecteur.play().catch(() => { joue = null; majLecture(); message("Ce son ne peut pas être lu pour l'instant.", null, null, true); }); } majLecture(); }
  function barres(o) { return h("div", { class: "barres", "aria-hidden": "true" }, [...o].map((v) => h("i", { style: "height:" + v * 11 + "%" }))); }
  function vueEcouter() {
    const l = C.morceaux, importer = (m) => choisir("audio/mpeg,.mp3", false, (f) => decoupe(f, m));
    return [titre("Extraits à écouter", "Au format MP3. Tu choisis ensuite le passage à garder.", bouton("Ajouter un morceau", () => importer(null), { class: "btn plein" })),
      l.length ? h("ul", { class: "liste" }, l.map((m, i) => h("li", { class: "carte" }, h("div", { class: "rang" }, champ("Titre", m, "titre"), ordre(l, i, m.titre, "Extrait retiré.")),
        barres(m.onde), h("div", { class: "actions" }, h("button", { type: "button", class: "btn", "data-joue": m.son, onclick: () => ecouter(m.son, chemin(m.son)) }, joue === m.son ? "Arrêter" : "Écouter"), bouton("Remplacer le son", () => importer(m)), h("span", { class: "discret" }, R.minutes(m.duree)))))) : h("p", { class: "vide" }, "Aucun extrait."),
      titre("Reprises", "Affichées à côté des extraits."), champ("Artistes repris", C, "reprises", { lignes: 2, exemple: "Queen, M, ABBA…" })];
  }
  async function decoupe(fichier, cible) {
    if (fichier.size > 40e6) throw new Error("Ce fichier est trop lourd (40 Mo au maximum).");
    message("Lecture du morceau…");
    const m = await O.ouvrirMp3(fichier), vue = await O.onde(fichier, 160), url = URL.createObjectURL(fichier);
    $("#messages").replaceChildren();
    const s = { titre: cible ? cible.titre : fichier.name.replace(/\.mp3$/i, "").replace(/[_-]+/g, " ").replace(/^\d+\s*/, "").trim(), debut: 0, duree: Math.min(40, Math.floor(m.duree)) };
    const court = m.duree <= 60, cadre = h("div", { class: "fenetre-son" }), texte = h("p", { class: "discret" });
    const maj = () => { s.debut = Math.min(s.debut, Math.max(0, m.duree - s.duree)); cadre.style.left = (s.debut / m.duree) * 100 + "%"; cadre.style.width = (s.duree / m.duree) * 100 + "%"; texte.textContent = "De " + R.minutes(s.debut) + " à " + R.minutes(s.debut + s.duree) + ", soit " + s.duree + " secondes."; d.value = s.debut; };
    const d = h("input", { type: "range", id: "deb", min: 0, max: Math.max(0, Math.floor(m.duree - 10)), step: 1, value: 0, oninput: (e) => { s.debut = Number(e.target.value); maj(); } });
    const duree = h("select", { id: "dur", onchange: (e) => { s.duree = Number(e.target.value); maj(); } }, [...new Set([20, 30, 40, 50, 60].filter((x) => x <= m.duree).concat(court ? [Math.floor(m.duree)] : []))].map((x) => h("option", { value: x, selected: x === s.duree }, x === Math.floor(m.duree) && court ? "Tout le fichier (" + x + " s)" : x + " secondes")));
    if (court) { s.duree = Math.floor(m.duree); duree.value = s.duree; }
    let stop; const arret = () => { clearTimeout(stop); lecteur.pause(); joue = null; majLecture(); };
    const essai = h("button", { type: "button", class: "btn", "data-joue": "essai", onclick: () => { if (joue === "essai") return arret(); joue = "essai"; lecteur.src = url; const go = () => { lecteur.currentTime = s.debut; lecteur.play().catch(echec); }; lecteur.addEventListener("loadedmetadata", go, { once: true }); lecteur.load(); clearTimeout(stop); stop = setTimeout(arret, s.duree * 1000 + 400); majLecture(); } }, "Écouter");
    fenetre(cible ? "Remplacer le son" : "Nouvel extrait", [champLibre("Titre", s, "titre"), h("div", { class: "onde-pleine" }, barres(vue.barres), cadre), h("label", { class: "champ", for: "deb" }, h("span", {}, "Début de l'extrait"), d), h("label", { class: "champ", for: "dur" }, h("span", {}, "Durée"), duree), texte, h("div", { class: "actions" }, essai)], "Utiliser cet extrait", async () => {
      arret(); if (!s.titre.trim()) throw new Error("Donne un titre au morceau.");
      const b = court && s.duree === Math.floor(m.duree) ? fichier : O.couper(m, s.debut, s.duree), o = await O.onde(b, 96);
      const p = ajouterFichier("audio/" + O.nomFichier(s.titre) + "-" + unique() + ".mp3", b), n = { titre: s.titre.trim(), son: p, duree: Math.round(o.duree), onde: o.barres };
      if (cible) Object.assign(cible, n); else C.morceaux.push(n);
      change(); afficher();
    }, () => { arret(); URL.revokeObjectURL(url); });
    maj();
  }

  /* ---------- Fenêtres ---------- */
  function champLibre(nom, objet, cle, a) { const id = "f" + ++nid, e = h("input", Object.assign({ id, value: objet[cle], autocomplete: "off", oninput: () => { objet[cle] = e.value; } }, a)); return h("label", { class: "champ", for: id }, h("span", {}, nom), e); }
  function fenetre(nom, contenu, valider, action, fermeture) {
    const d = h("dialog", { "aria-label": nom }), fin = () => { fermer(d); if (fermeture) fermeture(); };
    const ok = bouton(valider, async () => { ok.disabled = true; try { await action(); fin(); if ($("#messages .erreur")) $("#messages").replaceChildren(); } catch (e) { ok.disabled = false; echec(e); } }, { class: "btn plein" });
    d.append(h("div", { class: "fen-tete" }, h("h2", {}, nom), icone("croix", "Fermer", fin)), h("div", { class: "fen-corps" }, contenu), h("div", { class: "fen-pied" }, bouton("Annuler", fin), ok));
    d.addEventListener("cancel", (e) => { e.preventDefault(); fin(); });
    document.body.append(d); d.showModal(); return d;
  }

  /* ---------- Photos : réduction et floutage ---------- */
  async function photo(source, suite, a) {
    a = a || {};
    const depart = await O.reduire(source, a.max || 1600), taches = [];
    const c = O.copie(depart), taille = h("input", { type: "range", id: "tflou", min: 2, max: 20, value: 6 });
    c.className = "retouche"; c.setAttribute("aria-label", "Photo. Touche un visage pour le flouter.");
    const refaire = () => { c.getContext("2d").drawImage(depart, 0, 0); for (const t of taches) O.flouter(c, ...t); retour.disabled = !taches.length; };
    const retour = bouton("Annuler le dernier flou", () => { taches.pop(); refaire(); }); retour.disabled = true;
    c.addEventListener("click", (e) => { const r = c.getBoundingClientRect(), k = c.width / r.width; taches.push([(e.clientX - r.left) * k, (e.clientY - r.top) * k, (Number(taille.value) / 100) * Math.max(c.width, c.height)]); refaire(); });
    fenetre(a.nom || "Préparer la photo", [h("p", {}, "Touche un visage pour le flouter, par exemple celui d'un enfant. Fais-le avant de publier : une photo déjà mise en ligne reste visible dans l’historique public du site, même retirée ou floutée ensuite."), h("div", { class: "cadre-photo" }, c),
      h("label", { class: "champ", for: "tflou" }, h("span", {}, "Taille du flou"), taille), h("div", { class: "actions" }, retour)], "Utiliser cette photo", async () => {
      const s = a.recadre ? O.recadrer(c, a.recadre[0], a.recadre[1]) : c, b = await O.enJpeg(s);
      suite(ajouterFichier("images/" + O.nomFichier(a.prefixe || "photo") + "-" + unique() + ".jpg", b), s); change(); afficher();
    });
  }
  async function blobDe(p) { if (FICHIERS.has(p)) return FICHIERS.get(p).blob; for (const u of ["../" + p, BRUT + p]) { try { const r = await fetch(u); if (r.ok) return await r.blob(); } catch { /* source suivante */ } } throw new Error("Cette photo n'est pas accessible pour l'instant."); }
  const boutonsPhoto = (p, a, suite) => [bouton("Changer la photo", () => choisir("image/*", false, (f) => photo(f, suite, a))), p && bouton("Flouter", async () => { try { await photo(await blobDe(p), suite, a); } catch (e) { echec(e); } })];

  /* ---------- Live ---------- */
  function vueLive() {
    const e = h("input", { id: "yt", type: "url", placeholder: "https://www.youtube.com/watch?v=…", autocomplete: "off", inputmode: "url" });
    const ajouter = (x) => { x.preventDefault(); const id = O.idYoutube(e.value); if (!id) return message("Ce lien ne ressemble pas à une vidéo YouTube.", null, null, true); if (C.videos.some((v) => v.id === id)) return message("Cette vidéo est déjà dans la liste.", null, null, true); C.videos.push({ id, titre: "" }); change(); afficher(); const t = [...document.querySelectorAll(".video input[type=text]")].pop(); if (t) t.focus(); };
    return [titre("Vidéos", "La première s'affiche en grand."), h("form", { class: "ajout", onsubmit: ajouter }, h("label", { class: "champ", for: "yt" }, h("span", {}, "Lien YouTube"), e), h("button", { class: "btn plein" }, "Ajouter la vidéo")),
      h("ul", { class: "liste" }, C.videos.map((v, i) => h("li", { class: "carte video" }, h("div", { class: "rang" }, h("img", { src: "https://i.ytimg.com/vi/" + v.id + "/mqdefault.jpg", alt: "", class: "vignette", loading: "lazy" }), champ("Titre", v, "titre", { exemple: "Titre du morceau" }), ordre(C.videos, i, v.titre || "la vidéo", "Vidéo retirée."))))),
      titre("Photos", "Affichées sous les vidéos. Deux, trois, quatre ou six photos donnent les plus belles rangées.", bouton("Ajouter des photos", () => choisir("image/*", true, (f) => new Promise((ok, non) => { photo(f, (p) => C.photos.push({ src: p, description: "The Cosmicats sur scène", y: 50 }), { prefixe: "live" }).then(() => { const d = [...document.querySelectorAll("dialog")].pop(); d.addEventListener("close", ok, { once: true }); }, non); })), { class: "btn plein" })),
      h("ul", { class: "liste" }, C.photos.map((p, i) => { const im = image(p.src, { class: "vignette large", style: "object-position:50% " + p.y + "%" }); return h("li", { class: "carte" }, h("div", { class: "rang" }, im, h("div", { class: "pile" }, champ("Description", p, "description", { aide: "Lue aux personnes malvoyantes." }), curseur("Cadrage, de haut en bas", p, "y", { apres: (v) => { im.style.objectPosition = "50% " + v + "%"; } })), ordre(C.photos, i, "la photo", "Photo retirée.")), h("div", { class: "actions" }, boutonsPhoto(p.src, { prefixe: "live" }, (s) => { p.src = s; }))); }))];
  }

  /* ---------- Groupe ---------- */
  function vueGroupe() {
    const G = C.groupe, l = C.membres;
    return [titre("Présentation"), champ("Phrase d'introduction", G, "intro", { lignes: 3 }),
      titre("Musiciens", null, bouton("Ajouter un musicien", () => { l.push({ prenom: "", role: "", photo: "", y: 50 }); change(); afficher(); const c = [...document.querySelectorAll(".musicien")].pop(); c.scrollIntoView({ block: "center" }); $("input", c).focus(); }, { class: "btn plein" })),
      h("ul", { class: "liste" }, l.map((m, i) => { const im = m.photo ? image(m.photo, { class: "vignette carree" + (m.dore ? " dore" : ""), style: "object-position:50% " + m.y + "%" }) : h("span", { class: "vignette carree sans" }, "Photo"); return h("li", { class: "carte musicien" }, h("div", { class: "rang" }, im, h("div", { class: "pile deux" }, champ("Prénom", m, "prenom"), champ("Rôle", m, "role", { exemple: "chant, guitare" })), ordre(l, i, m.prenom || "ce musicien", "Musicien retiré.")),
        h("div", { class: "actions" }, boutonsPhoto(m.photo, { prefixe: "membre-" + m.prenom, max: 900, nom: "Photo de " + (m.prenom || "musicien") }, (s) => { m.photo = s; m.dore = false; m.y = 50; })), m.photo && h("details", {}, h("summary", {}, "Cadrage et teinte"), curseur("Cadrage, de haut en bas", m, "y", { apres: (v) => { im.style.objectPosition = "50% " + v + "%"; } }), coche("Teinte dorée", m, "dore", "Pour accorder une photo en noir et blanc aux autres."))); })),
      titre("Ce qu'on propose", null, bouton("Ajouter une ligne", () => { G.offre.push(""); change(); afficher(); [...document.querySelectorAll(".offre input")].pop().focus(); })),
      h("ul", { class: "liste serree offre" }, G.offre.map((_, i) => h("li", { class: "rang" }, champ("Ligne " + (i + 1), G.offre, i), ordre(G.offre, i, "la ligne " + (i + 1), "Ligne supprimée.")))),
      titre("Où nous voir"), champ("Texte", G, "ou", { lignes: 6 }),
      titre("En chiffres", "Affichés en une phrase, sous « Où nous voir ».", bouton("Ajouter un chiffre", () => { G.chiffres.push({ nombre: "", texte: "" }); change(); afficher(); })),
      h("ul", { class: "liste serree" }, G.chiffres.map((x, i) => h("li", { class: "rang" }, champ("Nombre", x, "nombre", { classe: "court", clavier: "numeric" }), champ("Texte", x, "texte", { exemple: "concerts joués" }), ordre(G.chiffres, i, "ce chiffre", "Chiffre supprimé."))))];
  }

  /* ---------- Ouverture ---------- */
  function vueOuverture() {
    const o = C.ouverture, a = image(o.ordinateur.src, { class: "vignette paysage", style: "object-position:50% " + o.ordinateur.y + "%" });
    return [titre("Phrase d'accroche", "Sous le nom du groupe, en haut du site."), champ("Accroche", o, "accroche", { lignes: 3 }),
      titre("Photo sur ordinateur", "En format paysage. Le filtre violet est ajouté automatiquement."), h("div", { class: "carte" }, a, curseur("Cadrage, de haut en bas", o.ordinateur, "y", { apres: (v) => { a.style.objectPosition = "50% " + v + "%"; } }), h("div", { class: "actions" }, boutonsPhoto(o.ordinateur.src, { prefixe: "fond-scene", max: 2000 }, (s) => { o.ordinateur.src = s; }))),
      titre("Photo sur téléphone", "En format portrait. Le nom du groupe se place sous les visages."), h("div", { class: "carte" }, h("div", { class: "rang" }, image(o.telephone.src, { class: "vignette portrait" }), h("div", { class: "pile" }, curseur("Hauteur du nom", o.telephone, "nom", { min: 40, max: 110, aide: "Descends le nom s'il cache un visage. Vérifie dans l'aperçu Téléphone." }), h("div", { class: "actions" }, boutonsPhoto(o.telephone.src, { prefixe: "fond-groupe" }, (s, c) => { o.telephone.src = s; o.telephone.ratio = Math.round((c.height / c.width) * 10000) / 10000; }))))),
      titre("Texte de booking"), champ("Texte", C, "booker", { lignes: 3 })];
  }

  /* ---------- Réglages ---------- */
  const https = (v) => { v = v.trim(); return v && !/^https?:\/\//i.test(v) ? "https://" + v : v; };
  function vueReglages() {
    const K = C.contact, S = C.sections, hist = h("div", { class: "historique" });
    return [titre("Contact et réseaux", "Un champ vide masque le logo correspondant."), h("div", { class: "grille" }, champ("E-mail du groupe", K, "email", { type: "email" }), champ("Instagram", K, "instagram", { type: "url", ecrire: https }), champ("Facebook", K, "facebook", { type: "url", ecrire: https }), champ("YouTube", K, "youtube", { type: "url", ecrire: https })),
      titre("Formulaires", "Sans clé, les boutons « Envoyer la demande » et « M'inscrire » ouvrent la messagerie du visiteur."), champ("Clé Web3Forms", K, "cleFormulaire", { ecrire: (v) => v.trim(), aide: "Gratuite sur web3forms.com, avec l'adresse du groupe. Les messages arrivent alors directement par e-mail." }),
      titre("Sections affichées"), h("div", { class: "coches" }, [["dates", "Prochaines dates"], ["ecouter", "Extraits"], ["live", "En live"], ["groupe", "Le groupe"], ["booker", "Booking"], ["news", "Inscription par e-mail"]].map(([k, n]) => coche(n, S, k))),
      titre("Google et partage"), champ("Titre du site", C.site, "titre"), champ("Description", C.site, "description", { lignes: 4 }), h("div", { class: "carte" }, h("div", { class: "rang" }, image(C.site.partage, { class: "vignette large" }), h("div", { class: "pile" }, h("p", {}, "Image affichée quand on partage le lien du site."), h("div", { class: "actions" }, bouton("Changer l'image", () => choisir("image/*", false, (f) => photo(f, (s) => { C.site.partage = s; }, { prefixe: "partage", recadre: [1200, 630] }))))))),
      titre("Versions précédentes", "Reprends une ancienne version, vérifie-la dans l'aperçu, puis publie-la.", bouton("Afficher les versions", (e) => { e.target.disabled = true; historique(hist).catch(echec).finally(() => { e.target.disabled = false; }); })), hist,
      OUTIL.moi() && [titre("Dans les outils du groupe", "Tu réponds et tu signes en tant que " + OUTIL.moi() + "."), h("div", { class: "actions" }, bouton("Changer de personne", async () => { await sauver(); if (!await OUTIL.changer()) message("Des modifications attendent la connexion. Réessaie une fois en ligne.", null, null, true); }), bouton("Exporter les données", () => OUTIL.exporter()))],
      titre("Mot de passe", "Le même sur tous les appareils. Pour le changer, il faut une nouvelle clé GitHub." + (FIN_CLE ? " La clé actuelle est valable jusqu'au " + FIN_CLE.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) + "." : "")),
      h("div", { class: "actions" }, bouton("Changer le mot de passe", async () => { await sauver(); ecranReglage("changer"); }), bouton("Se déconnecter", quitter))];
  }
  async function historique(z) {
    z.replaceChildren(h("p", { class: "discret" }, "Chargement…"));
    const l = await api("/commits?sha=" + BRANCHE + "&path=contenu.json&per_page=12");
    z.replaceChildren(h("ul", { class: "liste serree" }, l.map((x, i) => h("li", { class: "rang version" }, h("span", {}, h("b", {}, new Date(x.commit.committer.date).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })), x.commit.message.split("\n")[0]), i === 0 ? h("span", { class: "discret" }, "En ligne") : bouton("Reprendre", async (e) => { e.target.disabled = true; try { await reprendre(x.sha); } catch (y) { e.target.disabled = false; echec(y); } })))));
  }
  async function reprendre(sha) {
    const avant = await (await api("/contents/contenu.json?ref=" + sha, { brut: true })).json(), ici = new Set(R.fichiers(BASE));
    for (const p of R.fichiers(avant)) if (!ici.has(p) && !FICHIERS.has(p)) ajouterFichier(p, await (await api("/contents/" + p + "?ref=" + sha, { brut: true })).blob());
    const x = C; C = avant; change(); afficher(); message("Ancienne version chargée. Elle n'est pas encore publiée.", () => { C = x; change(); afficher(); });
  }

  /* ---------- GitHub ---------- */
  async function api(p, a) {
    a = a || {}; let r;
    const H = { Accept: a.brut ? "application/vnd.github.raw+json" : "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
    if (CLE && !a.anonyme) H.Authorization = "Bearer " + CLE;
    try { r = await fetch(API + p, { method: a.methode || "GET", headers: H, body: a.corps ? JSON.stringify(a.corps) : undefined, cache: "no-store" }); }
    catch { throw new Error("GitHub est injoignable. Vérifie ta connexion internet."); }
    if (!r.ok) {
      const e = new Error(r.status === 401 ? "GitHub refuse la clé : elle est erronée ou expirée." : r.status === 403 || r.status === 404 ? "Cette clé n'a pas accès au site. Vérifie le dépôt choisi et le droit « Contents : Read and write »." : "GitHub a répondu par une erreur (" + r.status + "). Réessaie dans un instant.");
      e.code = r.status; throw e;
    }
    const f = r.headers.get("github-authentication-token-expiration"); if (f) { const d = new Date(f.replace(" UTC", "Z").replace(" ", "T")); if (!isNaN(d)) FIN_CLE = d; }
    return a.brut ? r : r.json();
  }
  /* Crée un fichier fantôme, non rattaché au site : seul moyen de vérifier le droit d'écriture */
  const verifierCle = () => api("/git/blobs", { methode: "POST", corps: { content: "ok", encoding: "utf-8" } });

  /* ---------- Mot de passe ---------- */
  /* acces.json contient la clé GitHub chiffrée ; null tant qu'aucun mot de passe n'a été choisi */
  async function accesFrais() { try { return await (await api("/contents/admin/acces.json?ref=" + BRANCHE, { brut: true, anonyme: true })).json(); } catch (e) { if (e.code === 404) return null; throw e; } }
  async function lireAcces() {
    let r; try { r = await fetch("acces.json?" + Date.now(), { cache: "no-store" }); } catch { throw new Error("Connexion internet absente."); }
    return r.ok ? r.json() : accesFrais();
  }
  function ecran(nom, intro, contenu, texteBouton, action) {
    const ok = h("button", { class: "btn plein" }, texteBouton), err = h("p", { class: "refus", role: "alert", hidden: true });
    const f = h("form", { class: "entree", onsubmit: async (e) => {
      e.preventDefault(); if (ok.disabled) return; ok.disabled = true; ok.textContent = "Un instant…"; err.hidden = true;
      try { await action(); } catch (x) { err.textContent = x.message; err.hidden = false; ok.disabled = false; ok.textContent = texteBouton; err.scrollIntoView({ block: "nearest" }); }
    } }, h("p", { class: "marque" }, "The Cosmicats"), h("h1", {}, nom), intro && h("p", {}, intro), contenu, err, ok);
    $("#messages").replaceChildren(); document.body.classList.remove("bloque"); document.body.classList.add("ferme"); $("#app").replaceChildren(f); scrollTo(0, 0); return f;
  }
  const compte = () => h("input", { type: "text", name: "username", autocomplete: "username", value: "Site The Cosmicats", class: "invisible", tabindex: -1, "aria-hidden": "true", readonly: true });
  const rester = () => h("input", { type: "checkbox", id: "rester" });
  const ligneRester = (e) => h("label", { class: "coche", for: "rester" }, e, h("span", {}, "Rester connecté sur cet appareil", h("small", {}, "À éviter sur un appareil partagé.")));
  function retenir(durable) { stock.oublier("cosmicats-cle"); stock.ecrire("cosmicats-cle", CLE, durable); }

  function ecranEntree(a) {
    const e = h("input", { id: "mdp", type: "password", name: "password", autocomplete: "current-password", autocapitalize: "none" }), d = rester();
    const voir = bouton("Afficher", () => { const v = e.type === "password"; e.type = v ? "text" : "password"; voir.textContent = v ? "Masquer" : "Afficher"; e.focus(); }, { class: "lien" });
    ecran("Espace du groupe", "Le calendrier, les dates, le répertoire, les setlists et le site.", [compte(), h("div", { class: "champ" }, h("label", { for: "mdp" }, "Mot de passe"), h("div", { class: "secret" }, e, voir)), ligneRester(d)], "Ouvrir", async () => {
      if (!e.value.trim()) throw new Error("Entre le mot de passe.");
      let k = await A.dechiffrer(e.value, a);
      if (!k) { /* le mot de passe vient peut-être de changer */ const b = await accesFrais().catch(() => null); if (b && b.cle !== a.cle) { a = b; k = await A.dechiffrer(e.value, a); } }
      if (!k) throw new Error("Mot de passe incorrect.");
      CLE = k; retenir(d.checked); await ouvrir();
    }).append(h("p", { class: "oubli" }, bouton("Mot de passe oublié", () => ecranReglage("oubli", a), { class: "lien" })));
    e.focus();
  }

  /* premiere : aucun mot de passe ; changer : depuis les réglages ; oubli ; expiree : la clé GitHub n'est plus valable */
  const TEXTES = {
    premiere: ["Protéger l'administration", "À faire une seule fois. Ensuite, le mot de passe suffit sur tous les appareils."],
    changer: ["Changer le mot de passe", "L'ancien mot de passe ouvre l'ancienne clé GitHub. Il faut donc aussi une nouvelle clé."],
    oubli: ["Nouveau mot de passe", "Le mot de passe ne peut pas être retrouvé. Avec ton compte GitHub, tu peux en choisir un autre."],
    expiree: ["Renouveler la clé", "La clé GitHub du site a expiré ou a été supprimée. Crée-en une nouvelle. Tu peux garder le même mot de passe."],
  };
  function ecranReglage(cas, a) {
    const connue = cas === "premiere" ? CLE : null, d = rester();
    const k = h("input", { id: "cle", class: "masque", type: "text", autocomplete: "off", autocapitalize: "none", spellcheck: "false", placeholder: "github_pat_…" });
    const m = h("input", { id: "nouveau", type: "text", name: "password", autocomplete: "new-password", autocapitalize: "none", spellcheck: "false", value: cas === "expiree" ? "" : A.proposer() });
    const copier = bouton("Copier", async () => { try { await navigator.clipboard.writeText(m.value); copier.textContent = "Copié"; setTimeout(() => { copier.textContent = "Copier"; }, 2000); } catch { m.select(); } });
    const f = ecran(...TEXTES[cas], [
      !connue && h("section", {}, h("h2", {}, "Clé GitHub"), h("ol", { class: "etapes" }, h("li", {}, h("a", { href: NOUVELLE_CLE, target: "_blank", rel: "noopener" }, "Ouvrir la page de création sur GitHub"), ", déjà remplie."),
        h("li", {}, "Dans « Repository access », choisir ", h("b", {}, "Only select repositories"), ", puis ", h("b", {}, "thecosmicats.github.io"), " et ", h("b", {}, "trouver-des-dates"), "."), h("li", {}, "Cliquer sur ", h("b", {}, "Generate token"), ", copier la clé et la coller ici.")),
        h("label", { class: "champ", for: "cle" }, h("span", {}, "Clé"), k)),
      h("section", {}, h("h2", {}, "Mot de passe"), h("label", { class: "champ", for: "nouveau" }, h("span", {}, "Mot de passe de l'administration"), m, h("small", {}, "Garde celui-ci ou écris le tien, d'au moins 14 caractères. Note-le avant de continuer.")),
        h("div", { class: "actions" }, copier, bouton("En proposer un autre", () => { m.value = A.proposer(); }))), ligneRester(d),
    ], cas === "premiere" ? "Activer le mot de passe" : "Enregistrer", async () => {
      const cle = connue || k.value.trim(), avant = CLE;
      if (!cle) throw new Error("Colle d'abord la clé GitHub.");
      if (!/^github_pat_\w+$/.test(cle)) throw new Error("Ce n'est pas la bonne clé. Elle doit commencer par « github_pat_ » : passe par le lien ci-dessus.");
      const faible = A.faiblesse(m.value); if (faible) throw new Error(faible);
      CLE = cle;
      try { await verifierCle(); await ecrireAcces(await A.chiffrer(m.value, cle)); }
      catch (x) { CLE = avant; if (connue && x.code === 401) { stock.oublier("cosmicats-cle"); CLE = null; ecranReglage("premiere"); return message("La clé enregistrée sur cet appareil n'est plus valable.", null, null, true); } throw x; }
      retenir(d.checked); await ouvrir();
      if (cas === "premiere") message("Mot de passe activé.");
      else { const w = fenetre("Dernière étape", [h("p", {}, "Supprime l'ancienne clé sur GitHub, si elle y est encore. Tant qu'elle existe, l'ancien mot de passe peut encore servir."), h("p", {}, h("a", { href: MES_CLES, target: "_blank", rel: "noopener" }, "Voir mes clés sur GitHub"))], "C'est fait", async () => {}); w.classList.add("simple"); }
    });
    if (cas === "changer" || cas === "oubli") f.append(h("p", { class: "oubli" }, bouton("Revenir", () => (cas === "oubli" ? ecranEntree(a) : ouvrir().catch(panne)), { class: "lien" })));
  }
  async function ecrireAcces(x) {
    const tete = (await api("/git/ref/heads/" + BRANCHE)).object.sha, parent = await api("/git/commits/" + tete);
    const t = await api("/git/trees", { methode: "POST", corps: { base_tree: parent.tree.sha, tree: [{ path: "admin/acces.json", mode: "100644", type: "blob", content: JSON.stringify(x, null, 2) + "\n" }] } });
    const k = await api("/git/commits", { methode: "POST", corps: { message: "Administration : mot de passe", tree: t.sha, parents: [tete] } });
    await api("/git/refs/heads/" + BRANCHE, { methode: "PATCH", corps: { sha: k.sha, force: false } });
  }
  async function quitter() {
    if (OUTIL && !await OUTIL.envoyer()) return message("Des modifications attendent la connexion. Réessaie une fois en ligne.", null, null, true);
    await sauver(); stock.oublier("cosmicats-cle"); location.reload();
  }

  /* ---------- Outils du groupe ---------- */
  let hote = null, OUTIL = null, attendues = 0; // attendues : dates du calendrier sans réponse de la personne
  function badge(n) { attendues = n; const e = $("#attendues"); if (e) { e.textContent = n || ""; e.title = n ? n + " sans réponse de ta part" : ""; } }
  /* Un concert du calendrier dans les « Prochaines dates » du site : relié par « agenda », l'identifiant du concert. */
  const simple = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const surSite = (c) => C.concerts.find((x) => x.agenda === c.id) || C.concerts.find((x) => !x.agenda && x.date === c.date && simple(x.lieu) === simple(c.nom));
  const pourSite = (c) => ({ date: c.date, heure: (c.heure || "").replace(":", "h"), lieu: c.nom, ville: c.ville || "" });
  const site = {
    etat(c) { const x = surSite(c), n = pourSite(c); return !x ? "" : Object.keys(n).every((k) => (x[k] || "") === n[k]) ? "pareil" : "change"; },
    mettre(c) { const x = surSite(c), n = Object.assign(pourSite(c), { agenda: c.id }); if (x) Object.assign(x, n); else C.concerts.push(Object.assign({ lien: "", note: "" }, n)); change(); },
    retirer(c) { const x = surSite(c); if (x) C.concerts.splice(C.concerts.indexOf(x), 1); change(); },
  };
  function outil() {
    return { site, badge, titre: (t) => { document.title = t + " · The Cosmicats"; }, membres: () => C.membres.map((m) => m.prenom).filter(Boolean),
      fiche: () => ({ videos: C.videos, email: C.contact.email, instagram: C.contact.instagram }), // pour les mails de démarchage
      /* la clé ne marche plus, sans doute parce que le mot de passe a changé ailleurs */
      cleRefusee: async () => { if (!$("#vue")) return; await sauver(); stock.oublier("cosmicats-cle"); location.reload(); } };
  }

  /* ---------- Vérifications et publication ---------- */
  function problemes() {
    const p = [], url = (u) => !u || /^https?:\/\/[^\s]+\.[^\s]+$/i.test(u);
    C.concerts.forEach((x) => { if (!x.date) p.push(["dates", "Un concert n'a pas de date" + (x.lieu ? " (" + x.lieu + ")" : "") + "."]); else if (!x.lieu.trim()) p.push(["dates", "Le concert du " + R.quand({ date: x.date }) + " n'a pas de lieu."]); if (!url(x.lien)) p.push(["dates", "Le lien du concert « " + x.lieu + " » doit commencer par https://."]); });
    C.morceaux.forEach((m) => { if (!m.titre.trim()) p.push(["ecouter", "Un extrait n'a pas de titre."]); });
    C.membres.forEach((m) => { if (!m.prenom.trim()) p.push(["groupe", "Un musicien n'a pas de prénom."]); else if (!m.photo) p.push(["groupe", "Il manque la photo de " + m.prenom + "."]); });
    if (!C.membres.length) p.push(["groupe", "Il faut au moins un musicien."]);
    if (!C.ouverture.accroche.trim()) p.push(["ouverture", "La phrase d'accroche est vide."]);
    if (!/^\S+@\S+\.\S+$/.test(C.contact.email)) p.push(["reglages", "L'e-mail du groupe n'est pas valide."]);
    for (const k of ["instagram", "facebook", "youtube"]) if (!url(C.contact[k])) p.push(["reglages", "Le lien " + k + " n'est pas valide."]);
    if (!C.site.titre.trim()) p.push(["reglages", "Le titre du site est vide."]);
    return p;
  }
  let enCours = false;
  async function publier(forcer) {
    if (enCours) return;
    if (!CLE) return quitter();
    const p = problemes(); if (p.length) {
      history.replaceState(null, "", "#" + p[0][0]); venir();
      if (p[0][0] === "dates") { ouvert = C.concerts.find((x) => !x.date || !x.lieu.trim()) || null; afficher(); }
      return message(p[0][1], null, null, true);
    }
    enCours = true; const quoi = changees(); etape("Enregistrement sur GitHub…");
    try {
      const tete = (await api("/git/ref/heads/" + BRANCHE)).object.sha;
      if (tete !== TETE && !forcer) {
        const la = await (await api("/contents/contenu.json?ref=" + tete, { brut: true })).json();
        if (la.version !== BASE.version) { enCours = false; barre(); return conflit(la, tete); }
      }
      const envoi = clone(C); envoi.concerts.sort((a, b) => a.date.localeCompare(b.date)); envoi.groupe.offre = envoi.groupe.offre.filter((x) => x.trim()); envoi.version = new Date().toISOString();
      const utiles = new Set(R.fichiers(envoi)), arbre = [{ path: "contenu.json", mode: "100644", type: "blob", content: JSON.stringify(envoi, null, 2) + "\n" }, { path: "index.html", mode: "100644", type: "blob", content: R.page(envoi) }];
      let n = 0; const nouveaux = [...FICHIERS].filter(([x]) => utiles.has(x));
      for (const [x, f] of nouveaux) { etape("Envoi des fichiers, " + ++n + " sur " + nouveaux.length + "…"); arbre.push({ path: x, mode: "100644", type: "blob", sha: (await api("/git/blobs", { methode: "POST", corps: { content: await O.enBase64(f.blob), encoding: "base64" } })).sha }); }
      etape("Publication…");
      const parent = await api("/git/commits/" + tete);
      /* fichiers retirés du site : effacés aussi du dépôt, s'ils y sont encore */
      const retires = R.fichiers(BASE).filter((x) => !utiles.has(x));
      if (retires.length) { const la = new Set((await api("/git/trees/" + parent.tree.sha + "?recursive=1")).tree.map((x) => x.path)); for (const x of retires) if (la.has(x)) arbre.push({ path: x, mode: "100644", type: "blob", sha: null }); }
      const t = await api("/git/trees", { methode: "POST", corps: { base_tree: parent.tree.sha, tree: arbre } });
      const k = await api("/git/commits", { methode: "POST", corps: { message: "Site : " + (quoi.join(", ") || "mise à jour"), tree: t.sha, parents: [tete] } });
      await api("/git/refs/heads/" + BRANCHE, { methode: "PATCH", corps: { sha: k.sha, force: false } });
      TETE = k.sha; C = envoi; BASE = clone(envoi); ouvert = null; await brouillon("effacer"); enCours = false; afficher(); barre(); attendre(envoi.version);
    } catch (e) { enCours = false; barre(); echec(e.code === 422 || e.code === 409 ? new Error("Quelqu'un vient de publier en même temps. Appuie de nouveau sur Publier.") : e); }
  }
  function conflit(la, tete) {
    const d = h("dialog", { "aria-label": "Le site a changé" }), fin = () => fermer(d);
    d.append(h("div", { class: "fen-tete" }, h("h2", {}, "Le site a changé entre-temps"), icone("croix", "Fermer", fin)), h("div", { class: "fen-corps" }, h("p", {}, "Une autre personne, ou un autre appareil, a publié depuis que tu as ouvert cette page. Publier ta version remplacerait ses modifications.")),
      h("div", { class: "fen-pied" }, bouton("Prendre sa version", () => { fin(); BASE = clone(la); C = la; TETE = tete; FICHIERS.clear(); change(); afficher(); message("Version en ligne chargée."); }), bouton("Remplacer par la mienne", () => { fin(); publier(true); }, { class: "btn danger" })));
    document.body.append(d); d.showModal();
  }
  async function attendre(version) {
    publie = "attente"; barre();
    for (let i = 0; i < 60; i++) {
      await new Promise((ok) => setTimeout(ok, 5000));
      if (publie !== "attente" || BASE.version !== version) return;
      try { const r = await fetch("../contenu.json?" + Date.now(), { cache: "no-store" }); if (r.ok && (await r.json()).version === version) { publie = "fait"; barre(); return; } } catch { /* on réessaie */ }
    }
    publie = "long"; barre();
  }

  /* ---------- Aperçu ---------- */
  let cadre, format = "telephone", minApercu, cible = null;
  /* l'aperçu se place sur la partie du site que l'on modifie */
  const PARTIE = { dates: "dates", ecouter: "ecouter", live: "live", groupe: "groupe" };
  function viser() { cible = PARTIE[onglet] || "haut"; apercuBientot(); }
  function apercuBientot() { clearTimeout(minApercu); minApercu = setTimeout(apercu, 350); }
  function apercu() {
    if (!cadre || !cadre.isConnected || !cadre.offsetParent) return;
    let y = 0; try { y = cadre.contentWindow.scrollY; } catch { /* premier affichage */ }
    cadre.onload = () => {
      const w = cadre.contentWindow, d = cadre.contentDocument; if (cible) { let c = d.getElementById(cible); if (c && c.hidden) c = c.nextElementSibling; y = c ? c.getBoundingClientRect().top : 0; cible = null; }
      w.scrollTo({ top: y, behavior: "instant" });
      d.addEventListener("click", (e) => { const a = e.target.closest("a"); if (!a) return; e.preventDefault(); const h = a.getAttribute("href"); if (h[0] === "#") { const c = d.querySelector(h); if (c) c.scrollIntoView({ behavior: "smooth" }); } });
    };
    cadre.srcdoc = R.page(C, { url: chemin, apercu: true }); cadrer();
  }
  function cadrer() {
    if (!cadre || !cadre.parentNode) return;
    const p = cadre.parentNode, l = format === "telephone" ? Math.min(390, p.clientWidth) : 1280, k = Math.min(1, p.clientWidth / l);
    cadre.style.width = l + "px"; cadre.style.height = p.clientHeight / k + "px"; cadre.style.transform = "scale(" + k + ")"; cadre.style.left = Math.max(0, (p.clientWidth - l * k) / 2) + "px";
  }
  function blocApercu() {
    cadre = h("iframe", { title: "Aperçu du site" });
    const f = (k, n) => h("button", { type: "button", "aria-pressed": String(format === k), onclick: (e) => { format = k; for (const b of e.target.parentNode.children) b.setAttribute("aria-pressed", String(b === e.target)); apercu(); } }, n);
    return [h("div", { class: "formats", role: "group", "aria-label": "Format de l'aperçu" }, f("telephone", "Téléphone"), f("ordinateur", "Ordinateur")), h("div", { class: "ecran" }, cadre)];
  }
  function apercuPlein() {
    const z = $(".apercu"); z.classList.add("plein"); $(".fermer-apercu").hidden = false; document.body.classList.add("bloque"); cible = PARTIE[onglet] || "haut"; apercu();
  }
  function fermerApercu() { $(".apercu").classList.remove("plein"); $(".fermer-apercu").hidden = true; document.body.classList.remove("bloque"); }

  /* ---------- Page ---------- */
  const ONGLETS = [["dates", "Prochaines dates", vueDates], ["ecouter", "Extraits", vueEcouter], ["live", "Vidéos et photos", vueLive], ["groupe", "Le groupe", vueGroupe], ["ouverture", "Ouverture", vueOuverture], ["reglages", "Réglages", vueReglages]];
  const OUTILS = [["trouver", [h("span", { class: "long" }, "Trouver des dates"), h("span", { class: "bref" }, "Dates")]], ["agenda", "Calendrier"], ["repertoire", "Répertoire"], ["setlists", "Setlists"]];
  const FAMILLES = [["outils", "S'organiser", OUTILS], ["site", "Le site web", ONGLETS]];
  const estOutil = (k) => OUTILS.some(([x]) => x === k);
  const lien = ([k, n]) => h("a", { href: "#" + k, "data-onglet": k }, [n].flat().map((x) => (x.cloneNode ? x.cloneNode(true) : x)), k === "agenda" && h("small", { id: "attendues" }));
  /* Sur ordinateur, les deux familles sont l'une sous l'autre. Sur téléphone, on passe de l'une à l'autre en haut. */
  const menu = () => h("nav", { "aria-label": "Rubriques" }, h("div", { class: "familles" }, FAMILLES.map(([k, n, l]) => h("a", { href: "#" + l[0][0], "data-vers": k }, n))),
    FAMILLES.map(([k, n, l]) => h("div", { class: "famille", "data-famille": k }, h("p", {}, n), l.map(lien))));
  function etape(t) { const b = $("#etat"); b.replaceChildren(h("span", { class: "tourne" }), t); $("#publier").disabled = true; }
  function barre() {
    if (enCours || !$("#etat")) return;
    const m = modifie(), q = m ? changees() : [], e = $("#etat"), cachee = estOutil(onglet) && !m && !publie;
    $(".barre").hidden = cachee; document.body.classList.toggle("sans-barre", cachee); $("#publier").disabled = !m; $("#annuler").hidden = !m; 
    if (m) { publie = false; e.replaceChildren(h("b", {}, "Modifications non publiées"), h("span", {}, q.join(", "))); }
    else if (publie === "attente") e.replaceChildren(h("span", { class: "tourne" }), "Enregistré. Mise en ligne en cours, environ une minute…");
    else if (publie === "fait") e.replaceChildren(h("b", {}, "C'est en ligne."), h("a", { href: SITE + "?" + Date.now(), target: "_blank", rel: "noopener" }, "Voir le site"));
    else if (publie === "long") e.replaceChildren("Enregistré. GitHub met plus de temps que d'habitude à publier, le site suivra.");
    else e.replaceChildren(h("span", {}, "Tout est publié."), h("a", { href: SITE, target: "_blank", rel: "noopener" }, "Voir le site"));
  }
  function afficher() {
    const y = scrollY, v = $("#vue"); if (!v) return;
    const f = estOutil(onglet) ? "outils" : "site";
    for (const b of document.querySelectorAll("[data-onglet]")) { const la = b.dataset.onglet === onglet; if (la) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); }
    for (const b of document.querySelectorAll("[data-famille]")) b.classList.toggle("la", b.dataset.famille === f);
    for (const b of document.querySelectorAll("[data-vers]")) { if (b.dataset.vers === f) { b.setAttribute("aria-current", "true"); b.href = "#" + onglet; } else b.removeAttribute("aria-current"); }
    document.body.classList.toggle("en-outil", f === "outils"); v.hidden = f === "outils"; hote.hidden = !v.hidden;
    if (v.hidden) { v.replaceChildren(); OUTIL.peindre(); return barre(); }
    const [, nom, vue] = ONGLETS.find(([k]) => k === onglet); document.title = nom + " · The Cosmicats";
    v.replaceChildren(...[vue()].flat(3).filter(Boolean)); scrollTo(0, y); barre();
  }
  /* L'adresse de la page dit où l'on est : #agenda, #setlist-abc, #reglages… Le bouton « précédent » marche donc partout. */
  const lire = (a) => { const k = a.replace(/^#/, ""); return ONGLETS.some(([x]) => x === k) ? k : window.Outil.rubrique(k); };
  function aller(k) { if (location.hash === "#" + k) venir(); else location.hash = k; }
  function venir() {
    const k = lire(location.hash); if (!k || !$("#vue")) return;
    onglet = k; ouvert = null; lecteur.pause(); joue = null; stock.ecrire("cosmicats-rubrique", k, true);
    if (!estOutil(k)) OUTIL.quitter();
    if ($(".apercu.plein")) fermerApercu();
    afficher(); if (estOutil(k)) OUTIL.aller(); else { scrollTo(0, 0); viser(); }
    const b = $(".famille.la [aria-current]"); if (b) b.scrollIntoView({ inline: "center", block: "nearest" });
  }
  function toutAnnuler() {
    const x = C, f = new Map(FICHIERS); C = clone(BASE); FICHIERS.clear(); ouvert = null; change(); afficher();
    message("Modifications effacées.", () => { C = x; f.forEach((v, k) => FICHIERS.set(k, v)); change(); afficher(); });
  }

  async function demarrer() {
    CLE = stock.lire("cosmicats-cle");
    const a = await lireAcces();
    if (!a) return ecranReglage("premiere");
    return CLE ? ouvrir() : ecranEntree(a);
  }
  let pret = false;
  async function ouvrir() {
    let contenu;
    try {
      /* la version sur GitHub est plus fraîche que celle du site, mise en cache quelques minutes */
      TETE = (await api("/git/ref/heads/" + BRANCHE)).object.sha; contenu = await (await api("/contents/contenu.json?ref=" + TETE, { brut: true })).json();
    } catch (e) {
      if (e.code === 401) { CLE = null; stock.oublier("cosmicats-cle"); return ecranReglage("expiree"); }
      TETE = null; contenu = await (await fetch("../contenu.json?" + Date.now(), { cache: "no-store" })).json();
    }
    FICHIERS.clear(); document.body.classList.remove("ferme");
    BASE = contenu; C = clone(contenu);
    if (!lire(location.hash)) history.replaceState(null, "", "#" + (lire(stock.lire("cosmicats-rubrique") || "") || "agenda"));
    if (!hote) hote = h("section", { id: "outil", hidden: true });
    $("#app").replaceChildren(
      h("header", {}, h("div", { class: "haut" }, h("h1", {}, "The Cosmicats", h("span", {}, "Espace du groupe")), h("div", { class: "haut-liens" }, h("a", { href: "#reglages", class: "lien haut-reglages", "data-onglet": "reglages" }, "Réglages"), bouton("Se déconnecter", quitter, { class: "lien" }))), menu()),
      h("main", { id: "vue" }), hote, h("aside", { class: "apercu", "aria-label": "Aperçu" }, bouton("Fermer l'aperçu", fermerApercu, { class: "btn fermer-apercu", hidden: true }), blocApercu()),
      h("div", { class: "barre" }, h("div", { id: "etat" }), h("div", { class: "barre-actions" }, bouton("Tout annuler", toutAnnuler, { id: "annuler", class: "lien", hidden: true }), bouton("Aperçu", apercuPlein, { class: "btn voir-apercu" }), bouton("Publier", () => publier(), { id: "publier", class: "btn or" }))));
    if (!OUTIL) OUTIL = window.Outil.monter(hote, outil());
    badge(attendues); venir();
    if (!pret) { pret = true; addEventListener("resize", cadrer); addEventListener("hashchange", venir);
    addEventListener("beforeunload", (e) => { if (enCours) e.preventDefault(); });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && $(".apercu.plein")) fermerApercu(); }); }

    if (FIN_CLE && FIN_CLE - Date.now() < 30 * 864e5) message("La clé GitHub expire le " + FIN_CLE.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) + ".", () => ecranReglage("changer"), "La renouveler");
    const b = await brouillon("lire");
    if (b && b.contenu && sansVersion(b.contenu) !== sansVersion(BASE)) {
      const prendre = () => { C = b.contenu; FICHIERS.clear(); for (const [p, f] of b.fichiers || []) ajouterFichier(p, f); change(); afficher(); };
      if (b.version === BASE.version) { prendre(); message("Tes modifications non publiées ont été reprises."); }
      else message("Un brouillon du " + new Date(b.quand).toLocaleDateString("fr-FR") + " existe, mais le site a changé depuis.", prendre, "Le reprendre");
    }
  }
  const panne = (e) => { $("#app").replaceChildren(h("p", { class: "attente" }, "Le contenu du site n'a pas pu être chargé. Vérifie ta connexion, puis recharge la page.")); console.error(e); };
  demarrer().catch(panne);
})();
