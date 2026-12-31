/* Le site est public, les données des outils sont dans un dépôt GitHub privé.
   La clé GitHub est celle de l'administration, que admin.js a déjà ouverte avec le mot de passe.
   Chaque enregistrement relit la dernière version, y applique les modifications, puis écrit. GitHub refuse
   l'écriture si quelqu'un est passé entre-temps : on relit et on recommence, personne n'écrase personne. */
(() => {
  'use strict';
  const PRIVE = 'theCosmicats/trouver-des-dates', API = 'https://api.github.com/repos/';
  const { appliquer, copie, completer, COLS } = window.Etat;

  const erreur = (code, texte, quoi) => Object.assign(new Error(texte), { code, quoi });
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const CLE = 'cosmicats-cle', MOI = 'tdd/moi'; // CLE : même nom que dans admin/admin.js
  const stock = {
    lire: k => { try { return localStorage.getItem(k) || sessionStorage.getItem(k); } catch { return null; } },
    ecrire: (k, v, durable) => { try { (durable ? localStorage : sessionStorage).setItem(k, v); } catch { /* navigation privée */ } },
    oublier: k => { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch { /* rien */ } }
  };
  let courant = null; // courant : { sha, etag, n, s }, dernière version connue

  /* ---------- GitHub ---------- */
  const entetes = () => ({ 'X-GitHub-Api-Version': '2022-11-28', Authorization: 'Bearer ' + stock.lire(CLE) });
  function echec(statut, entete) {
    if (statut === 401) return erreur(401, 'La clé GitHub du site a expiré ou a été remplacée.', 'cle');
    if (statut === 429 || statut >= 500 || (statut === 403 && (entete('x-ratelimit-remaining') === '0' || entete('retry-after')))) return erreur(0, 'GitHub est occupé.');
    if (statut === 403) return erreur(403, "La clé du site peut lire le dépôt privé, mais pas y écrire.", 'droits');
    return erreur(statut, `GitHub a répondu par une erreur (${statut}).`);
  }
  async function gh(chemin, { corps, etag, methode = corps ? 'PUT' : 'GET', brut } = {}) {
    try {
      const r = await fetch(API + PRIVE + chemin, {
        method: methode, cache: 'no-store', body: corps && JSON.stringify(corps),
        headers: { ...entetes(), Accept: brut ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', ...(etag ? { 'If-None-Match': etag } : {}) }
      });
      if (r.status === 304) return null;
      if (!r.ok) throw echec(r.status, n => r.headers.get(n));
      return brut ? await r.blob() : { json: await r.json(), etag: r.headers.get('etag') };
    } catch (e) { throw e.code === undefined || e instanceof DOMException ? erreur(0, 'GitHub est injoignable.') : e; }
  }
  const lireTexte = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));
  const enB64 = t => { const o = new TextEncoder().encode(t); let s = ''; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode(...o.subarray(i, i + 32768)); return btoa(s); };
  const ecrire = (fichier, x, message, sha) => gh('/contents/' + fichier, { corps: { message, content: enB64(JSON.stringify(x, null, 1) + '\n'), ...(sha ? { sha } : {}) } });

  /* Vrai si une version plus récente est arrivée. « n » augmente à chaque écriture : une réponse en retard de GitHub se repère. */
  async function relire() {
    const r = await gh('/contents/suivi.json', { etag: courant && courant.etag });
    if (!r) return false;
    let s; try { s = JSON.parse(lireTexte(r.json.content)); } catch { s = {}; }
    if (s.v !== 1 || !Array.isArray(s.pistes) || !s.perso) throw erreur(500, 'Le fichier suivi.json du dépôt privé est abîmé. Reprends une version précédente sur GitHub.');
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
    if (!stock.lire(CLE)) throw erreur(401, '', 'cle');
    const nom = stock.lire(MOI);
    let depot, l;
    try { depot = (await gh('')).json; branche = depot.default_branch || 'main'; } catch (e) { throw e.code === 404 ? erreur(404, '', 'lier') : e; }
    if (depot.private !== true) throw erreur(403, '', 'public');
    if (!nom) throw erreur(401, '', 'moi');
    const moi = { id: nom, nom };
    try { l = JSON.parse(lireTexte((await gh('/contents/lieux.json')).json.content)); } catch (e) { if (e.code === 404) return { vide: true, moi }; throw e; }
    courant = null; await relire();
    return { moi, groupe: l.groupe, lieux: l.lieux, le: l.le, ...reponse([], []) };
  }

  /* Premier dépôt des données : suivi.json d'abord, lieux.json ensuite, car c'est lui qui dit « la base est prête ». */
  async function remplir(x) {
    if (![x.lieux, x.pistes, x.concerts, x.contacts].every(Array.isArray) || !x.groupe || !x.le) throw erreur(400, "Ce fichier n'est pas celui de l'outil.");
    if ((await gh('')).json.private !== true) throw erreur(403, 'Ce dépôt est public. Rien n\'a été envoyé.');
    let sha; try { sha = (await gh('/contents/suivi.json')).json.sha; } catch (e) { if (e.code !== 404) throw e; }
    await ecrire('suivi.json', { v: 1, n: 1, ...Object.fromEntries(COLS.map(c => [c, x[c] || []])), perso: x.perso }, 'Premier dépôt : suivi', sha);
    await ecrire('lieux.json', { le: x.le, groupe: x.groupe, lieux: x.lieux }, 'Premier dépôt : lieux');
    return { ecartes: [] };
  }

  /* ---------- Enregistrements : audio/ dans le dépôt privé ---------- */
  let branche = 'main';
  /* Le fichier part d'abord seul, c'est le plus long. avance(part) va de 0 à 1. */
  const televerser = (b64, avance, signal) => new Promise((ok, non) => {
    const x = new XMLHttpRequest(); x.open('POST', API + PRIVE + '/git/blobs');
    for (const [k, v] of Object.entries({ ...entetes(), Accept: 'application/vnd.github+json' })) x.setRequestHeader(k, v);
    x.upload.onprogress = e => { if (e.lengthComputable) avance(e.loaded / e.total); };
    x.onload = () => { if (x.status !== 201) return non(echec(x.status, n => x.getResponseHeader(n))); try { ok(JSON.parse(x.responseText).sha); } catch { non(erreur(0, 'GitHub est injoignable.')); } };
    x.onerror = () => non(erreur(0, 'GitHub est injoignable.')); x.onabort = () => non(erreur(0, '', 'arret'));
    signal.addEventListener('abort', () => x.abort());
    x.send(new Blob(['{"encoding":"base64","content":"', b64, '"}'], { type: 'application/json' }));
  });
  /* Puis un commit court le range. Si quelqu'un écrit au même moment, seul ce commit est refait. */
  async function envoyerAudio({ chemin, fichier, avance, signal }) {
    const sha = await televerser(await window.OUTILS.enBase64(fichier), avance, signal);
    for (let essai = 0; ; essai++) {
      if (signal.aborted) throw erreur(0, '', 'arret');
      try {
        const tete = (await gh('/git/ref/heads/' + branche)).json.object.sha, base = (await gh('/git/commits/' + tete)).json.tree.sha;
        const arbre = (await gh('/git/trees', { methode: 'POST', corps: { base_tree: base, tree: [{ path: chemin, mode: '100644', type: 'blob', sha }] } })).json.sha;
        const pas = (await gh('/git/commits', { methode: 'POST', corps: { message: `Enregistrement : ${stock.lire(MOI) || 'le groupe'}`, tree: arbre, parents: [tete] } })).json.sha;
        await gh('/git/refs/heads/' + branche, { methode: 'PATCH', corps: { sha: pas } });
        return sha;
      } catch (e) { if ((e.code !== 409 && e.code !== 422) || essai >= 6) throw e; await pause(200 + Math.random() * 500 * (essai + 1)); }
    }
  }
  const lireAudio = async ({ chemin }) => new Blob([await gh('/contents/' + chemin, { brut: true })], { type: 'audio/mpeg' });
  async function retirerAudio({ chemin, sha }) {
    for (let essai = 0; ; essai++) {
      try { return void await gh('/contents/' + chemin, { methode: 'DELETE', corps: { message: `Enregistrement retiré : ${stock.lire(MOI) || 'le groupe'}`, sha } }); }
      catch (e) { if (e.code === 404) return; if (e.code !== 409 || essai >= 4) throw e; await pause(300 + Math.random() * 500 * (essai + 1)); }
    }
  }

  /* Le compte rendu de la tâche automatique (automate/rappels.mjs) ; null tant qu'elle n'a rien fait. */
  async function automate() {
    try { return JSON.parse(lireTexte((await gh('/contents/automate.json')).json.content)); } catch (e) { if (e.code === 404) return null; throw e; }
  }

  /* ---------- Entrée ---------- */
  async function porte(quoi, { page, entrer, esc, membres }) {
    if (quoi === 'moi') {
      const aide = '<p>Ton prénom signe tes réponses et tes échanges, les autres membres le voient.</p>';
      if (!membres.length) return page('Qui es-tu ?', aide, '<label class="ch">Prénom<input name="nom" maxlength="60" autocomplete="given-name" required></label>', 'Continuer', async f => { stock.ecrire(MOI, f.nom.value.trim() || 'Quelqu\'un', true); await entrer(); });
      const el = page('Qui es-tu ?', aide, `<div class="choix">${membres.map(m => `<button class="btn" type="button" data-qui="${esc(m)}">${esc(m)}</button>`).join('')}</div>`);
      el.querySelectorAll('[data-qui]').forEach(b => { b.onclick = () => { stock.ecrire(MOI, b.dataset.qui, true); entrer(); }; });
      return;
    }
    const cas = {
      lier: ['Relier le dépôt privé', `<p>La clé du site ne trouve pas le dépôt privé où vont les pistes, le calendrier et les setlists. À faire une seule fois, par la personne qui gère le compte GitHub du groupe :</p>
        <ol><li><a href="https://github.com/new?owner=theCosmicats&name=trouver-des-dates&visibility=private" target="_blank" rel="noopener">Crée le dépôt <b>trouver-des-dates</b></a> s'il n'existe pas, en <b>Private</b>, avec « Add a README » activé.</li>
        <li>Dans les <a href="#reglages">Réglages</a>, « Changer le mot de passe » : crée une nouvelle clé qui couvre les deux dépôts, <b>thecosmicats.github.io</b> et <b>trouver-des-dates</b>.</li></ol>`],
      public: ['Dépôt à protéger', '<p>Le dépôt <b>trouver-des-dates</b> est public. Il contiendrait des noms et des téléphones : passe-le en « Private » dans ses réglages GitHub. Rien n\'y est envoyé en attendant.</p>'],
      droits: ['Droit manquant', '<p>La clé du site peut lire le dépôt privé, mais pas y écrire. Crée une nouvelle clé avec « Contents : Read and write » sur les deux dépôts, dans les <a href="#reglages">Réglages</a>.</p>']
    }[quoi];
    page(cas[0], cas[1], '', 'Réessayer', entrer);
  }

  const chemins = { etat, sync, remplir, envoyerAudio, lireAudio, retirerAudio, automate };
  window.API = Object.assign(async (chemin, corps) => chemins[chemin](corps), { rythme: 15000, delai: 1200, porte, changer: () => { stock.oublier(MOI); location.reload(); } });
})();
