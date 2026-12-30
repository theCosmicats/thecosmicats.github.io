/* Retrouver l'artiste et la durée d'un titre, dans le catalogue public d'Apple (iTunes Search API). Ni compte ni clé.
   Apple accepte environ 20 recherches par minute : on garde les réponses, et on n'insiste pas quand il refuse. */
window.Catalogue = (() => {
  'use strict';
  const vus = new Map();
  async function chercher(q, signal) {
    const k = q.trim().replace(/\s+/g, ' ').toLowerCase(); if (vus.has(k)) return vus.get(k);
    /* Surtout pas « media=music » : sur iPhone, Apple renvoie alors vers l'app Musique (musics://) au lieu de répondre, et Safari bloque. */
    const r = await fetch('https://itunes.apple.com/search?' + new URLSearchParams({ entity: 'song', limit: 12, country: 'FR', term: k }), { signal });
    if (!r.ok) throw new Error('Catalogue occupé');
    const la = new Set(), l = (await r.json()).results.filter(x => x.trackName && x.artistName).map(x => ({ titre: x.trackName.slice(0, 200), artiste: x.artistName.slice(0, 200), duree: Math.round((x.trackTimeMillis || 0) / 1000) }))
      .filter(x => { const c = (x.titre + '|' + x.artiste).toLowerCase(); return !la.has(c) && la.add(c); });
    vus.set(k, l); return l;
  }
  return { chercher };
})();
