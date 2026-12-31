/* Le calendrier du groupe : concerts, répètes, événements, absences, dispos.
   Données : E.concerts (partagés avec les pistes), E.series (répètes qui reviennent), E.agenda (dates seules et écarts d'une série), E.absences (des périodes), E.dispos (un jour et une personne, « Prénom@date »).
   Chacun peut répondre pour un autre : « par » garde alors le nom de celui qui l'a noté.
   La réponse de chacun est un champ à part, « r_Prénom » : deux membres qui répondent en même temps ne s'écrasent pas.
   Une date de série a pour identifiant « série@date ». Elle n'est enregistrée que si elle s'écarte de la série. */
window.Agenda = outil => {
  'use strict';
  const { $, $$, esc, ico, uid, plat, url, pl, iso, auj, jour, ouvrir, fermer, haute, menu, toast, defaire, telecharger, coche, etat, lieux, coords, telHref, G, moi, partage } = outil;
  const ROUTE = [['17:00', 'Arrivée, déchargement'], ['17:30', 'Balances'], ['19:00', 'Repas'], ['20:00', 'Ouverture des portes'], ['21:00', 'Début du set'], ['22:30', 'Fin du set'], ['23:00', 'Démontage, chargement']];
  /* L'adresse d'un lieu contient souvent déjà sa ville. */
  const avecVille = (adr, ville) => [adr, ville && !(adr || '').includes(ville) && ville].filter(Boolean).join(', '), adresse = l => l ? avecVille(l.adr, l.ville) : '';
  const PLACE = { adresse: 'Adresse', parking: 'Parking', loge: 'Loge', repas: 'Repas', hebergement: 'Hébergement', cachet: 'Cachet ou défraiement' };
  const CATS = ['Photo, vidéo', "Moment d'équipe", 'Réunion', 'Événement'];
  const FILTRES = { tout: 'Tout', concert: 'Concerts', repet: 'Répètes', evt: 'Événements' };
  const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  const vue = { mois: auj().slice(0, 7), filtre: 'tout', dispos: false, qui: moi, note: 'oui' };

  /* ---------- Dates ---------- */
  const midi = d => new Date(d + 'T12:00');
  const plus = (d, n) => { const x = midi(d); x.setDate(x.getDate() + n); return iso(x); };
  const rangJour = d => (midi(d).getDay() + 6) % 7;
  const ecartJours = (a, b) => Math.round((midi(b) - midi(a)) / 864e5);
  const long = d => midi(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', ...(d.slice(0, 4) === auj().slice(0, 4) ? {} : { year: 'numeric' }) }).replace(/ 1 /, ' 1er ');
  const maju = s => s.charAt(0).toUpperCase() + s.slice(1);
  const nomMois = m => maju(midi(m + '-01').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }));
  const h = t => t ? t.replace(/^0/, '').replace(':', ' h ').replace(/ 00$/, '') : '';
  const horaire = x => x.heure ? h(x.heure) + (x.fin ? ` à ${h(x.fin)}` : '') : '';
  const minutes = t => { const [a, b] = t.split(':').map(Number); return a * 60 + b + (a < 6 ? 1440 : 0); }; // la nuit suit la soirée
  const periode = x => x.au && x.au > x.date ? `Du ${jour(x.date)} au ${jour(x.au)}` : maju(long(x.date));

  /* ---------- Ce qui tombe entre deux dates ---------- */
  const deConcert = c => ({ ref: 'c/' + c.id, genre: 'concert', o: c, date: c.date, heure: c.heure, fin: '', nom: c.nom, ville: c.ville, annule: c.statut === 'annule', option: c.statut === 'option' });
  const deDate = a => ({ ref: 'a/' + a.id, genre: a.genre, o: a, date: a.date, au: a.au, heure: a.heure, fin: a.fin, nom: a.nom || 'Répète', ville: a.ville, annule: !!a.annule });
  const deSerie = (s, d) => {
    const o = etat().agenda.find(a => a.id === `${s.id}@${d}`) || {}, p = k => k in o ? o[k] : s[k];
    return { ref: `s/${s.id}@${d}`, genre: 'repet', o, serie: s, date: d, heure: p('heure'), fin: p('fin'), nom: s.nom || 'Répète', ville: p('ville'), annule: !!o.annule, seule: ['heure', 'fin', 'ville'].some(k => k in o) };
  };
  const tombe = (s, d) => d >= s.date && (!s.jusque || d <= s.jusque) && ecartJours(s.date, d) % (7 * s.pas) === 0;
  function entre(a, b) {
    const E = etat(), r = [...E.concerts.map(deConcert), ...E.agenda.filter(x => !x.serie).map(deDate)].filter(x => x.date <= b && (x.au || x.date) >= a);
    for (const s of E.series) {
      const pas = 7 * s.pas, n = ecartJours(s.date, a);
      for (let d = n > 0 ? plus(s.date, Math.ceil(n / pas) * pas) : s.date; d <= b && (!s.jusque || d <= s.jusque); d = plus(d, pas)) r.push(deSerie(s, d));
    }
    return r.sort((x, y) => (x.date + (x.heure || '99')).localeCompare(y.date + (y.heure || '99')) || x.nom.localeCompare(y.nom, 'fr'));
  }
  function trouver(ref) {
    const E = etat(), i = ref.indexOf('/'), t = ref.slice(0, i), id = ref.slice(i + 1);
    if (t === 'c') { const c = E.concerts.find(x => x.id === id); return c && deConcert(c); }
    if (t === 'a') { const a = E.agenda.find(x => x.id === id); return a && deDate(a); }
    const [sid, d] = id.split('@'), s = E.series.find(x => x.id === sid); return s && tombe(s, d) ? deSerie(s, d) : null;
  }
  /* L'objet à modifier : une date de série n'existe qu'à partir de son premier écart. */
  function ecrire(x) {
    if (!x.serie) return x.o;
    const E = etat(), id = `${x.serie.id}@${x.date}`; let o = E.agenda.find(a => a.id === id);
    if (!o) { o = { id, serie: x.serie.id, genre: 'repet', date: x.date }; E.agenda.push(o); }
    return o;
  }
  const absents = (a, b = a) => etat().absences.filter(x => x.du <= b && x.au >= a);
  const nomsAbsents = (a, b) => [...new Set(absents(a, b).map(x => x.qui))];

  /* ---------- Présences ---------- */
  const membres = () => [...new Set([...partage.membres(), moi])]; // les musiciens affichés sur le site
  const reponse = (x, qui) => x.o['r_' + qui] || (nomsAbsents(x.date, x.au || x.date).includes(qui) ? 'non' : '') || (x.serie && x.serie['r_' + qui]) || '';
  const presences = x => { const p = { oui: [], non: [], '': [] }; membres().forEach(m => p[reponse(x, m)].push(m)); return p; };
  const liste = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1];

  /* ---------- Dispos ---------- */
  /* Un jour n'a qu'une réponse par personne : « oui », « non » (une absence le couvre) ou rien. L'absence l'emporte. */
  const dispo = (qui, d) => nomsAbsents(d).includes(qui) ? 'non' : etat().dispos.some(x => x.id === `${qui}@${d}`) ? 'oui' : '';
  const dispos = d => membres().filter(m => dispo(m, d) === 'oui');
  const parMoi = qui => qui === moi ? {} : { par: moi };
  const oterDispos = (qui, du, au) => { const E = etat(); E.dispos = E.dispos.filter(x => !(x.qui === qui && x.d >= du && x.d <= au)); };
  function noterJour(qui, d, r) {
    const E = etat(), avant = dispo(qui, d), veille = plus(d, -1), lendemain = plus(d, 1); if (avant === r) return;
    oterDispos(qui, d, d);
    /* Sortir un jour d'une longue absence la raccourcit ou la coupe en deux. */
    if (avant === 'non') for (const a of absents(d).filter(x => x.qui === qui)) {
      const debut = a.du < d, fin = a.au > d;
      if (debut && fin) { E.absences.push({ ...a, id: uid('ab'), du: lendemain }); a.au = veille; } else if (debut) a.au = veille; else if (fin) a.du = lendemain; else E.absences = E.absences.filter(x => x !== a);
    }
    if (r === 'oui') E.dispos.push({ id: `${qui}@${d}`, qui, d, ...parMoi(qui) });
    /* Des jours qui se suivent font une seule absence. */
    if (r === 'non') {
      const voisines = E.absences.filter(a => a.qui === qui && !a.motif && (a.par || '') === (parMoi(qui).par || '')), g = voisines.find(a => a.au === veille), f = voisines.find(a => a.du === lendemain);
      if (g) { g.au = f ? f.au : d; if (f) E.absences = E.absences.filter(a => a !== f); } else if (f) f.du = d; else E.absences.push({ id: uid('ab'), qui, du: d, au: d, ...parMoi(qui) });
    }
  }

  /* ---------- Le calendrier ---------- */
  const garde = x => vue.filtre === 'tout' || x.genre === vue.filtre;
  const ICONE = { concert: 'cafe-concert', repet: 'reveil', evt: 'asso' };
  const etiquette = x => x.annule ? 'Annulé' : x.option ? 'À confirmer' : '';
  const classe = x => `${x.genre} ${x.annule ? 'annule' : ''} ${x.option ? 'option' : ''}`;
  const rang = (x, avecDate = true) => {
    const p = x.genre === 'concert' ? null : presences(x), pas = x.genre === 'concert' && !x.annule ? nomsAbsents(x.date) : [];
    return `<button class="rang ag-rang ${classe(x)}" type="button" data-a="ag-voir" data-id="${esc(x.ref)}"><span class="ag-date"><b>${midi(x.date).getDate()}</b>${midi(x.date).toLocaleDateString('fr-FR', { month: 'short' })}</span><span><b>${esc(x.nom)}</b><em>${esc([avecDate ? maju(midi(x.date).toLocaleDateString('fr-FR', { weekday: 'long' })) : '', horaire(x), x.ville].filter(Boolean).join(' · '))}</em>${pas.length ? `<i class="danger">${esc(liste(pas))} pas dispo</i>` : p && !x.annule && x.date >= auj() && !reponse(x, moi) ? '<i class="ag-attend">Tu n\'as pas répondu</i>' : ''}</span><span class="tag">${etiquette(x) || (p ? `${p.oui.length}/${membres().length}` : '')}</span></button>`;
  };
  const teteMois = (m, ce) => `<div class="ag-tete"><h2 aria-live="polite">${nomMois(m)}</h2>${ce ? '' : '<button class="btn contour" type="button" data-a="ag-mois" data-id="0">Aujourd\'hui</button>'}<button class="rond ag-avant" type="button" data-a="ag-mois" data-id="-1" aria-label="Mois précédent">${ico('droite', 18)}</button><button class="rond" type="button" data-a="ag-mois" data-id="1" aria-label="Mois suivant">${ico('droite', 18)}</button></div>
        <div class="ag-noms" aria-hidden="true">${JOURS.map(j => `<span>${j.slice(0, 3)}</span>`).join('')}</div>`;
  function peindre(el) {
    if (vue.dispos) return peindreDispos(el);
    const m = vue.mois, un = m + '-01', debut = plus(un, -rangJour(un)), [an, mo] = m.split('-').map(Number), dernier = iso(new Date(an, mo, 0)), n = Math.ceil((rangJour(un) + +dernier.slice(8)) / 7) * 7;
    const fin = plus(debut, n - 1), xs = entre(debut, fin).filter(garde), ce = m === auj().slice(0, 7), suite = (ce ? entre(auj(), plus(auj(), 120)) : entre(un, dernier)).filter(garde).slice(0, ce ? 12 : 60);
    const cases = Array.from({ length: n }, (_, i) => plus(debut, i)).map(d => {
      const ev = xs.filter(x => x.date <= d && (x.au || x.date) >= d), abs = nomsAbsents(d), tous = d >= auj() && !abs.length && dispos(d).length === membres().length;
      return `<button class="ag-jour ${d.slice(0, 7) === m ? '' : 'hors'} ${d === auj() ? 'auj' : ''}" type="button" data-a="ag-jour" data-id="${d}" aria-label="${esc([long(d), ...ev.map(x => x.nom + (x.annule ? ', annulé' : '')), abs.length ? `${liste(abs)} pas dispo` : '', tous ? 'Tout le groupe est dispo' : ''].filter(Boolean).join('. '))}"><span class="ag-n">${+d.slice(8)}</span>${ev.slice(0, 3).map(x => `<span class="ag-evt ${classe(x)}">${x.heure ? `<small>${esc(h(x.heure))}</small> ` : ''}${esc(x.nom)}</span>`).join('')}${ev.length > 3 ? `<span class="ag-plus">+${ev.length - 3}</span>` : ''}${abs.length ? `<span class="ag-abs">Sans ${esc(liste(abs))}</span>` : tous ? '<span class="ag-abs ag-tous">Tous dispo</span>' : ''}</button>`;
    });
    const absences = etat().absences.filter(a => a.au >= auj()).sort((a, b) => a.du.localeCompare(b.du));
    el.innerHTML = `<div class="tete"><h1>Calendrier</h1><button class="btn ag-mode" type="button" data-a="ag-dispos">Dispos</button><button class="btn or" type="button" data-a="ag-ajouter" aria-label="Ajouter au calendrier" aria-haspopup="menu">${ico('plus', 20)}<span>Ajouter</span></button></div>
      <div class="filtres">${Object.entries(FILTRES).map(([k, t]) => `<button class="puce" type="button" data-a="ag-filtre" data-id="${k}" aria-pressed="${vue.filtre === k}">${t}</button>`).join('')}</div>
      <div class="ag-duo"><section aria-label="Calendrier">${teteMois(m, ce)}<div class="ag-grille">${cases.join('')}</div></section>
      <section class="ag-suite"><h2>${ce ? 'À venir' : 'Ce mois-ci'}</h2>${suite.map(x => rang(x)).join('') || '<p class="vide">Rien de prévu.</p>'}
        <p class="sur sec">Absences à venir</p>${absences.map(rangAbs).join('')}
        <button class="rg" type="button" data-a="ag-absent"><span class="vig">${ico('plus')}</span><span><b>Noter une absence</b><em>La tienne ou celle d'un autre membre</em></span></button>
        <button class="rg" type="button" data-a="ag-tel"><span class="vig">${ico('cal')}</span><span><b>Dans mon agenda</b><em>Sur ton téléphone, mis à jour tout seul</em></span></button>
        <button class="rg" type="button" data-a="ag-rappels"><span class="vig">${ico('mail')}</span><span><b>Rappels par mail</b><em>La veille, et avant si tu n'as pas répondu</em></span></button></section></div>`;
  }
  const periodeAbs = a => a.au > a.du ? `Du ${a.du.slice(0, 7) === a.au.slice(0, 7) ? jourCourt(a.du).replace(/^\S+ /, '') : a.du.slice(0, 4) === a.au.slice(0, 4) ? jour(a.du).replace(/ \d{4}$/, '') : jour(a.du)} au ${jour(a.au)}` : maju(long(a.du));
  const detail = a => [a.motif, a.par ? `noté par ${a.par}` : ''].filter(Boolean).join(' · ');
  const rangAbs = a => `<div class="rg"><span class="vig">${ico('x', 18)}</span><span><b>${esc(a.qui)} · ${periodeAbs(a)}</b>${detail(a) ? `<em>${esc(maju(detail(a)))}</em>` : ''}</span><button class="rond" type="button" data-a="ag-abs-retire" data-id="${esc(a.id)}" aria-label="Retirer cette absence de ${esc(a.qui)}">${ico('corbeille', 17)}</button></div>`;

  /* ---------- Le mode « Dispos » : on choisit qui, puis on touche les jours ---------- */
  const moiDabord = () => [moi, ...membres().filter(m => m !== moi)];
  const joursDuMois = m => { const [a, b] = m.split('-').map(Number); return Array.from({ length: new Date(a, b, 0).getDate() }, (_, i) => `${m}-${String(i + 1).padStart(2, '0')}`).filter(d => d >= auj()); };
  const jourCourt = d => maju(midi(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' }).replace(/ 1$/, ' 1er'));
  function peindreDispos(el) {
    const m = vue.mois, qui = vue.qui, un = m + '-01', debut = plus(un, -rangJour(un)), js = joursDuMois(m), [an, mo] = m.split('-').map(Number), n = Math.ceil((rangJour(un) + new Date(an, mo, 0).getDate()) / 7) * 7, tous = membres().length, xs = entre(debut, plus(debut, n - 1)).filter(x => !x.annule);
    const cases = Array.from({ length: n }, (_, i) => plus(debut, i)).map(d => {
      if (d.slice(0, 7) !== m) return '<span class="ag-jour hors" aria-hidden="true"></span>';
      const r = dispo(qui, d), k = dispos(d).length, ev = xs.filter(x => x.date <= d && (x.au || x.date) >= d), t = { oui: 'Dispo', non: 'Pas dispo', '': '' }[r];
      return `<button class="ag-jour ag-di ${r} ${d === auj() ? 'auj' : ''}" type="button" data-a="ag-di" data-id="${d}" ${d < auj() ? 'disabled' : ''} aria-label="${esc([long(d), t ? `${qui} : ${t.toLowerCase()}` : `${qui} n'a rien noté`, `${k} sur ${tous} dispo`, ...ev.map(x => x.nom)].join('. '))}"><span class="ag-n">${+d.slice(8)}</span>${ev.slice(0, 1).map(x => `<span class="ag-evt ${classe(x)}">${esc(x.nom)}</span>`).join('')}<span class="ag-r">${t}</span>${k && d >= auj() ? `<span class="ag-k">${k}/${tous}</span>` : ''}</button>`;
    });
    const bonnes = js.filter(d => dispos(d).length && libre(d)).map(d => ({ d, la: dispos(d) })).sort((a, b) => b.la.length - a.la.length || a.d.localeCompare(b.d)).slice(0, 8);
    const puce = (a, id, on, t, cls = '') => `<button class="puce ${cls}" type="button" data-a="${a}" data-id="${esc(id)}" aria-pressed="${on}">${esc(t)}</button>`;
    el.innerHTML = `<div class="tete"><h1>Dispos</h1><button class="btn or ag-fini" type="button" data-a="ag-dispos">Terminé</button></div>
      <div class="ag-regles"><div role="group" aria-labelledby="ag-q"><p class="sur" id="ag-q">Pour qui ?</p><div class="choix">${moiDabord().map(k => puce('ag-qui', k, k === qui, k)).join('')}</div></div>
        <div role="group" aria-labelledby="ag-w"><p class="sur" id="ag-w">Tu notes les jours où ${qui === moi ? 'tu es' : esc(qui) + ' est'}</p><div class="choix">${puce('ag-note', 'oui', vue.note === 'oui', 'Dispo', 'ag-oui')}${puce('ag-note', 'non', vue.note === 'non', 'Pas dispo', 'ag-non')}</div></div></div>
      <p class="petit doux ag-aide">Touche un jour pour le noter, retouche-le pour l'effacer. Tout le groupe voit les réponses.</p>
      <div class="ag-duo"><section aria-label="Dispos de ${esc(qui)}">${teteMois(m, m === auj().slice(0, 7))}<div class="ag-grille">${cases.join('')}</div>
        ${js.length ? `<div class="ag-remplir"><span class="petit doux">Remplir les jours encore vides :</span><button class="btn contour" type="button" data-a="ag-remplir" data-id="we">Vendredis et samedis</button><button class="btn contour" type="button" data-a="ag-remplir" data-id="mois">Tout le mois</button></div>` : ''}</section>
      <section class="ag-suite"><h2>Les meilleures dates</h2>${bonnes.map(({ d, la }) => { const manque = membres().filter(k => !la.includes(k)); return `<button class="rg" type="button" data-a="ag-jour" data-id="${d}"><span><b>${jourCourt(d)}</b><em>${!manque.length ? 'Tout le groupe est dispo' : la.length > manque.length ? `Pas de réponse de ${esc(liste(manque))}` : `Dispo : ${esc(liste(la))}`}</em></span><span class="fin ${manque.length ? '' : 'ag-ok'}">${la.length}/${tous}</span></button>`; }).join('') || '<p class="vide">Personne n\'a encore noté de dispo ce mois-ci.</p>'}
        <p class="sur sec">Qui a répondu ce mois-ci</p>${moiDabord().map(k => { const o = js.filter(d => dispo(k, d) === 'oui').length, p = js.filter(d => dispo(k, d) === 'non').length; return `<div class="rg"><span><b>${esc(k)}</b><em>${o || p ? [o ? `${pl(o, 'jour')} dispo` : '', p ? `${pl(p, 'jour')} pas dispo` : ''].filter(Boolean).join(', ') : 'Rien noté'}</em></span></div>`; }).join('')}</section></div>`;
  }
  /* Sur la feuille d'un jour, la réponse de chacun se note directement. */
  const rangQui = (m, d) => {
    const r = dispo(m, d), a = absents(d).find(x => x.qui === m), o = r === 'oui' && etat().dispos.find(x => x.id === `${m}@${d}`), t = a ? [a.au > a.du ? periodeAbs(a) : '', detail(a)].filter(Boolean).join(' · ') : o ? detail(o) : '';
    const b = (v, x, cls) => `<button class="puce ${cls}" type="button" data-a="ag-di-jour" data-id="${d}" data-q="${esc(m)}" data-r="${v}" aria-pressed="${r === v}" aria-label="${esc(m)} : ${x.toLowerCase()}">${x}</button>`;
    return `<div class="rg ag-qui"><span><b>${esc(m)}</b>${t ? `<em>${esc(maju(t))}</em>` : ''}</span><span class="ag-deux">${b('oui', 'Dispo', 'ag-oui')}${b('non', 'Pas dispo', 'ag-non')}</span></div>`;
  };

  /* ---------- Feuilles ---------- */
  const fJour = d => ({ rendu: () => {
    const xs = entre(d, d), ab = absents(d);
    return { sur: 'Calendrier', titre: maju(long(d)), corps: (xs.map(x => rang(x, false)).join('') || '<p class="doux">Rien de prévu ce jour-là.</p>') + (d >= auj() ? `<p class="sur sec">Qui est dispo ?</p>${moiDabord().map(m => rangQui(m, d)).join('')}` : ab.length ? `<p class="sur sec">Pas dispo</p>${ab.map(rangAbs).join('')}` : ''), pied: `<button class="btn or large" type="button" data-a="ag-ajouter" data-id="${d}" aria-haspopup="menu">${ico('plus')}Ajouter</button>` };
  } });

  const ligne = (a, x, i, t, s, fin, plusAttr = '') => `<button class="rg" type="button" data-a="${a}" data-id="${esc(x.ref)}" ${plusAttr}><span class="vig">${ico(i)}</span><span><b>${esc(t)}</b>${s ? `<em class="ag-pre">${esc(s)}</em>` : ''}</span>${fin ? `<span class="fin">${fin}</span>` : ''}</button>`;
  /* La setlist et les morceaux viennent du répertoire. Un concert garde la même setlist que dans « Setlists ». */
  const setlist = x => etat().setlists.find(s => s.id === x.o.setlist);
  const travail = x => (x.o.morceaux || []).map(id => etat().morceaux.find(m => m.id === id)).filter(Boolean);
  const ligneSet = x => { const s = setlist(x); return ligne('ag-setlist', x, 'liste', s ? s.nom : 'Choisir une setlist', s ? `${s.items.filter(i => i.m).length} morceaux` : '', s ? 'Ouvrir ou changer' : '', 'aria-haspopup="menu"'); };
  const fMorceaux = ref => ({ ref, rendu: () => { const x = trouver(ref); if (!x) return null; const la = new Set(x.o.morceaux || []); return { sur: x.nom, titre: 'À retravailler', corps: etat().morceaux.filter(m => !m.essai).sort((a, b) => (a.niveau || 0) - (b.niveau || 0) || a.titre.localeCompare(b.titre, 'fr')).map(m => coche('ag-morceau', m.id, la.has(m.id), '', m.titre, m.artiste || '')).join('') || '<p class="doux">Le répertoire est vide.</p>', pied: '<button class="btn or large" type="button" data-a="fermer">Terminé</button>' }; } });
  /* « Prochaines dates » du site public. L'administration garde la main : rien n'est en ligne avant « Publier ». */
  const surSite = x => {
    const la = partage.site.etat(x.o), pret = !x.annule && !x.option;
    if (x.date < auj() || (!la && !pret)) return '';
    const note = !la ? 'Il s\'ajoute aux « Prochaines dates », à publier ensuite' : !pret ? `Encore sur le site alors qu'il est ${x.annule ? 'annulé' : 'à confirmer'}` : la === 'change' ? 'La date, l\'heure ou le lieu ont changé depuis' : 'Dans les « Prochaines dates »';
    return `<h3 class="ag-sec">Sur le site</h3>${coche('ag-site', x.ref, !!la, 'asso', 'Afficher ce concert', note)}${la === 'change' && pret ? `<button class="btn contour" type="button" data-a="ag-site-maj" data-id="${esc(x.ref)}">Mettre à jour sur le site</button>` : ''}`;
  };
  const fVoir = ref => ({ ref, rendu: () => {
    const x = trouver(ref); if (!x) return null;
    const o = x.o, passe = (x.au || x.date) < auj(), ab = nomsAbsents(x.date, x.au || x.date), l = x.genre === 'concert' && lieux().get(o.lieu);
    const outils = `<button class="rond" type="button" data-a="ag-plus" data-id="${esc(ref)}" aria-label="Plus d'actions" aria-haspopup="menu">${ico('points', 20)}</button>`;
    const tete = `<p class="ag-quand">${esc(periode(x))}${x.heure ? `<br>${esc(horaire(x))}` : ''}</p>${x.ville ? `<p class="doux">${esc(x.ville)}</p>` : ''}${etiquette(x) ? `<p class="ag-statut ${classe(x)}">${x.annule ? (x.genre === 'concert' ? 'Concert annulé' : 'Date annulée') : 'À confirmer'}</p>` : ''}`;
    if (x.genre === 'concert') {
      const r = [...(o.route || [])].sort((a, b) => minutes(a.h) - minutes(b.h)), place = o.place || {}, adr = place.adresse || adresse(l) || '', c = l ? coords(l) : {};
      return { sur: 'Concert', titre: x.nom, outils, corps: `${tete}${ab.length && !x.annule ? `<p class="ag-alerte danger">${esc(liste(ab))} pas dispo ce jour-là</p>` : ''}${x.annule || passe || !dispos(x.date).length ? '' : `<p class="ag-ligne"><span>Dispo</span><b class="ag-ok">${esc(dispos(x.date).length === membres().length ? 'Tout le groupe' : liste(dispos(x.date)))}</b></p>`}
        ${x.option ? `<button class="btn or large" type="button" data-a="ag-statut" data-id="${esc(ref)}" data-s="" style="margin-top:14px">${ico('ok')}Confirmer la date</button>` : ''}
        ${o.duree ? `<p class="petit doux" style="margin-top:10px">Durée demandée : ${esc(o.duree)} min</p>` : ''}
        <div class="ligne-h ag-sec"><h3>Feuille de route</h3><button class="voir petit" type="button" data-a="ag-etape" data-id="${esc(ref)}">${ico('plus', 16)}Une étape</button></div>
        ${r.map(e => `<button class="rg ag-etape" type="button" data-a="ag-etape" data-id="${esc(ref)}" data-e="${esc(e.id)}"><b class="ag-h">${esc(h(e.h))}</b><span>${esc(e.t)}</span></button>`).join('') || `<p class="doux">Pas encore d'horaires.</p><button class="btn contour" type="button" data-a="ag-type" data-id="${esc(ref)}" style="margin-top:10px">Charger un déroulé type</button>`}
        <h3 class="ag-sec">Setlist</h3>${ligneSet(x)}
        <div class="ligne-h ag-sec"><h3>Sur place</h3><button class="voir petit" type="button" data-a="ag-place" data-id="${esc(ref)}">Modifier</button></div>
        ${adr ? `<a class="rg" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(adr)}"><span class="vig">${ico('autre')}</span><span><b>${esc(adr)}</b></span><span class="fin">Itinéraire</span></a>` : ''}
        ${Object.entries(PLACE).filter(([k]) => k !== 'adresse' && place[k]).map(([k, t]) => `<p class="ag-ligne"><span>${t}</span>${esc(place[k])}</p>`).join('') || (adr ? '' : '<p class="doux">Adresse, parking, loge, repas : rien de noté.</p>')}
        ${c.tel ? `<a class="rg" href="${esc(telHref(c.tel))}"><span class="vig">${ico('tel')}</span><span><b>${esc(c.tel)}</b></span><span class="fin">Appeler</span></a>` : ''}
        ${l ? `<button class="rg" type="button" data-a="lieu" data-id="${esc(l.id)}"><span class="vig">${ico(l.type || 'autre')}</span><span><b>La fiche du lieu</b><em>Contacts, avis, notes</em></span>${ico('droite', 16)}</button>` : ''}
        <h3 class="ag-sec">Notes</h3>${ligne('ag-texte', x, 'note', o.notes ? 'À savoir' : 'Ajouter une note', o.notes, o.notes ? 'Modifier' : '', 'data-c="notes"')}
        ${surSite(x)}
        ${x.annule ? '' : `<h3 class="ag-sec">Prévenir</h3>${ligne('ag-message', x, 'envoi', 'Envoyer le récap au groupe', 'Horaires, adresse et déroulé', '')}`}` };
    }
    const p = presences(x), mienne = reponse(x, moi), groupe = (t, ms, cls) => ms.length ? `<p class="ag-ligne"><span>${t}</span><b class="${cls}">${esc(liste(ms))}</b></p>` : '';
    return { sur: x.genre === 'repet' ? (x.serie ? `Répète, ${x.serie.pas > 1 ? `un ${JOURS[rangJour(x.serie.date)]} sur deux` : `tous les ${JOURS[rangJour(x.serie.date)]}s`}` : 'Répète') : o.cat || 'Événement', titre: x.nom, outils, corps: `${tete}${x.seule ? '<p class="petit doux">Cette date a ses propres horaires ou son propre lieu.</p>' : ''}
      ${x.annule ? '' : `<div class="ag-rep" role="group" aria-label="Ta réponse"><button class="btn ${mienne === 'oui' ? 'or' : ''}" type="button" data-a="ag-rep" data-id="${esc(ref)}" data-r="oui" aria-pressed="${mienne === 'oui'}">Je viens</button><button class="btn ${mienne === 'non' ? 'non' : ''}" type="button" data-a="ag-rep" data-id="${esc(ref)}" data-r="non" aria-pressed="${mienne === 'non'}">Je peux pas</button></div>
      <h3 class="ag-sec">Présences, ${p.oui.length}/${membres().length}</h3>${groupe('Vient', p.oui, '')}${groupe('Ne vient pas', p.non, 'danger')}${groupe('Pas répondu', p[''].map(m => !passe && dispo(m, x.date) === 'oui' ? `${m} (dispo)` : m), 'doux')}`}
      ${absents(x.date, x.au || x.date).filter(a => a.motif).map(a => `<p class="petit doux">${esc(a.qui)} : ${esc(a.motif)}</p>`).join('')}
      ${x.genre === 'repet' ? `<h3 class="ag-sec">Au programme</h3>${ligneSet(x)}${travail(x).map(m => `<button class="rg" type="button" data-a="r-fiche" data-id="${esc(m.id)}"><span class="vig">${ico('musique')}</span><span><b>${esc(m.titre)}</b><em>${esc(m.artiste || '')}</em></span>${ico('droite', 16)}</button>`).join('')}${ligne('ag-morceaux', x, 'plus', travail(x).length ? 'Changer les morceaux' : 'Choisir des morceaux à retravailler', '', '')}${ligne('ag-texte', x, 'note', o.programme ? 'À savoir' : 'Ajouter une note', o.programme, o.programme ? 'Modifier' : '', 'data-c="programme"')}` : ''}
      ${x.genre === 'repet' && x.date <= auj() ? `<h3 class="ag-sec">Bilan</h3>${ligne('ag-texte', x, 'ok', o.bilan ? 'Ce qu\'on a fait' : 'Noter le bilan', o.bilan || 'Temps de travail, morceaux au point', o.bilan ? 'Modifier' : '', 'data-c="bilan"')}` : ''}
      ${x.genre === 'evt' ? `<h3 class="ag-sec">Notes</h3>${ligne('ag-texte', x, 'note', o.notes ? 'À savoir' : 'Ajouter une note', o.notes, o.notes ? 'Modifier' : '', 'data-c="notes"')}` : ''}
      ${x.annule || passe ? '' : `<h3 class="ag-sec">Prévenir</h3>${ligne('ag-message', x, 'envoi', p[''].length ? 'Relancer ceux qui n\'ont pas répondu' : 'Prévenir le groupe', p[''].length ? liste(p['']) : 'Message prêt à envoyer', '')}`}` };
  } });

  const ch = (t, n, v = '', type = 'text', attr = '') => `<label class="ch">${t}<input name="${n}" type="${type}" autocomplete="off" value="${esc(v ?? '')}" ${attr}></label>`;
  const puces = (n, v, opts) => `<div class="choix" data-choix="${n}">${opts.map(([k, t]) => `<button class="puce" type="button" data-a="ag-choix" data-id="${esc(k)}" aria-pressed="${String(k) === String(v)}">${esc(t)}</button>`).join('')}<input type="hidden" name="${n}" value="${esc(v)}"></div>`;
  const deja = '<p class="ag-deja petit" role="status"></p>';
  const endroits = genre => { const E = etat(); return [...new Set([...E.series, ...E.agenda].filter(a => a.genre === genre || genre === 'repet').map(a => a.ville).filter(Boolean))]; };
  /* genre : concert, repet, evt. « quoi » : la date ouverte, ou rien pour une création. « toute » : on modifie la série entière. */
  const fSaisie = (genre, { x, d, toute, copie } = {}) => ({ fixe: true, saisie: true, x, toute, copie, rendu: () => {
    const s = toute ? x.serie : x || {}, o = (x && x.o) || {}, date = copie ? '' : toute ? x.serie.date : (x && x.date) || d || '';
    const serieSeule = x && x.serie && !toute;
    const champs = genre === 'concert' ? `${ch('La salle', 'nom', s.nom, 'text', 'required maxlength="120" list="ag-salles"')}<datalist id="ag-salles">${[...lieux().values()].filter(l => l.mien || /^l/.test(l.id)).slice(0, 300).map(l => `<option value="${esc(l.nom)}">${esc(l.ville || '')}</option>`).join('')}</datalist>${ch('Ville', 'ville', s.ville, 'text', 'maxlength="80"')}${ch('Date', 'date', date, 'date', 'required')}${deja}${ch('Heure du set (facultatif)', 'heure', s.heure, 'time')}${ch('Durée demandée en minutes (facultatif)', 'duree', o.duree, 'number', 'min="5" max="600"')}<p class="petit">La date est</p>${puces('statut', copie || !x ? '' : o.statut === 'option' ? 'option' : '', [['', 'Confirmée'], ['option', 'À confirmer']])}`
      : genre === 'evt' ? `${ch('Quoi ?', 'nom', s.nom, 'text', 'required maxlength="120" placeholder="Séance photo, repas de fin de saison"')}${puces('cat', o.cat || 'Événement', CATS.map(c => [c, c]))}${ch('Date', 'date', date, 'date', 'required')}${deja}${ch('Jusqu\'au (facultatif)', 'au', copie ? '' : o.au, 'date')}${ch('Heure (facultatif)', 'heure', s.heure, 'time')}${ch('Où ? (facultatif)', 'ville', s.ville, 'text', 'maxlength="120"')}`
      : `${!x ? puces('pas', '0', [['0', 'Une fois'], ['1', 'Chaque semaine'], ['2', 'Une semaine sur deux']]) : toute ? puces('pas', s.pas, [['1', 'Chaque semaine'], ['2', 'Une semaine sur deux']]) : ''}
        ${serieSeule ? '' : `${ch(toute ? 'À partir du' : 'Date', 'date', date, 'date', 'required')}${deja}`}${ch('De', 'heure', x ? s.heure : '20:00', 'time', 'required')}${ch('À (facultatif)', 'fin', x ? s.fin : '23:00', 'time')}${ch('Où ? (facultatif)', 'ville', x ? s.ville : endroits('repet').slice(-1)[0] || '', 'text', 'maxlength="120" list="ag-ou"')}<datalist id="ag-ou">${endroits('repet').map(v => `<option value="${esc(v)}">`).join('')}</datalist>
        ${!x || toute ? `<div data-serie ${toute ? '' : 'hidden'}>${ch('Jusqu\'au (facultatif)', 'jusque', toute ? s.jusque : '', 'date')}</div>` : ''}<p class="ag-apercu petit" role="status"></p>`;
    return { sur: x && !copie ? x.nom : 'Calendrier', titre: copie ? 'Dupliquer le concert' : toute ? 'Modifier la série' : x ? 'Modifier cette date' : { concert: 'Un concert', repet: 'Une répète', evt: 'Un événement' }[genre], corps: `<form id="f-ag" data-f="ag-${genre}">${champs}</form>`, pied: `<button class="btn or large" type="submit" form="f-ag">${x && !copie ? 'Enregistrer' : 'Ajouter'}</button>` };
  }, apres: surveiller });

  /* Dit tout de suite qui est pris et ce qui est déjà prévu à la date choisie. */
  function surveiller(el) {
    const f = $('form', el), d = f.elements.date || f.elements.d, zone = $('.ag-deja', el), ap = $('.ag-apercu', el), moiMeme = haute && haute() && haute().x; if (!d) return;
    const voir = () => {
      const v = d.value;
      if (zone) {
        const fin = f.elements.au && f.elements.au.value > v ? f.elements.au.value : v, qui = v ? nomsAbsents(v, fin) : [], xs = v ? entre(v, fin).filter(x => !x.annule && !(moiMeme && moiMeme.ref === x.ref) && !(moiMeme && moiMeme.serie && x.serie === moiMeme.serie)) : [];
        const la = v && v >= auj() ? dispos(v) : [];
        zone.innerHTML = [qui.length ? `<b>${esc(liste(qui))} pas dispo.</b>` : '', la.length ? `<span class="ag-ok">${la.length === membres().length ? 'Tout le groupe est dispo.' : `Dispo : ${esc(liste(la))}.`}</span>` : '', xs.length ? `Déjà prévu : ${esc(xs.map(x => x.nom).join(', '))}.` : ''].filter(Boolean).join(' ');
      }
      const pas = f.elements.pas ? +f.elements.pas.value : 0, bloc = $('[data-serie]', el);
      if (bloc) bloc.hidden = !pas;
      if (ap && f.elements.pas) ap.textContent = pas && v ? `Une répète ${pas > 1 ? `un ${JOURS[rangJour(v)]} sur deux` : `tous les ${JOURS[rangJour(v)]}s`}, à partir du ${jour(v)}${f.elements.jusque.value ? `, jusqu'au ${jour(f.elements.jusque.value)}` : ''}.` : '';
    };
    f.addEventListener('input', voir); voir();
  }

  const fAbsent = d => ({ fixe: true, saisie: true, rendu: () => ({ sur: 'Calendrier', titre: 'Une absence', corps: `<form id="f-ag" data-f="ag-absent"><p class="petit">Qui n'est pas dispo ?</p>${puces('qui', moi, moiDabord().map(m => [m, m]))}${ch('Du', 'du', d || auj(), 'date', 'required')}${ch('Au (facultatif)', 'au', '', 'date')}${ch('Pourquoi ? (facultatif)', 'motif', '', 'text', 'maxlength="120" placeholder="Vacances, boulot"')}</form><p class="petit">Le groupe verra cette absence sur le calendrier et sous chaque date concernée.</p>`, pied: '<button class="btn or large" type="submit" form="f-ag">Ajouter</button>' }) });
  const fEtape = (ref, id) => ({ fixe: true, saisie: true, ref, etape: id, rendu: () => {
    const e = ((trouver(ref).o.route || []).find(k => k.id === id)) || {};
    return { sur: 'Feuille de route', titre: id ? 'Modifier l\'étape' : 'Une étape', corps: `<form id="f-ag" data-f="ag-etape">${ch('Heure', 'h', e.h, 'time', 'required')}${ch('Quoi ?', 't', e.t, 'text', 'required maxlength="120"')}</form>${id ? '<button class="btn contour" type="button" data-a="ag-etape-retire">Retirer cette étape</button>' : ''}`, pied: '<button class="btn or large" type="submit" form="f-ag">Enregistrer</button>' };
  } });
  const fPlace = ref => ({ fixe: true, saisie: true, ref, rendu: () => { const x = trouver(ref), p = x.o.place || {}, l = lieux().get(x.o.lieu); return { sur: x.nom, titre: 'Sur place', corps: `<form id="f-ag" data-f="ag-place">${Object.entries(PLACE).map(([k, t]) => ch(t, k, p[k], 'text', `maxlength="200" ${k === 'adresse' && l && l.adr ? `placeholder="${esc([l.adr, l.ville].filter(Boolean).join(', '))}"` : ''}`)).join('')}</form>`, pied: '<button class="btn or large" type="submit" form="f-ag">Enregistrer</button>' }; } });
  const TITRES = { notes: 'Notes', programme: 'Au programme', bilan: 'Bilan de la répète' };
  const fTexte = (ref, c) => ({ fixe: true, saisie: true, ref, champ: c, rendu: () => { const x = trouver(ref); return { sur: x.nom, titre: TITRES[c], corps: `<form id="f-ag" data-f="ag-texte"><textarea class="entree" name="t" rows="8" maxlength="4000" autofocus aria-label="${TITRES[c]}">${esc(x.o[c] || '')}</textarea></form>`, pied: '<button class="btn or large" type="submit" form="f-ag">Enregistrer</button>' }; } });

  function texteMessage(x) {
    const quand = `${long(x.date)}${x.heure ? `, ${horaire(x)}` : ''}`;
    if (x.genre === 'concert') {
      const l = lieux().get(x.o.lieu), p = x.o.place || {}, adr = p.adresse || adresse(l) || x.ville;
      return [`${x.option ? 'Date à confirmer' : 'Concert'} : ${x.nom}, ${quand}`, adr, (x.o.route || []).length ? '\n' + [...x.o.route].sort((a, b) => minutes(a.h) - minutes(b.h)).map(e => `${h(e.h)} : ${e.t}`).join('\n') : '', setlist(x) ? `Setlist : ${setlist(x).nom}` : '', ...Object.entries(PLACE).filter(([k]) => !['adresse', 'cachet'].includes(k) && p[k]).map(([k, t]) => `${t} : ${p[k]}`)].filter(Boolean).join('\n');
    }
    const m = presences(x)[''];
    return [`${x.nom} : ${quand}${x.ville ? `, ${x.ville}` : ''}.`, (p => p ? `Au programme : ${p}` : '')([setlist(x) && setlist(x).nom, ...travail(x).map(k => k.titre), x.o.programme].filter(Boolean).join(', ')), m.length ? `${liste(m)}, vous venez ?`.replace('vous venez', m.length > 1 ? 'vous venez' : 'tu viens') : '', /^https:/.test(location.protocol) ? `Réponds ici : ${lienDate(x)}` : ''].filter(Boolean).join('\n');
  }
  const fMessage = ref => ({ fixe: true, saisie: true, rendu: () => ({ sur: trouver(ref).nom, titre: 'Le message', corps: `<form id="f-ag" data-f="ag-message"><label class="ch">Message<textarea class="long" name="m">${esc(texteMessage(trouver(ref)))}</textarea></label></form>`, pied: '<div class="actions" style="margin:0"><button class="btn" type="button" data-a="ag-copier">Copier</button><button class="btn or" style="flex:1" type="submit" form="f-ag">Ouvrir WhatsApp</button></div>' }) });

  /* ---------- Fichier pour Apple, Google, Outlook ---------- */
  /* « lie » : le fichier de l'abonnement, relu tout seul par les téléphones. Il est lisible par qui a le lien : ni notes, ni prénoms, ni cachet.
     Son contenu ne change que si une date change, pour ne pas être réécrit à chaque passage. */
  const FUSEAU = ['BEGIN:VTIMEZONE', 'TZID:Europe/Paris', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];
  const lienDate = x => `${location.origin}${location.pathname}#agenda-${encodeURIComponent(x.ref.replace('/', '.'))}`;
  function ics(xs, lie) {
    const tz = lie ? ';TZID=Europe/Paris' : '';
    const t = s => String(s).replace(/([,;\\])/g, '\\$1').replace(/\r?\n/g, '\\n'), nu = d => d.replace(/-/g, ''), quand = (d, hh) => `${nu(minutes(hh) >= 1440 ? plus(d, 1) : d)}T${hh.replace(':', '')}00`;
    const plie = l => { const o = []; let c = '', n = 0; for (const k of l) { const p = new TextEncoder().encode(k).length; if (n + p > 74) { o.push(c); c = ' '; n = 1; } c += k; n += p; } return [...o, c].join('\r\n'); };
    const lignes = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//The Cosmicats//Calendrier//FR', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${t(G.nom)}`, ...(lie ? ['X-WR-TIMEZONE:Europe/Paris', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H', ...FUSEAU] : [])];
    for (const x of xs.filter(k => !k.annule)) {
      const r = x.genre === 'concert' ? [...(x.o.route || [])].sort((a, b) => minutes(a.h) - minutes(b.h)) : [], de = r.length ? r[0].h : x.heure, a = r.length > 1 ? r[r.length - 1].h : r.length ? '' : x.fin, l = x.genre === 'concert' && lieux().get(x.o.lieu);
      const a_ = hh => x.genre === 'concert' ? quand(x.date, hh) : `${nu(hh < de ? plus(x.date, 1) : x.date)}T${hh.replace(':', '')}00`; // une répète qui finit après minuit finit le lendemain
      const debut = de && a_(de), fin = a && a !== de && !x.au && a_(a);
      lignes.push('BEGIN:VEVENT', `UID:${t(x.ref.replace('/', '-'))}@trouver-des-dates`, `DTSTAMP:${lie ? nu(x.date) + 'T000000Z' : new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
        ...(de && !x.au ? [`DTSTART${tz}:${debut}`, fin ? `DTEND${tz}:${fin}` : 'DURATION:PT2H'] : [`DTSTART;VALUE=DATE:${nu(x.date)}`, `DTEND;VALUE=DATE:${nu(plus(x.au || x.date, 1))}`]),
        `SUMMARY:${t(`${x.option ? 'OPTION · ' : ''}${G.nom} · ${x.nom}`)}`, ...(x.ville || l ? [`LOCATION:${t([x.genre === 'concert' ? x.nom : '', avecVille((x.o.place || {}).adresse || adresse(l), x.ville)].filter(Boolean).join(', '))}`] : []),
        ...(d => d.length ? [`DESCRIPTION:${t(d.join('\n'))}`] : [])([...r.map(e => `${h(e.h)} : ${e.t}`), ...(lie ? [setlist(x) && `Setlist : ${setlist(x).nom}`, lienDate(x)] : [x.o.programme, x.o.notes])].filter(Boolean)), 'TRANSP:OPAQUE', 'END:VEVENT');
    }
    return [...lignes, 'END:VCALENDAR', ''].map(plie).join('\r\n');
  }

  /* ---------- Agenda du téléphone et rappels par mail ----------
     Le travail se fait hors de cette page : automate/rappels.mjs, lancé chaque heure par le dépôt privé. Il laisse son compte rendu dans automate.json. */
  const SECRETS = 'https://github.com/theCosmicats/trouver-des-dates/settings/secrets/actions/new';
  const JETON = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({ name: 'Agenda des Cosmicats', description: 'Met à jour le calendrier auquel les téléphones du groupe sont abonnés.', expires_in: 'none', gists: 'write' }).toString().replace(/\+/g, '%20');
  const DELAIS = [[3, '3 jours avant'], [7, '1 semaine'], [14, '2 semaines'], [21, '3 semaines'], [30, '1 mois']];
  const dehors = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${t}</a>`;
  const etapes = l => `<ol class="ag-etapes">${l.map(x => `<li>${x}</li>`).join('').replace(/« /g, '«&nbsp;').replace(/ »/g, '&nbsp;»')}</ol>`;
  const ranger = nom => `${dehors(SECRETS, 'Ouvre le coffre du dépôt privé')}, écris <b>${nom}</b> dans « Name », colle dans « Secret », puis « Add secret ».`;
  const vieux = a => a && a.le && a.le < plus(auj(), -3) ? `<p class="ag-alerte danger">Plus de mise à jour depuis le ${long(a.le)}. Regarde l'onglet « Actions » du ${dehors('https://github.com/theCosmicats/trouver-des-dates/actions', 'dépôt privé')}.</p>` : '';
  /* Le compte rendu arrive après l'ouverture de la feuille. */
  const avecEtat = rendre => el => {
    const z = $('.ag-etat', el);
    window.API('automate').then(a => { z.innerHTML = vieux(a) + rendre(a || {}); }, () => { z.innerHTML = '<p class="doux">GitHub ne répond pas. Réessaie dans un instant.</p>'; });
  };
  const fTel = () => ({ fixe: true, rendu: () => ({ sur: 'Calendrier', titre: 'Dans mon agenda', corps: `<div class="ag-etat"><p class="doux">Chargement…</p></div>
      <p class="sur sec">Sans abonnement</p><button class="rg" type="button" data-a="ag-export"><span class="vig">${ico('export')}</span><span><b>Un simple fichier</b><em>Il ne se met pas à jour</em></span></button>` }),
    apres: avecEtat(({ agenda: a = {} }) => {
      if (!a.url) return `<p>Chacun pourra s'abonner depuis son téléphone, et les dates se mettront à jour toutes seules.</p>${a.erreur ? '<p class="ag-alerte danger">GitHub refuse la clé. Refais les deux étapes.</p>' : ''}<p class="sur sec">À brancher une seule fois</p><p class="petit doux">Par la personne qui gère le compte GitHub du groupe.</p>
        ${etapes([`${dehors(JETON, 'Crée une clé')}, tout est déjà rempli : descends, « Generate token », et copie-la. Elle ne sert qu'à ce calendrier.`, ranger('CLE_AGENDA')])}<p class="petit doux">Le lien apparaît ici dans l'heure.</p>`;
      const w = a.url.replace(/^https?:/, 'webcal:');
      return `${a.erreur ? '<p class="ag-alerte danger">Le calendrier ne se met plus à jour : GitHub refuse la clé.</p>' : ''}<a class="rg" href="${esc(w)}"><span class="vig">${ico('tel')}</span><span><b>iPhone, iPad ou Mac</b><em>Touche ici, puis « S'abonner »</em></span></a>
        <a class="rg" target="_blank" rel="noopener noreferrer" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(w)}"><span class="vig">${ico('cal')}</span><span><b>Google Agenda</b><em>À faire une fois sur un ordinateur, il arrive ensuite sur ton téléphone</em></span></a>
        <button class="rg" type="button" data-a="ag-lien" data-id="${esc(a.url)}"><span class="vig">${ico('lien')}</span><span><b>Copier le lien</b><em>Pour une autre appli</em></span></button>
        <p class="petit doux" style="margin-top:12px">Concerts, répètes et événements, avec l'adresse et le déroulé. Un changement arrive en quelques heures, parfois un jour chez Google.</p><p class="petit doux">Garde ce lien pour le groupe : il montre les dates sans mot de passe.</p>`;
    }) });
  const reglage = () => etat().reglages.find(x => x.id === 'rappels') || {};
  const fRappels = () => ({ fixe: true, saisie: true, rendu: () => { const r = reglage(); return { sur: 'Calendrier', titre: 'Rappels par mail', corps: `<p>La veille, chacun reçoit l'heure, l'adresse et le programme. Avant, ceux qui n'ont pas répondu à une répète ou à un événement reçoivent une relance.</p>
      <div class="ag-etat" style="margin:12px 0 20px"></div>
      <form id="f-ag" data-f="ag-rappels"><p class="petit">Les rappels du groupe</p>${puces('actif', r.non ? 'non' : 'oui', [['oui', 'Activés'], ['non', 'Coupés']])}<p class="petit">Relancer ceux qui n'ont pas répondu</p>${puces('delai', r.delai || 3, DELAIS)}
      <p class="sur sec">Qui les reçoit</p><p class="petit doux" style="margin-bottom:12px">Laisse vide pour ne rien recevoir.</p>${moiDabord().map(m => ch(esc(m), 'mail_' + m, r['mail_' + m], 'email', 'maxlength="200" inputmode="email" placeholder="adresse mail"')).join('')}</form>`, pied: '<button class="btn or large" type="submit" form="f-ag">Enregistrer</button>' }; },
    apres: avecEtat(({ mail: m = {} }) => m.ok ? `<p class="petit ag-ok">Branché sur le mail du groupe${m.dernier ? ` (dernier envoi : ${jour(m.dernier)})` : ''}</p>`
      : `${m.erreur ? '<p class="ag-alerte danger">Gmail refuse le mot de passe. Refais les deux étapes.</p>' : ''}<p class="sur sec">À brancher une seule fois</p><p class="petit doux">Aucun mail ne part avant. Avec le Gmail du groupe, celui affiché sur le site.</p>
        ${etapes([`Connecté à ce Gmail, ${dehors('https://myaccount.google.com/apppasswords', 'crée un mot de passe d\'application')} nommé « Rappels » et copie les 16 lettres. Google demande d'abord la ${dehors('https://myaccount.google.com/signinoptions/twosv', 'validation en deux étapes')} si elle n'est pas activée.`, ranger('MDP_MAIL')])}`) });

  /* ---------- Actions ---------- */
  const poser = (o, k, v) => { if (v === '' || v === undefined || v === null) delete o[k]; else o[k] = v; };
  const signe = { par: moi };
  const fermerTout = n => { while (n-- > 0) fermer(); };
  const items = d => [['cafe-concert', 'Concert', '', () => ouvrir(fSaisie('concert', { d }))], ['reveil', 'Répète', 'Une fois ou chaque semaine', () => ouvrir(fSaisie('repet', { d }))], ['asso', 'Événement', 'Séance photo, réunion, repas', () => ouvrir(fSaisie('evt', { d }))], ['x', 'Absence', 'La tienne ou celle d\'un autre', () => ouvrir(fAbsent(d))]];
  const actif = f => { const x = trouver(f.ref); if (!x) toast('Cette date vient d\'être retirée.'); return x; };
  /* Le calendrier est redessiné à chaque réponse : le clavier garde sa place. */
  const viser = (a, id) => { const b = $$(`[data-a=${a}]`, zone).find(k => k.dataset.id === id); if (b) b.focus({ preventScroll: true }); };
  const A = {
    'ag-filtre': b => { vue.filtre = b.dataset.id; dessiner(); },
    'ag-mois': b => { const n = +b.dataset.id; if (!n) vue.mois = auj().slice(0, 7); else { const [a, m] = vue.mois.split('-').map(Number); vue.mois = iso(new Date(a, m - 1 + n, 1)).slice(0, 7); } dessiner(); },
    'ag-jour': b => ouvrir(fJour(b.dataset.id)), 'ag-voir': b => ouvrir(fVoir(b.dataset.id)),
    'ag-ajouter': b => menu(b, items(b.dataset.id || '')), 'ag-absent': () => ouvrir(fAbsent('')),
    'ag-choix': b => { const z = b.closest('[data-choix]'), i = $('input', z); i.value = b.dataset.id; $$('[data-a=ag-choix]', z).forEach(k => k.setAttribute('aria-pressed', k === b)); i.dispatchEvent(new Event('input', { bubbles: true })); },
    'ag-rep': b => { const x = trouver(b.dataset.id); if (!x) return; const k = 'r_' + moi, r = b.dataset.r; defaire(() => { const o = ecrire(x); if (o[k] === r) delete o[k]; else o[k] = r; }); },
    'ag-statut': b => { const x = trouver(b.dataset.id), u = defaire(() => poser(x.o, 'statut', b.dataset.s)); toast('Date confirmée', 'Annuler', u); },
    'ag-texte': b => ouvrir(fTexte(b.dataset.id, b.dataset.c)), 'ag-place': b => ouvrir(fPlace(b.dataset.id)), 'ag-etape': b => ouvrir(fEtape(b.dataset.id, b.dataset.e || '')), 'ag-message': b => ouvrir(fMessage(b.dataset.id)),
    'ag-setlist': b => {
      const x = trouver(b.dataset.id), s = setlist(x), choisir = id => defaire(() => poser(ecrire(x), 'setlist', id)), l = [...etat().setlists].sort((p, q) => p.nom.localeCompare(q.nom, 'fr'));
      if (!l.length) return toast('Aucune setlist pour l\'instant. Crée-la dans « Setlists ».');
      menu(b, [...(s ? [['droite', `Ouvrir « ${s.nom} »`, '', () => { location.hash = '#setlist-' + s.id; }]] : []), ...l.filter(k => k !== s).map(k => ['liste', k.nom, '', () => choisir(k.id)]), ...(s ? [['x', 'Sans setlist', '', () => choisir('')]] : [])]);
    },
    'ag-site': b => { const x = trouver(b.dataset.id); if (!x) return; if (partage.site.etat(x.o)) { partage.site.retirer(x.o); toast('Retiré du site, à publier'); } else { partage.site.mettre(x.o); toast('Ajouté au site, à publier'); } partage.repeindre(); },
    'ag-site-maj': b => { const x = trouver(b.dataset.id); if (!x) return; partage.site.mettre(x.o); toast('Date du site mise à jour, à publier'); partage.repeindre(); },
    'ag-morceaux': b => ouvrir(fMorceaux(b.dataset.id)), 'ag-morceau': b => { const x = trouver(haute().ref), id = b.dataset.id; if (!x) return; defaire(() => { const o = ecrire(x), l = o.morceaux || []; poser(o, 'morceaux', l.includes(id) ? l.filter(k => k !== id) : [...l, id]); if (o.morceaux && !o.morceaux.length) delete o.morceaux; }); },
    'ag-type': b => { const x = trouver(b.dataset.id), u = defaire(() => { x.o.route = ROUTE.map(([a, t]) => ({ id: uid('e'), h: a, t })); }); toast('Déroulé type ajouté, règle les heures', 'Annuler', u); },
    'ag-etape-retire': () => { const f = haute(), x = actif(f); fermer(); if (!x) return; const u = defaire(() => { x.o.route = (x.o.route || []).filter(e => e.id !== f.etape); }); toast('Étape retirée', 'Annuler', u); },
    'ag-abs-retire': b => { const a = etat().absences.find(k => k.id === b.dataset.id); if (!a) return; const u = defaire(() => { const E = etat(); E.absences = E.absences.filter(k => k.id !== a.id); }); toast(a.qui === moi ? 'Absence retirée' : `Absence de ${a.qui} retirée`, 'Annuler', u); },
    'ag-tel': () => ouvrir(fTel()), 'ag-rappels': () => ouvrir(fRappels()),
    'ag-lien': async b => { try { await navigator.clipboard.writeText(b.dataset.id); toast('Lien copié'); } catch { toast('La copie n\'a pas marché.'); } },
    'ag-dispos': () => { vue.dispos = !vue.dispos; vue.qui = moi; vue.note = 'oui'; if (vue.dispos && vue.mois < auj().slice(0, 7)) vue.mois = auj().slice(0, 7); dessiner(); $('[data-a=ag-dispos]', zone).focus({ preventScroll: true }); },
    'ag-qui': b => { vue.qui = b.dataset.id; dessiner(); viser('ag-qui', vue.qui); }, 'ag-note': b => { vue.note = b.dataset.id; dessiner(); viser('ag-note', vue.note); },
    'ag-di': b => { const d = b.dataset.id; defaire(() => noterJour(vue.qui, d, dispo(vue.qui, d) === vue.note ? '' : vue.note)); viser('ag-di', d); },
    'ag-di-jour': b => { const { id: d, q, r } = b.dataset; defaire(() => noterJour(q, d, dispo(q, d) === r ? '' : r)); },
    'ag-remplir': b => {
      const js = joursDuMois(vue.mois).filter(d => (b.dataset.id === 'mois' || [4, 5].includes(rangJour(d))) && !dispo(vue.qui, d)); if (!js.length) return toast('Ces jours ont déjà une réponse.');
      const u = defaire(() => js.forEach(d => noterJour(vue.qui, d, vue.note))); viser('ag-remplir', b.dataset.id); toast(`${pl(js.length, 'jour')} ${js.length > 1 ? 'notés' : 'noté'} « ${vue.note === 'oui' ? 'dispo' : 'pas dispo'} »${vue.qui === moi ? '' : ` pour ${vue.qui}`}`, 'Annuler', u);
    },
    'ag-copier': async () => { const m = $('#f-ag').elements.m; try { await navigator.clipboard.writeText(m.value); toast('Message copié'); } catch { m.select(); toast('Copie le texte sélectionné à la main.'); } },
    'ag-export': () => { const xs = entre(auj(), plus(auj(), 365)).filter(x => !x.annule); if (!xs.length) return toast('Rien à venir dans le calendrier.'); telecharger('cosmicats-calendrier.ics', ics(xs), 'text/calendar'); toast(`${pl(xs.length, 'date')} dans le fichier. Il ne se met pas à jour tout seul.`); },
    'ag-plus': b => {
      const x = trouver(b.dataset.id), E = etat, dire = (t, f) => { const u = defaire(f); toast(t, 'Annuler', u); };
      const un = ['export', 'Mettre dans mon agenda', '', () => telecharger(`${plat(x.nom).replace(/ /g, '-') || 'date'}-${x.date}.ics`, ics([x]), 'text/calendar')];
      if (x.genre === 'concert') return menu(b, [['note', 'Modifier', 'Salle, date, heure, statut', () => ouvrir(fSaisie('concert', { x }))], ['cal', 'Dupliquer', 'Pour une date reportée', () => ouvrir(fSaisie('concert', { x, copie: true }))], ...(x.annule ? [] : [un]),
        x.annule ? ['retour', 'Rétablir le concert', '', () => dire('Concert rétabli', () => { delete x.o.statut; })] : ['x', 'Annuler le concert', 'Il reste au calendrier, barré', () => dire('Concert annulé', () => { x.o.statut = 'annule'; })],
        ['corbeille', 'Supprimer', '', () => { fermer(); dire(`${x.nom} est supprimé`, () => { E().concerts = E().concerts.filter(c => c !== x.o); }); }, 'danger']]);
      if (!x.serie) return menu(b, [['note', 'Modifier', '', () => ouvrir(fSaisie(x.genre, { x }))], ...(x.annule ? [] : [un]), x.annule ? ['retour', 'Rétablir', '', () => dire('Date rétablie', () => { delete x.o.annule; })] : ['x', 'Annuler cette date', 'Elle reste au calendrier, barrée', () => dire('Date annulée', () => { x.o.annule = 1; })],
        ['corbeille', 'Supprimer', '', () => { fermer(); dire('Date supprimée', () => { E().agenda = E().agenda.filter(a => a !== x.o); }); }, 'danger']]);
      const k = 'r_' + moi, toutes = x.serie[k] === 'oui';
      menu(b, [['ok', toutes ? 'Ne plus venir d\'office' : 'Je viens à toutes les répètes', toutes ? '' : 'Tu ne signales que les exceptions', () => dire(toutes ? 'Tu réponds date par date' : 'Noté pour toutes les répètes', () => { if (toutes) delete x.serie[k]; else x.serie[k] = 'oui'; })],
        ['note', 'Modifier cette date', '', () => ouvrir(fSaisie('repet', { x }))], ...(x.seule ? [['retour', 'Revenir aux horaires de la série', '', () => dire('Horaires de la série repris', () => { for (const c of ['heure', 'fin', 'ville']) delete x.o[c]; })]] : []),
        x.annule ? ['retour', 'Rétablir cette date', '', () => dire('Date rétablie', () => { delete x.o.annule; })] : ['x', 'Annuler cette date', '', () => dire('Date annulée', () => { ecrire(x).annule = 1; })], ...(x.annule ? [] : [un]),
        ['cal', 'Modifier la série', '', () => ouvrir(fSaisie('repet', { x, toute: true }))],
        ['corbeille', 'Supprimer toute la série', '', () => { fermer(); dire('Série supprimée', () => { const e = E(); e.series = e.series.filter(s => s !== x.serie); e.agenda = e.agenda.filter(a => a.serie !== x.serie.id); }); }, 'danger']]);
    }
  };
  /* Relie la salle au lieu du même nom, si un seul correspond. */
  const lier = (nom, ville) => { const n = plat(nom), v = plat(ville), ls = [...lieux().values()].filter(l => plat(l.nom) === n && (!v || plat(l.ville) === v)); return ls.length === 1 ? ls[0] : null; };
  const val = (f, n) => f[n] ? f[n].value.trim() : '';
  const relire = s => s.x && !s.copie ? trouver(s.x.ref) : s.x;
  const perdu = s => { fermer(); toast('Cette date vient d\'être retirée.'); return s; };
  const FORM = {
    'ag-concert': f => {
      const s = haute(), x = relire(s), nom = val(f, 'nom'); if (s.x && !x) return perdu(s); if (!nom) return;
      const l = lier(nom, val(f, 'ville')), neuf = !x || s.copie; fermer();
      const u = defaire(() => {
        const o = neuf ? { id: uid('co'), ...(x ? { route: (x.o.route || []).map(e => ({ ...e })), place: { ...(x.o.place || {}) }, ...(x.o.notes ? { notes: x.o.notes } : {}), ...(x.o.setlist ? { setlist: x.o.setlist } : {}) } : {}), ...signe } : x.o;
        const meme = !neuf && plat(o.nom) === plat(nom);
        Object.assign(o, { nom, ville: val(f, 'ville') || (l && l.ville) || '', date: val(f, 'date'), heure: val(f, 'heure'), lieu: l ? l.id : meme || s.copie && plat(x.nom) === plat(nom) ? (x.o.lieu || '') : '' });
        poser(o, 'duree', val(f, 'duree')); if (o.statut !== 'annule') poser(o, 'statut', val(f, 'statut')); if (neuf) etat().concerts.push(o);
      });
      vue.mois = val(f, 'date').slice(0, 7); dessiner(); toast(neuf ? `${nom} est au calendrier` : 'Concert modifié', 'Annuler', u);
    },
    'ag-evt': f => {
      const s = haute(), x = relire(s), nom = val(f, 'nom'), d = val(f, 'date'), au = val(f, 'au'); if (s.x && !x) return perdu(s); if (!nom) return;
      if (au && au < d) return toast('La fin est avant le début.');
      fermer(); const u = defaire(() => { const o = x ? x.o : { id: uid('ag'), genre: 'evt', ...signe }; Object.assign(o, { nom, date: d, cat: val(f, 'cat') }); poser(o, 'au', au > d ? au : ''); poser(o, 'heure', val(f, 'heure')); poser(o, 'ville', val(f, 'ville')); if (!x) etat().agenda.push(o); });
      vue.mois = d.slice(0, 7); dessiner(); toast(x ? 'Événement modifié' : `${nom} est au calendrier`, 'Annuler', u);
    },
    'ag-repet': f => {
      const s = haute(), x = relire(s), pas = +val(f, 'pas'), d = val(f, 'date'), jusque = val(f, 'jusque'), hor = { heure: val(f, 'heure'), fin: val(f, 'fin'), ville: val(f, 'ville') }; if (s.x && !x) return perdu(s);
      if (pas && jusque && jusque < d) return toast('La fin de la série est avant son début.');
      let suivi = '';
      if (x && !s.toute) {
        fermer(); const u = defaire(() => { const o = ecrire(x); if (x.serie) { for (const k of ['heure', 'fin', 'ville']) if (hor[k] === (x.serie[k] || '')) delete o[k]; else o[k] = hor[k]; } else { Object.assign(o, hor); o.date = d; } }); return toast('Répète modifiée', 'Annuler', u);
      }
      if (x && !tombe({ ...x.serie, date: d, pas, jusque }, x.date)) suivi = 'ferme';
      fermer(); if (suivi) fermer();
      const u = defaire(() => {
        const E = etat();
        if (x) {
          const se = x.serie; Object.assign(se, hor, { pas, date: d }); poser(se, 'jusque', jusque);
          return;
        }
        if (pas) { const se = { id: uid('se'), genre: 'repet', pas, date: d, ...hor, ...signe }; poser(se, 'jusque', jusque); E.series.push(se); } else E.agenda.push({ id: uid('ag'), genre: 'repet', date: d, ...hor, ...signe });
      });
      if (!x) vue.mois = d.slice(0, 7); dessiner(); toast(x ? 'Série modifiée' : pas ? 'Série ajoutée au calendrier' : 'Répète ajoutée au calendrier', 'Annuler', u);
    },
    'ag-absent': f => {
      const du = val(f, 'du'), au = val(f, 'au') || du; if (au < du) return toast('La fin est avant le début.');
      const qui = val(f, 'qui') || moi; fermer(); const u = defaire(() => { const a = { id: uid('ab'), qui, du, au, ...parMoi(qui) }; poser(a, 'motif', val(f, 'motif')); etat().absences.push(a); oterDispos(qui, du, au); }); toast(qui === moi ? 'Absence notée, le groupe la voit' : `Absence de ${qui} notée, le groupe la voit`, 'Annuler', u);
    },
    'ag-rappels': f => {
      const vus = membres().filter(m => val(f, 'mail_' + m)); fermer();
      const u = defaire(() => { const l = etat().reglages; let o = l.find(x => x.id === 'rappels'); if (!o) l.push(o = { id: 'rappels' }); poser(o, 'non', val(f, 'actif') === 'non' ? 1 : ''); poser(o, 'delai', +val(f, 'delai') === 3 ? '' : +val(f, 'delai')); membres().forEach(m => poser(o, 'mail_' + m, val(f, 'mail_' + m))); });
      toast(val(f, 'actif') === 'non' ? 'Rappels coupés pour tout le groupe' : vus.length ? `Rappels enregistrés pour ${liste(vus)}` : 'Enregistré, personne ne reçoit de rappel', 'Annuler', u);
    },
    'ag-etape': f => { const s = haute(), x = actif(s); fermer(); if (!x) return; defaire(() => { const r = (x.o.route || []).filter(e => e.id !== s.etape); x.o.route = [...r, { id: s.etape || uid('e'), h: val(f, 'h'), t: val(f, 't') }]; }); },
    'ag-place': f => { const s = haute(), x = actif(s); fermer(); if (!x) return; defaire(() => { const p = {}; for (const k of Object.keys(PLACE)) poser(p, k, val(f, k)); x.o.place = p; }); },
    'ag-texte': f => { const s = haute(), x = actif(s); fermer(); if (!x) return; defaire(() => poser(ecrire(x), s.champ, val(f, 't'))); },
    'ag-message': f => { window.open('https://wa.me/?text=' + encodeURIComponent(f.m.value), '_blank', 'noopener'); }
  };

  let zone = null;
  const dessiner = () => zone && !zone.hidden && peindre(zone);
  /* Une soirée où le groupe peut jouer : ni concert, ni événement, ni absence. Une répète se déplace. */
  const libre = d => !entre(d, d).some(x => !x.annule && x.genre !== 'repet') && !absents(d).length;
  /* « #agenda-c.abc » ouvre la date, depuis un mail ou l'agenda du téléphone. */
  const aller = h => {
    if (!h.startsWith('#agenda-')) return;
    let ref = ''; try { ref = decodeURIComponent(h.slice(8)).replace('.', '/'); } catch { /* adresse abîmée */ }
    history.replaceState(null, '', '#agenda'); const x = ref.includes('/') && trouver(ref);
    if (!x) return toast('Cette date n\'est plus au calendrier.');
    vue.dispos = false; vue.mois = x.date.slice(0, 7); dessiner(); ouvrir(fVoir(ref));
  };
  return { A, FORM, surveiller, libre, aller, entre, reponse, presences, liste, ics, recap: texteMessage, lienDate, plus, ecartJours, long, horaire, setlist, travail, absents: d => nomsAbsents(d), dispos: d => [dispos(d).length, membres().length], peindre: el => { zone = el; peindre(el); }, attente: () => entre(auj(), plus(auj(), 30)).filter(x => x.genre !== 'concert' && !x.annule && !reponse(x, moi)).length };
};
