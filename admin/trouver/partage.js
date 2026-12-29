/* Version du groupe : entrée, synchronisation, membres.
   Avec depot.js, les données sont sur GitHub. Avec serveur/serveur.py, elles sont sur ce Mac.
   Sans l'un ni l'autre (index.html ouvert directement), l'outil démarre en solo avec donnees.js. */
(() => {
  'use strict';
  if (!window.PARTAGE) { if (window.DONNEES) window.demarrer(window.DONNEES, null); return; }

  const { ecart, appliquer, poser, vide, copie } = window.Etat;
  const $ = (s, r = document) => r.querySelector(s);
  document.body.classList.add('ferme');

  const api = window.API || (async (chemin, corps) => {
    const r = await fetch('/api/' + chemin, corps === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-TDD': '1' }, body: JSON.stringify(corps) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.erreur || 'Le serveur ne répond pas comme prévu.'), { code: r.status });
    return j;
  });
  const RYTHME = api.rythme || 5000;
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const message = e => e.code ? e.message : 'Le serveur est injoignable. Vérifie ta connexion.';

  /* ---------- Entrée ---------- */
  const porte = document.createElement('div'); porte.id = 'porte'; document.body.append(porte);
  function page(titre, intro, champs, bouton, pied, envoi) {
    porte.innerHTML = `<div class="porte-photo"><p>The Cosmicats</p></div><div class="porte-form"><h1>${titre}</h1>${intro ? `<p>${intro}</p>` : ''}
      <form>${champs}<p class="err" role="alert" hidden></p>${bouton ? `<button class="btn or" type="submit">${bouton}</button>` : ''}</form>${pied ? `<p class="petit">${pied}</p>` : ''}</div>`;
    const f = $('form', porte), err = $('.err', f), b = $('[type=submit]', f);
    f.addEventListener('submit', async ev => {
      ev.preventDefault(); err.hidden = true; b.disabled = true;
      try { await envoi(f.elements); } catch (e) { err.textContent = message(e); err.hidden = false; }
      b.disabled = false;
    });
    const i = $('input:not([tabindex])', f); if (i) i.focus();
    return porte;
  }
  const champ = (nom, titre, type, auto, plus = '') => `<label class="ch">${titre}<input name="${nom}" type="${type}" autocomplete="${auto}" required ${plus}></label>`;
  const NEUF = champ('mdp', 'Mot de passe (10 caractères ou plus)', 'password', 'new-password', 'minlength="10" maxlength="200"');

  const pageConnexion = () => page('Trouver des dates', '', champ('mail', 'Mail', 'email', 'username') + champ('mdp', 'Mot de passe', 'password', 'current-password'), 'Se connecter',
    'Mot de passe oublié ? Un admin du groupe peut te donner un nouveau lien.',
    async f => { await api('connexion', { mail: f.mail.value, mdp: f.mdp.value }); await entrer(); });

  async function pageLien(jeton) {
    let l;
    try { l = await api('lien', { jeton }); } catch (e) {
      porte.innerHTML = `<div class="porte-photo"><p>The Cosmicats</p></div><div class="porte-form"><h1>Lien expiré</h1><p>${message(e)}</p><button class="btn or" type="button">Aller à la connexion</button></div>`;
      $('button', porte).onclick = () => entrer(); return;
    }
    if (l.sorte === 'reinit') page('Nouveau mot de passe', '', NEUF, 'Enregistrer', '', async f => { await api('inscription', { jeton, mdp: f.mdp.value }); await entrer(); });
    else page('Créer ton compte', l.sorte === 'premier' ? 'Tu seras admin : tu pourras inviter les autres membres.' : 'Le groupe suit ses pistes ici, ensemble.',
      champ('nom', 'Prénom', 'text', 'given-name', 'maxlength="60"') + champ('mail', 'Mail', 'email', 'username') + NEUF, 'Créer mon compte', 'Ton prénom signe tes échanges, les autres membres le voient.',
      async f => { await api('inscription', { jeton, nom: f.nom.value, mail: f.mail.value, mdp: f.mdp.value }); await entrer(); });
  }

  async function entrer() {
    let d;
    try { d = await api('etat'); } catch (e) {
      if (e.quoi) return api.porte(e.quoi, { page, entrer, esc });
      if (e.code === 401) return pageConnexion();
      porte.innerHTML = `<div class="porte-photo"><p>The Cosmicats</p></div><div class="porte-form"><h1>Trouver des dates</h1><p>${message(e)}</p><button class="btn or" type="button">Réessayer</button></div>`;
      $('button', porte).onclick = entrer; return;
    }
    if (d.vide) return pageRemplir(d.moi);
    porte.remove(); document.body.classList.remove('ferme'); ouvrirOutil(d);
  }

  /* Rien en ligne pour l'instant : une personne du groupe dépose les données depuis son ordinateur. */
  function pageRemplir(moi) {
    if (!moi.admin) { page('Bientôt prêt', "Un admin du groupe doit encore déposer les données.", '', 'Vérifier', '', entrer); return; }
    const fichier = (nom, titre, plus) => `<label class="ch">${titre}<input name="${nom}" type="file" accept=".js,.json" ${plus}></label>`;
    page('Déposer les données', 'Il n\'y a encore rien ici. Choisis les fichiers sur ton ordinateur, ils vont directement dans le dépôt privé du groupe.',
      fichier('donnees', 'donnees.js, dans le dossier trouver-des-dates', 'required') + fichier('suivi', 'Un export de tes essais sur le Mac (facultatif)', ''), 'Déposer', '', async f => {
        const lire = async i => { const t = await i.files[0].text(); try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch { throw Object.assign(new Error("Ce fichier n'est pas celui de l'outil."), { code: 400 }); } };
        const d = await lire(f.donnees), s = f.suivi.files[0] ? await lire(f.suivi) : d;
        if (s !== d && s.v !== 1) throw Object.assign(new Error("Le second fichier n'est pas un export de l'outil."), { code: 400 });
        const r = await api('remplir', { groupe: d.groupe, lieux: d.lieux, le: d.le, pistes: s.pistes, concerts: s.concerts, contacts: s.contacts, ajoutes: s.ajoutes || [], ...Object.fromEntries(window.Etat.PLUS.map(c => [c, s[c] || []])), perso: s.perso || {} });
        if (r.ecartes.length) alert(`${r.ecartes.length} éléments n'ont pas pu être repris :\n${r.ecartes.join('\n')}`);
        await entrer();
      });
  }

  /* ---------- Synchronisation ---------- */
  function ouvrirOutil(d) {
    const { moi } = d, CLE = 'tdd/attente/' + moi.id, etat = vide(), socle = vide();
    let v = d.v, membres = d.membres, enVol = false, minuteur, outils, encore = false;
    let file = []; try { file = JSON.parse(localStorage.getItem(CLE)) || []; } catch {}
    d.objets.forEach(o => { poser(etat, o); poser(socle, o); });
    appliquer(etat, file); appliquer(socle, file);
    etat.aide = localStorage.getItem('tdd/aide') !== '0';

    const garder = () => { try { file.length ? localStorage.setItem(CLE, JSON.stringify(file)) : localStorage.removeItem(CLE); } catch {} };
    const pilule = document.createElement('span'); pilule.className = 'pilule'; pilule.setAttribute('role', 'status'); pilule.hidden = true;
    const signaler = hors => { pilule.hidden = !hors; pilule.textContent = file.length ? `Hors ligne, ${file.length} modification${file.length > 1 ? 's' : ''} en attente` : 'Hors ligne'; };

    function pousser() {
      const m = ecart(socle, etat);
      if (m.length) { file.push(...copie(m)); appliquer(socle, m); garder(); if (enVol) encore = true; else { clearTimeout(minuteur); minuteur = setTimeout(tour, api.delai || 0); } }
    }
    async function tour() {
      if (enVol) { encore = true; return; }
      enVol = true; encore = false; clearTimeout(minuteur);
      const lot = file.slice(0, 200); let ok = false;
      try {
        const r = await api('sync', { depuis: v, modifs: lot });
        file.splice(0, lot.length); garder(); v = r.v;
        let change = false;
        for (const o of r.objets) { poser(socle, o); change = poser(etat, o) || change; }
        if (file.length) { appliquer(etat, file); appliquer(socle, file); }
        if (change) outils.recevoir();
        if (r.refuses.length) outils.toast(r.refuses[0]);
        signaler(false); ok = true;
      } catch (e) {
        if (e.code === 401) return location.reload();
        if (e.code === 400 || e.code === 413) { file.splice(0, lot.length); garder(); v = 0; outils.toast("Une modification n'a pas pu être enregistrée."); } else signaler(true);
      } finally { enVol = false; }
      if (ok && (encore || file.length)) return tour();
      if (!document.hidden) minuteur = setTimeout(tour, RYTHME);
    }
    document.addEventListener('visibilitychange', () => { clearTimeout(minuteur); if (!document.hidden || file.length) tour(); });
    addEventListener('online', tour);

    /* ---------- Membres et compte ---------- */
    let lien = null;
    const lienVers = j => `${location.origin}${location.pathname}#lien=${j}`;
    const { ico } = window;
    const fMembres = () => ({ quitte: () => { lien = null; }, rendu: () => ({ sur: 'The Cosmicats', titre: 'Le groupe', corps: `
      ${membres.map(m => `<div class="rg"><span class="vig">${ico('qui')}</span><span><b>${outils.esc(m.nom)}${m.id === moi.id ? ' (toi)' : ''}</b><em>${outils.esc([m.admin ? 'Admin' : '', m.mail || ''].filter(Boolean).join(' · '))}</em></span>${moi.admin && m.id !== moi.id ? `<button class="rond" type="button" data-a="membre" data-id="${m.id}" aria-label="Actions pour ${outils.esc(m.nom)}" aria-haspopup="menu">${ico('points', 18)}</button>` : ''}</div>`).join('')}
      ${lien ? `<div class="bloc" style="margin-top:18px"><p>${outils.esc(lien.texte)}</p><label class="ch" style="margin:12px 0"><span class="invisible">Lien</span><input readonly value="${outils.esc(lien.url)}"></label><button class="btn or" type="button" data-a="copier-lien">Copier le lien</button></div>` : ''}
      ${moi.admin && !lien ? `<button class="rg" type="button" data-a="inviter"><span class="vig">${ico('plus')}</span><span><b>Inviter un membre</b><em>Avec un lien à lui envoyer</em></span></button>` : ''}
      ${moi.admin ? '' : '<p class="petit doux" style="margin-top:14px">Un admin du groupe peut inviter de nouveaux membres.</p>'}` }) });
    const fMdp = () => ({ fixe: true, saisie: true, rendu: () => ({ sur: 'Mon compte', titre: 'Changer mon mot de passe', corps: `<form id="f-mdp" data-f="mdp">${champ('a', 'Mot de passe actuel', 'password', 'current-password')}${champ('n', 'Nouveau mot de passe (10 caractères ou plus)', 'password', 'new-password', 'minlength="10" maxlength="200"')}</form>`, pied: '<button class="btn or large" type="submit" form="f-mdp">Enregistrer</button>' }) });
    const fRetirer = m => ({ rendu: () => ({ sur: 'Le groupe', titre: `Retirer ${m.nom} ?`, corps: '<p>Son accès est coupé tout de suite. Ses échanges et ses pistes restent dans l\'outil.</p>', pied: `<button class="btn or large" type="button" data-a="retirer-membre" data-id="${m.id}">Retirer</button>` }) });
    const tenter = f => async (...x) => { try { await f(...x); } catch (e) { if (e.code === 401) return location.reload(); outils.toast(message(e)); } };

    const envoyerPuis = suite => tenter(async () => {
      for (let i = 0; i < 40 && enVol; i++) await new Promise(r => setTimeout(r, 250));
      await tour(); if (file.length) return outils.toast("Des modifications ne sont pas encore envoyées. Réessaie une fois en ligne.");
      await suite();
    });
    const quitter = envoyerPuis(async () => { await api('deconnexion', {}); location.replace(location.pathname); });

    window.demarrer({ groupe: d.groupe, lieux: d.lieux, le: d.le }, {
      etat, moi, pousser, membres: () => membres.map(m => m.nom),
      fermerAide: () => { try { localStorage.setItem('tdd/aide', '0'); } catch {} },
      menu: telecharger => api.changer ? [
        ['qui', `Tu es ${moi.nom}`, 'Changer de personne', envoyerPuis(api.changer)],
        ['export', 'Exporter les données', 'Pistes, échanges, notes, concerts', telecharger],
        ['asso', 'Administration du site', '', () => { location.href = '../'; }],
        ['retour', 'Se déconnecter', "Aussi de l'administration", quitter]] : [
        ['asso', 'Le groupe', `Connecté : ${moi.nom}`, tenter(async () => { outils.ouvrir(fMembres()); membres = (await api('membres')).membres; outils.peindre(); })],
        ['export', 'Exporter les données', 'Pistes, échanges, notes, concerts', telecharger],
        ['note', 'Changer mon mot de passe', '', () => outils.ouvrir(fMdp())],
        ['retour', 'Se déconnecter', '', quitter]],
      brancher: o => {
        outils = o; $('.barre').insertBefore(pilule, $('.barre .rond'));
        Object.assign(o.A, {
          inviter: tenter(async () => { lien = { url: lienVers((await api('inviter', {})).jeton), texte: 'Envoie ce lien à la personne. Il sert une seule fois, pendant 7 jours.' }; o.peindre(); }),
          membre: b => { const m = membres.find(x => x.id === b.dataset.id); o.menu(b, [
            ['lien', 'Lien de nouveau mot de passe', '', tenter(async () => { lien = { url: lienVers((await api('reinit', { id: m.id })).jeton), texte: `Envoie ce lien à ${m.nom} pour choisir un nouveau mot de passe. Il est valable 24 heures.` }; o.peindre(); })],
            ['corbeille', 'Retirer du groupe', '', () => o.ouvrir(fRetirer(m)), 'danger']]); },
          'retirer-membre': tenter(async b => { membres = (await api('retirer', { id: b.dataset.id })).membres; o.fermer(); o.peindre(); }),
          'copier-lien': async () => { try { await navigator.clipboard.writeText(lien.url); o.toast('Lien copié'); } catch { $('.bloc input').select(); o.toast('Copie le lien sélectionné à la main.'); } }
        });
        o.FORM.mdp = tenter(async f => { await api('mot-de-passe', { ancien: f.a.value, nouveau: f.n.value }); o.fermer(); o.toast('Mot de passe changé'); });
        tour();
      }
    });
  }

  addEventListener('hashchange', () => { if (location.hash.startsWith('#lien=')) location.reload(); });
  const l = location.hash.match(/^#lien=([\w-]+)$/);
  if (l) { history.replaceState(null, '', location.pathname); pageLien(l[1]); } else entrer();
})();
