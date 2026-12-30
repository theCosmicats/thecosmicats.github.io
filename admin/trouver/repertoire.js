/* Répertoire et setlists. Mêmes données, même synchronisation et mêmes panneaux que « Trouver des dates ». */
window.Repertoire = o => {
  'use strict';
  const { ico } = window, { racine, corps, cible, $, $$, esc, plat, uid, jour, auj, G } = o, E = () => o.E(), moi = o.nom || 'Moi';
  const NIVEAUX = ['', 'On découvre', 'On bosse', 'Ça se tient', 'Prêt', 'Au point'];
  const PARTIES = ['Intro', 'Couplet', 'Refrain', 'Pont', 'Solo', 'Break', 'Outro'];
  const vue = { onglet: 'adopte', q: null, filtre: '', tri: 'titre', set: '' };
  const N = n => `${n} ${n > 1 ? 'morceaux' : 'morceau'}`;
  const morceau = id => E().morceaux.find(m => m.id === id), setlist = id => E().setlists.find(s => s.id === id);
  const parTitre = (a, b) => a.titre.localeCompare(b.titre, 'fr', { sensitivity: 'base' });
  const mn = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const total = s => { const m = Math.round(s / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; };
  /* « 3:45 », « 3'45 » ou « 4 » (minutes). Vide : 0. Illisible : null. */
  const secondes = t => { t = t.trim(); if (!t) return 0; const m = t.match(/^(\d{1,3})(?:\s*[:'’h]\s*(\d{1,2}))?\s*(?:min|mn|"|”)?$/); return m && +(m[2] || 0) < 60 ? m[1] * 60 + +(m[2] || 0) : null; };
  const compo = m => plat(m.artiste) === plat(G.nom), paroles = m => (m.feuille || '').split('\n').some(l => l.trim() && !/^\s*#/.test(l) && !l.includes('|'));
  const carac = m => [m.ton, m.bpm ? `${m.bpm} BPM` : '', m.duree ? mn(m.duree) : ''].filter(Boolean).join(' · ');
  const niveau = m => `<span class="niv" role="img" aria-label="Niveau ${m.niveau || 0} sur 5${m.niveau ? ', ' + NIVEAUX[m.niveau] : ''}">${[1, 2, 3, 4, 5].map(i => `<i${i <= (m.niveau || 0) ? ' class="on"' : ''}></i>`).join('')}</span>`;
  const perdu = () => { o.fermer(); o.toast("Cet élément vient d'être retiré."); };

  /* ---------- Écoute ---------- */
  const lecteur = document.createElement('div'); lecteur.id = 'lecteur'; lecteur.hidden = true;
  lecteur.innerHTML = `<b></b><audio controls preload="none"></audio><button class="rond" type="button" data-a="r-stop" aria-label="Arrêter l'écoute">${ico('x', 18)}</button>`;
  corps.append(lecteur);
  const son = $('audio', lecteur); let joue = '';
  const enLecture = id => joue === id && !son.paused;
  const attendre = oui => { lecteur.classList.toggle('charge', oui); boutons(); };
  const stop = () => { joue = ''; son.pause(); son.removeAttribute('src'); lecteur.hidden = true; corps.classList.remove('ecoute'); attendre(false); };
  /* Un MP3 ajouté ici est dans le dépôt privé : on le lit avec la clé, puis on le garde le temps de la visite. */
  const locaux = new Map();
  const garderLocal = (chemin, blob) => { const u = URL.createObjectURL(blob); locaux.set(chemin, u); if (locaux.size > 6) { const [k, v] = [...locaux].find(([, x]) => x !== u && x !== son.src); URL.revokeObjectURL(v); locaux.delete(k); } return u; };
  const adresse = async a => a.url || locaux.get(a.fichier) || garderLocal(a.fichier, await window.API('lireAudio', { chemin: a.fichier }));
  const panne = e => e && e.code === 404 ? "Ce MP3 n'est plus dans le dépôt du groupe. Ajoute-le de nouveau." : "Cet enregistrement ne répond pas. Vérifie ta connexion ou le lien.";
  async function ecouter(id) {
    const m = morceau(id); if (!m || !m.audio) return;
    if (joue === id) { if (son.hasAttribute('src')) son.paused ? son.play().catch(() => {}) : son.pause(); return; }
    son.pause(); son.removeAttribute('src'); joue = id; $('b', lecteur).textContent = m.titre; lecteur.hidden = false; corps.classList.add('ecoute');
    const a = m.audio, pret = a.url || locaux.get(a.fichier); let u = pret;
    if (!pret) { attendre(true); try { u = await adresse(a); } catch (e) { if (joue === id) { stop(); o.toast(panne(e)); } return; } if (joue !== id) return; attendre(false); }
    son.src = u;
    son.play().catch(e => { if (e.name === 'NotAllowedError' && joue === id) o.toast('Le MP3 est prêt. Appuie encore une fois sur Écouter.'); }); // certains téléphones exigent un geste après le chargement
  }
  son.addEventListener('error', () => { if (!joue || !son.hasAttribute('src')) return; stop(); o.peindre(); o.toast(panne()); });
  const boutons = () => $$('[data-a=r-ecoute]').forEach(b => { b.innerHTML = boutonEcoute(b.dataset.id, b.dataset.t); });
  for (const e of ['play', 'pause']) son.addEventListener(e, boutons);
  const boutonEcoute = (id, t) => { const l = enLecture(id), mot = l ? 'Pause' : joue === id && lecteur.classList.contains('charge') ? 'Chargement…' : 'Écouter'; return `${ico(l ? 'pause' : 'lecture', t ? 20 : 18)}<span${t ? '' : ' class="invisible"'}>${mot}</span>`; };

  /* ---------- MP3 d'un morceau : ajouter, remplacer, supprimer ---------- */
  const MAX = 25e6, mega = n => `${(n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`;
  const envois = new Map(); // id du morceau : { fichier, part, arret, erreur }
  const choix = document.createElement('input'); choix.type = 'file'; choix.id = 'r-fichier'; choix.accept = '.mp3,audio/mpeg'; choix.hidden = true; corps.append(choix);
  let choisi; // ce qu'on fait du fichier choisi sur l'appareil
  const choisir = f => { choix.value = ''; choisi = f; choix.click(); };
  choix.addEventListener('change', () => { if (choix.files[0]) choisi(choix.files[0]); });
  /* Durée en secondes, ou null si le fichier ne convient pas : la raison est alors affichée. */
  async function examiner(fichier) {
    if (fichier.size > MAX) { o.toast(`Ce fichier fait ${mega(fichier.size)}, la limite est de ${mega(MAX)}. Exporte-le en MP3 plus léger, par exemple en 192 kbit/s.`); return null; }
    try { return Math.round((await window.OUTILS.ouvrirMp3(fichier)).duree); } catch (x) { o.toast(/MP3/.test(x.message) ? x.message : "Ce fichier ne s'ouvre pas. Choisis-le de nouveau."); return null; }
  }
  const etatEnvoi = e => e.erreur || (e.part >= 1 ? 'Presque fini…' : `Envoi, ${Math.round(e.part * 100)} %`);
  async function envoyer(id, fichier) {
    if (envois.has(id) && !envois.get(id).erreur) return;
    const e = { fichier, part: 0, arret: new AbortController() }, duree = await examiner(fichier); if (duree === null) return;
    envois.set(id, e); o.peindre();
    const chemin = `audio/${window.OUTILS.nomFichier((morceau(id) || {}).titre)}-${uid('')}.mp3`;
    try {
      const sha = await window.API('envoyerAudio', { chemin, fichier, signal: e.arret.signal, avance: p => {
        e.part = p; $$('.envoi').forEach(z => { if (z.dataset.id === id) { $('.etat', z).textContent = etatEnvoi(e); $('progress', z).value = p; } });
      } });
      envois.delete(id); garderLocal(chemin, fichier);
      const m = morceau(id), a = { fichier: chemin, sha, nom: fichier.name.slice(0, 200), taille: fichier.size };
      if (!m) { jeter(a); return perdu(); }
      const avant = m.audio, note = !m.duree && duree >= 90; if (joue === id) stop(); // sous 1 min 30, c'est sans doute un extrait
      const u = o.defaire(() => { m.audio = a; if (note) m.duree = duree; }); jeter(avant); jeter(a);
      o.toast(`MP3 ${avant ? 'remplacé' : 'ajouté'} pour ${m.titre}${note ? `, durée notée : ${mn(duree)}` : ''}`, 'Annuler', () => { if (joue === id) stop(); u(); });
    } catch (x) {
      if (x.quoi === 'arret') envois.delete(id); else e.erreur = `${x.message || "L'envoi s'est arrêté."} Le MP3 n'est pas enregistré.`;
      o.peindre();
    }
  }
  addEventListener('beforeunload', ev => { if ([...envois.values()].some(e => !e.erreur)) ev.preventDefault(); });
  function sansMp3(m) {
    const a = m.audio; if (!a) return; if (joue === m.id) stop();
    const u = o.defaire(() => { delete m.audio; }); jeter(a); o.toast(`MP3 supprimé, ${m.titre} reste au répertoire`, 'Annuler', u);
  }
  async function telecharger(m) {
    if (m.audio.url) return void open(m.audio.url, '_blank', 'noopener');
    try { const l = document.createElement('a'); l.href = await adresse(m.audio); l.download = m.audio.nom || `${m.titre}.mp3`; l.click(); } catch (e) { o.toast(panne(e)); }
  }
  /* Un fichier n'est effacé du dépôt que lorsque plus aucun morceau ne s'en sert, une fois passé le délai pour annuler.
     La liste survit à la fermeture de la page. */
  const CORBEILLE = 'tdd/audio-corbeille', lireCorbeille = () => { try { return JSON.parse(localStorage.getItem(CORBEILLE)) || []; } catch { return []; } };
  const ecrireCorbeille = l => { try { l.length ? localStorage.setItem(CORBEILLE, JSON.stringify(l)) : localStorage.removeItem(CORBEILLE); } catch { /* stockage bloqué */ } };
  let tri;
  function jeter(a) { if (!a || !a.fichier) return; ecrireCorbeille([...lireCorbeille().filter(x => x.fichier !== a.fichier), { fichier: a.fichier, sha: a.sha }]); clearTimeout(tri); tri = setTimeout(vider, 15000); }
  async function vider() {
    for (const x of lireCorbeille()) {
      if (!E().morceaux.some(m => m.audio && m.audio.fichier === x.fichier)) { try { await window.API('retirerAudio', { chemin: x.fichier, sha: x.sha }); } catch { continue; } }
      ecrireCorbeille(lireCorbeille().filter(y => y.fichier !== x.fichier));
    }
  }
  if (lireCorbeille().length) tri = setTimeout(vider, 15000);
  const ligneMp3 = m => {
    const e = envois.get(m.id), id = esc(m.id);
    if (e) return `<div class="envoi" data-id="${id}"><p><b>${esc(e.fichier.name)}</b><span class="etat" role="status">${esc(etatEnvoi(e))}</span></p>${e.erreur ? `<button class="btn" type="button" data-a="r-mp3-encore" data-id="${id}">Réessayer</button>` : `<progress max="1" value="${e.part}" aria-label="Envoi du MP3"></progress>`}<button class="voir petit" type="button" data-a="r-mp3-arret" data-id="${id}">${e.erreur ? 'Abandonner' : "Arrêter l'envoi"}</button></div>`;
    return m.audio ? `<button class="rg" type="button" data-a="r-mp3" data-id="${id}" aria-haspopup="menu"><span class="vig">${ico(m.audio.url ? 'lien' : 'musique', 20)}</span><span><b>${esc(m.audio.nom || 'Enregistrement')}</b><em>${m.audio.url ? 'Par un lien' : `MP3, ${mega(m.audio.taille || 0)}`}</em></span><span class="fin">Modifier</span></button>` : '';
  };

  /* ---------- Feuille : parties, paroles, accords ---------- */
  const DIESES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], BEMOLS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const ACCORD = /^[A-G][#b]?[^\s\]/]*(?:\/[A-G][#b]?)?$/;
  function transposer(ac, n, bemol) {
    if (!n || !ACCORD.test(ac)) return ac;
    return ac.replace(/(^|\/)([A-G][#b]?)/g, (_, av, note) => { let i = DIESES.indexOf(note); if (i < 0) i = BEMOLS.indexOf(note); if (i < 0) i = { 'E#': 5, 'B#': 0, Cb: 11, Fb: 4 }[note]; return av + (bemol ? BEMOLS : DIESES)[(i + n + 120) % 12]; });
  }
  function decouper(texte) {
    const r = []; let c = null;
    for (const l of (texte || '').split('\n')) {
      const m = l.match(/^\s*#\s*(.*?)(?:\s+(\d{1,2}:\d\d))?\s*$/);
      if (m) { c = { nom: m[1] || 'Partie', t: m[2] || '', lignes: [] }; r.push(c); } else { if (!c) { if (!l.trim()) continue; c = { nom: '', t: '', lignes: [] }; r.push(c); } c.lignes.push(l); }
    }
    const n = {}, vu = {}; r.forEach(p => { n[p.nom] = (n[p.nom] || 0) + 1; });
    r.forEach(p => { while (p.lignes.length && !p.lignes[p.lignes.length - 1].trim()) p.lignes.pop(); vu[p.nom] = (vu[p.nom] || 0) + 1; p.titre = p.nom && n[p.nom] > 1 && !/\d$/.test(p.nom) ? `${p.nom} ${vu[p.nom]}` : p.nom; });
    return r;
  }
  /* Une ligne avec des barres est une grille : « Gm | Dm | Bb | A ». */
  const cases = (l, ton = 0, bemol = false) => l.split('|').map(c => c.trim().split(/\s+/).map(a => transposer(a, ton, bemol)).join(' ')).filter(Boolean);
  const enBemol = t => /(?:\[|\||^|\s)[A-G]b/m.test((t || '').split('\n').map(l => l.includes('|') ? l : (l.match(/\[[^\]\s]+\]/g) || []).join(' ')).join('\n'));
  const aAccords = t => /\[[A-G][^\]\s]{0,11}\]/.test(t || '') || (t || '').split('\n').some(l => !/^\s*#/.test(l) && l.includes('|') && cases(l).length);
  /* Les grilles d'un morceau, partie par partie. Sans ligne à barres, les accords placés sur les paroles, ligne par ligne.
     Les parties qui ont la même grille sont réunies. */
  function grilles(m) {
    const r = [];
    for (const p of decouper(m.feuille)) {
      const g = p.lignes.filter(l => l.includes('|')).map(l => cases(l)), l = (g.length ? g : p.lignes.map(l => [...l.matchAll(/\[([^\]\s]{1,12})\]/g)].map(x => x[1]).filter(a => ACCORD.test(a)))).filter(x => x.length);
      if (!l.length) continue;
      const k = JSON.stringify(l), d = r.find(x => x.k === k);
      if (!d) r.push({ k, noms: p.titre ? [p.titre] : [], lignes: l }); else if (p.titre) d.noms.push(p.titre);
    }
    return r.map(x => ({ titre: x.noms.join(', '), lignes: x.lignes }));
  }
  function ligne(l, ton, bemol, accords) {
    if (l.includes('|')) return accords ? `<p class="grille">${cases(l, ton, bemol).map(c => `<b>${esc(c)}</b>`).join('')}</p>` : '';
    const b = l.split(/\[([^\]\s]{1,12})\]/); if (b.length === 1) return `<p>${esc(l) || '&nbsp;'}</p>`;
    if (!accords) return `<p>${esc(b.filter((_, i) => i % 2 === 0).join(''))}</p>`;
    let h = esc(b[0]);
    for (let i = 1; i < b.length; i += 2) { const [, mot, suite] = b[i + 1].match(/^(\S*)([\s\S]*)$/); h += `<span class="acc"><i>${esc(transposer(b[i], ton, bemol))}</i>${esc(mot) || '&nbsp;'}</span>${esc(suite)}`; }
    return `<p class="avec">${h}</p>`;
  }

  /* ---------- Répertoire ---------- */
  const FILTRES = { bosser: ['À bosser', m => (m.niveau || 0) <= 3], compos: ['Compos', compo], reprises: ['Reprises', m => m.artiste && !compo(m)], paroles: ['Sans paroles', m => !paroles(m)], duree: ['Sans durée', m => !m.duree] };
  const TRIS = { titre: ['Titre', parTitre], artiste: ['Artiste', (a, b) => (a.artiste || 'zz').localeCompare(b.artiste || 'zz', 'fr') || parTitre(a, b)], niveau: ['Niveau', (a, b) => (a.niveau || 0) - (b.niveau || 0) || parTitre(a, b)], tempo: ['Tempo', (a, b) => (a.bpm || 999) - (b.bpm || 999) || parTitre(a, b)] };
  const vig = m => m.audio ? `<button class="vig" type="button" data-a="r-ecoute" data-id="${esc(m.id)}" title="${esc(m.titre)}">${boutonEcoute(m.id)}</button>` : `<span class="vig muet">${ico('musique', 18)}</span>`;
  const rang = m => `<div class="mo">${vig(m)}<button class="mo-t" type="button" data-a="r-fiche" data-id="${esc(m.id)}"><b>${esc(m.titre)}</b><em>${esc(m.artiste || '')}</em></button><span class="mo-c">${esc(carac(m))}</span>${niveau(m)}</div>`;
  const voix = m => { const p = [], c = []; for (const k of Object.keys(m)) if (k.startsWith('v_')) (m[k] > 0 ? p : c).push(k.slice(2)); return { p, c }; };
  const rangEssai = m => { const { p, c } = voix(m), v = m['v_' + moi]; return `<div class="essai"><div class="mo">${vig(m)}<button class="mo-t" type="button" data-a="r-fiche" data-id="${esc(m.id)}"><b>${esc(m.titre)}</b><em>${esc([m.artiste, m.par ? `proposé par ${m.par}` : ''].filter(Boolean).join(' · '))}</em></button></div>
    <div class="actions"><button class="puce" type="button" data-a="r-vote" data-id="${esc(m.id)}:1" aria-pressed="${v === 1}">Pour <small>${p.length}</small></button><button class="puce" type="button" data-a="r-vote" data-id="${esc(m.id)}:-1" aria-pressed="${v === -1}">Contre <small>${c.length}</small></button><button class="btn contour" type="button" data-a="r-adopter" data-id="${esc(m.id)}">Adopter</button></div>
    ${p.length || c.length ? `<p class="petit doux">${esc([p.length ? `Pour : ${p.join(', ')}` : '', c.length ? `Contre : ${c.join(', ')}` : ''].filter(Boolean).join('. '))}</p>` : ''}</div>`; };
  function listeMorceaux() {
    const tous = E().morceaux.filter(m => !m.essai), q = plat(vue.q);
    const l = tous.filter(m => (!vue.filtre || FILTRES[vue.filtre][1](m)) && (!q || plat(`${m.titre} ${m.artiste}`).includes(q))).sort(TRIS[vue.tri][1]);
    return l.length ? l.map(rang).join('') : `<p class="vide">${tous.length ? 'Aucun morceau ne correspond.' : 'Le répertoire est vide. Ajoute un premier morceau.'}</p>`;
  }
  function peindreRepertoire() {
    const tous = E().morceaux.filter(m => !m.essai), essais = E().morceaux.filter(m => m.essai).sort((a, b) => (b.cree || 0) - (a.cree || 0)), ess = vue.onglet === 'essai';
    const z = $('#s-repertoire'), q = $('#r-q'), sel = q && racine.activeElement === q ? [q.selectionStart, q.selectionEnd] : null, y = $('.filtres', z) ? $('.filtres', z).scrollLeft : 0;
    const onglet = (id, t, n) => `<button type="button" role="tab" id="r-o-${id}" aria-controls="r-p" aria-selected="${vue.onglet === id}" tabindex="${vue.onglet === id ? 0 : -1}" data-a="r-onglet" data-id="${id}">${t} <small>${n}</small></button>`;
    z.innerHTML = `<div class="tete"><h1>Répertoire</h1><button class="btn importer" type="button" data-a="i-ouvrir">${ico('liste', 18)}Importer</button><button class="btn or" type="button" data-a="r-nouveau" aria-label="${ess ? 'Proposer un morceau' : 'Nouveau morceau'}">${ico('plus', 20)}<span>${ess ? 'Proposer un morceau' : 'Nouveau morceau'}</span></button></div>
      <div class="onglets" role="tablist">${onglet('adopte', 'On le joue', tous.length)}${onglet('essai', "À l'essai", essais.length)}</div>
      <section id="r-p" role="tabpanel" aria-labelledby="r-o-${vue.onglet}">${ess ? (essais.length ? `<div class="essais">${essais.map(rangEssai).join('')}</div>` : `<p class="vide">Aucune idée à l'essai. Propose un morceau, chacun vote, puis vous l'adoptez.</p>`)
      : `<div class="filtres">${vue.q === null ? `<button class="puce seule" type="button" data-a="r-chercher" aria-label="Chercher un morceau">${ico('cherche', 18)}</button>` : `<span class="champ-q">${ico('cherche', 18)}<input id="r-q" type="search" placeholder="Titre ou artiste" aria-label="Chercher un morceau" autocomplete="off" value="${esc(vue.q)}"><button type="button" data-a="r-chercher-fin" aria-label="Fermer la recherche">${ico('x', 16)}</button></span>`}
        ${Object.entries(FILTRES).map(([k, [t, f]]) => { const n = tous.filter(f).length; return n || vue.filtre === k ? `<button class="puce" type="button" data-a="r-filtre" data-id="${k}" aria-pressed="${vue.filtre === k}">${t} <small>${n}</small></button>` : ''; }).join('')}
        <button class="puce" type="button" data-a="r-tri" aria-haspopup="menu">Trier : ${TRIS[vue.tri][0].toLowerCase()} ${ico('bas', 16)}</button></div><div id="r-liste">${listeMorceaux()}</div>`}</section>`;
    if ($('.filtres', z)) $('.filtres', z).scrollLeft = y;
    if (sel && $('#r-q')) { $('#r-q').focus({ preventScroll: true }); try { $('#r-q').setSelectionRange(...sel); } catch { /* selon le navigateur */ } }
  }

  /* ---------- Setlists ---------- */
  const ordre = s => [...s.items].sort((a, b) => a.pos - b.pos || (a.id < b.id ? -1 : 1));
  function compter(s) {
    const l = ordre(s).filter(i => !i.m || morceau(i.m)), ms = l.filter(i => i.m).map(i => morceau(i.m));
    const joues = ms.reduce((n, m) => n + (m.duree || 0), 0), pauses = l.reduce((n, i) => n + (i.m ? 0 : i.duree || 0), 0);
    return { l, ms, manque: ms.filter(m => !m.duree), duree: joues + pauses + Math.max(0, l.filter(i => i.m || i.duree).length - 1) * (s.ecart || 0) };
  }
  const dates = s => E().concerts.filter(c => c.setlist === s.id).sort((a, b) => a.date.localeCompare(b.date));
  function resume(s) { const c = compter(s); return [N(c.ms.length), !c.ms.length ? '' : c.manque.length ? `${c.manque.length} ${c.manque.length > 1 ? 'durées' : 'durée'} à ajouter` : total(c.duree)].filter(Boolean).join(' · '); }
  function peindreSetlists() {
    const l = [...E().setlists].sort((a, b) => (dates(b).pop()?.date || '').localeCompare(dates(a).pop()?.date || '') || a.nom.localeCompare(b.nom, 'fr'));
    $('#s-setlists').innerHTML = `<div class="tete"><h1>Setlists</h1><button class="btn or" type="button" data-a="s-nouvelle" aria-label="Nouvelle setlist">${ico('plus', 20)}<span>Nouvelle setlist</span></button></div>
      <div class="sets">${l.map(s => `<a class="set" href="#setlist-${esc(s.id)}"><span class="vig">${ico('liste', 20)}</span><span><b>${esc(s.nom)}</b><em>${resume(s)}</em>${dates(s).length ? `<em>${esc(dates(s).map(c => `${c.nom}, ${jour(c.date)}`).join(' · '))}</em>` : ''}</span>${ico('droite', 18)}</a>`).join('') || '<p class="vide">Aucune setlist. Crée la première, puis range les morceaux dans l\'ordre.</p>'}</div>`;
  }
  function tempo(ms) {
    const l = ms.filter(m => m.bpm); if (l.length < 3) return '';
    const v = l.map(m => m.bpm), bas = Math.min(...v), haut = Math.max(...v); if (bas === haut) return '';
    return `<div class="tempo"><div class="barres" aria-hidden="true">${ms.map(m => `<i style="height:${m.bpm ? Math.round(18 + 82 * (m.bpm - bas) / (haut - bas)) : 4}%" title="${esc(m.titre)}${m.bpm ? `, ${m.bpm} BPM` : ''}"></i>`).join('')}</div>
      <p class="petit">Tempo du set : de ${bas} BPM (${esc(l.find(m => m.bpm === bas).titre)}) à ${haut} BPM (${esc(l.find(m => m.bpm === haut).titre)}).</p></div>`;
  }
  function peindreSetlist() {
    const z = $('#s-setlist'), s = setlist(vue.set);
    if (!s) { z.innerHTML = `<p class="vide">Cette setlist n'existe plus. <a class="voir" href="#setlists">Voir les setlists</a></p>`; return; }
    const c = compter(s), ds = dates(s), ecartVise = s.vise ? Math.round(c.duree / 60) - s.vise : 0; let n = 0;
    z.innerHTML = `<a class="voir retour" href="#setlists">${ico('gauche', 16)}Setlists</a>
      <div class="tete"><h1>${esc(s.nom)}</h1><button class="rond" type="button" data-a="s-plus" data-id="${esc(s.id)}" aria-label="Plus d'actions" aria-haspopup="menu">${ico('points', 20)}</button></div>
      <p class="bilan"><b>${N(c.ms.length)}</b>${c.manque.length < c.ms.length ? `<b>${total(c.duree)}${c.manque.length ? ' au moins' : ''}</b>` : ''}${s.vise ? `<span>${c.manque.length ? `Durée visée : ${total(s.vise * 60)}` : !ecartVise ? 'Pile la durée visée' : ecartVise > 0 ? `${total(ecartVise * 60)} de trop` : `Il reste ${total(-ecartVise * 60)} à remplir`}</span>` : ''}</p>
      ${ds.length ? `<p class="doux">Pour ${esc(ds.map(x => `${x.nom}, ${jour(x.date)}`).join(' et '))}</p>` : ''}
      <div class="actions larges"><button class="btn or" type="button" data-a="s-ajouter" data-id="${esc(s.id)}">${ico('plus', 18)}Ajouter des morceaux</button><button class="btn" type="button" data-a="s-pause" data-id="${esc(s.id)}">Ajouter une pause</button><button class="btn" type="button" data-a="s-scene" data-id="${esc(s.id)}">${ico('imprimer', 18)}Feuille de scène</button>${c.manque.length ? `<button class="btn contour" type="button" data-a="s-durees" data-id="${esc(s.id)}">${c.manque.length > 1 ? `Ajouter les ${c.manque.length} durées manquantes` : 'Ajouter la durée manquante'}</button>` : ''}</div>
      ${tempo(c.ms)}
      <ol class="ordre" id="ordre">${c.l.map(i => { const m = i.m && morceau(i.m), t = m ? m.titre : i.pause; if (m) n++; return `<li data-i="${esc(i.id)}"${m ? '' : ' class="pause"'}><button class="poignee" type="button" data-a="s-poignee" data-id="${esc(i.id)}" aria-label="Déplacer ${esc(t)}. Flèches haut et bas.">${ico('poignee', 18)}</button><span class="num">${m ? n : ''}</span>${m ? `<button class="mo-t" type="button" data-a="r-fiche" data-id="${esc(m.id)}"><b>${esc(t)}</b><em>${esc(m.artiste || '')}</em>${m.memo ? `<em class="memo">${esc(m.memo)}</em>` : ''}</button><span class="mo-c">${esc(carac(m))}</span>` : `<button class="mo-t" type="button" data-a="s-pause" data-id="${esc(s.id)}:${esc(i.id)}"><b>${esc(t)}</b></button><span class="mo-c">${i.duree ? mn(i.duree) : ''}</span>`}<button class="rond petit-rond" type="button" data-a="s-oter" data-id="${esc(i.id)}" aria-label="Retirer ${esc(t)}">${ico('x', 16)}</button></li>`; }).join('')}</ol>
      ${c.l.length ? '' : '<p class="vide">La setlist est vide. Ajoute des morceaux du répertoire, puis glisse-les dans l\'ordre.</p>'}`;
  }

  /* Ranger : on ne change que la place de l'élément déplacé, pour que deux membres puissent ranger en même temps. */
  function placer(s, id, avant, apres) {
    const f = i => s.items.find(x => x.id === i), a = avant && f(avant), b = apres && f(apres), it = f(id); if (!it) return;
    o.defaire(() => {
      it.pos = a && b ? (a.pos + b.pos) / 2 : a ? a.pos + 1 : b ? b.pos - 1 : 1;
      if (a && b && Math.abs(b.pos - a.pos) < 1e-6) { const l = ordre(s).filter(x => x !== it); l.splice(l.indexOf(a) + 1, 0, it); l.forEach((x, n) => { x.pos = n + 1; }); }
    });
  }
  let tire = null;
  document.addEventListener('pointerdown', e => {
    const t = cible(e), p = t.closest && t.closest('.poignee'); if (!p || e.button) return;
    e.preventDefault(); p.focus({ preventScroll: true }); const li = p.closest('li'); tire = { li, id: li.dataset.i, y: e.clientY, bouge: false }; p.setPointerCapture(e.pointerId); li.classList.add('tenu');
  });
  document.addEventListener('pointermove', e => {
    if (!tire) return; const { li } = tire; if (Math.abs(e.clientY - tire.y) > 4) tire.bouge = true;
    const av = li.previousElementSibling, ap = li.nextElementSibling, m = x => { const r = x.getBoundingClientRect(); return r.top + r.height / 2; };
    if (av && e.clientY < m(av)) av.before(li); else if (ap && e.clientY > m(ap)) ap.after(li);
    if (e.clientY < 90) scrollBy(0, -12); else if (e.clientY > innerHeight - 90) scrollBy(0, 12);
  });
  const lacher = garde => { if (!tire) return; const { li, id, bouge } = tire; tire = null; li.classList.remove('tenu'); const s = setlist(vue.set); if (garde && bouge && s && s.items.some(x => x.id === id)) placer(s, id, li.previousElementSibling?.dataset.i, li.nextElementSibling?.dataset.i); else o.peindre(); };
  document.addEventListener('pointerup', () => lacher(true)); document.addEventListener('pointercancel', () => lacher(false));
  document.addEventListener('keydown', e => {
    const t = cible(e), p = t.closest && t.closest('.poignee'); if (!p || !/^Arrow(Up|Down)$/.test(e.key)) return;
    e.preventDefault(); const li = p.closest('li'), haut = e.key === 'ArrowUp', v = haut ? li.previousElementSibling : li.nextElementSibling; if (!v) return;
    if (haut) placer(setlist(vue.set), li.dataset.i, v.previousElementSibling?.dataset.i, v.dataset.i); else placer(setlist(vue.set), li.dataset.i, v.dataset.i, v.nextElementSibling?.dataset.i);
  });

  /* ---------- Panneaux ---------- */
  const fMorceau = (id, set) => { const s = { id, set, ton: 0, accords: true }; return { s, rendu: () => {
    const m = morceau(s.id); if (!m) return null;
    const ps = decouper(m.feuille), bemol = enBemol(m.feuille), ac = aAccords(m.feuille), dans = E().setlists.filter(x => x.items.some(i => i.m === m.id));
    const suite = s.set && setlist(s.set) ? compter(setlist(s.set)).ms : [], i = suite.findIndex(x => x.id === m.id);
    return { sur: i >= 0 ? `${i + 1} sur ${suite.length} · ${m.artiste || ''}`.replace(/ · $/, '') : m.artiste || '', titre: m.titre,
      outils: `<button class="rond" type="button" data-a="r-plus" data-id="${esc(m.id)}" aria-label="Plus d'actions" aria-haspopup="menu">${ico('points', 20)}</button>`,
      corps: `<div class="actions">${m.audio ? `<button class="btn or" type="button" data-a="r-ecoute" data-id="${esc(m.id)}" data-t="1">${boutonEcoute(m.id, 1)}</button>` : envois.has(m.id) ? '' : `<button class="btn or" type="button" data-a="r-mp3-ajouter" data-id="${esc(m.id)}">${ico('import', 18)}Ajouter un MP3</button>`}<button class="btn" type="button" data-a="r-setlist" data-id="${esc(m.id)}">${ico('liste', 18)}Setlist</button></div>
        ${ligneMp3(m)}
        ${m.spotify ? `<a class="rg" href="https://open.spotify.com/track/${encodeURIComponent(m.spotify)}" target="_blank" rel="noopener"><span class="vig">${ico('lien', 20)}</span><span><b>Écouter l'original sur Spotify</b></span></a>` : ''}
        <button class="rg" type="button" data-a="r-modifier" data-id="${esc(m.id)}"><span class="vig">${ico('musique', 20)}</span><span><b>${esc(carac(m)) || 'Tonalité, tempo, durée'}</b>${m.accordage ? `<em>Accordage : ${esc(m.accordage)}</em>` : ''}</span><span class="fin">${carac(m) ? 'Modifier' : 'Ajouter'}</span></button>
        ${m.essai ? '' : `<p class="sec">Où en est le groupe</p><div class="cran" role="radiogroup" aria-label="Niveau">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" data-a="r-niveau" data-id="${n}" aria-checked="${m.niveau === n}" aria-label="${n}, ${NIVEAUX[n]}" class="${n <= (m.niveau || 0) ? 'on' : ''}"></button>`).join('')}<span>${NIVEAUX[m.niveau || 0] || 'Pas encore noté'}</span></div>`}
        ${dans.length ? `<p class="petit doux">Dans ${esc(dans.map(x => x.nom).join(', '))}</p>` : ''}
        <div class="ligne-h sec-h"><p class="sec">Pense-bête</p><button class="voir petit" type="button" data-a="r-memo" data-id="${esc(m.id)}">${m.memo ? 'Modifier' : 'Ajouter'}</button></div>
        ${m.memo ? `<p class="notes">${esc(m.memo)}</p>` : '<p class="petit doux">Qui lance quoi, en une ligne. Il est aussi sur la feuille de scène.</p>'}
        <div class="ligne-h sec-h"><p class="sec">Structure et paroles</p><button class="voir petit" type="button" data-a="r-feuille" data-id="${esc(m.id)}">${ps.length ? 'Modifier' : 'Ajouter'}</button></div>
        ${ac ? `<div class="actions"><button class="puce seule" type="button" data-a="r-ton" data-id="-1" aria-label="Un demi-ton plus bas">−</button><span class="petit">${s.ton ? `${s.ton > 0 ? '+' : '−'}${Math.abs(s.ton)} demi-ton${Math.abs(s.ton) > 1 ? 's' : ''}` : "Ton d'origine"}</span><button class="puce seule" type="button" data-a="r-ton" data-id="1" aria-label="Un demi-ton plus haut">+</button><button class="puce" type="button" data-a="r-accords" aria-pressed="${s.accords}">Accords</button></div>` : ''}
        ${ps.length ? `<div class="feuille-m">${ps.map(p => `${p.titre ? `<h3>${esc(p.titre)}${p.t ? ` <small>${p.t}</small>` : ''}</h3>` : ''}${p.lignes.map(l => ligne(l, s.ton, bemol, s.accords)).join('')}`).join('')}</div>` : '<p class="petit doux">Les parties du morceau, avec les paroles et les accords si tu veux.</p>'}
        <div class="ligne-h sec-h"><p class="sec">Notes</p><button class="voir petit" type="button" data-a="r-notes" data-id="${esc(m.id)}">${m.notes ? 'Modifier' : 'Ajouter'}</button></div>
        ${m.notes ? `<p class="notes">${esc(m.notes)}</p>` : "<p class='petit doux'>L'arrangement, les détails, les points à surveiller.</p>"}`,
      pied: i >= 0 && suite.length > 1 ? `<div class="suite"><button class="btn" type="button" data-a="r-suite" data-id="${esc(suite[i - 1]?.id || '')}" ${i ? '' : 'disabled'}>Précédent</button><button class="btn" type="button" data-a="r-suite" data-id="${esc(suite[i + 1]?.id || '')}" ${i < suite.length - 1 ? '' : 'disabled'}>Suivant</button></div>` : '' };
  } }; };
  const champ = (n, t, v, plus = '') => `<label class="ch">${t}<input name="${n}" value="${esc(v ?? '')}" autocomplete="off" ${plus}></label>`;
  const fSaisie = (sur, titre, form, id, corps, bouton = 'Enregistrer') => ({ fixe: true, saisie: true, rendu: () => ({ sur, titre, corps: `<form id="f-r" data-f="${form}" data-id="${esc(id)}">${corps}</form>`, pied: `<button class="btn or large" type="submit" form="f-r">${bouton}</button>` }) });
  const fFicheM = m => fSaisie(m ? m.titre : 'Répertoire', m ? 'Modifier le morceau' : vue.onglet === 'essai' ? 'Proposer un morceau' : 'Nouveau morceau', 'r-morceau', m ? m.id : '',
    champ('t', 'Titre', m?.titre, 'required maxlength="200" autofocus') + (m ? '' : '<div class="idees" hidden></div>') + champ('a', 'Artiste', m ? m.artiste : '', `maxlength="200" placeholder="${esc(G.nom)} pour une compo"`) + `<div class="ch">Enregistrement MP3<div class="fichier"><button class="btn" type="button" data-a="r-mp3-fiche">${ico('import', 18)}<span>${m?.audio ? 'Choisir un autre fichier' : 'Choisir un fichier sur cet appareil'}</span></button><b>${esc(m?.audio?.nom || '')}</b></div></div>`
    + champ('k', 'Tonalité', m?.ton, 'maxlength="40" placeholder="Sol min (Gm)"')
    + champ('b', 'Tempo, en BPM', m?.bpm, 'type="number" min="20" max="400" inputmode="numeric"') + champ('d', 'Durée', m?.duree ? mn(m.duree) : '', 'maxlength="8" placeholder="3:45"') + champ('g', 'Accordage', m?.accordage, 'maxlength="60"') + champ('u', "Ou un lien vers l'enregistrement, s'il est déjà en ligne", m?.audio?.url, 'type="url" maxlength="1000"'), m ? 'Enregistrer' : vue.onglet === 'essai' ? 'Proposer' : 'Ajouter au répertoire');
  const fFeuille = m => fSaisie(m.titre, 'Structure et paroles', 'r-feuille', m.id, `<p class="petit">Une ligne qui commence par # ouvre une partie. Les accords s'écrivent entre crochets dans les paroles : [Gm]. Une grille s'écrit avec des barres, une case par mesure : Gm | Dm | Bb | A.</p><div class="choix" style="margin-top:12px">${PARTIES.map(p => `<button class="puce" type="button" data-a="r-partie" data-id="${p}">${p}</button>`).join('')}</div><textarea class="entree feuille-t" name="t" aria-label="Structure et paroles" maxlength="20000" spellcheck="false">${esc(m.feuille || '')}</textarea>`);
  const fNotes = m => fSaisie(m.titre, 'Notes', 'r-notes', m.id, `<textarea class="entree" name="t" rows="12" autofocus aria-label="Notes" maxlength="10000">${esc(m.notes || '')}</textarea>`);
  const fMemo = m => fSaisie(m.titre, 'Pense-bête', 'r-memo', m.id, `<textarea class="entree" name="t" rows="4" autofocus aria-label="Pense-bête" maxlength="400" placeholder="Matt lance 1234, intro classique">${esc(m.memo || '')}</textarea>`);
  const fSet = s => fSaisie('Setlists', s ? 'Réglages de la setlist' : 'Nouvelle setlist', 's-reglages', s ? s.id : '', champ('n', 'Nom', s?.nom, 'required maxlength="200" autofocus') + champ('v', 'Durée visée, en minutes', s?.vise || '', 'type="number" min="0" max="600" inputmode="numeric"') + champ('e', 'Temps entre deux morceaux, en secondes', s ? s.ecart || 0 : 30, 'type="number" min="0" max="600" inputmode="numeric"'), s ? 'Enregistrer' : 'Créer');
  const fPause = (s, i) => fSaisie(s.nom, i ? 'Modifier la pause' : 'Ajouter une pause', 's-pause', `${s.id}:${i ? i.id : ''}`, champ('n', 'Nom', i ? i.pause : 'Pause', 'required maxlength="80" autofocus') + champ('d', 'Durée', i ? (i.duree ? mn(i.duree) : '') : '15:00', 'maxlength="8" placeholder="15:00"'), i ? 'Enregistrer' : 'Ajouter');
  const fDurees = ms => fSaisie('Setlists', 'Durées manquantes', 'r-durees', '', '<p class="petit" style="margin-bottom:18px">En minutes et secondes, par exemple 3:45. Laisse vide ce que tu ne sais pas.</p>' + ms.map(m => champ('d_' + m.id, esc(m.titre), '', 'maxlength="8" placeholder="3:45" inputmode="text"')).join(''));
  const fAjouter = sid => ({ rendu: () => { const s = setlist(sid); if (!s) return null; const la = new Set(s.items.map(i => i.m)); return { sur: s.nom, titre: 'Ajouter des morceaux', corps: E().morceaux.filter(m => !m.essai).sort(parTitre).map(m => o.coche('s-bascule', `${sid}:${m.id}`, la.has(m.id), '', m.titre, [m.artiste, carac(m)].filter(Boolean).join(' · '))).join('') || '<p>Le répertoire est vide.</p>', pied: '<button class="btn or large" type="button" data-a="fermer">Terminé</button>' }; } });
  const fDans = id => ({ rendu: () => { const m = morceau(id); if (!m) return null; return { sur: m.titre, titre: 'Dans quelle setlist ?', corps: E().setlists.map(s => o.coche('s-bascule', `${s.id}:${id}`, s.items.some(i => i.m === id), 'liste', s.nom, resume(s))).join('') || '<p class="doux">Aucune setlist pour l\'instant.</p>', pied: '<button class="btn or large" type="button" data-a="fermer">Terminé</button>' }; } });
  const fConcerts = sid => ({ rendu: () => { const s = setlist(sid); if (!s) return null; const l = [...E().concerts].sort((a, b) => b.date.localeCompare(a.date)); return { sur: s.nom, titre: 'Pour quel concert ?', corps: l.map(c => { const autre = c.setlist && c.setlist !== sid && setlist(c.setlist); return o.coche('s-concert', `${sid}:${c.id}`, c.setlist === sid, '', c.nom, [jour(c.date), c.ville, autre ? `a déjà « ${autre.nom} »` : ''].filter(Boolean).join(' · ')); }).join('') || '<p class="doux">Aucun concert enregistré.</p>', pied: '<button class="btn or large" type="button" data-a="fermer">Terminé</button>' }; } });

  /* ---------- Sortir la setlist ---------- */
  const enTexte = s => { let n = 0; return [s.nom, '', ...compter(s).l.map(i => { const m = i.m && morceau(i.m); return m ? `${++n}. ${m.titre}${m.ton ? ` (${m.ton})` : ''}` : `-- ${i.pause} --`; })].join('\n'); };
  function imprimer(s) {
    let n = 0, z = document.querySelector('#impression'); if (!z) { z = document.createElement('div'); z.id = 'impression'; document.body.append(z); }
    z.innerHTML = `<h1>${esc(s.nom)}</h1><p>${esc(dates(s).map(c => `${c.nom}, ${jour(c.date)}`).join(' · '))}</p><ol>${compter(s).l.map(i => { const m = i.m && morceau(i.m); return m ? `<li><span>${++n}</span><b>${esc(m.titre)}</b><em>${esc([m.ton, m.bpm].filter(Boolean).join(' · '))}</em></li>` : `<li class="pause"><span></span><b>${esc(i.pause)}</b><em></em></li>`; }).join('')}</ol>`;
    print();
  }

  /* La feuille de scène : aperçu et choix dans un panneau, dessin et PDF dans scene.js. Les choix restent sur l'appareil. */
  const SCENE = { ton: 'Tonalités', bpm: 'Tempos', memo: 'Pense-bêtes', parties: 'Structure : couplet, refrain…', grilles: 'Grilles d\'accords, à la suite' }, CHOIX = 'tdd/scene';
  let choixScene = { ton: 1, bpm: 1, memo: 1, parties: 0, grilles: 0 }; try { Object.assign(choixScene, JSON.parse(localStorage.getItem(CHOIX))); } catch { /* stockage bloqué */ }
  const pagesScene = s => window.Scene.composer({ nom: s.nom, rangs: compter(s).l.map(i => { const m = i.m && morceau(i.m); return m ? { id: m.id, titre: m.titre, ton: m.ton, bpm: m.bpm, memo: m.memo, parties: decouper(m.feuille).map(p => p.titre).filter(Boolean), grilles: grilles(m) } : { pause: i.pause }; }) }, choixScene);
  const pdfScene = s => window.Scene.pdf(pagesScene(s), s.nom);
  const partageable = () => { try { return !!navigator.canShare?.({ files: [new File([''], 'a.pdf', { type: 'application/pdf' })] }); } catch { return false; } };
  const bPdf = sid => `<button class="btn or large" type="button" data-a="s-scene-pdf" data-id="${esc(sid)}">Enregistrer le PDF</button>`;
  /* Ce qui est coché mais manque au répertoire. */
  function manqueScene(s) {
    const ms = compter(s).ms, dit = (l, quoi, ou) => l.length ? `<p class="petit doux scene-dit">${l.length === ms.length ? 'Aucun morceau n\'a' : l.length > 1 ? `${l.length} morceaux n'ont pas` : `« ${esc(l[0].titre)} » n'a pas`} encore ${quoi}. ${ou}</p>` : '';
    return (choixScene.ton ? dit(ms.filter(m => !m.ton), 'de tonalité', 'Elle se note sur la fiche du morceau.') : '') + (choixScene.grilles ? dit(ms.filter(m => !grilles(m).length), 'd\'accords', 'Ils se notent sur la fiche du morceau, dans « Structure et paroles ».') : '');
  }
  const fScene = sid => ({ rendu: () => { const s = setlist(sid); if (!s) return null; return { sur: s.nom, titre: 'Feuille de scène',
    corps: `<div class="scene"><div class="scene-vue" aria-hidden="true"></div><div>${Object.entries(SCENE).map(([k, t]) => o.coche('s-scene-choix', k, !!choixScene[k], '', t)).join('')}${manqueScene(s)}</div></div>`,
    pied: partageable() ? `<div class="suite">${bPdf(sid)}<button class="btn" type="button" data-a="s-scene-envoi" data-id="${esc(sid)}">Envoyer</button></div>` : bPdf(sid) }; },
    apres: el => { const s = setlist(sid); el.classList.add('large-f'); if (s) $('.scene-vue', el).replaceChildren(...window.Scene.apercu(pagesScene(s))); } });

  /* ---------- Actions ---------- */
  const duo = b => b.dataset.id.split(':'), changer = (x, k, v) => { if (v === '' || v == null || v === 0) delete x[k]; else x[k] = v; };
  const A = {
    'r-stop': () => { stop(); o.peindre(); }, 'r-ecoute': b => ecouter(b.dataset.id), 'r-onglet': b => { vue.onglet = b.dataset.id; o.peindre(); },
    'r-chercher': () => { vue.q = ''; o.peindre(); $('#r-q').focus(); }, 'r-chercher-fin': () => { vue.q = null; o.peindre(); $('[data-a=r-chercher]').focus(); }, 'r-filtre': b => { vue.filtre = vue.filtre === b.dataset.id ? '' : b.dataset.id; o.peindre(); },
    'r-tri': b => o.menu(b, Object.entries(TRIS).map(([k, [t]]) => [k === vue.tri ? 'ok' : 'droite', t, '', () => { vue.tri = k; o.peindre(); }])),
    'r-nouveau': () => o.ouvrir(fFicheM(null)), 'r-fiche': b => o.ouvrir(fMorceau(b.dataset.id, b.closest('#ordre') ? vue.set : '')), 'r-suite': b => { const f = o.haute(); f.s.id = b.dataset.id; f.s.ton = 0; o.peindre(); $('.f-corps', f.el).scrollTop = 0; },
    'r-modifier': b => o.ouvrir(fFicheM(morceau(b.dataset.id))), 'r-feuille': b => o.ouvrir(fFeuille(morceau(b.dataset.id))), 'r-notes': b => o.ouvrir(fNotes(morceau(b.dataset.id))), 'r-memo': b => o.ouvrir(fMemo(morceau(b.dataset.id))), 'r-setlist': b => o.ouvrir(fDans(b.dataset.id)),
    'r-mp3-ajouter': b => choisir(x => envoyer(b.dataset.id, x)),
    'r-idee': b => { const f = $('#f-r', o.haute().el).elements, x = idees[b.dataset.id]; f.t.value = x.titre; f.a.value = x.artiste; if (x.duree) f.d.value = mn(x.duree); proposer([]); f.a.focus(); },
    'r-mp3-fiche': b => { const f = o.haute(); choisir(async x => { if (await examiner(x) === null) return; f.mp3 = x; $('b', b.parentNode).textContent = x.name; $('span', b).textContent = 'Changer de fichier'; }); },
    'r-mp3-encore': b => envoyer(b.dataset.id, envois.get(b.dataset.id).fichier), 'r-mp3-arret': b => { const e = envois.get(b.dataset.id); if (!e) return; if (e.erreur) { envois.delete(b.dataset.id); o.peindre(); } else e.arret.abort(); },
    'r-mp3': b => { const m = morceau(b.dataset.id); o.menu(b, [['import', 'Remplacer le MP3', 'Choisir un autre fichier', () => choisir(x => envoyer(m.id, x))], ['export', m.audio.url ? 'Ouvrir le lien' : 'Télécharger', '', () => telecharger(m)], ['corbeille', 'Supprimer le MP3', 'Le morceau reste', () => sansMp3(m), 'danger']]); },
    'r-ton': b => { const s = o.haute().s; s.ton = (s.ton + +b.dataset.id) % 12; o.peindre(); }, 'r-accords': () => { const s = o.haute().s; s.accords = !s.accords; o.peindre(); },
    'r-niveau': b => { const m = morceau(o.haute().s.id); if (m) o.defaire(() => { m.niveau = +b.dataset.id; }); },
    'r-partie': b => { const t = $('.feuille-t', o.haute().el), i = t.selectionStart, av = t.value.slice(0, i).replace(/\s+$/, ''), ap = t.value.slice(t.selectionEnd).replace(/^\s+/, ''), tete = `${av ? av + '\n\n' : ''}# ${b.dataset.id}\n`; t.value = tete + (ap ? '\n' + ap : ''); t.focus(); t.setSelectionRange(tete.length, tete.length); },
    'r-vote': b => { const [id, v] = duo(b), m = morceau(id), k = 'v_' + moi; if (m) o.defaire(() => { if (m[k] === +v) delete m[k]; else m[k] = +v; }); },
    'r-adopter': b => { const m = morceau(b.dataset.id), u = o.defaire(() => { delete m.essai; m.niveau = m.niveau || 1; }); o.toast(`${m.titre} entre au répertoire`, 'Annuler', u); },
    'r-plus': b => { const m = morceau(b.dataset.id); o.menu(b, [['note', 'Modifier', '', () => o.ouvrir(fFicheM(m))], m.essai ? ['ok', 'Adopter', '', () => A['r-adopter'](b)] : ['bulle', "Remettre à l'essai", 'Le groupe revote', () => { const u = o.defaire(() => { m.essai = true; }); o.toast(`${m.titre} repasse à l'essai`, 'Annuler', u); }],
      ['corbeille', 'Supprimer', 'Aussi des setlists', () => { o.fermer(); if (joue === m.id) stop(); envois.get(m.id)?.arret.abort(); jeter(m.audio); const u = o.defaire(() => { const e = E(); e.morceaux.splice(e.morceaux.findIndex(x => x.id === m.id), 1); e.setlists.forEach(s => { s.items = s.items.filter(i => i.m !== m.id); }); }); o.toast(`${m.titre} supprimé`, 'Annuler', u); }, 'danger']]); },
    's-nouvelle': () => o.ouvrir(fSet(null)), 's-ajouter': b => o.ouvrir(fAjouter(b.dataset.id)), 's-poignee': () => {},
    's-scene': b => o.ouvrir(fScene(b.dataset.id)),
    's-scene-choix': b => { choixScene[b.dataset.id] = choixScene[b.dataset.id] ? 0 : 1; try { localStorage.setItem(CHOIX, JSON.stringify(choixScene)); } catch { /* stockage bloqué */ } o.peindre(); },
    's-scene-pdf': b => { const f = pdfScene(setlist(b.dataset.id)), l = document.createElement('a'), u = l.href = URL.createObjectURL(f); l.download = f.name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); o.toast(`« ${f.name} » est dans tes téléchargements`); },
    's-scene-envoi': b => { const s = setlist(b.dataset.id); navigator.share({ files: [pdfScene(s)], title: s.nom }).catch(e => { if (e?.name !== 'AbortError') o.toast("L'envoi n'a pas marché. Enregistre le PDF, puis joins-le à ton message."); }); },
    's-pause': b => { const [sid, i] = duo(b), s = setlist(sid); o.ouvrir(fPause(s, i && s.items.find(x => x.id === i))); }, 's-durees': b => o.ouvrir(fDurees(compter(setlist(b.dataset.id)).manque)),
    's-bascule': b => { const [sid, id] = duo(b), s = setlist(sid); if (s) o.defaire(() => { if (s.items.some(i => i.m === id)) s.items = s.items.filter(i => i.m !== id); else s.items.push({ id: uid('i'), m: id, pos: Math.max(0, ...s.items.map(i => i.pos)) + 1 }); }); },
    's-concert': b => { const [sid, id] = duo(b), c = E().concerts.find(x => x.id === id); if (c) o.defaire(() => { if (c.setlist === sid) delete c.setlist; else c.setlist = sid; }); },
    's-oter': b => { const s = setlist(vue.set), i = s.items.find(x => x.id === b.dataset.id); if (!i) return; const u = o.defaire(() => { s.items = s.items.filter(x => x !== i); }); o.toast(`${i.m ? morceau(i.m).titre : i.pause} retiré de la setlist`, 'Annuler', u); },
    's-plus': b => { const s = setlist(b.dataset.id); o.menu(b, [['note', 'Nom et durée visée', '', () => o.ouvrir(fSet(s))], ['cal', 'Relier à un concert', '', () => o.ouvrir(fConcerts(s.id))], ['imprimer', 'Imprimer', 'En grand, pour la scène', () => imprimer(s)],
      ['export', 'Copier la liste', 'Pour un message', async () => { try { await navigator.clipboard.writeText(enTexte(s)); o.toast('Liste copiée'); } catch { o.toast("La copie n'est pas passée. Ton navigateur la bloque."); } }],
      ['liste', 'Dupliquer', '', () => { const id = uid('s'); o.defaire(() => { E().setlists.push({ ...JSON.parse(JSON.stringify(s)), id, nom: `${s.nom} (copie)` }); }); location.hash = `setlist-${id}`; }],
      ['corbeille', 'Supprimer', '', () => { const u = o.defaire(() => { const e = E(); e.setlists.splice(e.setlists.findIndex(x => x.id === s.id), 1); e.concerts.forEach(c => { if (c.setlist === s.id) delete c.setlist; }); }); location.hash = 'setlists'; o.toast(`${s.nom} supprimée`, 'Annuler', u); }, 'danger']]); }
  };
  const FORM = {
    'r-morceau': (f, id) => {
      const m = id && morceau(id), d = secondes(f.d.value), mp3 = o.haute().mp3, u = mp3 ? m?.audio?.url || '' : f.u.value.trim(), t = f.t.value.trim(); if (!t) return; if (id && !m) return perdu();
      if (d === null) return o.toast('Écris la durée en minutes et secondes, par exemple 3:45.');
      if (u && !/^https:\/\//i.test(u)) return o.toast("Le lien de l'enregistrement doit commencer par https://.");
      const poser = x => { x.titre = t; x.artiste = f.a.value.trim(); changer(x, 'ton', f.k.value.trim()); changer(x, 'bpm', Math.round(+f.b.value) || 0); changer(x, 'duree', d); changer(x, 'accordage', f.g.value.trim()); if (!u) { if (x.audio?.url) delete x.audio; } else if (!x.audio || x.audio.url !== u) x.audio = { nom: t, url: u }; };
      if (m) { const a = m.audio; if (u && u !== a?.url && joue === m.id) stop(); o.fermer(); o.defaire(() => poser(m)); if (m.audio !== a) jeter(a); if (mp3) envoyer(m.id, mp3); return; }
      const n = { id: uid('m'), cree: Date.now(), ...(o.nom ? { par: moi } : {}), ...(vue.onglet === 'essai' ? { essai: true, ['v_' + moi]: 1 } : { niveau: 1 }) }; poser(n); o.fermer();
      const an = o.defaire(() => { E().morceaux.push(n); }); if (mp3) { o.ouvrir(fMorceau(n.id)); return envoyer(n.id, mp3); } o.toast(n.essai ? `${t} est à l'essai` : `${t} est au répertoire`, 'Annuler', an);
    },
    'r-feuille': (f, id) => { const m = morceau(id); if (!m) return perdu(); o.fermer(); o.defaire(() => changer(m, 'feuille', f.t.value.replace(/\s+$/, ''))); },
    'r-notes': (f, id) => { const m = morceau(id); if (!m) return perdu(); o.fermer(); o.defaire(() => changer(m, 'notes', f.t.value.trim())); },
    'r-memo': (f, id) => { const m = morceau(id); if (!m) return perdu(); o.fermer(); o.defaire(() => changer(m, 'memo', f.t.value.trim())); },
    'r-durees': f => {
      const l = [...f].filter(i => i.name && i.name.startsWith('d_')).map(i => [i, morceau(i.name.slice(2)), secondes(i.value)]), faux = l.find(x => x[2] === null);
      if (faux) { faux[0].focus(); return o.toast('Écris la durée en minutes et secondes, par exemple 3:45.'); }
      o.fermer(); o.defaire(() => l.forEach(([, m, d]) => { if (m && d) m.duree = d; }));
    },
    's-reglages': (f, id) => {
      const s = id && setlist(id), nom = f.n.value.trim(); if (!nom) return; if (id && !s) return perdu(); o.fermer();
      const poser = x => { x.nom = nom; changer(x, 'vise', Math.round(+f.v.value) || 0); x.ecart = Math.round(+f.e.value) || 0; };
      if (s) return void o.defaire(() => poser(s));
      const n = { id: uid('s'), items: [], ...(o.nom ? { par: moi } : {}) }; poser(n); o.defaire(() => { E().setlists.push(n); }); location.hash = `setlist-${n.id}`;
    },
    's-pause': (f, ids) => {
      const [sid, iid] = ids.split(':'), s = setlist(sid), d = secondes(f.d.value), nom = f.n.value.trim(); if (!s) return perdu(); if (!nom) return; if (d === null) return o.toast('Écris la durée en minutes et secondes, par exemple 15:00.'); o.fermer();
      o.defaire(() => { const i = iid && s.items.find(x => x.id === iid); if (i) { i.pause = nom; changer(i, 'duree', d); } else s.items.push({ id: uid('i'), pause: nom, ...(d ? { duree: d } : {}), pos: Math.max(0, ...s.items.map(x => x.pos)) + 1 }); });
    }
  };
  /* Nouveau morceau : pendant qu'on tape le titre, les morceaux du catalogue qui y ressemblent. Rien n'est imposé, une compo s'écrit comme avant. */
  let idees = [], attenteIdees, recherche;
  function proposer(l) {
    const z = $('.idees', o.haute()?.el || racine); idees = l; if (!z) return; z.hidden = !l.length;
    z.innerHTML = l.length ? l.map((x, i) => `<button type="button" data-a="r-idee" data-id="${i}"><b>${esc(x.titre)}</b><em>${esc(x.artiste)}${x.duree ? ` · ${mn(x.duree)}` : ''}</em></button>`).join('') + '<p>Catalogue Apple Music</p>' : '';
  }
  racine.addEventListener('input', e => {
    const f = e.target.form; if (e.target.name !== 't' || !f || f.dataset.f !== 'r-morceau' || f.dataset.id) return;
    clearTimeout(attenteIdees); recherche?.abort(); const q = e.target.value.trim(); if (q.length < 3) return proposer([]);
    attenteIdees = setTimeout(async () => { const r = recherche = new AbortController(); try { const l = await window.Catalogue.chercher(q, r.signal); if (!r.signal.aborted && f.isConnected) proposer(l.slice(0, 5)); } catch { if (!r.signal.aborted && f.isConnected) { proposer([]); const z = $('.idees', f); z.innerHTML = "<p>Le catalogue ne répond pas. Remplis l'artiste et la durée à la main.</p>"; z.hidden = false; } } }, 400);
  });
  racine.addEventListener('input', e => { if (e.target.id === 'r-q') { vue.q = e.target.value; $('#r-liste').innerHTML = listeMorceaux(); } });

  const I = window.ImportMorceaux({ ...o, essai: () => vue.onglet === 'essai', vers: essai => { vue.onglet = essai ? 'essai' : 'adopte'; vue.filtre = ''; o.peindre(); } });
  Object.assign(A, I.A); Object.assign(FORM, I.FORM);

  return { A, FORM, occupe: () => !!tire, aller: h => { const m = h.match(/^#setlist-([\w-]+)$/); if (m) vue.set = m[1]; if (h === '#repertoire') I.reprendre(); }, peindre: p => ({ repertoire: peindreRepertoire, setlists: peindreSetlists, setlist: peindreSetlist }[p])(),
    titre: p => p === 'repertoire' ? 'Répertoire' : p === 'setlist' && setlist(vue.set) ? setlist(vue.set).nom : 'Setlists', echap: () => { if (vue.q === null) return false; A['r-chercher-fin'](); return true; } };
};
