/* Les outils du groupe (dates, calendrier, répertoire, setlists), montés dans l'administration comme des rubriques.
   Ils vivent dans un « shadow root » : leurs styles et ceux de l'administration ne se mélangent pas.
   Ce fichier s'occupe de l'entrée et de la synchronisation ; depot.js parle à GitHub ; app.js affiche. */
(() => {
  'use strict';
  const { ecart, appliquer, poser, vide, copie, COLS } = window.Etat, api = window.API;
  const RUBRIQUES = { trouver: 'trouver', pistes: 'trouver', agenda: 'agenda', repertoire: 'repertoire', setlists: 'setlists' };
  /* « #setlist-abc » appartient à la rubrique Setlists, « #agenda-c.abc » au calendrier ; null si l'adresse n'est pas celle d'un outil. */
  const rubrique = h => { h = h.replace(/^#/, ''); return /^setlist-[\w-]+$/.test(h) ? 'setlists' : /^agenda-[\w.%@-]+$/.test(h) ? 'agenda' : Object.hasOwn(RUBRIQUES, h) ? RUBRIQUES[h] : null; };

  const GABARIT = `
<div class="outil">
<div id="porte"></div>
<main hidden>
<p class="pilule" role="status" hidden></p>
<div id="s-dates">
  <div class="tete">
    <div><h1>Trouver des dates</h1><p class="sur danger" id="retards" hidden></p></div>
    <button class="btn importer" type="button" data-a="demarcher" id="btn-demarcher"></button>
    <button class="btn or" type="button" data-a="nouvelle" id="btn-nouvelle"></button>
  </div>
  <div class="bulle" id="bulle" role="note" hidden>
    <p>Les lieux où jouer autour de chez vous, sur une carte. Tu les mets dans tes pistes et tu suis tes démarchages jusqu'au concert.</p>
    <button class="btn" type="button" data-a="compris">C'est compris</button>
  </div>
  <div class="onglets" role="tablist">
    <button type="button" role="tab" id="o-carte" aria-controls="p-carte" data-a="onglet" data-id="carte">Où jouer</button>
    <button type="button" role="tab" id="o-pistes" aria-controls="p-pistes" data-a="onglet" data-id="pistes">Mes pistes <small id="n-pistes"></small></button>
  </div>
  <section id="p-carte" role="tabpanel" aria-labelledby="o-carte">
    <div class="filtres" id="filtres"></div>
    <div class="duo">
      <section class="liste" id="liste" aria-label="Les lieux"></section>
      <div class="carte-boite">
        <div id="carte"></div>
        <div class="zoom">
          <button type="button" data-a="zoom" data-id="1" aria-label="Zoomer">+</button>
          <button type="button" data-a="zoom" data-id="-1" aria-label="Dézoomer">−</button>
        </div>
        <p class="carte-err" id="carte-err" hidden>La carte ne répond pas. Vérifie ta connexion ; la liste, elle, reste utilisable.</p>
      </div>
    </div>
  </section>
  <section id="p-pistes" role="tabpanel" aria-labelledby="o-pistes" hidden></section>
</div>
<div id="s-agenda" hidden></div>
<div id="s-repertoire" hidden></div>
<div id="s-setlists" hidden></div>
<div id="s-setlist" hidden></div>
</main>
<div id="feuilles"></div>
<div id="toasts" role="status" aria-live="polite"></div>
</div>`;

  const message = e => e.code ? e.message : 'GitHub est injoignable. Vérifie ta connexion.';
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

  /* La carte est lourde : elle n'est chargée qu'en ouvrant « Trouver des dates ». */
  let carte = null;
  const chargerCarte = () => carte || (carte = new Promise((ok, non) => {
    const s = document.createElement('script'); s.src = 'trouver/carte/maplibre-gl.js?v=4.7.1';
    s.onload = () => window.maplibregl ? ok() : non(); s.onerror = non; document.head.append(s);
  }).catch(() => { carte = null; throw new Error('carte'); }));

  /* admin : ce que l'administration prête aux outils (voir outil() dans admin.js). */
  function monter(hote, admin) {
    const racine = hote.attachShadow({ mode: 'open' }), $ = (s, r = racine) => r.querySelector(s);
    racine.innerHTML = GABARIT;
    const styles = [...document.querySelectorAll('link[data-outil]')].map(l => new Promise(ok => { const s = document.createElement('link'); s.rel = 'stylesheet'; s.onload = s.onerror = ok; s.href = l.href; racine.prepend(s); }));
    const corps = $('.outil'), porte = $('#porte'), zone = $('main');
    let outil = null, enEntree = false; // outil : { aller, fermer, exporter, moi, envoyer }, une fois les données lues
    corps.hidden = true;

    /* ---------- Entrée ---------- */
    function page(titre, intro, champs, bouton, envoi) {
      porte.innerHTML = `<h1>${titre}</h1>${intro ? `<div class="intro">${intro}</div>` : ''}<form>${champs}<p class="err" role="alert" hidden></p>${bouton ? `<button class="btn or" type="submit">${bouton}</button>` : ''}</form>`;
      const f = $('form', porte), err = $('.err', f), b = $('[type=submit]', f);
      f.addEventListener('submit', async ev => {
        ev.preventDefault(); err.hidden = true; b.disabled = true;
        try { await envoi(f.elements); } catch (e) { err.textContent = message(e); err.hidden = false; }
        b.disabled = false;
      });
      return porte;
    }
    async function entrer() {
      if (enEntree || outil) return;
      enEntree = true;
      try {
        await Promise.all(styles); corps.hidden = false;
        if (!porte.firstChild) porte.innerHTML = '<p class="doux">Chargement…</p>';
        let d;
        try { d = await api('etat'); } catch (e) {
          if (e.quoi === 'cle') return admin.cleRefusee();
          enEntree = false;
          if (e.quoi) return api.porte(e.quoi, { page, entrer, esc, membres: admin.membres() });
          return void page('Les données ne sont pas arrivées', `<p>${esc(message(e))}</p>`, '', 'Réessayer', entrer);
        }
        if (d.vide) return void pageRemplir();
        porte.remove(); zone.hidden = false; ouvrirOutil(d);
      } finally { enEntree = false; }
    }

    /* Rien en ligne pour l'instant : une personne du groupe dépose les données depuis son ordinateur. */
    function pageRemplir() {
      const fichier = (nom, titre, plus) => `<label class="ch">${titre}<input name="${nom}" type="file" accept=".js,.json" ${plus}></label>`;
      page('Déposer les données', "<p>Il n'y a encore rien ici. Choisis le fichier sur ton ordinateur, il va directement dans le dépôt privé du groupe.</p>",
        fichier('donnees', 'donnees.js, dans le dossier trouver-des-dates', 'required'), 'Déposer', async f => {
          const t = await f.donnees.files[0].text(); let d;
          try { d = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch { throw Object.assign(new Error("Ce fichier n'est pas celui de l'outil."), { code: 400 }); }
          await api('remplir', { groupe: d.groupe, lieux: d.lieux, le: d.le, ...Object.fromEntries(COLS.map(c => [c, d[c] || []])), perso: d.perso || {} });
          await entrer();
        });
    }

    /* ---------- Synchronisation ---------- */
    function ouvrirOutil(d) {
      const { moi } = d, CLE = 'tdd/attente/' + moi.id, etat = vide(), socle = vide(), pilule = $('.pilule');
      let v = d.v, enVol = false, minuteur, app, encore = false;
      let file = []; try { file = JSON.parse(localStorage.getItem(CLE)) || []; } catch { /* rien en attente */ }
      d.objets.forEach(o => { poser(etat, o); poser(socle, o); });
      appliquer(etat, file); appliquer(socle, file);
      etat.aide = localStorage.getItem('tdd/aide') !== '0';

      const garder = () => { try { file.length ? localStorage.setItem(CLE, JSON.stringify(file)) : localStorage.removeItem(CLE); } catch { /* stockage plein ou bloqué */ } };
      const signaler = hors => { pilule.hidden = !hors; pilule.textContent = file.length ? `Hors ligne, ${file.length} modification${file.length > 1 ? 's' : ''} en attente` : 'Hors ligne'; };

      function pousser() {
        const m = ecart(socle, etat);
        if (m.length) { file.push(...copie(m)); appliquer(socle, m); garder(); if (enVol) encore = true; else { clearTimeout(minuteur); minuteur = setTimeout(tour, api.delai); } }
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
          if (change) app.recevoir();
          if (r.refuses.length) app.toast(r.refuses[0]);
          signaler(false); ok = true;
        } catch (e) {
          if (e.code === 401) return admin.cleRefusee();
          if (e.code === 400 || e.code === 413) { file.splice(0, lot.length); garder(); v = 0; app.toast("Une modification n'a pas pu être enregistrée."); } else signaler(true);
        } finally { enVol = false; }
        if (ok && (encore || file.length)) return tour();
        if (!document.hidden) minuteur = setTimeout(tour, api.rythme);
      }
      document.addEventListener('visibilitychange', () => { clearTimeout(minuteur); if (!document.hidden || file.length) tour(); });
      addEventListener('online', tour);
      /* Avant de se déconnecter ou de changer de personne : faux s'il reste des modifications à envoyer. */
      async function envoyer() {
        pousser(); for (let i = 0; i < 40 && enVol; i++) await new Promise(r => setTimeout(r, 250));
        if (file.length) await tour();
        return !file.length;
      }

      window.demarrer({ groupe: d.groupe, lieux: d.lieux, le: d.le }, {
        racine, corps, etat, moi, pousser, membres: admin.membres, site: admin.site, fiche: admin.fiche, titre: admin.titre, badge: admin.badge, chargerCarte,
        visible: () => !hote.hidden && hote.isConnected,
        fermerAide: () => { try { localStorage.setItem('tdd/aide', '0'); } catch { /* rien */ } },
        brancher: o => { app = o; outil = { ...o, moi: moi.nom, envoyer }; }
      });
      if (rubrique(location.hash)) outil.aller();
      tour();
    }

    entrer();
    return {
      aller: () => { if (outil) outil.aller(); else entrer(); },
      quitter: () => { if (outil) outil.fermer(); },
      peindre: () => { if (outil) outil.peindre(); },
      exporter: () => outil && outil.exporter(),
      moi: () => outil ? outil.moi : '',
      envoyer: async () => !outil || outil.envoyer(),
      changer: async () => { if (outil && !await outil.envoyer()) return false; history.replaceState(null, '', '#agenda'); api.changer(); return true; }
    };
  }

  window.Outil = { rubrique, monter };
})();
