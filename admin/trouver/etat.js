/* Comparer et appliquer des modifications, élément par élément et champ par champ.
   Sert à l'annulation, et à la synchronisation dans la version du groupe. */
(() => {
  'use strict';
  const BASE = ['pistes', 'concerts', 'contacts', 'ajoutes'], PLUS = ['agenda', 'series', 'absences'], COLS = [...BASE, ...PLUS];
  /* Les listes venues après coup manquent dans les données plus anciennes. */
  const completer = e => { PLUS.forEach(c => { if (!Array.isArray(e[c])) e[c] = []; }); return e; };
  const copie = x => JSON.parse(JSON.stringify(x));
  const trie = (_, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x;
  const pareil = (a, b) => a === b || JSON.stringify(a, trie) === JSON.stringify(b, trie); // l'ordre des clés ne compte pas

  function champs(c, id, a, b) {
    const m = { c, id }; let n = 0;
    for (const k of Object.keys(b)) {
      if (k === 'id' || pareil(a[k], b[k])) continue;
      if (c === 'pistes' && k === 'histo') {
        const av = new Map(a.histo.map(h => [h.id, h])), ap = new Set(b.histo.map(h => h.id));
        const plus = b.histo.filter(h => !pareil(av.get(h.id), h)), moins = a.histo.filter(h => !ap.has(h.id)).map(h => h.id);
        if (plus.length) { m.plus = copie(plus); n++; }
        if (moins.length) { m.moins = moins; n++; }
      } else if (b[k] !== undefined) { (m.champs || (m.champs = {}))[k] = copie(b[k]); n++; }
    }
    const oter = Object.keys(a).filter(k => a[k] !== undefined && b[k] === undefined);
    if (oter.length) { m.oter = oter; n++; }
    return n ? m : null;
  }

  /* Ce qu'il faut faire pour passer de l'état a à l'état b. */
  function ecart(a, b) {
    const r = [];
    for (const c of COLS) {
      const av = new Map(a[c].map(o => [o.id, o])), ap = new Set(b[c].map(o => o.id));
      for (const o of b[c]) { const x = av.get(o.id); if (!x) r.push({ c, id: o.id, cree: copie(o) }); else { const m = champs(c, o.id, x, o); if (m) r.push(m); } }
      for (const o of a[c]) if (!ap.has(o.id)) r.push({ c, id: o.id, suppr: 1 });
    }
    for (const id of new Set([...Object.keys(a.perso), ...Object.keys(b.perso)])) { const m = champs('perso', id, a.perso[id] || {}, b.perso[id] || {}); if (m) r.push(m); }
    return r;
  }

  /* Les objets sont modifiés sur place, pour que l'écran garde les siens. */
  function appliquer(e, modifs) {
    for (const m of modifs) {
      if (m.c === 'perso') { const o = e.perso[m.id] || (e.perso[m.id] = {}); Object.assign(o, copie(m.champs || {})); (m.oter || []).forEach(k => delete o[k]); continue; }
      const l = e[m.c], i = l.findIndex(o => o.id === m.id);
      if (m.suppr) { if (i >= 0) l.splice(i, 1); continue; }
      if (m.cree) { if (i < 0) l.push(copie(m.cree)); else Object.assign(l[i], copie(m.cree)); continue; }
      if (i < 0) continue;
      const o = l[i]; Object.assign(o, copie(m.champs || {})); (m.oter || []).forEach(k => delete o[k]);
      if (m.plus || m.moins) { const plus = copie(m.plus || []), x = new Set([...(m.moins || []), ...plus.map(h => h.id)]); o.histo = o.histo.filter(h => !x.has(h.id)).concat(plus); }
    }
  }

  /* Pose la version du serveur. Répond vrai si quelque chose a changé. */
  function poser(e, { c, id, val, suppr }) {
    if (c === 'perso') { if (pareil(e.perso[id] || {}, val || {})) return false; e.perso[id] = copie(val || {}); return true; }
    const l = e[c], i = l.findIndex(o => o.id === id);
    if (suppr) { if (i < 0) return false; l.splice(i, 1); return true; }
    if (i < 0) { l.push(copie(val)); return true; }
    if (pareil(l[i], val)) return false;
    Object.keys(l[i]).forEach(k => k in val || delete l[i][k]); Object.assign(l[i], copie(val)); return true;
  }
  const vide = () => completer({ v: 1, pistes: [], concerts: [], contacts: [], ajoutes: [], perso: {}, aide: true });
  window.Etat = { BASE, PLUS, COLS, completer, ecart, appliquer, poser, vide, copie };
})();
