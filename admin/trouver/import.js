/* Importer des morceaux d'un coup dans le répertoire : une playlist ou un album Spotify, ou une liste de titres collée. */
window.ImportMorceaux = o => {
  'use strict';
  const { ico, Spotify: S } = window, { esc, plat, uid, $ } = o, E = () => o.E(), moi = o.nom || 'Moi';
  const mn = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, N = n => `${n} ${n > 1 ? 'morceaux' : 'morceau'}`;
  const client = () => (E().reglages.find(x => x.id === 'spotify') || {}).client || '';
  /* « Street Life - Remastered 2010 » et « Street Life (2010 Remaster) » : le même morceau, on garde le titre nu. */
  const nu = t => t.replace(/\s*[([][^)\]]*\bremaster(?:ed|isé)?\b[^)\]]*[)\]]/gi, '').replace(/\s+[-–]\s+[^-–]*\bremaster(?:ed|isé)?\b.*$/i, '').trim() || t;
  const cle = t => plat(nu(t).replace(/\s*[([].*?[)\]]/g, '').replace(/\s+[-–]\s+(?:live|radio|single|album|mono|stereo|feat|version|edit)\b.*$/i, '')).replace(/ /g, '') || t.trim().toLowerCase();

  let f = null; // panneau ouvert : { etape, texte, err, nom, total, l, essai, mes }
  const montrer = x => { const avant = f.etape; Object.assign(f, x); o.peindre(); if (f.etape !== avant) ($('[autofocus]', f.el) || f.el).focus({ preventScroll: true }); };
  const vivant = g => g === f && g.el && g.el.isConnected;
  function ouvrir(depart = {}) {
    const g = { etape: 'depart', texte: '', err: '', essai: false, ...depart }; f = g;
    g.el = o.ouvrir({ saisie: true, rendu: () => ETAPES[g.etape](g) }).el; mesPlaylists(g); return g;
  }
  const aide = '<p class="petit doux">Titres, artistes et durées fournis par Spotify.</p>', erreurs = g => g.err ? `<p class="err" role="alert">${esc(g.err)}</p>` : '';
  const formulaire = (nom, corps) => `<form id="f-i" data-f="${nom}">${corps}</form>`, envoi = t => `<button class="btn or large" type="submit" form="f-i">${t}</button>`;
  const ETAPES = {
    depart: g => ({ titre: 'Importer une playlist', corps: erreurs(g) + formulaire('i-lien', `<label class="ch">Lien Spotify d'une playlist ou d'un album<input name="i-lien" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" autofocus placeholder="https://open.spotify.com/playlist/…" value="${esc(g.texte)}"></label>`)
      + (g.mes && g.mes.length ? `<p class="sec">Tes playlists</p>${g.mes.map(p => `<button class="rg" type="button" data-a="i-playlist" data-id="${esc(p.id)}"><span class="vig">${ico('liste', 20)}</span><span><b>${esc(p.nom || 'Sans nom')}</b>${p.total != null ? `<em>${N(p.total)}</em>` : ''}</span></button>`).join('')}` : '')
      + `<p class="sec">Pas de lien ?</p><button class="rg" type="button" data-a="i-liste"><span class="vig">${ico('note', 20)}</span><span><b>Coller une liste de titres</b><em>Sans compte Spotify</em></span></button>`
      + (S.connecte(client()) ? `<p class="petit" style="margin-top:22px"><button class="voir petit" type="button" data-a="i-deconnecter">Déconnecter mon compte Spotify</button></p>` : ''), pied: envoi('Lire le lien') }),
    relier: g => ({ sur: 'Importer une playlist', titre: "Relier l'app à Spotify", corps: erreurs(g) + `<div class="intro"><p>Spotify demande une petite fiche d'app pour laisser un site lire une playlist. À faire une seule fois pour tout le groupe, avec un compte <b>Spotify Premium</b>.</p>
      <ol><li>Ouvre le <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener">tableau de bord Spotify</a>, puis « Create app ». Nom et description : <b>Cosmicats</b>.</li>
      <li>Dans « Redirect URIs », colle cette adresse, sans rien changer :<br><b class="adresse">${esc(S.ADRESSE)}</b> <button class="voir petit" type="button" data-a="i-copier">Copier</button></li>
      <li>Coche « Web API », puis enregistre.</li><li>Pour les autres membres : « User Management », ajoute leur nom et le mail de leur compte Spotify (5 au plus).</li><li>Copie le « Client ID » de l'app ici. Ne copie pas le « Client secret », il ne sert pas.</li></ol></div>`
      + formulaire('i-client', `<label class="ch" style="margin-top:18px">Client ID<input name="i-client" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="64" value="${esc(client())}"></label>`), pied: envoi('Enregistrer et me connecter') }),
    connexion: g => ({ sur: 'Importer une playlist', titre: 'Connecte-toi à Spotify', corps: erreurs(g) + `<p>Spotify va te demander de laisser ce site lire tes playlists. Rien n'est modifié sur ton compte, et tu reviens ici juste après.</p>${client() ? '<p class="petit" style="margin-top:22px"><button class="voir petit" type="button" data-a="i-relier">Changer le Client ID</button></p>' : ''}`, pied: `<button class="btn or large" type="button" data-a="i-connecter">Continuer avec Spotify</button>` }),
    lecture: () => ({ titre: 'Importer une playlist', corps: '<p class="doux" role="status">Lecture de la playlist…</p>' }),
    liste: g => ({ titre: 'Importer des morceaux', corps: erreurs(g) + formulaire('i-titres', `<label class="ch">Une ligne par morceau, avec l'artiste si tu veux : titre ; artiste<textarea name="i-titres" class="long" autofocus spellcheck="false" maxlength="30000" placeholder="Street Life ; The Crusaders&#10;Cool Cat ; Queen">${esc(g.texte)}</textarea></label>`) + '<p class="petit doux">L\'artiste et la durée se remplissent seuls quand ils manquent.</p>'
      + (client() ? '' : '<p class="petit" style="margin-top:22px"><button class="voir petit" type="button" data-a="i-depart">Lire un lien Spotify (demande un compte Premium)</button></p>'), pied: envoi('Continuer') }),
    choix: g => {
      const neufs = g.l.filter(x => !x.deja), deja = g.l.length - neufs.length, n = neufs.filter(x => x.on).length;
      return { sur: g.nom, titre: neufs.length ? `${N(neufs.length)} à ajouter` : 'Rien de nouveau', corps: `${g.total > g.l.length && g.total > 500 ? `<p class="petit">La playlist compte ${g.total} morceaux, on a pris les ${g.l.length} premiers.</p>` : ''}${deja ? `<p class="petit doux">${deja > 1 ? `${deja} morceaux sont déjà chez vous, ils ne seront pas ajoutés en double.` : "1 morceau est déjà chez vous, il ne sera pas ajouté en double."}</p>` : ''}
        ${neufs.length ? `<p class="petit" style="margin-top:14px">Où les ranger ?</p><div class="choix" role="group" aria-label="Où les ranger">${[[false, 'Au répertoire'], [true, "À l'essai, le groupe vote"]].map(([v, t]) => `<button class="puce" type="button" data-a="i-ranger" data-id="${v ? 1 : ''}" aria-pressed="${g.essai === v}">${t}</button>`).join('')}</div>
        <button class="voir petit" type="button" data-a="i-tout">${n === neufs.length ? 'Tout décocher' : 'Tout cocher'}</button>${g.cherche ? '<p class="petit doux" role="status">Recherche des artistes et des durées…</p>' : ''}${g.l.map((x, i) => x.deja ? '' : o.coche('i-coche', i, x.on, '', x.titre, [x.artiste, x.duree ? mn(x.duree) : '', x.trouve ? 'artiste à vérifier' : '', x.voisin ? `tu as déjà « ${x.voisin} »` : ''].filter(Boolean).join(' · '))).join('')}` : '<p>Tous ces morceaux sont déjà au répertoire ou à l\'essai.</p>'}${g.spotify ? `<div style="margin-top:20px">${aide}</div>` : ''}`,
        pied: neufs.length ? `<button class="btn or large" type="button" data-a="i-ajouter" ${n ? '' : 'disabled'}>${n ? `Ajouter ${N(n)}` : 'Coche au moins un morceau'}</button>` : '<button class="btn or large" type="button" data-a="fermer">Terminé</button>' };
    }
  };

  /* Déjà là : même titre et même artiste, ou même morceau Spotify. Même titre seulement : proposé, mais décoché. */
  function trier(nom, total, morceaux, spotify) {
    const vus = new Set(), l = [];
    for (const x of morceaux) {
      const t = nu(x.titre).slice(0, 200), k = cle(t), a = plat(x.artiste || ''), double = k + '|' + a; if (vus.has(double)) continue; vus.add(double);
      const memes = E().morceaux.filter(m => (x.spotify && m.spotify === x.spotify) || cle(m.titre) === k);
      const deja = memes.some(m => (x.spotify && m.spotify === x.spotify) || !a || !m.artiste || a.includes(plat(m.artiste)) || plat(m.artiste).includes(plat(x.artiste.split(',')[0])));
      l.push({ ...x, titre: t, artiste: (x.artiste || '').slice(0, 200), deja, on: !deja && !memes.length, voisin: !deja && memes[0] ? [memes[0].titre, memes[0].artiste].filter(Boolean).join(', ') : '' });
    }
    return { etape: 'choix', nom, total, l, spotify, err: '' };
  }
  /* Liste collée : l'artiste et la durée manquants viennent du catalogue. Au-delà de 20 titres, Apple refuse : on s'arrête là. */
  async function completer(g) {
    const l = g.l.filter(x => !x.deja).slice(0, 20); g.cherche = l.length; o.peindre();
    const un = async () => { for (let x; (x = l.shift()) && vivant(g) && g.etape === 'choix';) {
      try {
        const a = plat(x.artiste), r = (await window.Catalogue.chercher(`${nu(x.titre)} ${x.artiste}`)).find(y => cle(y.titre) === cle(x.titre) && (!a || plat(y.artiste).includes(a) || a.includes(plat(y.artiste))));
        if (r) { x.duree = r.duree; if (!a) { x.artiste = r.artiste; x.trouve = true; } }
      } catch { l.length = 0; }
      if (vivant(g)) o.peindre();
    } };
    await Promise.all([un(), un(), un()]); g.cherche = 0; if (vivant(g)) o.peindre();
  }
  const probleme = (g, e) => { if (!vivant(g)) return; if (e.quoi === 'client') montrer({ etape: 'relier', err: e.message }); else if (e.quoi === 'connexion') montrer({ etape: 'connexion', err: '' }); else montrer({ etape: 'depart', err: e.message }); };
  async function lireLien(texte) {
    const g = f, x = S.lien(texte); g.texte = texte;
    if (!x) return montrer({ err: /spotify\.link/i.test(texte) ? "Ce lien court ne suffit pas. Ouvre-le, puis copie l'adresse complète de la playlist." : /^https?:|^www\./i.test(texte.trim()) ? "Ce n'est pas un lien Spotify de playlist ou d'album. Pour un autre service, colle la liste des titres." : 'Colle le lien complet : dans Spotify, « Partager », puis « Copier le lien ».' });
    if (!client()) return montrer({ etape: 'relier', err: '' });
    if (!S.connecte(client())) return montrer({ etape: 'connexion', err: '' });
    montrer({ etape: 'lecture', err: '' });
    try { const r = await S.contenu(x); if (!vivant(g)) return; montrer(r.morceaux.length ? trier(r.nom, r.total, r.morceaux, true) : { etape: 'depart', err: 'Cette playlist est vide.' }); } catch (e) { probleme(g, e); }
  }
  async function mesPlaylists(g) { if (!client() || !S.connecte(client())) return; try { const mes = await S.playlists(); if (vivant(g)) { g.mes = mes; if (g.etape === 'depart') o.peindre(); } } catch { /* le lien reste possible */ } }

  const A = {
    'i-ouvrir': () => ouvrir({ essai: o.essai(), etape: client() ? 'depart' : 'liste' }), // sans app Spotify, on commence par ce qui marche sans compte
    'i-depart': () => montrer({ etape: 'depart', texte: '', err: '' }),
    'i-liste': () => montrer({ etape: 'liste', texte: '', err: '' }), 'i-relier': () => montrer({ etape: 'relier', err: '' }),
    'i-playlist': b => lireLien('https://open.spotify.com/playlist/' + b.dataset.id),
    'i-connecter': () => S.connecter(client(), { texte: f.texte, essai: f.essai }),
    'i-deconnecter': () => { S.deconnecter(); f.mes = null; o.peindre(); o.toast('Compte Spotify déconnecté sur cet appareil'); },
    'i-copier': async () => { try { await navigator.clipboard.writeText(S.ADRESSE); o.toast('Adresse copiée'); } catch { o.toast("La copie n'est pas passée. Sélectionne l'adresse à la main."); } },
    'i-ranger': b => montrer({ essai: !!b.dataset.id }), 'i-coche': b => { const x = f.l[b.dataset.id]; x.on = !x.on; o.peindre(); },
    'i-tout': () => { const n = f.l.filter(x => !x.deja), v = !n.every(x => x.on); n.forEach(x => { x.on = v; }); o.peindre(); },
    'i-ajouter': () => {
      const g = f, t = Date.now(), l = g.l.filter(x => x.on && !x.deja).map((x, i) => ({ id: uid('m') + i, cree: t + i, ...(o.nom ? { par: moi } : {}), ...(g.essai ? { essai: true, ['v_' + moi]: 1 } : { niveau: 1 }), titre: x.titre, artiste: x.artiste, ...(x.duree ? { duree: x.duree } : {}), ...(x.spotify ? { spotify: x.spotify } : {}) }));
      if (!l.length) return; o.fermer(); f = null; const u = o.defaire(() => { E().morceaux.push(...l); }); o.vers(g.essai); o.toast(`${N(l.length)} ${l.length > 1 ? 'ajoutés' : 'ajouté'} ${g.essai ? "à l'essai" : 'au répertoire'}`, 'Annuler', u);
    }
  };
  const FORM = {
    'i-lien': x => lireLien(x['i-lien'].value.trim()),
    'i-client': x => {
      const c = x['i-client'].value.trim(); if (!/^[0-9a-f]{32}$/i.test(c)) return montrer({ err: "Le Client ID est une suite de 32 lettres et chiffres. Il est en haut de la page de l'app, sur Spotify." });
      if (c !== client()) o.defaire(() => { const r = E().reglages, s = r.find(y => y.id === 'spotify'); if (s) s.client = c; else r.push({ id: 'spotify', client: c }); });
      montrer({ etape: 'connexion', err: '' });
    },
    'i-titres': x => {
      const t = x['i-titres'].value, l = t.split('\n').map(y => y.trim().replace(/^\d{1,3}\s*[.)]\s+/, '')).filter(Boolean).slice(0, 500); f.texte = t;
      if (!l.length) return montrer({ err: 'Colle au moins un titre.' });
      if (l.some(y => /^https?:|^spotify:/i.test(y))) return montrer({ err: 'Ce sont des liens. Colle plutôt des titres, ou reviens en arrière et colle le lien de la playlist.' });
      const g = f; montrer(trier('Ta liste', l.length, l.map(y => { const [titre, artiste = ''] = /[;\t]/.test(y) ? y.split(/\s*[;\t]\s*/) : y.split(/\s+[-–—]\s+/); return { titre, artiste, duree: 0 }; }).filter(y => y.titre), false)); completer(g);
    }
  };
  /* De retour de Spotify : on reprend où on en était. */
  async function reprendre() {
    const r = S.retour(); if (!r) return; const g = ouvrir({ ...r.garder, etape: 'lecture' });
    try { await r.attente; } catch (e) { return probleme(g, e); }
    if (!vivant(g)) return; if (S.lien(g.texte || '')) lireLien(g.texte); else montrer({ etape: 'depart' }); mesPlaylists(g);
  }
  return { A, FORM, reprendre };
};
