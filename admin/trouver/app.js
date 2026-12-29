/* Trouver des dates. En solo, tout reste dans ce navigateur ; dans la version du groupe, partage.js s'occupe du serveur. */
window.demarrer = (D, partage) => {
  'use strict';
  const { ico, Etat } = window, G = D.groupe, CLE = 'trouver-des-dates/v1';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const plat = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const copie = x => JSON.parse(JSON.stringify(x));
  const url = u => { try { const x = new URL(/^https?:/i.test(u) ? u : 'https://' + u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
  const pl = (n, mot) => `${n.toLocaleString('fr-FR')} ${mot}${n > 1 && !/x$/.test(mot) ? 's' : ''}`;
  const lieuxN = n => `${n.toLocaleString('fr-FR')} ${n > 1 ? 'lieux' : 'lieu'}`;

  const TYPES = {
    bar: 'Bar, pub', 'cafe-concert': 'Café-concert', restaurant: 'Restaurant', brasserie: 'Brasserie, cave, cidrerie', guinguette: 'Guinguette, bar de plage',
    asso: 'Lieu associatif', camping: 'Camping', salle: 'Salle de spectacle', festival: 'Festival', 'salle-fetes': 'Salle des fêtes, salle à louer',
    ponctuel: 'Lieu ponctuel (ferme, château, site)', club: 'Club, discothèque', autre: 'Autre'
  };
  const TYPE_COURT = { bar: 'bar', brasserie: 'brasserie', guinguette: 'guinguette', 'salle-fetes': 'salle des fêtes', ponctuel: 'lieu ponctuel', club: 'club' };
  const STYLES = {
    rock: ['Rock', 'Rock'], metal: ['Metal', 'Metal'], punk: ['Punk', 'Punk'], pop: ['Pop', 'Pop'], chanson: ['Chanson & Variété', 'Chanson'],
    soul: ['Blues, Soul & Funk', 'Blues & Soul'], jazz: ['Jazz & Swing', 'Jazz'], reggae: ['Reggae & Ska', 'Reggae'], urban: ['Électro & Hip-hop', 'Électro & Rap'],
    folk: ['Folk & Acoustique', 'Folk'], trad: ['Trad & World', 'Trad']
  };
  const ACCES = { direct: 'En direct avec le lieu', 'direct-petit': 'En direct, petites formules', pro: 'Programmation professionnelle', candidature: 'Sur candidature', saison: 'En saison', location: 'Salle à louer' };
  const JAUGES = { xs: 'Moins de 50', s: '50 à 150', m: '150 à 500', l: '500 à 1 500', xl: 'Plus de 1 500' };
  const ETAPES = { todo: 'À contacter', contacted: 'Contacté', followed: 'Relancé', discussing: 'En discussion', confirmed: 'Confirmé', refused: 'Sans suite' };
  const COLS = ['todo', 'contacted', 'followed', 'discussing'];
  const CANAUX = { fb: ['Messenger', 'fb'], ig: ['Instagram', 'ig'], email: ['mail', 'mail'], phone: ['téléphone', 'tel'], place: ['visite sur place', 'autre'] };
  const AVIS = {
    so: ['La sono', { top: 'Au top', ok: 'Correcte', non: 'À éviter', sans: 'Pas de sono' }], ac: ["L'accueil", { top: 'Au top', ok: 'Correct', bof: 'Bof' }],
    rp: ['Un repas pour le groupe ?', { oui: 'Oui', non: 'Non' }], ca: ['Le cachet', { chapeau: 'Au chapeau', m200: 'Moins de 200 €', 200: '200 à 400 €', 400: '400 à 800 €', 800: 'Plus de 800 €' }],
    pg: ['Ils programment plutôt', { reprises: 'Des reprises', compos: 'Des compos', deux: 'Les deux' }], rj: ['Tu y rejouerais ?', { oui: 'Oui', non: 'Non' }]
  };

  /* ---------- État ---------- */
  const graine = () => Etat.completer({ v: 1, pistes: copie(D.pistes), concerts: copie(D.concerts), contacts: copie(D.contacts), ajoutes: [], morceaux: copie(D.morceaux || []), setlists: copie(D.setlists || []), perso: {}, aide: true }, D);
  const valide = j => j && j.v === 1 && ['pistes', 'concerts', 'contacts', 'ajoutes'].every(k => Array.isArray(j[k])) && j.perso && typeof j.perso === 'object';
  let E = partage ? partage.etat : (() => { try { const j = JSON.parse(localStorage.getItem(CLE)); if (valide(j)) return Etat.completer(j, D); } catch {} return graine(); })();
  let R = null, C = null; // répertoire et setlists, voir repertoire.js ; calendrier, voir agenda.js
  const F = { types: new Set(), coeur: false, styles: new Set(), actifs: false, neufs: false };
  const vue = { partie: 'dates', onglet: location.hash === '#pistes' ? 'pistes' : 'carte', typePiste: '*', q: null, sel: '', max: 60 };
  let idx = new Map();
  const indexer = () => { idx = new Map([...D.lieux, ...E.ajoutes].map(l => [l.id, l])); };
  indexer();
  const sauver = () => { if (partage) return partage.pousser(); try { localStorage.setItem(CLE, JSON.stringify(E)); } catch { toast("L'enregistrement n'est pas passé : le stockage du navigateur est plein ou bloqué."); } };
  const maj = () => { sauver(); indexer(); peindre(); };

  /* ---------- Dates ---------- */
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const auj = () => iso(new Date());
  const dans = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  const jour = x => {
    const d = typeof x === 'number' ? new Date(x) : new Date(x + 'T12:00');
    if (isNaN(d)) return '';
    const o = { day: 'numeric', month: 'short' }; if (d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric';
    return d.toLocaleDateString('fr-FR', o).replace(/^1 /, '1er ');
  };

  /* ---------- Lieux ---------- */
  const km = l => {
    if (l.lat == null) return Infinity;
    const r = Math.PI / 180, a = Math.sin((l.lat - G.lat) * r / 2) ** 2 + Math.cos(l.lat * r) * Math.cos(G.lat * r) * Math.sin((l.lon - G.lon) * r / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(a));
  };
  const kmTxt = l => { const k = km(l); return k === Infinity ? '' : k < 1 ? 'moins de 1 km' : `${Math.round(k)} km`; };
  const perso = id => E.perso[id] || (E.perso[id] = {});
  const pisteDe = id => id && E.pistes.find(p => p.lieu === id && p.etape !== 'refused');
  const joue = l => (E.perso[l.id] || {}).joue ?? E.concerts.some(c => c.lieu === l.id && c.date < auj() && !c.statut);
  const etat = l => joue(l) ? 'joue' : pisteDe(l.id) ? 'piste' : 'neuf';
  const coeur = l => l.acces ? !['pro', 'candidature', 'location'].includes(l.acces) : !['festival', 'salle-fetes'].includes(l.type);
  const passe = (l, sauf) => {
    if (sauf !== 'type' && (F.types.size || F.coeur) && !(F.types.has(l.type || 'autre') || (F.coeur && coeur(l)))) return false;
    if (sauf !== 'style' && F.styles.size && !((l.styles || []).some(s => F.styles.has(s)) || (F.styles.has('nd') && !(l.styles || []).length))) return false;
    if (F.actifs && !(l.dernier >= dans(-365))) return false;
    if (F.neufs && etat(l) !== 'neuf') return false;
    return true;
  };
  const concertTxt = l => {
    const s = (l.styles || []).map(x => (STYLES[x] || [x, x])[1]);
    return [l.dernier ? (l.dernier > auj() ? `Concert annoncé le ${jour(l.dernier)}` : `Dernier concert ${jour(l.dernier)}`) : l.signale ? `Signalé par un groupe, ${jour(l.signale)}` : '',
      s.length ? s.slice(0, 2).join(' · ') + (s.length > 2 ? ` +${s.length - 2}` : '') : '', l.avis ? `${l.avis} avis` : ''].filter(Boolean).join(' · ');
  };
  const vig = (l, t = 22) => `<span class="vig ${etat(l)}">${ico(TYPES[l.type] ? l.type : 'autre', t)}</span>`;
  const rangLieu = (l, a = 'lieu') => {
    const e = etat(l), c = concertTxt(l);
    return `<button class="rang" type="button" data-a="${a}" data-id="${esc(l.id)}">${vig(l)}<span><b>${esc(l.nom)}</b><em>${esc([TYPES[l.type] || 'Lieu', l.ville, kmTxt(l)].filter(Boolean).join(' · '))}</em>${c ? `<i>${esc(c)}</i>` : ''}</span>${e === 'neuf' ? '<span></span>' : `<span class="tag">${e === 'joue' ? 'Déjà joué' : 'Dans mes pistes'}</span>`}</button>`;
  };

  /* ---------- Pistes ---------- */
  const piste = id => E.pistes.find(p => p.id === id);
  const active = p => COLS.includes(p.etape);
  const enRetard = p => active(p) && p.relance && p.relance < auj();
  const typePiste = p => (idx.get(p.lieu) || {}).type || p.type || '';
  const nomPiste = p => (idx.get(p.lieu) || {}).nom || p.nom || 'Piste sans nom';
  const villePiste = p => (idx.get(p.lieu) || {}).ville || p.ville || '';
  const dernierEch = p => [...p.histo].sort((a, b) => b.ts - a.ts)[0];
  /* Annuler ne défait que ce geste : ce que les autres ont changé entre-temps reste. */
  const defaire = f => { const avant = copie(E); f(); const inverse = Etat.ecart(E, avant); maj(); return () => { Etat.appliquer(E, inverse); maj(); }; };
  const signe = partage ? { par: partage.moi.nom } : {};
  const ajouterPiste = (l, etape = 'todo') => {
    const p = { id: uid('pr'), nom: l.nom, ville: l.ville || '', type: l.type || '', lieu: l.id || '', etape, creee: Date.now(), src: l.src || 'carte', relance: '', quoi: '', notes: '', tel: '', mail: '', lien: '', histo: [], ...signe };
    E.pistes.unshift(p); return p;
  };
  const noterEchange = (p, canal) => {
    const relance = p.etape !== 'todo' || p.histo.length > 0;
    p.histo.push({ id: uid('h'), canal, quoi: `${relance ? 'Relancé' : 'Contacté'} par ${CANAUX[canal][0]}`, ts: Date.now(), ...signe });
    if (p.etape === 'todo') p.etape = 'contacted'; else if (p.etape === 'contacted') p.etape = 'followed';
    p.relance = dans(7); p.quoi = '';
  };
  const changerEtape = (p, e) => {
    if (!p || p.etape === e) return;
    if (e === 'confirmed') return ouvrir(fConfirmer(p.id));
    const undo = defaire(() => { p.etape = e; if (e === 'refused') p.relance = ''; });
    toast(`${nomPiste(p)} passe en « ${ETAPES[e]} »`, 'Annuler', undo);
  };

  /* ---------- Rendu principal ---------- */
  function peindre() {
    const act = E.pistes.filter(active), tard = act.filter(enRetard), foc = document.activeElement;
    const repere = foc && foc.dataset && foc.dataset.a ? [foc.dataset.a, foc.dataset.id || ''] : null, dansF = foc && foc.closest('.feuille');
    for (const p of ['dates', 'agenda', 'repertoire', 'setlists', 'setlist']) $('#s-' + p).hidden = vue.partie !== p;
    $$('.parties a').forEach(a => { if (a.dataset.partie.startsWith(vue.partie)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.title = `${vue.partie === 'dates' ? 'Trouver des dates' : vue.partie === 'agenda' ? 'Calendrier' : R.titre(vue.partie)} · ${G.nom}`;
    $('#bulle').hidden = !E.aide;
    $('#n-pistes').textContent = act.length;
    $('#retards').hidden = !(vue.onglet === 'pistes' && tard.length);
    $('#retards').textContent = tard.length > 1 ? `${tard.length} relances en retard` : '1 relance en retard';
    for (const o of ['carte', 'pistes']) { $('#o-' + o).setAttribute('aria-selected', vue.onglet === o); $('#o-' + o).tabIndex = vue.onglet === o ? 0 : -1; $('#p-' + o).hidden = vue.onglet !== o; }
    const att = C.attente(); $('#n-agenda').textContent = att || ''; $('#n-agenda').title = att ? `${att} sans réponse de ta part` : '';
    if (vue.partie === 'agenda') C.peindre($('#s-agenda')); else if (vue.partie !== 'dates') R.peindre(vue.partie); else if (vue.onglet === 'carte') { peindreFiltres(); dessiner(); } else peindrePistes(act, tard);
    pile.forEach(remplir);
    if (repere && !document.contains(foc)) {
      const zone = dansF && pile.length ? pile[pile.length - 1].el : document;
      const c = $$('[data-a]', zone).find(x => x.dataset.a === repere[0] && (x.dataset.id || '') === repere[1]);
      if (c) c.focus({ preventScroll: true });
    }
  }

  function peindreFiltres() {
    const nt = F.types.size + (F.coeur ? 1 : 0), ns = F.styles.size;
    const nomT = nt === 1 ? (F.coeur ? 'À démarcher en direct' : TYPES[[...F.types][0]]) : 'Type de lieu', nomS = ns === 1 ? (F.styles.has('nd') ? 'Style non défini' : STYLES[[...F.styles][0]][0]) : 'Style';
    const bouton = `<button class="puce ${nt ? 'on' : ''}" type="button" data-a="f-type">${esc(nomT)}${nt > 1 ? ` <small>${nt}</small>` : ''}${ico('bas', 16)}</button>
      <button class="puce ${ns ? 'on' : ''}" type="button" data-a="f-style">${esc(nomS)}${ns > 1 ? ` <small>${ns}</small>` : ''}${ico('bas', 16)}</button>
      <button class="puce" type="button" data-a="f-actifs" aria-pressed="${F.actifs}">Actifs cette année</button>
      <button class="puce" type="button" data-a="f-neufs" aria-pressed="${F.neufs}">Jamais contactés</button>
      ${nt || ns || F.actifs || F.neufs ? `<button class="puce" type="button" data-a="f-raz">${ico('x', 16)}Tout effacer</button>` : ''}`;
    if (vue.q !== null && $('#q')) { $$('.puce', $('#filtres')).forEach(x => x.remove()); $('#filtres').insertAdjacentHTML('beforeend', bouton); return; }
    $('#filtres').innerHTML = (vue.q === null
      ? `<button class="puce seule" type="button" data-a="q-ouvrir" aria-label="Chercher un lieu ou une ville">${ico('cherche', 18)}</button>`
      : `<span class="champ-q">${ico('cherche', 17)}<input id="q" type="search" autocomplete="off" placeholder="Un lieu, une ville" aria-label="Un lieu, une ville" value="${esc(vue.q)}"><button type="button" data-a="q-fermer" aria-label="Fermer la recherche">${ico('x', 14)}</button></span>`) + bouton;
  }

  const legende = `<div class="legende"><span><i class="joue"></i>Déjà joué</span><span><i class="piste"></i>Dans mes pistes</span><span><i></i>Jamais contacté</span></div>`;
  const chercher = (q, max = 30) => {
    const m = plat(q).split(' ').filter(Boolean); if (!m.length) return [];
    return [...idx.values()].map(l => { const n = plat(l.nom + ' ' + (l.aka || '')), t = n + ' ' + plat(l.ville); return m.every(x => t.includes(x)) ? { l, s: (n.startsWith(m[0]) ? 0 : n.includes(m[0]) ? 1 : 2) } : null; })
      .filter(Boolean).sort((a, b) => a.s - b.s || km(a.l) - km(b.l) || 0).slice(0, max).map(x => x.l);
  };
  const villes = (() => {
    const m = new Map();
    for (const l of D.lieux) if (l.lat != null && l.ville) { const k = plat(l.ville), v = m.get(k) || { nom: l.ville, la: 0, lo: 0, n: 0 }; v.la += l.lat; v.lo += l.lon; v.n++; m.set(k, v); }
    return m;
  })();
  const placeVille = v => { const x = villes.get(plat(v)); return x ? { lat: x.la / x.n, lon: x.lo / x.n } : null; };

  function peindreListe(ls, bouge) {
    const el = $('#liste');
    if (vue.q) {
      const r = chercher(vue.q), k = plat(vue.q), vs = k.length < 2 ? [] : [...villes].filter(([c]) => c.startsWith(k)).sort((a, b) => b[1].n - a[1].n).slice(0, 5);
      el.innerHTML = (vs.length ? `<p class="sur sec" style="margin-top:0">Villes</p>${vs.map(([c, v]) => `<button class="rang" type="button" data-a="ville" data-id="${esc(c)}"><span class="vig">${ico('autre')}</span><span><b>${esc(v.nom)}</b><em>${lieuxN(v.n)}</em></span></button>`).join('')}` : '')
        + (r.length ? `<p class="sur sec" ${vs.length ? '' : 'style="margin-top:0"'}>Lieux</p>${r.map(l => rangLieu(l)).join('')}` : '')
        || `<p class="vide">Rien à ce nom. Essaie le nom d'une ville.</p>`;
      return;
    }
    ls.sort((a, b) => a.k - b.k);
    const hors = [...idx.values()].filter(l => l.lat == null && passe(l)).length, filtre = F.types.size || F.styles.size || F.coeur || F.actifs || F.neufs;
    el.innerHTML = `<div class="liste-tete"><h2>${lieuxN(ls.length)}${bouge ? ' sur la carte' : ''}</h2></div>
      ${bouge ? `<button class="revenir" type="button" data-a="revenir">${ico('cible', 17)}Revenir à ma zone</button>` : ''}${legende}
      ${ls.slice(0, vue.max).map(x => rangLieu(x.l)).join('') || `<p class="vide">${filtre ? 'Aucun lieu avec ces filtres.' : "Aucun lieu connu ici pour l'instant."}</p>`}
      ${ls.length > vue.max ? `<button class="btn contour" type="button" data-a="plus" style="margin:6px 0 14px">Voir ${Math.min(60, ls.length - vue.max)} lieux de plus</button>` : ''}
      ${hors ? `<p class="pied-liste">${lieuxN(hors)} de ton carnet sans adresse, donc hors de la carte. <button type="button" data-a="hors-carte">Les voir</button></p>` : ''}`;
  }

  /* ---------- Carte ---------- */
  const logo = el => { el.textContent = G.sigle; if (!G.logo) return; const i = new Image(); i.alt = ''; i.onload = () => { el.textContent = ''; el.append(i); }; i.src = G.logo; };
  let carte = null, reperes = [];
  const DEPART = { center: [G.lon, G.lat], zoom: 8 }, ZONE = [46.67474, -2.390071, 47.799563, -0.720589];
  function monterCarte() {
    if (carte || vue.partie !== 'dates' || vue.onglet !== 'carte') return;
    if (!window.maplibregl) { $('#carte-err').hidden = false; return; }
    try {
      carte = new maplibregl.Map({ container: 'carte', style: 'https://tiles.openfreemap.org/styles/dark', ...DEPART, minZoom: 5, maxZoom: 18, dragRotate: false, pitchWithRotate: false, attributionControl: { compact: true } });
      carte.touchZoomRotate.disableRotation();
      let ok = false;
      carte.on('load', () => {
        ok = true; $('#carte-err').hidden = true;
        const pts = Array.from({ length: 91 }, (_, i) => { const a = i / 90 * 2 * Math.PI; return [G.lon + G.km / (111.32 * Math.cos(G.lat * Math.PI / 180)) * Math.cos(a), G.lat + G.km / 110.57 * Math.sin(a)]; });
        carte.addSource('zone', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts } } });
        carte.addLayer({ id: 'zone', type: 'line', source: 'zone', paint: { 'line-color': '#f5bd35', 'line-opacity': .7, 'line-width': 1.5, 'line-dasharray': [3, 3] } });
      });
      carte.on('error', () => { if (!ok) $('#carte-err').hidden = false; });
      carte.on('moveend', () => { vue.max = 60; dessiner(); });
      const b = document.createElement('div'); b.className = 'base'; logo(b); b.title = G.nom; 
      new maplibregl.Marker({ element: b }).setLngLat([G.lon, G.lat]).addTo(carte); b.setAttribute('aria-label', `${G.nom}, ${G.ville}`);
    } catch { carte = null; $('#carte-err').hidden = false; }
  }
  function dessiner() {
    if (vue.onglet !== 'carte') return;
    const pris = [...idx.values()].filter(l => l.lat != null && passe(l));
    const c = carte && carte.getCenter(), depart = !carte || (Math.abs(carte.getZoom() - DEPART.zoom) < .01 && Math.abs(c.lng - G.lon) < .002 && Math.abs(c.lat - G.lat) < .002);
    const b = carte && carte.getBounds();
    const dedans = depart ? l => l.lat >= ZONE[0] && l.lat <= ZONE[2] && l.lon >= ZONE[1] && l.lon <= ZONE[3] : l => b.contains([l.lon, l.lat]);
    peindreListe(pris.filter(dedans).map(l => ({ l, k: km(l) })), !depart);
    if (!carte) return;
    reperes.forEach(m => m.remove()); reperes = [];
    const z = carte.getZoom(), W = carte.getContainer().clientWidth, H = carte.getContainer().clientHeight, tas = [], miens = [];
    const pts = pris.map(l => { const p = carte.project([l.lon, l.lat]); return { l, x: p.x, y: p.y, e: etat(l) }; }).filter(p => p.x > -40 && p.y > -40 && p.x < W + 40 && p.y < H + 40);
    const pose = (el, lon, lat) => { reperes.push(new maplibregl.Marker({ element: el }).setLngLat([lon, lat]).addTo(carte)); el.setAttribute('aria-label', el.title); };
    const el = (cls, nom) => { const e = document.createElement('button'); e.type = 'button'; e.className = cls; e.title = nom; e.setAttribute('aria-label', nom); return e; };
    const base = carte.project([G.lon, G.lat]);
    const etiq = [], libre = (x, y, n) => { const w = n.length * 6.6 + 8, r = [x - w / 2, y + 16, x + w / 2, y + 34]; if (etiq.some(o => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1])) return false; etiq.push(r); return true; };
    const pin = p => {
      const e = el(`pin ${p.e} ${vue.sel === p.l.id ? 'sel' : ''}`, p.l.nom); e.dataset.a = 'lieu'; e.dataset.id = p.l.id;
      e.innerHTML = p.e === 'joue' ? ico('ok', 18) : ico(TYPES[p.l.type] ? p.l.type : 'autre', 18);
      if (z >= 10.8 && libre(p.x, p.y, p.l.nom)) { const s = document.createElement('span'); s.textContent = p.l.nom; e.append(s); }
      pose(e, p.l.lon, p.l.lat);
    };
    const R = z >= 15 ? 3 : z >= 12 ? 30 : z >= 9.5 ? 46 : 64;
    for (const p of pts.filter(p => p.e === 'neuf')) {
      const t = tas.find(t => Math.hypot(t.x - p.x, t.y - p.y) < R);
      if (t) { t.n.push(p); t.x += (p.x - t.x) / t.n.length; t.y += (p.y - t.y) / t.n.length; } else tas.push({ x: p.x, y: p.y, n: [p] });
    }
    tas.forEach(t => { if (t.n.length > 1) etiq.push([t.x - 18, t.y - 18, t.x + 18, t.y + 18]); });
    etiq.push([base.x - 22, base.y - 22, base.x + 22, base.y + 22]);
    for (const p of pts.filter(p => p.e !== 'neuf').sort((a, b) => (b.l.id === vue.sel) - (a.l.id === vue.sel))) {
      const serre = miens.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 30) || (z < 10 && Math.hypot(p.x - base.x, p.y - base.y) < 40);
      if (serre && z < 16) { const e = el(`point ${p.e}`, p.l.nom); e.dataset.a = 'lieu'; e.dataset.id = p.l.id; pose(e, p.l.lon, p.l.lat); } else { miens.push(p); pin(p); }
    }
    /* Un tas se pose à la place libre la plus proche : ni sous la pastille du groupe, ni sous un lieu suivi, ni sous un autre tas. */
    const poses = [], gene = (x, y) => Math.hypot(x - base.x, y - base.y) < 48 || miens.some(q => Math.hypot(x - q.x, y - q.y) < 40) || poses.some(q => Math.hypot(x - q.x, y - q.y) < 36);
    const placer = t => {
      for (let r = 0; r <= 90; r += 10) for (let k = 0; k < (r ? 16 : 1); k++) {
        const x = t.x + r * Math.cos(k * Math.PI / 8), y = t.y + r * Math.sin(k * Math.PI / 8);
        if (!gene(x, y)) { t.x = x; t.y = y; return poses.push(t); }
      }
      poses.push(t);
    };
    for (const t of tas) {
      if (t.n.length === 1) { pin(t.n[0]); continue; }
      const e = el(`tas ${t.n.length > 40 ? 'gros' : ''}`, lieuxN(t.n.length)); e.textContent = t.n.length;
      e.addEventListener('click', () => {
        const la = t.n.map(p => p.l.lat), lo = t.n.map(p => p.l.lon), etendue = Math.max(Math.max(...la) - Math.min(...la), Math.max(...lo) - Math.min(...lo));
        if (z >= 17 || etendue < .0004) return ouvrir(fGroupe(t.n.map(p => p.l.id)));
        carte.fitBounds([[Math.min(...lo), Math.min(...la)], [Math.max(...lo), Math.max(...la)]], { padding: 70, maxZoom: Math.max(17, z + 1), duration: 500 });
      });
placer(t);
      const p = carte.unproject([t.x, t.y]); pose(e, p.lng, p.lat);
    }
  }
  const allerA = (lat, lon, zoom) => carte && carte.flyTo({ center: [lon, lat], zoom, duration: 700 });

  /* ---------- Tableau des pistes ---------- */
  const ficheHtml = p => {
    const t = typePiste(p);
    return `<div class="fiche" draggable="true" data-piste="${p.id}"><div class="ouvre" role="button" tabindex="0" data-a="piste" data-id="${p.id}"><b>${esc(nomPiste(p))}</b><em>${esc([villePiste(p), t ? TYPE_COURT[t] || TYPES[t].toLowerCase() : ''].filter(Boolean).join(' · '))}</em></div>${p.relance ? `<button class="rel ${enRetard(p) ? 'tard' : ''}" type="button" data-a="relance" data-id="${p.id}" aria-label="Relance le ${jour(p.relance)}">${ico('reveil', 15)}${jour(p.relance)}</button>` : ''}</div>`;
  };
  function peindrePistes(act, tard) {
    const compte = {}; act.forEach(p => { const t = typePiste(p); compte[t] = (compte[t] || 0) + 1; });
    if (vue.typePiste !== '*' && !compte[vue.typePiste]) vue.typePiste = '*';
    const vues = act.filter(p => vue.typePiste === '*' || typePiste(p) === vue.typePiste).sort((a, b) => (a.relance || '9') < (b.relance || '9') ? -1 : (a.relance || '9') > (b.relance || '9') ? 1 : nomPiste(a).localeCompare(nomPiste(b), 'fr', { sensitivity: 'base' }));
    const nb = e => E.pistes.filter(p => p.etape === e).length, gauche = $('.tableau') ? $('.tableau').scrollLeft : 0, puceG = $('.puces') ? $('.puces').scrollLeft : 0;
    $('#p-pistes').innerHTML = `
      ${tard.length ? `<button class="alerte" type="button" data-a="retards">${ico('reveil', 24)}<span><b>${tard.length} en retard</b><em>${esc(tard.map(nomPiste).join(', '))}</em></span>${ico('droite', 18)}</button>` : ''}
      <div class="puces">${[['*', act.length], ...Object.entries(compte).sort((a, b) => b[1] - a[1])].map(([t, n]) => `<button class="puce" type="button" data-a="type-piste" data-id="${t}" aria-pressed="${vue.typePiste === t}">${t === '*' ? 'Toutes' : TYPES[t] || 'Non précisé'} <small>${n}</small></button>`).join('')}</div>
      <div class="tableau">
        ${COLS.map(e => { const ps = vues.filter(p => p.etape === e); return `<section class="col" data-etape="${e}"><h3><i></i>${ETAPES[e]}<span>${ps.length}</span></h3>${ps.map(ficheHtml).join('')}<button class="btn contour" type="button" data-a="nouvelle" data-id="${e}">${ico('plus', 16)}Une piste</button></section>`; }).join('')}
        <div class="depots">
          <section class="col" data-etape="confirmed"><h3>${ico('cal', 18)}Confirmé<span>${nb('confirmed') || ''}</span></h3><p>Dépose une piste ici : ça crée le concert</p><button class="voir" type="button" data-a="classees" data-id="confirmed">Voir ${ico('droite', 15)}</button></section>
          <section class="col" data-etape="refused"><h3>${ico('archive', 18)}Sans suite<span>${nb('refused') || ''}</span></h3><p>Dépose ici les refus</p><button class="voir" type="button" data-a="classees" data-id="refused">Voir ${ico('droite', 15)}</button></section>
        </div>
      </div>`;
    $('.tableau').scrollLeft = gauche; $('.puces').scrollLeft = puceG;
  }
  let glissee = '', attente = false;
  const pp = $('#p-pistes');
  pp.addEventListener('dragstart', e => { const f = e.target.closest('.fiche'); if (!f) return; glissee = f.dataset.piste; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', glissee); setTimeout(() => f.classList.add('bouge')); });
  pp.addEventListener('dragover', e => { const c = e.target.closest('.col'); if (!c || !glissee) return; e.preventDefault(); $$('.col.vise').forEach(x => x !== c && x.classList.remove('vise')); c.classList.add('vise'); });
  pp.addEventListener('drop', e => { const c = e.target.closest('.col'); if (!c || !glissee) return; e.preventDefault(); const p = piste(glissee); glissee = ''; $$('.vise').forEach(x => x.classList.remove('vise')); changerEtape(p, c.dataset.etape); });
  pp.addEventListener('dragend', () => { glissee = ''; if (attente) { attente = false; indexer(); peindre(); } $$('.vise, .bouge').forEach(x => x.classList.remove('vise', 'bouge')); });

  /* ---------- Feuilles (panneaux) ---------- */
  const pile = [];
  function ouvrir(def) {
    fermerMenu();
    const voile = document.createElement('div'), el = document.createElement('section');
    voile.className = 'voile'; voile.dataset.a = 'fermer'; el.className = 'feuille' + (def.saisie ? ' saisie' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.tabIndex = -1;
    const f = { ...def, voile, el, avant: document.activeElement }; pile.push(f);
    $('#feuilles').append(voile, el); document.body.classList.add('fige'); remplir(f);
    const a = $('[autofocus]', el); (a || el).focus({ preventScroll: true });
    return f;
  }
  function remplir(f) {
    if (f.pret && f.fixe) return;
    const r = f.rendu(); if (!r) return void setTimeout(() => fermer(f));
    const y = f.pret ? $('.f-corps', f.el).scrollTop : 0, act = document.activeElement;
    const saisies = f.pret ? $$('input[name], textarea[name]', f.el).map(i => [i.name, i.value, i === act ? [i.selectionStart, i.selectionEnd] : null]) : [];
    f.el.setAttribute('aria-label', r.titre || r.label || '');
    f.el.innerHTML = `<div class="f-tete"><div>${r.sur ? `<p class="sur">${esc(r.sur)}</p>` : ''}${r.titre ? `<h2>${esc(r.titre)}</h2>` : ''}</div><div>${r.outils || ''}<button class="rond" type="button" data-a="fermer" aria-label="Fermer">${ico('x', 18)}</button></div></div><div class="f-corps">${r.corps}</div>${r.pied ? `<div class="f-pied">${r.pied}</div>` : ''}`;
    for (const [n, val, sel] of saisies) { const i = $(`[name="${n}"]`, f.el); if (i) { i.value = val; if (sel) { i.focus({ preventScroll: true }); try { i.setSelectionRange(...sel); } catch {} } } }
    if (f.pret) $('.f-corps', f.el).scrollTop = y;
    f.pret = true; if (f.apres) f.apres(f.el);
  }
  function fermer(f = pile[pile.length - 1]) {
    const i = pile.indexOf(f); if (i < 0) return;
    pile.splice(i).reverse().forEach(x => { x.voile.remove(); x.el.remove(); if (x.quitte) x.quitte(); });
    if (!pile.length) document.body.classList.remove('fige');
    if (f.avant && document.contains(f.avant)) f.avant.focus({ preventScroll: true });
  }
  const haute = () => pile[pile.length - 1];

  function menu(btn, items) {
    fermerMenu();
    const m = document.createElement('div'); m.className = 'menu'; m.setAttribute('role', 'menu');
    items.forEach(([i, t, s, f, cls]) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.className = cls || ''; b.innerHTML = `${ico(i, 18)}<span>${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}</span>`; b.onclick = e => { e.stopPropagation(); fermerMenu(); f(); }; m.append(b); });
    document.body.append(m);
    const r = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = Math.max(12, Math.min(r.left, innerWidth - w - 12)) + 'px'; m.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(12, r.top - h - 6) : r.bottom + 6) + 'px';
    m._btn = btn; $('button', m).focus();
  }
  const fermerMenu = () => { const m = $('.menu'); if (!m) return false; m.remove(); if (m._btn && document.contains(m._btn)) m._btn.focus({ preventScroll: true }); return true; };

  let tT;
  function toast(t, a, f) {
    clearTimeout(tT); $('#toasts').innerHTML = `<div class="toast"><span>${esc(t)}</span>${a ? `<button type="button">${esc(a)}</button>` : ''}</div>`;
    if (a) $('#toasts button').onclick = () => { $('#toasts').innerHTML = ''; f(); };
    tT = setTimeout(() => { $('#toasts').innerHTML = ''; }, a ? 7000 : 3500);
  }

  /* ---------- Contenu des feuilles ---------- */
  const dansVue = () => [...idx.values()].filter(l => l.lat != null && l.lat >= ZONE[0] && l.lat <= ZONE[2] && l.lon >= ZONE[1] && l.lon <= ZONE[3]);
  const coche = (a, id, on, ic, t, s) => `<button class="rg" type="button" role="checkbox" aria-checked="${on}" data-a="${a}" data-id="${id}">${ic ? `<span class="vig">${ico(ic)}</span>` : '<span hidden></span>'}<span><b>${esc(t)}</b>${s ? `<em>${esc(s)}</em>` : ''}</span><span class="coche">${on ? ico('ok', 16) : ''}</span></button>`;
  const fType = () => ({ rendu: () => {
    const ls = dansVue().filter(l => passe(l, 'type')), n = {}; ls.forEach(l => { const t = l.type || 'autre'; n[t] = (n[t] || 0) + 1; });
    return { sur: 'Où jouer', titre: 'Type de lieu', corps: coche('t-coeur', '', F.coeur, '', 'À démarcher en direct', `${lieuxN(ls.filter(coeur).length)} sans passer par un programmateur`) + '<p class="sur sec">Les types</p>' + Object.keys(TYPES).filter(t => n[t] || F.types.has(t)).map(t => coche('t-type', t, F.types.has(t), t, TYPES[t], lieuxN(n[t] || 0))).join(''), pied: '<button class="btn or large" type="button" data-a="fermer">Valider</button>' };
  } });
  const fStyle = () => ({ rendu: () => ({ sur: 'Où jouer', titre: 'Style', corps: coche('t-style', 'nd', F.styles.has('nd'), '', 'Non défini', 'Les lieux dont on ne connaît pas encore le style') + Object.keys(STYLES).map(s => coche('t-style', s, F.styles.has(s), '', STYLES[s][0], G.styles.includes(s) ? 'Ton groupe' : '')).join(''), pied: '<button class="btn or large" type="button" data-a="fermer">Valider</button>' }) });
  const fGroupe = ids => ({ rendu: () => ({ sur: 'À la même adresse', titre: lieuxN(ids.length), corps: ids.map(i => rangLieu(idx.get(i))).join('') }) });
  const fHors = () => ({ rendu: () => ({ sur: 'Ton carnet', titre: 'Hors de la carte', corps: '<p class="doux" style="margin-bottom:10px">Ces lieux n\'ont pas encore d\'adresse connue.</p>' + [...idx.values()].filter(l => l.lat == null).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map(l => rangLieu(l)).join('') }) });

  const extrait = c => { const t = `${c.nom} ${c.tel || ''} ${c.mail || ''}`; return { mail: (t.replace(/@(\S+-)\s+/g, '@$1').match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/) || [])[0] || '', tel: (t.match(/(?:\(?\+33\)?|0)\s?[1-9](?:[\s.]?\d{2}){4}/) || [])[0] || '' }; };
  const coords = (l, p) => {
    const cs = l && l.id ? E.contacts.filter(c => c.lieux.includes(l.id)).map(extrait) : [];
    return { tel: (l && l.tel) || (p && p.tel) || (cs.find(c => c.tel) || {}).tel || '', mail: (l && l.mail) || (p && p.mail) || (cs.find(c => c.mail) || {}).mail || '', fb: (l && l.fb) || '', ig: (l && l.ig) || '', site: (l && l.site) || (p && p.lien) || '' };
  };
  const telHref = t => 'tel:' + t.replace('(+33)', '+33').replace(/[^\d+]/g, '');
  const messenger = fb => { const m = fb.match(/facebook\.com\/(?!profile\.php|people|groups|pages)([\w.-]+)/i); return m ? `https://m.me/${m[1]}` : url(fb); };

  /* Fiche d'un lieu (id) ou d'une piste sans lieu (pid). */
  const fFiche = (id, pid) => ({ id, pid, quitte: () => { if (vue.sel) { vue.sel = ''; dessiner(); } }, rendu: () => {
    const p = id ? pisteDe(id) || E.pistes.find(x => x.lieu === id) : piste(pid); if (!id && !p) return null;
    if (!id && p.lieu) id = p.lieu;
    const l = id ? idx.get(id) : { id: '', nom: p.nom, ville: p.ville, type: p.type }; if (!l) return null;
    const x = (id && E.perso[id]) || {}, c = coords(l, p), cs = id ? E.contacts.filter(k => k.lieux.includes(id)) : [], conc = id ? E.concerts.filter(k => k.lieu === id && k.statut !== 'annule').sort((a, b) => b.date.localeCompare(a.date)) : [];
    const d = p && dernierEch(p), concertP = p && p.etape === 'confirmed' && E.concerts.find(k => k.id === p.concert);
    const bloc = p ? `<div class="bloc"><div class="ligne-h"><p class="sur">Ta piste</p><button class="voir petit" type="button" data-a="echanges" data-id="${p.id}">${p.histo.length ? pl(p.histo.length, 'échange') : 'Échanges'} ${ico('droite', 15)}</button></div>
        <div class="actions"><button class="puce on" type="button" data-a="etape" data-id="${p.id}" aria-haspopup="menu">${ETAPES[p.etape]}${ico('bas', 16)}</button>
        ${active(p) ? `<button class="rel ${enRetard(p) ? 'tard' : ''}" type="button" data-a="relance" data-id="${p.id}">${ico('reveil', 15)}${p.relance ? `Relance le ${jour(p.relance)}` : 'Une relance'}</button>` : ''}</div>
        ${concertP ? `<p>Concert le ${jour(concertP.date)}${concertP.heure ? ` à ${esc(concertP.heure)}` : ''}</p>` : ''}${p.quoi ? `<p>${esc(p.quoi)}</p>` : ''}${d ? `<p class="petit doux">${esc(d.quoi)} le ${jour(d.ts)}${d.par ? ` · ${esc(d.par)}` : ''}</p>` : ''}
        ${p.notes ? `<p class="petit" style="margin-top:6px">${esc(p.notes)}</p>` : ''}</div>
        ${active(p) ? `<button class="btn or large" type="button" data-a="contacter" data-id="${p.id}">${ico('envoi')}${p.etape === 'todo' ? 'Contacter' : 'Relancer'}</button>` : ''}`
      : `<button class="btn or large" type="button" data-a="ajouter" data-id="${esc(id)}">${ico('plus')}Ajouter à mes pistes</button>`;
    const adr = l.adr && !l.approx ? l.adr : [l.adr || l.cp, l.adr ? '' : l.ville].filter(Boolean).join(' ');
    const reseaux = [['fb', 'Facebook', c.fb], ['ig', 'Instagram', c.ig], ['web', 'Site', c.site]].filter(r => r[2] && url(r[2]));
    const sug = !id && chercher(l.nom, 5).find(k => !pisteDe(k.id));
    const aContact = c.tel || c.mail || l.qui || reseaux.length;
    return { label: l.nom, outils: id ? `<button class="rond" type="button" data-a="plus-lieu" data-id="${esc(id)}" aria-label="Plus d'actions" aria-haspopup="menu">${ico('points', 20)}</button>` : '', corps: `
      <div class="f-lieu">${id ? vig(l, 26) : `<span class="vig">${ico(l.type || 'autre', 26)}</span>`}<div><h2>${esc(l.nom || 'Piste sans nom')}</h2><p class="doux">${esc([TYPES[l.type] || 'Lieu', l.ville, kmTxt(l)].filter(Boolean).join(' · '))}</p></div></div>
      ${bloc}
      <p class="sur sec">Joindre le lieu</p>
      ${c.tel ? `<a class="rg" href="${esc(telHref(c.tel))}"><span class="vig">${ico('tel')}</span><span><b>${esc(c.tel)}</b></span><span class="fin">Appeler</span></a>` : ''}
      ${c.mail ? `<a class="rg" href="mailto:${esc(c.mail)}"><span class="vig">${ico('mail')}</span><span><b>${esc(c.mail)}</b></span><span class="fin">Écrire</span></a>` : ''}
      ${l.qui ? `<div class="rg"><span class="vig">${ico('qui')}</span><span><b>${esc(l.qui.n)}</b><em>${esc(l.qui.r)}</em></span></div>` : ''}
      ${reseaux.length ? `<div class="actions">${reseaux.map(r => `<a class="puce" href="${esc(url(r[2]))}" target="_blank" rel="noopener noreferrer">${ico(r[0], 18)}${r[1]}</a>`).join('')}</div>` : ''}
      ${aContact ? '' : `<p class="doux">Pas encore de contact pour ce lieu.</p><div class="actions"><a class="puce" target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?q=${encodeURIComponent(`${l.nom} ${l.ville} concert contact`)}">${ico('cherche', 17)}Chercher sur le web</a></div>`}
      ${id ? `<p class="sur sec">En bref</p><div class="bref">
        <button type="button" data-a="jauge" data-id="${esc(id)}"><em>Jauge</em><b>${JAUGES[x.jauge || l.jauge] || 'Tu la connais ?'}</b></button>
        <div><em>Pour y jouer</em><b>${ACCES[l.acces] || 'Pas encore renseigné'}</b></div>
        <div><em>Styles joués</em><b>${(l.styles || []).map(s => (STYLES[s] || [s])[0]).map(esc).join(', ') || 'Pas encore renseigné'}</b></div>
        <div><em>Concerts</em><b>${l.dernier ? jour(l.dernier) : l.signale ? jour(l.signale) : 'Aucun connu'}</b>${l.dernier || l.signale ? `<em>${(l.dernier || l.signale) > auj() ? 'annoncé' : 'dernier connu'}</em>` : ''}</div></div>
      ${adr || l.lat != null ? `<a class="rg" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(l.lat != null && !l.approx ? `${l.lat},${l.lon}` : [l.nom, l.adr, l.ville].filter(Boolean).join(', '))}"><span class="vig">${ico('autre')}</span><span><b>${esc(adr || l.ville)}</b>${l.approx ? '<em>Position approximative sur la carte</em>' : ''}</span><span class="fin">Itinéraire</span></a>` : ''}
      <p class="sur sec">Ton groupe</p>
      <button class="rg" type="button" role="switch" aria-checked="${joue(l)}" data-a="joue" data-id="${esc(id)}"><span hidden></span><span><b>Déjà joué là-bas</b>${conc.length ? `<em>${esc(conc.map(k => jour(k.date)).join(', '))}</em>` : ''}</span><span class="inter"></span></button>
      <button class="rg" type="button" data-a="avis" data-id="${esc(id)}"><span class="vig">${ico('ok')}</span><span><b>Ton avis</b>${x.avis ? `<em>${esc(Object.entries(x.avis).map(([k, v]) => `${AVIS[k][0].replace(' ?', '')} : ${AVIS[k][1][v]}`).join(' · '))}</em>` : ''}</span><span class="fin">${x.avis ? 'Modifier' : 'Ajouter'}</span></button>
      <button class="rg" type="button" data-a="note" data-id="${esc(id)}"><span class="vig">${ico('note')}</span><span><b>Note</b>${x.note ? `<em style="white-space:pre-wrap">${esc(x.note)}</em>` : ''}</span><span class="fin">${x.note ? 'Modifier' : 'Ajouter'}</span></button>
      ${cs.map(k => { const y = extrait(k); return `<div class="rg"><span class="vig">${ico('qui')}</span><span><b>${esc(k.nom)}</b>${k.mail || k.tel ? `<em>${esc([k.tel, k.mail].filter(Boolean).join(' · '))}</em>` : ''}</span>${y.tel ? `<a class="rond" href="${esc(telHref(y.tel))}" aria-label="Appeler">${ico('tel', 18)}</a>` : ''}${y.mail ? `<a class="rond" href="mailto:${esc(y.mail)}" aria-label="Écrire">${ico('mail', 18)}</a>` : ''}</div>`; }).join('')}
      <button class="rg" type="button" data-a="contact" data-id="${esc(id)}"><span class="vig">${ico('plus')}</span><span><b>Contact du carnet</b></span><span class="fin">Ajouter</span></button>
      ${(x.liens || []).map(u => `<a class="rg" href="${esc(url(u))}" target="_blank" rel="noopener noreferrer"><span class="vig">${ico('lien')}</span><span><b>${esc(u.replace(/^https?:\/\/(www\.)?/, ''))}</b></span></a>`).join('')}
      <button class="rg" type="button" data-a="lien" data-id="${esc(id)}"><span class="vig">${ico('lien')}</span><span><b>Liens</b></span><span class="fin">Ajouter</span></button>`
      : `<div class="bloc" style="margin-top:22px">${sug ? `<p class="sur">C'est ce lieu ?</p>${rangLieu(sug, 'np-lieu').replace('data-a="np-lieu"', `data-a="relier-a" data-p="${p.id}"`)}` : '<p>Pas encore relié à un lieu</p>'}<div class="actions" style="margin-bottom:0"><button class="btn contour" type="button" data-a="relier" data-id="${p.id}">${sug ? 'Un autre lieu' : 'Relier à un lieu'}</button></div></div>`}` };
  } });

  const fEchanges = pid => ({ rendu: () => {
    const p = piste(pid); if (!p) return null;
    return { sur: `Ta piste · ${nomPiste(p)}`, titre: 'Les échanges', corps: `
      ${[...p.histo].sort((a, b) => b.ts - a.ts).map(h => `<div class="rg"><span class="vig">${ico((CANAUX[h.canal] || [0, 'bulle'])[1])}</span><span><b>${esc(h.quoi)}</b><em>${jour(h.ts)}${h.par ? ` · ${esc(h.par)}` : ''}</em></span><button class="rond" type="button" data-a="ech-retire" data-id="${h.id}" data-p="${p.id}" aria-label="Retirer cet échange">${ico('x', 15)}</button></div>`).join('') || `<p class="doux">Pas encore d'échange.</p>`}
      <form data-f="echange" data-id="${p.id}" style="margin:14px 0"><input class="entree" name="t" autocomplete="off" placeholder="Un échange (appel, mail…)" aria-label="Un échange"></form>
      <p class="petit doux">${p.src === 'carte' ? 'Ajoutée depuis Où jouer' : 'Ajoutée à la main'} · ${jour(p.creee)}${p.par ? ` · ${esc(p.par)}` : ''}</p>
      <button class="rg danger" type="button" data-a="retirer" data-id="${p.id}" style="margin-top:14px">${ico('corbeille')}<span><b>Retirer de mes pistes</b></span></button>` };
  } });

  const fRelance = pid => ({ fixe: true, saisie: true, rendu: () => {
    const p = piste(pid);
    return { sur: nomPiste(p), titre: 'La relance', corps: `<form data-f="relance" data-id="${p.id}" id="f-relance"><label class="ch">Relancer le<input type="date" name="d" required value="${p.relance || dans(7)}"></label>
      <div class="choix">${[['Demain', 1], ['Dans 3 jours', 3], ['Dans une semaine', 7], ['Dans un mois', 30]].map(([t, n]) => `<button class="puce" type="button" data-a="vite" data-id="${dans(n)}">${t}</button>`).join('')}</div>
      <label class="ch">Quoi faire ? (facultatif)<input name="q" autocomplete="off" placeholder="Rappeler, envoyer la vidéo" value="${esc(p.quoi)}"></label></form>
      ${p.relance ? `<button class="btn contour" type="button" data-a="sans-relance" data-id="${p.id}">Pas de relance</button>` : ''}`, pied: '<button class="btn or large" type="submit" form="f-relance">Enregistrer</button>' };
  } });

  const fContacter = pid => ({ rendu: () => {
    const p = piste(pid); if (!p) return null;
    const l = idx.get(p.lieu), c = coords(l, p), li = (canal, t, s, href) => `<${href ? `a href="${esc(href)}" ${/^http/.test(href) ? 'target="_blank" rel="noopener noreferrer"' : ''}` : 'button type="button"'} class="rg" data-a="canal" data-id="${canal}" data-p="${p.id}"><span class="vig">${ico(CANAUX[canal][1])}</span><span><b>${t}</b>${s ? `<em>${esc(s)}</em>` : ''}</span>${ico('droite', 16)}</${href ? 'a' : 'button'}>`;
    return { sur: nomPiste(p), titre: p.etape === 'todo' ? 'Contacter' : 'Relancer', corps: `
      ${c.fb && messenger(c.fb) ? li('fb', 'Écrire sur Messenger', 'Page du lieu', messenger(c.fb)) : ''}${c.ig && url(c.ig) ? li('ig', 'Écrire sur Instagram', c.ig.replace(/^https?:\/\/(www\.)?instagram\.com\//, '@').replace(/\/$/, ''), url(c.ig)) : ''}
      ${li('email', 'Écrire un mail', c.mail ? `${c.mail} · avec un modèle` : 'Avec un modèle, adresse à compléter')}${c.tel ? li('phone', 'Appeler', c.tel, telHref(c.tel)) : ''}${li('place', 'Passer sur place', l ? [l.adr, l.ville].filter(Boolean).join(', ') : p.ville)}
      <p class="petit doux" style="margin-top:14px">L'échange est noté, la piste avance d'une étape et une relance est posée à 7 jours.</p>` };
  } });

  const fMail = pid => ({ fixe: true, saisie: true, rendu: () => {
    const p = piste(pid), c = coords(idx.get(p.lieu), p), rel = p.etape !== 'todo';
    const plus = `${G.pitch ? `${G.pitch} ` : ''}${G.site ? `Pour nous écouter : ${G.site}` : ''}`.trim(), suite = plus ? `\n\n${plus}` : '';
    const corps = rel ? `Bonjour,\n\nJe me permets de revenir vers vous : on est ${G.nom}, ${G.quoi}, et on aimerait toujours jouer chez vous.${suite}\n\nAvez-vous des dates ouvertes dans les prochains mois ?\n\nMerci,\n${G.nom}`
      : `Bonjour,\n\nOn est ${G.nom}, ${G.quoi}. On cherche des dates et on aimerait jouer chez vous.${suite}\n\nVous programmez des groupes en ce moment ?\n\nMerci,\n${G.nom}`;
    return { sur: nomPiste(p), titre: 'Le mail', corps: `<form id="f-mail" data-f="mail" data-id="${p.id}"><label class="ch">À<input name="a" type="email" required value="${esc(c.mail)}" placeholder="contact@lieu.fr"></label><label class="ch">Objet<input name="o" value="${esc(`${G.nom}, pour vos soirées concert`)}"></label><label class="ch">Message<textarea class="long" name="m">${esc(corps)}</textarea></label></form>`,
      pied: `<div class="actions" style="margin:0"><button class="btn" type="button" data-a="copier-mail" data-id="${p.id}">Copier</button><button class="btn or" style="flex:1" type="submit" form="f-mail">Ouvrir dans Mail</button></div>` };
  } });

  const fConfirmer = pid => ({ fixe: true, saisie: true, rendu: () => ({ sur: nomPiste(piste(pid)), titre: 'Confirmer la date', corps: `<p class="doux" style="margin-bottom:16px">Le concert est créé et la piste passe en « Confirmé ».</p><form id="f-conf" data-f="confirmer" data-id="${pid}"><label class="ch">Date du concert<input type="date" name="d" required></label><p class="ag-deja petit" role="status"></p><label class="ch">Heure (facultatif)<input type="time" name="h"></label></form>`, pied: '<button class="btn or large" type="submit" form="f-conf">Créer le concert</button>' }), apres: el => C.surveiller(el) });

  const fClassees = e => ({ rendu: () => {
    const ps = E.pistes.filter(p => p.etape === e);
    return { sur: 'Mes pistes', titre: ETAPES[e], corps: ps.map(p => { const c = E.concerts.find(k => k.id === p.concert); return `<div class="bloc"><button type="button" data-a="piste" data-id="${p.id}"><b>${esc(nomPiste(p))}</b><br><span class="petit doux">${esc(villePiste(p))}${c ? ` · concert le ${jour(c.date)}${c.heure ? ` à ${esc(c.heure)}` : ''}` : e === 'confirmed' ? ' · concert supprimé' : ''}</span></button><div class="actions" style="margin-bottom:0">${c ? `<button class="btn contour" type="button" data-a="ics" data-id="${c.id}">${ico('cal', 16)}Ajouter à mon agenda</button>` : ''}<button class="btn contour" type="button" data-a="reactiver" data-id="${p.id}">${ico('retour', 16)}Réactiver</button></div></div>`; }).join('') || `<p class="doux">${e === 'confirmed' ? 'Pas encore de date confirmée depuis tes pistes.' : 'Aucune piste sans suite.'}</p>` };
  } });
  const fRetards = () => ({ rendu: () => { const ps = E.pistes.filter(enRetard).sort((a, b) => a.relance.localeCompare(b.relance)); return { sur: 'Mes pistes', titre: 'À relancer', corps: ps.map(p => `<div class="bloc"><button type="button" data-a="piste" data-id="${p.id}"><b>${esc(nomPiste(p))}</b><br><span class="petit danger">Relance prévue le ${jour(p.relance)}</span></button><div class="actions" style="margin-bottom:0"><button class="btn or" type="button" data-a="contacter" data-id="${p.id}">${ico('envoi', 18)}Relancer</button><button class="btn contour" type="button" data-a="relance" data-id="${p.id}">Reporter</button></div></div>`).join('') || '<p class="doux">Rien à relancer pour le moment.</p>' }; } });

  /* Nouvelle piste, ou choix d'un lieu pour relier une piste existante. */
  const fNouvelle = (etape, relie) => ({ fixe: true, saisie: true, etape, relie, rendu: () => ({ titre: relie ? 'Relier à un lieu' : 'Nouvelle piste', corps: `<input class="entree" id="np" type="search" autocomplete="off" autofocus placeholder="Le nom du lieu" aria-label="Le nom du lieu"><div id="np-r"></div>` }), apres: el => {
    const i = $('#np', el), r = $('#np-r', el);
    i.addEventListener('input', () => {
      const q = i.value.trim(); if (q.length < 2) return void (r.innerHTML = '');
      const ls = chercher(q, 25), miens = ls.filter(l => l.mien || etat(l) !== 'neuf'), autres = ls.filter(l => !miens.includes(l));
      r.innerHTML = (miens.length ? `<p class="sur sec">Dans mes lieux</p>${miens.map(l => rangLieu(l, 'np-lieu')).join('')}` : '') + (autres.length ? `<p class="sur sec">Sur la carte</p>${autres.map(l => rangLieu(l, 'np-lieu')).join('')}` : '')
        + `<p class="sur sec">Autre</p><button class="rg" type="button" data-a="np-creer"><span class="vig">${ico('plus')}</span><span><b>Créer « ${esc(q)} », un nouveau lieu</b></span></button>${relie ? '' : `<button class="rg" type="button" data-a="np-sans"><span class="vig">${ico('note')}</span><span><b>Une piste sans lieu</b><em>À relier plus tard</em></span></button>`}`;
    });
  } });
  const fCreer = (nom, etape, relie) => ({ fixe: true, saisie: true, type: '', etape, relie, rendu: () => ({ sur: 'Nouvelle piste', titre: 'Un nouveau lieu', corps: `<form id="f-creer" data-f="creer"><label class="ch">Nom<input name="n" required autocomplete="off" value="${esc(nom)}"></label><p class="petit" style="color:var(--encre2)">Type de lieu</p><div class="choix">${Object.keys(TYPES).map(t => `<button class="puce" type="button" data-a="cr-type" data-id="${t}" aria-pressed="false">${TYPES[t]}</button>`).join('')}</div><label class="ch">Ville<input name="v" required autocomplete="off" list="villes" ></label><datalist id="villes">${[...villes.values()].map(v => `<option value="${esc(v.nom)}">`).join('')}</datalist><label class="ch">Adresse (facultatif)<input name="a" autocomplete="off"></label></form>`, pied: `<button class="btn or large" type="submit" form="f-creer">${relie ? 'Créer et relier' : 'Créer et ajouter à mes pistes'}</button>` }) });

  const fTexte = (id, t, champ, val, form, aide) => ({ fixe: true, saisie: true, rendu: () => ({ sur: idx.get(id).nom, titre: t, corps: `<form id="f-t" data-f="${form}" data-id="${esc(id)}">${champ(val)}</form>${aide || ''}`, pied: '<button class="btn or large" type="submit" form="f-t">Enregistrer</button>' }) });
  const fJauge = id => ({ rendu: () => ({ sur: idx.get(id).nom, titre: 'Jauge', corps: Object.entries(JAUGES).map(([k, t]) => `<button class="rg" type="button" role="radio" aria-checked="${(perso(id).jauge || idx.get(id).jauge) === k}" data-a="t-jauge" data-id="${k}" data-p="${esc(id)}"><span hidden></span><span><b>${t}</b></span><span class="coche">${(perso(id).jauge || idx.get(id).jauge) === k ? ico('ok', 16) : ''}</span></button>`).join('') }) });
  const fAvis = id => ({ rendu: () => ({ sur: idx.get(id).nom, titre: 'Ton avis', corps: Object.entries(AVIS).map(([k, [t, o]]) => `<p>${t}</p><div class="choix">${Object.entries(o).map(([v, n]) => `<button class="puce" type="button" data-a="t-avis" data-id="${k}:${v}" data-p="${esc(id)}" aria-pressed="${(perso(id).avis || {})[k] === v}">${n}</button>`).join('')}</div>`).join(''), pied: '<button class="btn or large" type="button" data-a="fermer">Valider</button>' }) });

  /* ---------- Actions ---------- */
  const bascule = (s, v) => { s.has(v) ? s.delete(v) : s.add(v); };
  const telecharger = (nom, contenu, type) => { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([contenu], { type })); a.href = u; a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); };
  const ouvrirLieu = id => { const l = idx.get(id); if (!l) return; vue.sel = id; ouvrir(fFiche(id)); dessiner(); };
  const onglet = o => { vue.partie = 'dates'; vue.onglet = o; try { history.replaceState(null, '', o === 'pistes' ? '#pistes' : '#'); } catch {} peindre(); if (o === 'carte') { monterCarte(); if (carte) carte.resize(); } };
  const A = {
    onglet: b => onglet(b.dataset.id), compris: () => { E.aide = false; if (partage) partage.fermerAide(); maj(); }, fermer: () => fermer(), zoom: b => carte && carte.zoomTo(Math.round(carte.getZoom()) + +b.dataset.id, { duration: 300 }),
    'q-ouvrir': () => { vue.q = ''; peindreFiltres(); $('#q').focus(); }, 'q-fermer': () => { vue.q = null; peindreFiltres(); dessiner(); $('[data-a=q-ouvrir]').focus(); },
    'f-type': () => ouvrir(fType()), 'f-style': () => ouvrir(fStyle()), 'f-actifs': () => { F.actifs = !F.actifs; peindre(); }, 'f-neufs': () => { F.neufs = !F.neufs; peindre(); },
    'f-raz': () => { F.types.clear(); F.styles.clear(); F.coeur = F.actifs = F.neufs = false; peindre(); },
    't-coeur': () => { F.coeur = !F.coeur; peindre(); }, 't-type': b => { bascule(F.types, b.dataset.id); peindre(); }, 't-style': b => { bascule(F.styles, b.dataset.id); peindre(); },
    plus: () => { const y = $('#liste').scrollTop; vue.max += 60; dessiner(); $('#liste').scrollTop = y; }, revenir: () => carte.flyTo({ ...DEPART, duration: 700 }), 'hors-carte': () => ouvrir(fHors()),
    ville: b => { const v = placeVille(b.dataset.id); vue.q = null; peindreFiltres(); if (carte) allerA(v.lat, v.lon, 11.5); else dessiner(); },
    lieu: b => { const l = idx.get(b.dataset.id); if (vue.q && l.lat != null && carte) carte.jumpTo({ center: [l.lon, l.lat], zoom: Math.max(13, carte.getZoom()) }); ouvrirLieu(b.dataset.id); },
    piste: b => { const p = piste(b.dataset.id); p.lieu ? ouvrirLieu(p.lieu) : ouvrir(fFiche('', p.id)); },
    ajouter: b => { const l = idx.get(b.dataset.id), undo = defaire(() => ajouterPiste(l)); toast('Ajouté à tes pistes, dans « À contacter »', 'Annuler', undo); },
    'type-piste': b => { vue.typePiste = b.dataset.id; peindre(); }, retards: () => ouvrir(fRetards()), classees: b => ouvrir(fClassees(b.dataset.id)),
    echanges: b => ouvrir(fEchanges(b.dataset.id)), relance: b => ouvrir(fRelance(b.dataset.id)), contacter: b => ouvrir(fContacter(b.dataset.id)),
    etape: b => { const p = piste(b.dataset.id); menu(b, Object.entries(ETAPES).map(([k, t]) => [k === p.etape ? 'ok' : k === 'confirmed' ? 'cal' : k === 'refused' ? 'archive' : 'droite', t, k === 'confirmed' ? 'Crée le concert' : '', () => changerEtape(p, k)])); },
    vite: b => { $('#f-relance [name=d]').value = b.dataset.id; }, 'sans-relance': b => { const p = piste(b.dataset.id); fermer(); const u = defaire(() => { p.relance = ''; p.quoi = ''; }); toast('Relance retirée', 'Annuler', u); },
    'ech-retire': b => { const p = piste(b.dataset.p), u = defaire(() => { p.histo = p.histo.filter(h => h.id !== b.dataset.id); }); toast('Échange retiré', 'Annuler', u); },
    retirer: b => { const p = piste(b.dataset.id), n = nomPiste(p); fermer(); if (!p.lieu) fermer(); const u = defaire(() => { E.pistes = E.pistes.filter(x => x !== p); }); toast(`${n} sort de tes pistes`, 'Annuler', u); },
    canal: b => { const p = piste(b.dataset.p), c = b.dataset.id; if (c === 'email') return ouvrir(fMail(p.id)); fermer(); const u = defaire(() => noterEchange(p, c)); toast(`Échange noté, relance le ${jour(p.relance)}`, 'Annuler', u); },
    'copier-mail': async b => { const f = $('#f-mail'), p = piste(b.dataset.id); try { await navigator.clipboard.writeText(`${f.o.value}\n\n${f.m.value}`); toast("Message copié. L'as-tu envoyé ?", "Noter l'envoi", () => { fermer(); fermer(); defaire(() => noterEchange(p, 'email')); }); } catch { toast("La copie n'a pas marché. Sélectionne le texte à la main."); } },
    reactiver: b => { const p = piste(b.dataset.id), u = defaire(() => { p.etape = p.histo.length ? 'discussing' : 'todo'; if (p.concert) { E.concerts = E.concerts.filter(c => c.id !== p.concert); delete p.concert; } }); toast(`${nomPiste(p)} passe en « ${ETAPES[p.etape]} »`, 'Annuler', u); },
    ics: b => {
      const c = E.concerts.find(x => x.id === b.dataset.id), d = c.date.replace(/-/g, ''), t = s => String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n'), l = idx.get(c.lieu);
      const fin = new Date(c.date + 'T12:00'); fin.setDate(fin.getDate() + 1);
      telecharger(`concert-${c.date}.ics`, ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Trouver des dates//FR', 'BEGIN:VEVENT', `UID:${c.id}@trouver-des-dates`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, ...(c.heure ? [`DTSTART:${d}T${c.heure.replace(':', '')}00`, 'DURATION:PT2H'] : [`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${iso(fin).replace(/-/g, '')}`]), `SUMMARY:${t(`${G.nom} · ${c.nom}`)}`, `LOCATION:${t([c.nom, l && l.adr, c.ville].filter(Boolean).join(', '))}`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n'), 'text/calendar');
    },
    joue: b => { const x = perso(b.dataset.id); x.joue = !joue(idx.get(b.dataset.id)); maj(); }, jauge: b => ouvrir(fJauge(b.dataset.id)), avis: b => ouvrir(fAvis(b.dataset.id)),
    't-jauge': b => { perso(b.dataset.p).jauge = b.dataset.id; fermer(); maj(); }, 't-avis': b => { const [k, v] = b.dataset.id.split(':'), x = perso(b.dataset.p), a = x.avis || (x.avis = {}); if (a[k] === v) delete a[k]; else a[k] = v; if (!Object.keys(a).length) delete x.avis; maj(); },
    note: b => ouvrir(fTexte(b.dataset.id, 'Note', v => `<textarea class="entree" name="t" rows="7" autofocus aria-label="Note">${esc(v)}</textarea>`, perso(b.dataset.id).note || '', 'note')),
    lien: b => ouvrir(fTexte(b.dataset.id, 'Un lien', () => '<label class="ch">Adresse du lien<input name="t" inputmode="url" autocomplete="off" required autofocus placeholder="https://"></label>', '', 'lien')),
    contact: b => ouvrir(fTexte(b.dataset.id, 'Un contact', () => '<label class="ch">Nom<input name="n" required autocomplete="off" autofocus></label><label class="ch">Téléphone<input name="tel" type="tel" autocomplete="off"></label><label class="ch">Mail<input name="mail" type="email" autocomplete="off"></label>', '', 'contact')),
    'plus-lieu': b => { const id = b.dataset.id, l = idx.get(id), p = pisteDe(id); menu(b, [...(l.lat != null ? [['cible', 'Voir sur la carte', '', () => { while (pile.length) fermer(); onglet('carte'); allerA(l.lat, l.lon, 14); }]] : []), ['cherche', 'Chercher sur le web', '', () => open(`https://www.google.com/search?q=${encodeURIComponent(l.nom + ' ' + l.ville)}`, '_blank', 'noopener')], ...(p ? [['corbeille', 'Retirer de mes pistes', '', () => { const u = defaire(() => { E.pistes = E.pistes.filter(x => x !== p); }); toast(`${l.nom} sort de tes pistes`, 'Annuler', u); }, 'danger']] : [])]); },
    nouvelle: b => ouvrir(fNouvelle(b.dataset.id || 'todo')), relier: b => ouvrir(fNouvelle('', b.dataset.id)),
    'relier-a': b => relier(b.dataset.p, idx.get(b.dataset.id)),
    'np-lieu': b => {
      const f = haute(), l = idx.get(b.dataset.id), deja = pisteDe(l.id);
      if (deja) { if (f.relie) return toast('Ce lieu a déjà une piste.'); fermer(f); return ouvrirLieu(l.id); }
      fermer(f); if (f.relie) return relier(f.relie, l);
      const u = defaire(() => { ajouterPiste({ ...l, src: 'main' }, f.etape); }); toast(`${l.nom} est dans tes pistes, « ${ETAPES[f.etape]} »`, 'Annuler', u);
    },
    'np-creer': () => { const f = haute(), n = $('#np', f.el).value.trim(); fermer(f); ouvrir(fCreer(n, f.etape, f.relie)); },
    'np-sans': () => { const f = haute(), n = $('#np', f.el).value.trim(); fermer(f); const u = defaire(() => { ajouterPiste({ nom: n, src: 'main' }, f.etape); }); toast(`${n} est dans tes pistes, « ${ETAPES[f.etape]} »`, 'Annuler', u); },
    'cr-type': b => { const f = haute(); f.type = f.type === b.dataset.id ? '' : b.dataset.id; $$('[data-a=cr-type]', f.el).forEach(x => x.setAttribute('aria-pressed', x.dataset.id === f.type)); },
    'menu-donnees': b => {
      const exporter = () => telecharger(`trouver-des-dates-${auj()}.json`, JSON.stringify(E, null, 1), 'application/json');
      menu(b, partage ? partage.menu(exporter) : [
        ['export', 'Exporter mes données', 'Pistes, calendrier, répertoire, setlists', exporter],
        ['import', 'Importer une sauvegarde', '', () => $('#fichier').click()],
        ['retour', 'Revenir aux données de départ', `Récupérées le ${jour(D.le)}`, () => { const avant = E; E = graine(); maj(); toast('Données de départ rétablies', 'Annuler', () => { E = avant; maj(); }); }]]);
    }
  };
  const relier = (pid, l) => { while (pile.length) fermer(); const p = piste(pid), u = defaire(() => { p.lieu = l.id; }); toast(`Piste reliée à ${l.nom}`, 'Annuler', u); };
  const FORM = {
    echange: (f, id) => { const t = f.t.value.trim(); if (!t) return; const m = plat(t), canal = /mail/.test(m) ? 'email' : /appel|tel/.test(m) ? 'phone' : /insta/.test(m) ? 'ig' : /messenger|facebook/.test(m) ? 'fb' : ''; piste(id).histo.push({ id: uid('h'), canal, quoi: t, ts: Date.now(), ...signe }); f.t.value = ''; maj(); const c = $('[data-f=echange] input'); if (c) c.focus(); },
    relance: (f, id) => { const p = piste(id), d = f.d.value, q = f.q.value.trim(); fermer(); const u = defaire(() => { p.relance = d; p.quoi = q; }); toast(`Relance notée pour ${nomPiste(p)}`, 'Annuler', u); },
    mail: (f, id) => { const p = piste(id); location.href = `mailto:${encodeURIComponent(f.a.value.trim()).replace('%40', '@')}?subject=${encodeURIComponent(f.o.value)}&body=${encodeURIComponent(f.m.value.replace(/\n/g, '\r\n'))}`; fermer(); fermer(); const u = defaire(() => noterEchange(p, 'email')); toast(`Mail noté, relance le ${jour(p.relance)}`, 'Annuler', u); },
    confirmer: (f, id) => { const p = piste(id), d = f.d.value, h = f.h.value; fermer(); const u = defaire(() => { const c = { id: uid('co'), date: d, heure: h, nom: nomPiste(p), ville: villePiste(p), lieu: p.lieu }; E.concerts.push(c); p.concert = c.id; p.etape = 'confirmed'; p.relance = ''; }); toast(`Date confirmée : ${nomPiste(p)}, le ${jour(d)}`, 'Annuler', u); },
    creer: f => {
      const s = haute(), v = f.v.value.trim(), pos = placeVille(v), l = { id: uid('l'), nom: f.n.value.trim(), type: s.type, ville: v, adr: f.a.value.trim(), mien: 1, ...(pos ? { ...pos, approx: 1 } : {}) }; if (!l.nom) return;
      const { relie, etape } = s; fermer(); if (relie) { E.ajoutes.push(l); indexer(); return relier(relie, l); }
      const u = defaire(() => { E.ajoutes.push(l); ajouterPiste({ ...l, src: 'main' }, etape); }); toast(`${l.nom} est dans tes pistes, « ${ETAPES[etape]} »`, 'Annuler', u);
    },
    note: (f, id) => { perso(id).note = f.t.value.trim(); fermer(); maj(); },
    lien: (f, id) => { const u = url(f.t.value.trim()); if (!u) return toast("Ce lien n'est pas valide."); const x = perso(id); (x.liens || (x.liens = [])).push(u); fermer(); maj(); },
    contact: (f, id) => { E.contacts.push({ id: uid('ct'), nom: f.n.value.trim(), tel: f.tel.value.trim(), mail: f.mail.value.trim(), lieux: [id] }); fermer(); maj(); }
  };

  document.addEventListener('click', e => { if (!e.target.closest('.menu')) { const m = $('.menu'); if (m) { const b = m._btn; fermerMenu(); if (b.contains(e.target)) return; } } const b = e.target.closest('[data-a]'); if (b && A[b.dataset.a]) A[b.dataset.a](b, e); });
  document.addEventListener('submit', e => { const f = e.target.closest('[data-f]'); if (!f) return; e.preventDefault(); if (['echange', 'relance', 'mail', 'confirmer'].includes(f.dataset.f) && !piste(f.dataset.id)) { fermer(); return toast("Cette piste vient d'être retirée."); } FORM[f.dataset.f](f.elements, f.dataset.id); });
  document.addEventListener('input', e => { if (e.target.id === 'q') { vue.q = e.target.value; dessiner(); } });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (fermerMenu()) return; if (pile.length) return fermer(); if (vue.partie !== 'dates') { if (vue.partie === 'repertoire') R.echap(); return; } if (vue.q !== null) A['q-fermer'](); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.ouvre')) { e.preventDefault(); return e.target.click(); }
    const m = $('.menu');
    if (m && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); const bs = $$('button', m), i = bs.indexOf(document.activeElement); bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus(); return; }
    if (e.target.role === 'tab' && /^Arrow(Left|Right)$/.test(e.key)) { const z = [...e.target.parentNode.children].filter(x => x !== e.target)[0], id = z.id; z.click(); $('#' + id).focus(); return; }
    if (e.key === 'Tab' && pile.length) { const z = m || haute().el, f = $$('a[href],button,input,textarea', z).filter(x => x.offsetParent); if (!f.length) return; const d = f[0], g = f[f.length - 1]; if (e.shiftKey && (document.activeElement === d || document.activeElement === z)) { e.preventDefault(); g.focus(); } else if (!e.shiftKey && document.activeElement === g) { e.preventDefault(); d.focus(); } }
  });
  $('#fichier').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const j = JSON.parse(await f.text()); if (!valide(j)) throw 0; const avant = E; E = Etat.completer(j, D); maj(); toast('Sauvegarde importée', 'Annuler', () => { E = avant; maj(); }); } catch { toast("Ce fichier n'est pas une sauvegarde de cet outil."); }
  });

  logo($('#blason')); $('#groupe-nom').textContent = G.nom; $('.barre .rond').innerHTML = ico('points', 20); $('#btn-nouvelle').innerHTML = `${ico('plus', 20)}<span>Nouvelle piste</span>`;
  R = window.Repertoire({ E: () => E, G, $, $$, esc, plat, uid, jour, auj, ouvrir, fermer, haute, menu, toast, defaire, peindre, coche, nom: partage ? partage.moi.nom : '' });
  C = window.Agenda({ $, $$, esc, ico, uid, plat, url, pl, iso, auj, jour, ouvrir, fermer, haute, menu, toast, defaire, telecharger, coche, etat: () => E, lieux: () => idx, coords, telHref, G, moi: partage ? partage.moi.nom : 'Moi', partage });
  Object.assign(A, R.A, C.A); Object.assign(FORM, R.FORM, C.FORM);
  const aller = () => {
    const h = location.hash;
    vue.partie = h === '#agenda' ? 'agenda' : h === '#repertoire' ? 'repertoire' : h === '#setlists' ? 'setlists' : h.startsWith('#setlist-') ? 'setlist' : 'dates';
    if (vue.partie === 'dates') vue.onglet = h === '#pistes' ? 'pistes' : 'carte';
    while (pile.length) fermer(); fermerMenu(); R.aller(h); peindre(); scrollTo(0, 0);
    if (vue.partie === 'dates' && vue.onglet === 'carte') { monterCarte(); if (carte) carte.resize(); }
  };
  addEventListener('hashchange', aller); aller();
  if (partage) partage.brancher({ A, FORM, ouvrir, fermer, menu, toast, peindre, esc, recevoir: () => { if (glissee || R.occupe()) { attente = true; return; } indexer(); peindre(); } });
};
