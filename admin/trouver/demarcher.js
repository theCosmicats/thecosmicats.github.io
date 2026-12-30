/* Démarcher : choisir une cible, puis écrire aux lieux un par un.
   Chaque mail est composé ici, dans le navigateur, à partir de ce que l'outil sait du lieu. Il ne dit que ce qui est dans les données :
   une phrase dont l'information manque n'est pas écrite. Rien ne part tout seul, c'est la messagerie du membre qui envoie. */
window.Demarcher = outil => {
  'use strict';
  const { $, $$, esc, ico, plat, url, iso, auj, dans, jour, ouvrir, fermer, haute, toast, defaire, etat, lieux, coords, telHref, messenger, km, kmTxt, coeur, joue, pisteDe, ajouterPiste, noterEchange, vig, lieuxN, TYPES, STYLES, G, moi, fiche, libre, absents, dispos } = outil;
  const PAR_SERIE = 10;
  const DISTANCES = [[15, '15 km'], [30, '30 km'], [60, '60 km'], [0, 'Partout']];
  const vue = { types: new Set(), dist: 30, mois: new Set(), dates: new Set(), mail: false, file: [], i: 0, faits: 0 };

  /* ---------- Français ---------- */
  const midi = d => new Date(d + 'T12:00');
  const liste = (l, mot = 'et') => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ` ${mot} ` + l[l.length - 1];
  const maju = s => s.charAt(0).toUpperCase() + s.slice(1);
  const moisDe = d => midi(d).toLocaleDateString('fr-FR', { month: 'long' });
  const an = d => d.slice(0, 4) === auj().slice(0, 4) ? '' : ' ' + d.slice(0, 4);
  const quantieme = d => String(+d.slice(8)).replace(/^1$/, '1er');
  const court = nom => nom.split(/\s+[-–/|:]\s+/)[0].trim();
  /* « au Zygo Bar », « à L'Enchantier » ; vide quand le nom ne dit pas comment l'introduire. */
  function au(nom) {
    const n = court(nom), m = n.match(/^(les|le|la)\s+(.+)$/i), v = n.match(/^l['’]\s*(.+)$/i);
    if (m) return { le: 'au ', la: 'à la ', les: 'aux ' }[m[1].toLowerCase()] + m[2];
    if (v) return `à l'${v[1]}`;
    if (/^(bar|café|cafe|camping|restaurant|bistrot|pub|château|chateau|domaine|théâtre|festival|magasin|hangar|moulin)\s/i.test(n)) return 'au ' + n;
    if (/^(brasserie|guinguette|salle|cave|ferme|maison|cidrerie)\s/i.test(n)) return 'à la ' + n;
    if (/^espace\s/i.test(n)) return "à l'" + n;
    return '';
  }

  /* ---------- Ce que l'on sait du lieu ---------- */
  /* Un prénom seulement si la personne s'occupe vraiment du lieu. Les contacts du carnet sont des notes libres : pas de prénom tiré de là. */
  function prenoms(l) {
    const q = l.qui; if (!q || !/gérant|patron|programm|responsable du lieu|événementiel|animation|propriétaire|fondateur|dirigeant/i.test(q.r) || /mentions légales|coprésident/i.test(q.r)) return '';
    return liste(q.n.replace(/\(.*?\)/g, '').split(/\s+et\s+|,/).map(x => x.trim().split(/\s+/)[0]).filter(x => /^\p{Lu}[\p{L}-]+$/u.test(x)));
  }
  const passages = l => etat().concerts.filter(c => c.lieu === l.id && c.date < auj() && !c.statut).sort((a, b) => b.date.localeCompare(a.date));
  /* Des lieux où le groupe a joué pas loin : même ville ou moins de 12 km, depuis trois ans. */
  function voisins(l) {
    const vus = new Set();
    return etat().concerts.filter(c => c.date < auj() && c.date > dans(-1095) && !c.statut && c.lieu !== l.id && !/priv[ée]|f[êe]te de la musique/i.test(c.nom)).sort((a, b) => b.date.localeCompare(a.date)).filter(c => {
      const v = lieux().get(c.lieu), pres = (l.ville && plat(c.ville) === plat(l.ville)) || (v && v.lat != null && l.lat != null && distance(v, l) < 12);
      return pres && !vus.has(plat(c.nom)) && vus.add(plat(c.nom));
    }).slice(0, 2).map(c => court(c.nom));
  }
  const distance = (a, b) => { const r = Math.PI / 180, x = Math.sin((a.lat - b.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((a.lon - b.lon) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
  const communs = l => (l.styles || []).filter(s => G.styles.includes(s)).map(s => STYLES[s][1].toLowerCase());

  /* ---------- Le mail ---------- */
  /* « x » : { mois, dates }, le choix commun ou celui d'un seul lieu. Des dates précises l'emportent sur les mois. */
  const periode = x => { const ds = aVenir(x), m = ds.length ? [...new Set(ds.map(d => d.slice(0, 7)))] : [...x.mois].sort(); return m.length ? 'en ' + liste(m.map(x => moisDe(x + '-01'))) : ''; };
  const aVenir = x => [...x.dates].filter(d => d > auj()).sort();
  function dates(x) {
    const ds = aVenir(x); if (!ds.length) return '';
    return liste(ds.map((d, i) => `le ${midi(d).toLocaleDateString('fr-FR', { weekday: 'long' })} ${quantieme(d)}${ds[i + 1] && ds[i + 1].slice(0, 7) === d.slice(0, 7) ? '' : ' ' + moisDe(d)}`), 'ou');
  }
  function accroche(l) {
    const p = passages(l), la = au(l.nom), ou = la || 'chez vous', st = communs(l);
    if (joue(l)) return p.length ? `On a déjà joué ${ou}${p.length > 1 ? ', la dernière fois' : ''} en ${moisDe(p[0].date)}${an(p[0].date)}, et on aimerait beaucoup revenir.` : `On a déjà joué ${ou}, et on aimerait beaucoup revenir.`;
    const style = st.length ? `, et que le style ${liste(st)} y avait sa place` : '', envie = 'On aimerait beaucoup y jouer à notre tour.';
    if (l.dernier > auj()) return `J'ai vu qu'un concert était annoncé ${la || `chez vous, ${court(l.nom)},`} le ${quantieme(l.dernier)} ${moisDe(l.dernier)}${style}. ${envie}`;
    if (l.dernier >= dans(-365)) return `J'ai vu ${la ? `qu'il y avait eu un concert ${la}` : `${/^[aeiouyéèêàâîôh]/i.test(court(l.nom)) ? "qu'" : 'que '}${court(l.nom)} avait accueilli un concert`} en ${moisDe(l.dernier)}${style}. ${envie}`;
    return la ? `On aimerait beaucoup jouer ${la}.` : `On cherche où jouer${l.ville ? ` à ${maju(l.ville)}` : ''}, et ${court(l.nom)} nous tente bien.`;
  }
  /* D'où vient le groupe, par rapport au lieu. Inutile là où il a déjà joué. */
  function trajet(l) {
    if (joue(l)) return '';
    const k = km(l);
    if (l.ville && plat(l.ville) === plat(G.ville)) return `On est de ${G.ville}, comme vous.`;
    if (k < 45) return `On est de ${G.ville}, à ${k < 8 ? 'quelques kilomètres' : `une ${k < 15 ? 'dizaine' : k < 25 ? 'vingtaine' : k < 36 ? 'trentaine' : 'quarantaine'} de kilomètres`} de chez vous.`;
    return l.ville ? `On est de ${G.ville} et on viendrait volontiers jusqu'à ${maju(l.ville)}.` : '';
  }
  /* Le voisinage, sauf si le texte du groupe cite déjà ces lieux. */
  function coin(l, texte) {
    const v = joue(l) ? [] : voisins(l).filter(n => !plat(texte).includes(plat(n).replace(/^(les?|la|l) /, '')));
    if (!v.length) return '';
    const a = v.map(au); return a.every(Boolean) ? `On a déjà joué pas loin de chez vous, ${liste(a)}.` : `On a déjà joué pas loin de chez vous (${v.join(', ')}).`;
  }

  /* Le texte du groupe, le même pour tous. [prénom], [lieu] et [dates] sont remplacés par ce qui est propre à chaque lieu.
     La version du groupe, avec ses numéros de téléphone, est dans le dépôt privé (reglages de suivi.json) : pas de numéro ici, ce fichier est public. */
  const DEFAUT = () => { const f = fiche(); return `Je suis [prénom], de ${G.nom}, un groupe de 5 musicien.ne.s de la région nantaise. [lieu]

Ce qu'on propose :
- un pop-rock coloré, un brin cosmique ;)
- un concert énergique de 1h30
- des reprises "à notre sauce" (Queen, M, The Eagles, Gala, ABBA, Rita Mitsouko...) et des compos originales
- notre propre sono si vous n'êtes pas équipés

On joue dans les bars et événements de la région (Les Filles de la Côte, le Brocéliande, Jarry Party...) et on serait ravi.e.s de venir faire danser votre public !

Pour nous voir et nous écouter, tout est sur notre site : ${G.site}${f.instagram ? `
Sur Instagram : ${f.instagram}` : ''}

[dates] Est-ce qu'on peut s'appeler dans les prochains jours pour en discuter ?

Bien musicalement,
[prénom], pour ${G.nom}${f.email ? `
Contact : ${f.email}` : ''}`; };
  const texteGroupe = () => (etat().reglages.find(x => x.id === 'mail') || {}).texte || DEFAUT();
  const remplir = (t, lieu, ds) => t.replace(/\[prénom\]/g, () => moi).replace(/\[lieu\]/g, () => lieu).replace(/\[dates\]/g, () => ds).split('\n').map(x => x.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();

  const CONTACT = { email: 'On vous a écrit', fb: 'On vous a écrit sur Messenger', ig: 'On vous a écrit sur Instagram', phone: 'On vous a appelés', place: 'On est passés vous voir' };
  function rediger(l, p, x = vue) {
    const nom = prenoms(l), salut = `Bonjour${nom ? ' ' + nom : ''},`, ou = au(l.nom), quand = periode(x), ds = dates(x), t = texteGroupe();
    const quandTxt = ds ? `On pourrait venir par exemple ${ds}.` : quand ? `On cherche des dates ${quand}.` : '', appel = "Est-ce qu'on peut s'appeler dans les prochains jours pour en discuter ?";
    const suivi = p && p.etape !== 'todo', h = suivi && [...p.histo].sort((a, b) => b.ts - a.ts).find(x => CONTACT[x.canal]);
    const objet = ou ? `Un concert pop-rock ${quand ? quand + ' ' : ''}${ou} ?` : `${court(l.nom)} : un concert pop-rock ${quand || 'chez vous'} ?`;
    const date = h && iso(new Date(h.ts)), signature = remplir(t, '', '').split('\n\n').pop();
    const debut = suivi ? `${h ? `${CONTACT[h.canal]} le ${quantieme(date)} ${moisDe(date)}` : 'On vous a contactés il y a quelque temps'} au sujet d'un concert ${ou || 'chez vous'}. Je suis ${moi}, de ${G.nom}, ${G.quoi}, et on aimerait toujours ${joue(l) ? 'revenir' : 'venir'} faire danser votre public !`
      : `Je suis ${moi}, de ${G.nom}, ${G.quoi}. ${accroche(l)}`;
    const site = G.site ? `Pour nous voir et nous écouter : ${G.site}` : '', demande = `${quandTxt} ${appel}`.trim();
    return {
      objet, quand: quandTxt, message: [salut, debut, site, demande, moi].filter(Boolean).join('\n\n'),
      corps: `${salut}\n\n` + (suivi ? [debut, site, demande, signature].filter(Boolean).join('\n\n') : remplir(t, [accroche(l), trajet(l), coin(l, t)].filter(Boolean).join(' '), quandTxt))
    };
  }
  const fModele = () => ({ fixe: true, saisie: true, rendu: () => ({ sur: 'Démarcher', titre: 'Le mail du groupe', corps: `<form id="f-modele" data-f="d-modele"><p class="petit doux" style="margin-bottom:12px">Le même texte pour tous les lieux et tout le groupe. Le « Bonjour » s'ajoute tout seul. <b>[prénom]</b> devient celui de la personne qui écrit, <b>[lieu]</b> la phrase sur le lieu, <b>[dates]</b> les dates que tu proposes.</p><label class="ch">Texte<textarea class="long" name="t" maxlength="6000">${esc(texteGroupe())}</textarea></label></form>`, pied: '<button class="btn or large" type="submit" form="f-modele">Enregistrer</button>' }) });

  /* ---------- La cible ---------- */
  function candidats() {
    const E = etat(), refus = new Set(E.pistes.filter(p => p.etape === 'refused').map(p => p.lieu)), prevu = new Set(E.concerts.filter(c => c.date >= auj() && c.statut !== 'annule').map(c => c.lieu));
    const r = [];
    for (const l of lieux().values()) {
      const p = pisteDe(l.id);
      if ((p && (p.etape !== 'todo' || p.histo.length)) || refus.has(l.id) || prevu.has(l.id) || l.acces === 'location' || ((E.perso[l.id] || {}).avis || {}).rj === 'non') continue;
      if (vue.types.size ? !vue.types.has(l.type || 'autre') : !coeur(l)) continue;
      const k = km(l); if (vue.dist && !(k <= vue.dist)) continue;
      const c = coords(l, p); if (vue.mail && !c.mail) continue;
      r.push({ id: l.id, mail: !!c.mail, a: c.mail ? 0 : c.ig || c.fb ? 1 : c.tel ? 2 : 3, s: (p ? 3 : 0) + (joue(l) ? 2 : 0) + (communs(l).length ? 2 : 0) + (l.dernier >= dans(-180) ? 1 : 0), k });
    }
    return r.sort((x, y) => x.a - y.a || y.s - x.s || x.k - y.k || 0);
  }
  const prochainsMois = () => { const d = new Date(); d.setDate(d.getDate() > 24 ? 32 : 1); d.setDate(1); return Array.from({ length: 9 }, () => { const m = iso(d).slice(0, 7); d.setMonth(d.getMonth() + 1); return m; }); };
  const soirees = x => [...x.mois].sort().flatMap(m => { const [a, b] = m.split('-').map(Number), n = new Date(a, b, 0).getDate(); return Array.from({ length: n }, (_, i) => `${m}-${String(i + 1).padStart(2, '0')}`); }).filter(d => d > auj() && [5, 6].includes(midi(d).getDay()));
  const puce = (a, id, on, t) => `<button class="puce" type="button" data-a="${a}" data-id="${esc(id)}" aria-pressed="${!!on}">${esc(t)}</button>`;
  /* Le mois propose ses vendredis et samedis libres ; toute autre date s'ajoute à la main. */
  const petite = d => midi(d).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  /* Combien de musiciens ont dit être dispo ce soir-là, si quelqu'un l'a noté. */
  const quiPeut = d => { const [n, t] = dispos(d); return !n ? '' : n === t ? ' · tous dispo' : ` · ${n}/${t} dispo`; };
  const choixDates = x => {
    const ds = [...new Set([...soirees(x).filter(libre), ...aVenir(x)])].sort();
    return `<p class="sur sec">Pour jouer quand ?</p><div class="choix">${prochainsMois().map(m => puce('d-mois', m, x.mois.has(m), maju(moisDe(m + '-01')))).join('')}</div>
      <p class="sur sec">Les dates à proposer dans le mail</p><p class="petit doux">${x.mois.size ? 'Les vendredis et samedis sans concert ni absence. Coche ceux que tu veux proposer.' : 'Choisis un mois pour voir ses vendredis et samedis libres, ou ajoute la date de ton choix.'}</p>
      ${ds.length ? `<div class="choix">${ds.map(d => puce('d-date', d, x.dates.has(d), petite(d) + quiPeut(d))).join('')}</div>` : ''}
      <div class="actions"><input class="entree" style="flex:1;min-width:0;margin:0" type="date" name="d-autre" min="${dans(1)}" aria-label="Une autre date"><button class="btn" type="button" data-a="d-ajout">Ajouter</button></div>`;
  };
  const resume = x => { const ds = aVenir(x); return ds.length ? ds.map(petite).join(', ') : periode(x) ? maju(periode(x)) + ', sans date précise' : 'Aucune pour le moment'; };
  const boutonDates = x => `<button class="rg" type="button" data-a="d-dates" style="margin-bottom:12px"><span class="vig">${ico('cal')}</span><span><b>Dates proposées</b><em>${esc(resume(x))}</em></span><span class="fin">Changer</span></button>`;
  const copieChoix = x => ({ mois: new Set(x.mois), dates: new Set(x.dates) });
  /* Les dates d'un seul lieu, depuis son mail. « lettre » : la feuille du mail, { lieu, choix }. */
  const fDates = (lettre, l) => ({ lettre, choix: copieChoix(lettre.choix || vue), rendu() { return { sur: l.nom, titre: 'Les dates proposées', corps: choixDates(this.choix), pied: '<button class="btn or large" type="button" data-a="d-dates-ok">Mettre dans le mail</button>' }; } });
  /* Seule la phrase des dates change : ce que le membre a déjà retouché reste. */
  function changerDates(lettre, choix) {
    const l = lettre.fiche(), p = lettre.piste(), a = rediger(l, p, lettre.choix || vue), b = rediger(l, p, choix), o = $('[name=o]', lettre.el), m = $('[name=m]', lettre.el), t = m.value, appel = "Est-ce qu'on peut s'appeler";
    if (o.value === a.objet) o.value = b.objet;
    if (t === a.corps) m.value = b.corps;
    else if (a.quand && t.includes(a.quand)) m.value = t.replace(b.quand ? a.quand : new RegExp(a.quand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' ?'), () => b.quand);
    else if (b.quand) { const i = t.includes(appel) ? t.lastIndexOf(appel) : t.lastIndexOf('\n\n') + 2; m.value = t.slice(0, i) + b.quand + (t.includes(appel) ? ' ' : '\n\n') + t.slice(i); }
    lettre.choix = choix; $('[data-a=d-dates] em', lettre.el).textContent = resume(choix);
  }
  const fCible = () => ({ choix: vue, rendu: () => {
    const cs = candidats(), n = cs.filter(c => c.mail).length, k = Math.min(PAR_SERIE, cs.length);
    return { sur: 'Démarcher', titre: 'Quels lieux ?', corps: `
      <p class="sur sec" style="margin-top:6px">Type de lieu</p><div class="choix">${puce('d-type', '', !vue.types.size, 'À démarcher en direct')}${Object.keys(TYPES).filter(t => t !== 'salle-fetes').map(t => puce('d-type', t, vue.types.has(t), TYPES[t])).join('')}</div>
      <p class="sur sec">Autour de ${esc(G.ville)}</p><div class="choix">${DISTANCES.map(([d, t]) => puce('d-dist', d, vue.dist === d, t)).join('')}</div>
      ${choixDates(vue)}
      <button class="rg" type="button" role="switch" aria-checked="${vue.mail}" data-a="d-mail"><span hidden></span><span><b>Seulement avec un mail connu</b></span><span class="inter"></span></button>
      <button class="rg" type="button" data-a="d-modele"><span class="vig">${ico('mail')}</span><span><b>Le mail du groupe</b><em>Le texte commun à tous les lieux</em></span><span class="fin">Modifier</span></button>`,
      pied: `<p class="petit doux" role="status" style="margin-bottom:10px">${cs.length ? `${lieuxN(cs.length)}, dont ${n || 'aucun'} avec un mail. Ceux qu'on peut joindre passent en premier.` : 'Aucun lieu à démarcher avec ces choix.'}</p><button class="btn or large" type="button" data-a="d-go" ${cs.length ? '' : 'disabled'}>${k > 1 ? `Écrire aux ${k} premiers` : 'Écrire'}</button>` };
  } });

  /* ---------- Un lieu après l'autre ---------- */
  const fLettre = () => {
    const id = vue.file[vue.i];
    return { fixe: true, saisie: true, lieu: id, fiche: () => lieux().get(id), piste: () => pisteDe(id), rendu: () => {
      const l = lieux().get(id); if (!l) return null;
      const p = pisteDe(id), c = coords(l, p), m = rediger(l, p), ig = c.ig && url(c.ig), fb = c.fb && messenger(c.fb), note = (etat().perso[id] || {}).note || (p && p.notes);
      const faits = [l.qui && `${l.qui.n}, ${l.qui.r}`, joue(l) ? 'Vous y avez déjà joué' : l.dernier ? `${l.dernier > auj() ? 'Concert annoncé le' : 'Dernier concert le'} ${jour(l.dernier)}` : '', (l.styles || []).map(s => (STYLES[s] || [s, s])[1]).join(', '), note && `Note : ${note}`].filter(Boolean);
      const lien = (canal, h, t) => `<a class="puce" href="${esc(h)}" ${/^http/.test(h) ? 'target="_blank" rel="noopener noreferrer"' : ''} data-a="d-canal" data-id="${canal}">${ico(canal === 'phone' ? 'tel' : canal, 18)}${t}</a>`;
      return { sur: `Lieu ${vue.i + 1} sur ${vue.file.length}`, label: l.nom, corps: `
        <div class="f-lieu">${vig(l, 26)}<div><h2>${esc(l.nom)}</h2><p class="doux">${esc([TYPES[l.type] || 'Lieu', l.ville && maju(l.ville), kmTxt(l)].filter(Boolean).join(' · '))}</p></div></div>
        ${faits.length ? `<div class="bloc petit">${faits.map(f => `<p>${esc(f)}</p>`).join('')}</div>` : ''}
        ${ig || fb || c.tel ? `<div class="actions">${ig ? lien('ig', ig, 'Instagram') : ''}${fb ? lien('fb', fb, 'Messenger') : ''}${c.tel ? lien('phone', telHref(c.tel), 'Appeler') : ''}</div>` : ''}
        ${c.mail ? '' : `<p class="doux">Pas de mail connu pour ce lieu. Si tu en trouves un, écris-le ci-dessous : il sera gardé.</p><div class="actions"><a class="puce" target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?q=${encodeURIComponent(`${l.nom} ${l.ville} contact mail`)}">${ico('cherche', 17)}Chercher sur le web</a></div>`}
        <form id="f-lettre" data-f="d-lettre" data-id="${esc(id)}"><label class="ch">À<input name="a" type="email" required autocomplete="off" value="${esc(c.mail)}" placeholder="contact@lieu.fr"></label><label class="ch">Objet<input name="o" value="${esc(m.objet)}"></label>${boutonDates(vue)}<label class="ch">Message<textarea class="long" name="m">${esc(m.corps)}</textarea></label></form>`,
        pied: `<div class="actions" style="margin:0"><button class="btn" type="button" data-a="d-passer">Passer</button><button class="btn or" style="flex:1" type="submit" form="f-lettre">Ouvrir dans Mail</button></div>` };
    } };
  };
  const fFin = () => ({ rendu: () => ({ sur: 'Démarcher', titre: vue.faits ? `${lieuxN(vue.faits)} contacté${vue.faits > 1 ? 's' : ''}` : 'Fin de la liste', corps: `<p>${vue.faits ? 'Ils sont dans tes pistes, avec une relance dans 7 jours.' : "Aucun échange n'a été noté cette fois."}</p>`, pied: `<div class="actions" style="margin:0"><button class="btn" type="button" data-a="fermer">Terminer</button><button class="btn or" style="flex:1" type="button" data-a="d-suite">Choisir d'autres lieux</button></div>` }) });
  const montrer = () => { const f = haute(); if (f) fermer(f); ouvrir(vue.i < vue.file.length ? fLettre() : fFin()); };
  const suivant = () => { vue.i++; montrer(); };
  /* L'échange est noté tout de suite, comme dans « Contacter » ; « Annuler » le retire. */
  function noter(id, canal, mail) {
    const l = lieux().get(id), undo = defaire(() => { const p = pisteDe(id) || ajouterPiste(l); if (mail && mail !== coords(l, p).mail) p.mail = mail; noterEchange(p, canal); });
    vue.faits++; suivant(); toast(`${l.nom} : échange noté, relance le ${jour(dans(7))}`, 'Annuler', () => { vue.faits--; undo(); });
  }
  const basculer = (s, v) => { s.has(v) ? s.delete(v) : s.add(v); outil.peindre(); };
  const A = {
    demarcher: () => ouvrir(fCible()), 'd-modele': () => ouvrir(fModele()), 'd-type': b => { if (!b.dataset.id) { vue.types.clear(); outil.peindre(); } else basculer(vue.types, b.dataset.id); },
    'd-dist': b => { vue.dist = +b.dataset.id; outil.peindre(); }, 
    'd-mois': b => basculer(haute().choix.mois, b.dataset.id), 'd-date': b => basculer(haute().choix.dates, b.dataset.id),
    'd-ajout': () => {
      const f = haute(), i = $('[name=d-autre]', f.el), d = i.value; if (!d) return toast('Choisis une date.');
      if (d <= auj()) return toast('Cette date est passée.');
      f.choix.dates.add(d); i.value = ''; outil.peindre(); if (!libre(d)) { const a = absents(d); toast(a.length ? `Attention, ${a.join(', ')} : pas dispo le ${jour(d)}.` : `Attention, le ${jour(d)} est déjà pris dans le calendrier.`); }
    },
    'd-dates': () => { const f = haute(), l = f.fiche(); if (l) ouvrir(fDates(f, l)); }, 'd-dates-ok': () => { const { lettre, choix } = haute(); fermer(); changerDates(lettre, choix); },
    'd-mail': () => { vue.mail = !vue.mail; outil.peindre(); },
    'd-go': () => { vue.file = candidats().slice(0, PAR_SERIE).map(c => c.id); vue.i = vue.faits = 0; montrer(); },
    'd-passer': suivant, 'd-suite': () => { fermer(); ouvrir(fCible()); },
    /* Instagram et Messenger n'acceptent pas de message prérempli : il est copié, il reste à le coller. */
    'd-canal': b => {
      const canal = b.dataset.id, id = haute().lieu, choix = haute().choix;
      if (canal !== 'phone' && navigator.clipboard) navigator.clipboard.writeText(rediger(lieux().get(id), pisteDe(id), choix).message).then(() => toast('Message copié, colle-le dans la conversation', 'Noter l\'envoi', () => noter(id, canal)), () => toast("La copie n'a pas marché.", 'Noter l\'envoi', () => noter(id, canal)));
      else toast('Tu les as eus ?', "Noter l'appel", () => noter(id, canal));
    }
  };
  const FORM = {
    'd-modele': f => {
      const t = f.t.value.trim(); fermer();
      const u = defaire(() => { const r = etat().reglages, m = r.find(x => x.id === 'mail'); if (m) m.texte = t; else r.push({ id: 'mail', texte: t }); });
      toast(t ? 'Mail du groupe enregistré' : "Retour au texte d'origine", 'Annuler', u);
    },
    'd-lettre': (f, id) => { const a = f.a.value.trim(); location.href = outil.mailto(a, f.o.value, f.m.value); noter(id, 'email', a); }
  };
  return { A, FORM, rediger, boutonDates: () => boutonDates(vue) };
};
