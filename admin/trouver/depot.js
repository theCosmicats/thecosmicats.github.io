/* Version hébergée avec le site : la page est publique, les données sont dans un dépôt GitHub privé.
   La clé GitHub est celle de l'administration du site, ouverte avec le même mot de passe (voir admin/acces.js).
   Chaque enregistrement relit la dernière version, y applique les modifications, puis écrit. GitHub refuse
   l'écriture si quelqu'un est passé entre-temps : on relit et on recommence, personne n'écrase personne. */
(() => {
  'use strict';
  const PRIVE = 'theCosmicats/trouver-des-dates', API = 'https://api.github.com/repos/';
  const SITE = 'theCosmicats/thecosmicats.github.io';
  const { appliquer, copie, BASE, PLUS, COLS, completer } = window.Etat;
  window.PARTAGE = true;

  const erreur = (code, texte, quoi) => Object.assign(new Error(texte), { code, quoi });
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const CLE = 'cosmicats-cle', MOI = 'tdd/moi'; // CLE : même nom que dans admin/admin.js
  const stock = {
    lire: k => { try { return localStorage.getItem(k) || sessionStorage.getItem(k); } catch { return null; } },
    ecrire: (k, v, durable) => { try { (durable ? localStorage : sessionStorage).setItem(k, v); } catch { /* navigation privée */ } },
    oublier: k => { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch { /* rien */ } }
  };
  let cle = stock.lire(CLE), tapee = false; // tapee : la clé vient du mot de passe qu'on vient d'entrer
  let courant = null; // courant : { sha, etag, n, s }, dernière version connue

  /* ---------- GitHub ---------- */
  async function gh(chemin, { corps, etag } = {}) {
    let r;
    try {
      r = await fetch(API + PRIVE + chemin, {
        method: corps ? 'PUT' : 'GET', cache: 'no-store', body: corps && JSON.stringify(corps),
        headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', Authorization: 'Bearer ' + cle, ...(etag ? { 'If-None-Match': etag } : {}) }
      });
    } catch { throw erreur(0, 'GitHub est injoignable.'); }
    if (r.status === 304) return null;
    if (r.ok) return { json: await r.json(), etag: r.headers.get('etag') };
    if (r.status === 401) { cle = null; stock.oublier(CLE); throw erreur(401, 'La clé GitHub du site a expiré.', tapee ? 'expiree' : 'cle'); } // clé gardée et refusée : le mot de passe a sans doute changé
    if (r.status === 429 || r.status >= 500 || (r.status === 403 && (r.headers.get('x-ratelimit-remaining') === '0' || r.headers.get('retry-after')))) throw erreur(0, 'GitHub est occupé.');
    if (r.status === 403) throw erreur(403, "La clé du site peut lire le dépôt privé, mais pas y écrire.", 'droits');
    throw erreur(r.status, `GitHub a répondu par une erreur (${r.status}).`);
  }
  const lireTexte = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));
  const enB64 = t => { const o = new TextEncoder().encode(t); let s = ''; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode(...o.subarray(i, i + 32768)); return btoa(s); };
  const ecrire = (fichier, x, message, sha) => gh('/contents/' + fichier, { corps: { message, content: enB64(JSON.stringify(x, null, 1) + '\n'), ...(sha ? { sha } : {}) } });

  /* Vrai si une version plus récente est arrivée. « n » augmente à chaque écriture : une réponse en retard de GitHub se repère. */
  async function relire() {
    const r = await gh('/contents/suivi.json', { etag: courant && courant.etag });
    if (!r) return false;
    let s; try { s = JSON.parse(lireTexte(r.json.content)); } catch { s = {}; }
    if (s.v !== 1 || !BASE.every(c => Array.isArray(s[c])) || !s.perso) throw erreur(500, 'Le fichier suivi.json du dépôt privé est abîmé. Reprends une version précédente sur GitHub.');
    completer(s);
    if (courant && s.n < courant.n) return false;
    const neuf = !courant || s.n > courant.n;
    courant = { sha: r.json.sha, etag: r.etag, n: s.n, s };
    return neuf;
  }

  /* ---------- Modifications ---------- */
  const ids = s => [...COLS.flatMap(c => s[c].map(o => [c, o.id])), ...Object.keys(s.perso).map(id => ['perso', id])];
  function refus(s, m) {
    if (m.c === 'perso' || m.suppr) return '';
    const la = s[m.c].some(o => o.id === m.id);
    if (!m.cree) return la ? '' : "Cet élément vient d'être retiré par quelqu'un du groupe.";
    if (m.c !== 'pistes' || la || !m.cree.lieu || m.cree.etape === 'refused') return '';
    const a = s.pistes.find(p => p.lieu === m.cree.lieu && p.etape !== 'refused');
    return a ? `${m.cree.nom} est déjà dans les pistes du groupe${a.par ? `, ajouté par ${a.par}` : ''}.` : '';
  }
  function reponse(avant, refuses) {
    const { s } = courant, la = new Set(ids(s).map(x => x.join('/')));
    return { v: s.n, refuses, objets: [...COLS.flatMap(c => s[c].map(o => ({ c, id: o.id, val: o }))), ...Object.entries(s.perso).map(([id, val]) => ({ c: 'perso', id, val })),
      ...avant.filter(x => !la.has(x.join('/'))).map(([c, id]) => ({ c, id, suppr: 1 }))] };
  }
  async function sync({ modifs }) {
    const avant = [...(courant ? ids(courant.s) : []), ...modifs.map(m => [m.c, m.id])];
    let change = false;
    for (let essai = 0; ; essai++) {
      change = await relire() || change;
      if (!modifs.length) return change ? reponse(avant, []) : { v: courant.n, refuses: [], objets: [] };
      const s = copie(courant.s), refuses = [];
      for (const m of modifs) { const t = refus(s, m); if (t) refuses.push(t); else appliquer(s, [m]); }
      if (refuses.length === modifs.length) return reponse(avant, refuses);
      s.n = courant.n + 1;
      try {
        const r = await ecrire('suivi.json', s, `Suivi : ${stock.lire(MOI) || 'le groupe'}`, courant.sha);
        courant = { sha: r.json.content.sha, etag: null, n: s.n, s };
        return reponse(avant, refuses);
      } catch (e) {
        if (e.code !== 409 && e.code !== 422) throw e;
        if (essai >= 6) throw erreur(0, 'Trop de monde écrit en même temps.');
        courant.etag = null; change = true; await pause(200 + Math.random() * 500 * (essai + 1));
      }
    }
  }

  async function etat() {
    if (!cle) throw erreur(401, '', 'cle');
    const nom = stock.lire(MOI);
    let depot, l;
    try { depot = (await gh('')).json; } catch (e) { throw e.code === 404 ? erreur(404, '', 'lier') : e; }
    if (depot.private !== true) throw erreur(403, '', 'public');
    if (!nom) throw erreur(401, '', 'moi');
    const moi = { id: nom, nom, admin: true };
    try { l = JSON.parse(lireTexte((await gh('/contents/lieux.json')).json.content)); } catch (e) { if (e.code === 404) return { vide: true, moi }; throw e; }
    courant = null; await relire();
    return { moi, membres: [], groupe: l.groupe, lieux: l.lieux, le: l.le, ...reponse([], []) };
  }

  /* Premier dépôt des données : suivi.json d'abord, lieux.json ensuite, car c'est lui qui dit « la base est prête ». */
  async function remplir(x) {
    if (![x.lieux, x.pistes, x.concerts, x.contacts].every(Array.isArray) || !x.groupe || !x.le) throw erreur(400, "Ce fichier n'est pas celui de l'outil.");
    if ((await gh('')).json.private !== true) throw erreur(403, 'Ce dépôt est public. Rien n\'a été envoyé.');
    let sha; try { sha = (await gh('/contents/suivi.json')).json.sha; } catch (e) { if (e.code !== 404) throw e; }
    await ecrire('suivi.json', { v: 1, n: 1, pistes: x.pistes, concerts: x.concerts, contacts: x.contacts, ajoutes: x.ajoutes, ...Object.fromEntries(PLUS.map(c => [c, x[c] || []])), perso: x.perso }, 'Premier dépôt : suivi', sha);
    await ecrire('lieux.json', { le: x.le, groupe: x.groupe, lieux: x.lieux }, 'Premier dépôt : lieux');
    return { ecartes: [] };
  }

  /* ---------- Entrée ---------- */
  async function acces(frais) {
    let r;
    try { r = frais ? await fetch(`${API}${SITE}/contents/admin/acces.json`, { cache: 'no-store', headers: { Accept: 'application/vnd.github.raw+json' } }) : await fetch('../acces.json?' + Date.now(), { cache: 'no-store' }); } catch { throw erreur(0, ''); }
    if (!r.ok) throw erreur(r.status, "Le mot de passe de l'administration n'est pas encore réglé.");
    return r.json();
  }
  async function porte(quoi, { page, entrer, esc }) {
    if (quoi === 'cle') return page('Trouver des dates', "Le mot de passe est celui de l'administration du site.",
      `<input class="invisible" type="text" name="username" autocomplete="username" value="Site The Cosmicats" tabindex="-1" aria-hidden="true" readonly>
      <label class="ch">Mot de passe<input name="mdp" type="password" autocomplete="current-password" autocapitalize="none" required></label>
      <label class="reste"><input name="reste" type="checkbox"><span>Rester connecté sur cet appareil<small>À éviter sur un appareil partagé.</small></span></label>`, 'Ouvrir', '', async f => {
        const a = await acces(); let k = await window.ACCES.dechiffrer(f.mdp.value, a);
        if (!k) { const b = await acces(true).catch(() => null); if (b && b.cle !== a.cle) k = await window.ACCES.dechiffrer(f.mdp.value, b); } // mot de passe changé il y a peu
        if (!k) throw erreur(403, 'Mot de passe incorrect.');
        cle = k; tapee = true; stock.oublier(CLE); stock.ecrire(CLE, k, f.reste.checked); await entrer();
      });
    if (quoi === 'moi') {
      const c = await fetch('../../contenu.json?' + Date.now(), { cache: 'no-store' }).then(r => r.json()).catch(() => ({})), aide = 'Ton prénom signe tes échanges, les autres membres le voient.';
      if (!(c.membres || []).length) return page('Qui es-tu ?', aide, '<label class="ch">Prénom<input name="nom" maxlength="60" autocomplete="given-name" required></label>', 'Continuer', '', async f => { stock.ecrire(MOI, f.nom.value.trim() || 'Quelqu\'un', true); await entrer(); });
      const el = page('Qui es-tu ?', aide, `<div class="choix">${c.membres.map(m => `<button class="btn" type="button" data-qui="${esc(m.prenom)}">${esc(m.prenom)}</button>`).join('')}</div>`);
      el.querySelectorAll('[data-qui]').forEach(b => { b.onclick = () => { stock.ecrire(MOI, b.dataset.qui, true); entrer(); }; });
      return;
    }
    const cas = {
      lier: ['Relier le dépôt privé', `La clé du site ne trouve pas le dépôt privé des pistes. À faire une seule fois, par la personne qui gère le compte GitHub du groupe :</p>
        <ol><li><a href="https://github.com/new?owner=theCosmicats&name=trouver-des-dates&visibility=private" target="_blank" rel="noopener">Crée le dépôt <b>trouver-des-dates</b></a>, en <b>Private</b>, avec « Add a README » activé.</li>
        <li>Dans l'<a href="../#reglages">administration</a>, « Réglages », « Changer le mot de passe » : crée une nouvelle clé qui couvre les deux dépôts, <b>thecosmicats.github.io</b> et <b>trouver-des-dates</b>.</li></ol><p>`],
      public: ['Dépôt à protéger', 'Le dépôt <b>trouver-des-dates</b> est public. Il contiendrait des noms et des téléphones : passe-le en « Private » dans ses réglages GitHub. Rien n\'y est envoyé en attendant.'],
      expiree: ['Clé à renouveler', 'La clé GitHub du site a expiré, ou elle a été remplacée. Entre dans l\'<a href="../">administration</a> pour la renouveler, en choisissant les deux dépôts, <b>thecosmicats.github.io</b> et <b>trouver-des-dates</b>.'],
      droits: ['Droit manquant', 'La clé du site peut lire le dépôt privé, mais pas y écrire. Crée une nouvelle clé avec « Contents : Read and write » sur les deux dépôts.']
    }[quoi];
    page(cas[0], cas[1], '', 'Réessayer', '', entrer);
  }

  const chemins = { etat, sync, remplir, deconnexion: async () => { cle = null; stock.oublier(CLE); } };
  window.API = Object.assign(async (chemin, corps) => chemins[chemin](corps), { rythme: 15000, delai: 1200, porte, changer: () => { stock.oublier(MOI); location.reload(); } });
})();
