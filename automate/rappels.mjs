/* Lancé chaque heure par le dépôt privé « trouver-des-dates » (.github/workflows/rappels.yml), jamais par le site.
   1. Tient à jour le calendrier auquel les téléphones sont abonnés : un gist secret, lisible seulement par qui a le lien.
   2. Envoie les rappels par mail, depuis le Gmail du groupe.
   Les règles du calendrier (séries, réponses, absences) sont celles du site : ce fichier charge admin/trouver/agenda.js.
   Compte rendu dans automate.json, que le site affiche. Rien ici n'est secret, et le journal ne cite ni nom ni adresse : ce dépôt est public. */
import { readFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { connect } from 'node:tls';
import vm from 'node:vm';

const SITE = 'https://thecosmicats.github.io/admin/';
const pause = ms => new Promise(r => setTimeout(r, ms));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const maju = s => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- Le calendrier du site, sans page ---------- */
export function calendrier({ code, suivi, lieux, contenu, maintenant = () => new Date() }) {
  const u = new URL(SITE), monde = vm.createContext({ window: {}, location: { protocol: u.protocol, origin: u.origin, pathname: u.pathname }, TextEncoder, URLSearchParams });
  vm.runInContext(code, monde);
  for (const c of ['concerts', 'agenda', 'series', 'absences', 'dispos', 'setlists', 'morceaux', 'reglages', 'ajoutes']) if (!Array.isArray(suivi[c])) suivi[c] = [];
  const membres = contenu.membres.map(m => m.prenom).filter(Boolean), auj = () => iso(maintenant()), parId = new Map([...lieux.lieux, ...suivi.ajoutes].map(l => [l.id, l]));
  const jour = d => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  return Object.assign(monde.window.Agenda({ iso, auj, jour, esc, etat: () => suivi, lieux: () => parId, coords: () => ({}), G: lieux.groupe, moi: membres[0], partage: { membres: () => membres } }), { membres, auj, suivi });
}

/* D'un mois en arrière à treize mois en avant : le fichier ne change pas d'un jour à l'autre sans raison. */
export function fichierAgenda(ag) {
  const [a, m] = ag.auj().split('-').map(Number);
  return ag.ics(ag.entre(iso(new Date(a, m - 2, 1)), iso(new Date(a, m + 12, 0))), true);
}

/* ---------- Quels mails partent maintenant ---------- */
const ADRESSE = /^[\w.!#$%&'*+/=?^{|}~-]+@[\w-]+(\.[\w-]+)+$/;
export function aEnvoyer(ag, envoyes, maintenant) {
  const r = ag.suivi.reglages.find(x => x.id === 'rappels') || {}, heure = maintenant.getHours(), hm = `${String(heure).padStart(2, '0')}:${String(maintenant.getMinutes()).padStart(2, '0')}`;
  if (r.non || heure < 8 || heure >= 21) return [];
  const gens = ag.membres.filter(m => ADRESSE.test(r['mail_' + m] || '')), auj = ag.auj(), mails = [], relances = new Map(), delai = Math.max(1, +r.delai || 3);
  for (const x of ag.entre(auj, ag.plus(auj, delai))) {
    const n = ag.ecartJours(auj, x.date); if (x.annule || n < 0) continue;
    /* Le jour même, seulement si le mail de la veille n'a pas pu partir et que ce n'est pas passé. */
    if (n === 0 && !(x.heure && x.heure >= '06:00' ? hm < x.heure : heure < 12)) continue;
    for (const m of gens) {
      const rep = ag.reponse(x, m), cle = `${x.ref}|${x.date}|${n > 1 ? 'relance' : 'veille'}|${m}`;
      if (envoyes[cle] || rep === 'non' || (n > 1 && (x.genre === 'concert' || rep))) continue;
      if (n > 1) relances.set(m, [...(relances.get(m) || []), { x, cle }]);
      else mails.push({ a: r['mail_' + m], cles: [cle], ...veille(ag, x, m, n) });
    }
  }
  for (const [m, l] of relances) mails.push({ a: r['mail_' + m], cles: l.map(k => k.cle), ...relance(ag, l.map(k => k.x), m) });
  return mails;
}

/* ---------- Les textes ---------- */
const quand = (ag, x) => ag.long(x.date) + (x.heure ? `, ${ag.horaire(x)}` : '');
const quoi = x => x.genre === 'repet' ? 'la répète' : `« ${x.nom} »`;
const PIED = 'Pour ne plus recevoir ces mails : dans le calendrier du groupe, « Rappels par mail ».';
function relance(ag, xs, m) {
  const une = xs.length === 1 && xs[0];
  return habiller(une ? `${une.genre === 'repet' ? 'Répète' : une.nom} ${ag.long(une.date)} : tu viens ?` : `${xs.length} dates attendent ta réponse`, [
    `Salut ${m},`, une ? `Tu n'as pas encore répondu pour ${quoi(une)} :` : 'Tu n\'as pas encore répondu pour ces dates :',
    ...xs.map(x => ({ t: `${une ? '' : `${x.genre === 'repet' ? 'Répète' : x.nom}, `}${quand(ag, x)}${x.ville ? `, ${x.ville}` : ''}`, lien: ag.lienDate(x), bouton: 'Dire si je viens' }))]);
}
function veille(ag, x, m, n) {
  const jour = n ? 'demain' : "aujourd'hui", concert = x.genre === 'concert', p = concert ? null : ag.presences(x), rien = p && !ag.reponse(x, m);
  const programme = concert ? [] : [ag.setlist(x) && ag.setlist(x).nom, ...ag.travail(x).map(k => k.titre), x.o.programme].filter(Boolean);
  return habiller(`${concert ? `Concert ${jour} : ${x.nom}${x.option ? ' (à confirmer)' : ''}` : `${x.genre === 'repet' ? 'Répète' : x.nom} ${jour}`}${x.heure ? `, ${ag.horaire(x)}` : ''}`, [
    `Salut ${m},`, ...(concert ? ag.recap(x).split('\n\n') : [`${maju(jour)}, ${quoi(x)} : ${quand(ag, x)}${x.ville ? `, ${x.ville}` : ''}.`,
      [p.oui.length && `Viennent : ${ag.liste(p.oui)}`, p.non.length && `Ne viennent pas : ${ag.liste(p.non)}`, p[''].length && `Pas de réponse : ${ag.liste(p[''])}`].filter(Boolean).join('\n'), programme.length ? `Au programme : ${programme.join(', ')}` : '']),
    { t: rien ? 'Tu n\'as pas encore répondu.' : '', lien: ag.lienDate(x), bouton: rien ? 'Dire si je viens' : concert ? 'Voir la fiche du concert' : 'Voir la date' }]);
}
function habiller(sujet, blocs) {
  const l = blocs.filter(Boolean).map(b => typeof b === 'string' ? { t: b } : b);
  return { sujet, texte: [...l.map(b => [b.t, b.lien && `${b.bouton} : ${b.lien}`].filter(Boolean).join('\n')), PIED].join('\n\n') + '\n',
    html: `<div style="font:16px/1.5 system-ui,sans-serif;color:#141545;max-width:520px">${l.map(b => `${b.t ? `<p style="margin:0 0 ${b.lien ? 8 : 16}px">${esc(b.t).replace(/\n/g, '<br>')}</p>` : ''}${b.lien ? `<p style="margin:0 0 20px"><a href="${esc(b.lien)}" style="display:inline-block;padding:10px 18px;background:#141545;color:#fff;text-decoration:none;font-weight:600;border-radius:3px">${esc(b.bouton)}</a></p>` : ''}`).join('')}<p style="margin:24px 0 0;font-size:13px;color:#5c5b76">${esc(PIED)}</p></div>` };
}

/* ---------- Envoi par SMTP ---------- */
const b64 = s => Buffer.from(s, 'utf8').toString('base64'), plie = s => s.replace(/(.{76})/g, '$1\r\n');
const enTete = s => [...s].reduce((l, c) => { if (Buffer.byteLength(l[l.length - 1] + c) > 42) l.push(''); l[l.length - 1] += c; return l; }, ['']).map(k => `=?UTF-8?B?${b64(k)}?=`).join('\r\n ');
export function message(de, nom, m) {
  const f = 'cosmicats-' + randomUUID(), part = (type, t) => `--${f}\r\nContent-Type: ${type}; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${plie(b64(t))}\r\n`;
  return [`From: ${enTete(nom)} <${de}>`, `To: <${m.a}>`, `Subject: ${enTete(m.sujet)}`, `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`, `Message-ID: <${randomUUID()}@${de.split('@')[1]}>`, 'Auto-Submitted: auto-generated', 'MIME-Version: 1.0', `Content-Type: multipart/alternative; boundary="${f}"`, '',
    part('text/plain', m.texte) + part('text/html', m.html) + `--${f}--`].join('\r\n');
}
/* Une connexion pour tous les mails. « resultat » reçoit chaque mail et son erreur éventuelle, un par un. */
export async function poster({ hote = 'smtp.gmail.com', port = 465, ca, compte, mdp, nom }, mails, resultat) {
  const s = connect({ host: hote, port, servername: hote, ca }); s.setEncoding('utf8'); s.setTimeout(30000, () => s.destroy(new Error('smtp : trop long')));
  let recu = '', attend = null, panne = null;
  const voir = () => { if (!attend) return; const { ok, non } = attend; if (panne) { attend = null; return non(panne); } const m = recu.match(/^(?:\d{3}-.*\r?\n)*(\d{3})(?: .*)?\r?\n/); if (m) { recu = recu.slice(m[0].length); attend = null; ok(+m[1]); } };
  s.on('data', d => { recu += d; voir(); }); s.on('error', e => { panne = e; voir(); }); s.on('close', () => { panne ||= new Error('smtp : connexion fermée'); voir(); });
  const reponse = () => new Promise((ok, non) => { attend = { ok, non }; voir(); });
  const dire = async (l, bon) => { if (l) s.write(l + '\r\n'); const c = await reponse(); if (c !== bon) throw Object.assign(new Error(`smtp : ${c}`), { smtp: c }); };
  try {
    await dire('', 220); await dire('EHLO cosmicats', 250);
    try { await dire('AUTH PLAIN ' + b64(`\0${compte}\0${mdp.replace(/\s/g, '')}`), 235); } catch (e) { throw e.smtp ? Object.assign(e, { refuse: true }) : e; }
    for (const m of mails) {
      let e = null;
      try { await dire(`MAIL FROM:<${compte}>`, 250); await dire(`RCPT TO:<${m.a}>`, 250); await dire('DATA', 354); await dire(message(compte, nom, m) + '\r\n.', 250); } catch (x) { e = x; if (!x.smtp) { await resultat(m, x); throw x; } await dire('RSET', 250); }
      await resultat(m, e);
    }
    s.write('QUIT\r\n');
  } finally { s.end(); s.destroySoon?.(); }
}

/* ---------- GitHub ---------- */
const API = process.env.GITHUB_API_URL || 'https://api.github.com';
async function gh(cle, chemin, { methode = 'GET', corps, brut } = {}) {
  const r = await fetch(API + chemin, { method: methode, headers: { Authorization: 'Bearer ' + cle, Accept: brut ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'agenda-du-groupe' }, body: corps && JSON.stringify(corps), signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw Object.assign(new Error(`GitHub : ${r.status}`), { code: r.status });
  return brut ? r.text() : r.json();
}

/* ---------- Un passage ---------- */
export async function passage({ depot, jeton, cleAgenda, mdpMail, code, contenu, smtp = {}, maintenant = () => new Date(), journal = console.log }) {
  const prive = f => `/repos/${depot}/contents/${f}`, suivi = JSON.parse(await gh(jeton, prive('suivi.json'), { brut: true })), lieux = JSON.parse(await gh(jeton, prive('lieux.json'), { brut: true }));
  const ag = calendrier({ code, suivi, lieux, contenu, maintenant }), auj = ag.auj();
  let sha, e = { v: 1 };
  try { const r = await gh(jeton, prive('automate.json')); sha = r.sha; e = JSON.parse(Buffer.from(r.content, 'base64').toString('utf8')); } catch (x) { if (x.code !== 404) throw x; }
  e.agenda ||= {}; e.mail ||= {}; e.envoyes ||= {};
  let avant = JSON.stringify(e);
  /* Un seul passage à la fois écrit ce fichier : seul un autre enregistrement dans le dépôt peut faire attendre. */
  const garder = async () => {
    if (JSON.stringify(e) === avant) return;
    for (let i = 0; ; i++) {
      try { sha = (await gh(jeton, prive('automate.json'), { methode: 'PUT', corps: { message: 'Agenda et rappels : compte rendu', content: b64(JSON.stringify(e, null, 1) + '\n'), ...(sha ? { sha } : {}) } })).content.sha; avant = JSON.stringify(e); return; }
      catch (x) { if (x.code !== 409 || i >= 5) throw x; await pause(400 * (i + 1)); }
    }
  };

  if (cleAgenda) {
    const f = fichierAgenda(ag), empreinte = createHash('sha256').update(f).digest('hex').slice(0, 16), files = { 'cosmicats.ics': { content: f } };
    try {
      if (e.agenda.id && e.agenda.empreinte !== empreinte) await gh(cleAgenda, '/gists/' + e.agenda.id, { methode: 'PATCH', corps: { files } }).catch(x => { if (x.code !== 404) throw x; e.agenda = {}; });
      if (!e.agenda.id) { const g = await gh(cleAgenda, '/gists', { methode: 'POST', corps: { description: `Calendrier de ${lieux.groupe.nom}`, public: false, files } }); e.agenda = { id: g.id, url: `https://gist.githubusercontent.com/${g.owner.login}/${g.id}/raw/cosmicats.ics` }; }
      if (e.agenda.empreinte !== empreinte) { e.agenda.empreinte = empreinte; journal('Calendrier mis à jour.'); } else journal('Calendrier inchangé.');
      delete e.agenda.erreur;
    } catch (x) { if (![401, 403, 404].includes(x.code)) throw x; e.agenda.erreur = 'cle'; journal(`Calendrier : clé refusée (${x.code}).`); }
    await garder();
  } else journal('Calendrier : pas encore de clé.');

  /* Un mot de passe que Gmail a refusé n'est pas réessayé : il faut le remplacer. */
  const marque = mdpMail && createHash('sha256').update('cosmicats' + mdpMail).digest('hex').slice(0, 8);
  if (mdpMail && e.mail.refuse === marque) journal('Mails : mot de passe refusé, à remplacer.');
  else if (mdpMail) {
    const compte = contenu.contact.email, acces = { ...smtp, compte, mdp: mdpMail, nom: lieux.groupe.nom };
    /* Le premier mail part au groupe lui-même : il prouve que le mot de passe marche. */
    const mails = e.mail.ok ? aEnvoyer(ag, e.envoyes, maintenant()).slice(0, 40) : [{ a: compte, cles: [], ...habiller('Les rappels du groupe sont branchés', ['Ce mail confirme que les rappels peuvent partir de cette adresse.', 'Pour choisir qui les reçoit : dans le calendrier du groupe, « Rappels par mail ».']) }];
    if (mails.length) {
      /* Noté avant l'envoi : si la suite casse, un rappel manque, mais personne ne le reçoit chaque heure. */
      for (const m of mails) for (const c of m.cles) e.envoyes[c] = auj;
      await garder(); let partis = 0, rates = 0;
      const resultat = (m, x) => { if (x) { rates++; if (!(x.smtp >= 500)) m.cles.forEach(c => delete e.envoyes[c]); } else { partis++; m.parti = true; } };
      try { await poster(acces, mails, resultat); e.mail.ok = true; delete e.mail.erreur; delete e.mail.refuse; if (partis) e.mail.dernier = auj; }
      catch (x) { mails.filter(m => !m.parti).forEach(m => m.cles.forEach(c => delete e.envoyes[c])); if (partis) e.mail.dernier = auj; if (x.refuse && x.smtp === 535) { e.mail.ok = false; e.mail.erreur = 'mdp'; e.mail.refuse = marque; } journal(`Mails : ${x.refuse ? 'mot de passe refusé' : x.message}.`); }
      journal(`Mails : ${partis} partis, ${rates} refusés.`);
    } else journal('Mails : rien à envoyer.');
  } else journal('Mails : pas encore de mot de passe.');

  if (cleAgenda || mdpMail) { e.le = auj; for (const [c, d] of Object.entries(e.envoyes)) if (d < ag.plus(auj, -60)) delete e.envoyes[c]; }
  await garder();
  return e;
}

if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  const ici = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  await passage({ depot: process.env.GITHUB_REPOSITORY, jeton: process.env.GITHUB_TOKEN, cleAgenda: process.env.CLE_AGENDA, mdpMail: process.env.MDP_MAIL, code: ici('admin/trouver/agenda.js'), contenu: JSON.parse(ici('contenu.json')) });
}
