/* La feuille de scène d'une setlist, en PDF. Même mise en page que dans Norrbro.
   composer() donne des pages, chacune une liste de tracés (textes et traits, en points, depuis le haut de la page).
   Le même dessin sert à l'aperçu et au PDF, écrit ici sans rien télécharger. */
(() => {
  'use strict';
  const L = 595, H = 842, M = 40, BAS = H - M, HAUT = M + 44;
  const police = b => `${b ? 'bold ' : ''}100px Helvetica, Arial, "Liberation Sans", sans-serif`;
  let g = null;
  const large = (t, z, b) => { g ??= document.createElement('canvas').getContext('2d'); g.font = police(b); return g.measureText(t).width * z / 100; };
  const simple = t => String(t ?? '').replace(/♭/g, 'b').replace(/♯/g, '#').replace(/−/g, '-').replace(/\s+/g, ' ').trim();
  /* « Move By Yourself (Album Version) » : sur scène, le titre suffit. */
  const court = t => simple(t).replace(/\s*\([^()]*\b(?:remaster(?:ed)?|album version|radio edit)\b[^()]*\)$/i, '') || simple(t);
  /* « Sol min (Gm) » : sur scène, Gm suffit. */
  const cle = t => { const m = simple(t).match(/\(([^()]+)\)$/); return m ? m[1] : simple(t); };
  function raccourci(t, z, w, b) { if (large(t, z, b) <= w) return t; t = t.replace(/…$/, ''); while (t && large(t + '…', z, b) > w) t = t.slice(0, -1); return t.trimEnd() + '…'; }
  function lignes(t, z, w, max = 3) {
    const o = []; let l = '';
    for (const m of t.split(' ')) { const n = l ? l + ' ' + m : m; if (l && large(n, z) > w) { o.push(l); l = m; } else l = n; }
    if (l) o.push(l);
    if (o.length > max) { o.length = max; o[max - 1] = raccourci(o[max - 1] + '…', z, w); }
    return o.map(x => raccourci(x, z, w));
  }

  /* x : { nom, rangs }. Un rang : { titre, ton, bpm, memo, parties, grilles } pour un morceau, { pause } pour une pause ou une annonce.
     Une grille : { titre, lignes }, chaque ligne étant une liste de cases.
     o : { ton, bpm, memo, parties, grilles }, ce qu'on montre. */
  function composer(x, o) {
    const pages = [], l = x.rangs, ms = l.filter(r => !r.pause); let p, n = 0;
    const txt = (t, x, y, z, b, al, c = 0) => p.push({ t, x, y, z, b, al, c }), trait = (x, y, X, Y, w = .6, c = .72) => p.push({ x, y, X, Y, w, c });
    const tete = () => { p = []; pages.push(p); txt(raccourci(simple(x.nom) || 'Setlist', 24, L - 2 * M - 90, 1), M, M + 20, 24, 1); txt(`${ms.length} ${ms.length > 1 ? 'morceaux' : 'morceau'}`, L - M, M + 20, 12, 0, 'r', .4); trait(M, M + 32, L - M, M + 32, 1.2, 0); };
    const sous = r => [...(o.memo ? String(r.memo || '').split('\n').map(simple) : []), o.parties ? (r.parties || []).map(simple).join(', ') : ''].filter(Boolean);
    /* À droite du titre : la tonalité et le tempo, chacun dans sa colonne. */
    const aBpm = o.bpm && ms.some(r => r.bpm);
    const droite = (r, T) => { const q = T * .72, k = o.ton ? cle(r.ton) : '', wb = aBpm ? large('000', q, 1) + q * .2 : 0; return { q, k, wb, w: wb + (wb && k ? q * .7 : 0) + (k ? large(k, q) + q * .6 : q * .3) }; };
    /* Un titre trop long rétrécit un peu, puis passe sur deux lignes. */
    const titre = (t, T, w) => {
      let z = T; while (z > T * .76 && large(t, z, 1) > w) z -= .5;
      if (large(t, z, 1) <= w) return { z, l: [t] };
      z = T * .66; const s = []; let c = '';
      for (const m of t.split(' ')) { const n = c ? c + ' ' + m : m; if (c && large(n, z, 1) > w) { s.push(c); c = m; } else c = n; }
      s.push(c); if (s.length > 2) s.splice(1, 9, s.slice(1).join(' '));
      return { z, l: s.map(y => raccourci(y, z, w, 1)) };
    };
    const mesure = T => {
      const z = Math.max(10.5, Math.min(16, T * .5)), X = M + T * (ms.length > 9 ? 1.75 : 1.35);
      return l.map(r => {
        if (r.pause) return { h: T * 1.3 };
        const d = droite(r, T), b = sous(r).flatMap(t => lignes(t, z, L - M - X)), t = titre(court(r.titre) || 'Sans titre', T, L - M - d.w - X);
        return { b, z, X, d, t, h: T * 1.18 + (t.l.length - 1) * t.z * 1.12 + b.length * z * 1.28 + T * .42 };
      });
    };
    /* Les titres les plus grands qui font tenir la setlist sur une page. Trop longue, elle continue sur la suivante. */
    const somme = T => mesure(T).reduce((a, r) => a + r.h, 0);
    let T = 40; while (T > 15 && somme(T) > BAS - HAUT || T > 22 && mesure(T).some(r => r.t && r.t.l.at(-1).endsWith('…'))) T -= .5;
    const m = mesure(T), libre = BAS - HAUT - somme(T), air = libre > 0 && l.length ? Math.min(T * .55, libre / l.length) : 0;
    let y = 1e9;
    l.forEach((r, i) => {
      const { b, z, X, d, t } = m[i], h = m[i].h + air;
      if (y + h > BAS + T * .42 + air) { tete(); y = HAUT; } else trait(M, y, L - M, y);
      if (r.pause) {
        const q = T * .68, s = raccourci(simple(r.pause), q, L - 2 * M - 80, 1), w = large(s, q, 1), my = y + h / 2;
        txt(s, (L - w) / 2, my + q * .35, q, 1, 'l', .25); trait(M, my, (L - w) / 2 - 12, my, 1.2, .25); trait((L + w) / 2 + 12, my, L - M, my, 1.2, .25); y += h; return;
      }
      const B = y + T * 1.05 + air / 2; txt(String(++n), M, B, T, 1, 'l', .55);
      if (o.bpm && r.bpm) txt(String(r.bpm), L - M, B, d.q, 1, 'r');
      if (d.k) txt(d.k, L - M - d.wb - (d.wb ? d.q * .7 : 0), B, d.q, 0, 'r');
      t.l.forEach((s, j) => txt(s, X, B + j * t.z * 1.12, t.z, 1));
      const C = B + (t.l.length - 1) * t.z * 1.12; b.forEach((s, j) => txt(s, X, C + z * 1.36 + j * z * 1.28, z, 0, 'l', .25)); y += h;
    });
    if (!l.length) tete();
    if (o.grilles) suite();
    return pages;

    /* Les grilles d'accords, après la setlist : quatre cases par rang. Un morceau reste d'un bloc tant qu'il tient sur une page. */
    function suite() {
      const R = 26, W = (L - 2 * M) / 4; let y = 1e9; const page = () => { p = []; pages.push(p); y = M; };
      ms.forEach((r, i) => {
        if (!r.grilles?.length || ms.findIndex(x => x.id === r.id) < i) return;
        const gs = r.grilles.map(g => ({ t: simple(g.titre), rs: g.lignes.flatMap(c => { const q = []; for (let k = 0; k < c.length; k += 4) q.push(c.slice(k, k + 4).map(simple)); return q; }) }));
        const nom = `${i + 1}. ${court(r.titre) || 'Sans titre'}`, h = 30 + gs.reduce((a, g) => a + (g.t ? 17 : 0) + g.rs.length * R + 8, 0);
        if (y + h > BAS && y > M) page();
        const entete = s => { txt(raccourci(s, 18, L - 2 * M - 170, 1), M, y + 18, 18, 1); txt([cle(r.ton), r.bpm && `${r.bpm} BPM`].filter(Boolean).join(', '), L - M, y + 18, 13, 0, 'r', .25); y += 30; };
        entete(nom);
        for (const g of gs) {
          if (y + (g.t ? 17 : 0) + R > BAS) { page(); entete(nom + ' (suite)'); }
          if (g.t) { txt(raccourci(g.t, 11, L - 2 * M), M, y + 11, 11, 0, 'l', .35); y += 17; }
          for (const c of g.rs) {
            if (y + R > BAS) { page(); entete(nom + ' (suite)'); }
            trait(M, y, M + W * c.length, y, .7, .55); trait(M, y + R, M + W * c.length, y + R, .7, .55);
            for (let k = 0; k <= c.length; k++) trait(M + W * k, y, M + W * k, y + R, .7, .55);
            c.forEach((a, k) => { let z = 15; while (z > 8 && large(a, z, 1) > W - 12) z -= .5; txt(raccourci(a, z, W - 12, 1), M + W * k + 7, y + R * .67, z, 1); });
            y += R;
          }
          y += 8;
        }
        y += 18;
      });
    }
  }

  /* ---------- Le PDF ---------- */
  const W1252 = { '€': 128, '‚': 130, 'ƒ': 131, '„': 132, '…': 133, '†': 134, '‡': 135, 'ˆ': 136, '‰': 137, 'Š': 138, '‹': 139, 'Œ': 140, 'Ž': 142, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '˜': 152, '™': 153, 'š': 154, '›': 155, 'œ': 156, 'ž': 158, 'Ÿ': 159 };
  /* Les lettres que la police du PDF n'a pas perdent leur accent, ou deviennent un point d'interrogation. */
  const code = t => [...t.normalize('NFC')].map(c => {
    let n = c.codePointAt(0); if (n > 255 || n > 126 && n < 160) n = W1252[c] || (q => q < 127 ? q : 63)(c.normalize('NFD').codePointAt(0));
    return n === 40 || n === 41 || n === 92 ? '\\' + String.fromCharCode(n) : n < 32 ? ' ' : n > 126 ? '\\' + n.toString(8).padStart(3, '0') : String.fromCharCode(n);
  }).join('');
  function pdf(pages, nom) {
    const N = x => +x.toFixed(2), o = [], ajoute = s => o.push(s);
    ajoute('<</Type/Catalog/Pages 2 0 R>>'); ajoute(`<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${6 + i * 2} 0 R`).join(' ')}]>>`);
    for (const f of ['Helvetica', 'Helvetica-Bold']) ajoute(`<</Type/Font/Subtype/Type1/BaseFont/${f}/Encoding/WinAnsiEncoding>>`);
    const titre = simple(nom) || 'Setlist';
    ajoute(`<</Title<FEFF${[...Array(titre.length).keys()].map(i => titre.charCodeAt(i).toString(16).padStart(4, '0')).join('')}>/Creator(The Cosmicats)>>`);
    pages.forEach((p, i) => {
      const c = p.map(e => e.t == null ? `${e.c} G ${e.w} w ${N(e.x)} ${N(H - e.y)} m ${N(e.X)} ${N(H - e.Y)} l S` : `BT ${e.c} g /F${e.b ? 2 : 1} ${N(e.z)} Tf ${N(e.al === 'r' ? e.x - large(e.t, e.z, e.b) : e.x)} ${N(H - e.y)} Td (${code(e.t)}) Tj ET`).join('\n');
      ajoute(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${L} ${H}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${7 + i * 2} 0 R>>`); ajoute(`<</Length ${c.length}>>stream\n${c}\nendstream`);
    });
    let t = '%PDF-1.4\n'; const x = []; o.forEach((b, i) => { x.push(t.length); t += `${i + 1} 0 obj\n${b}\nendobj\n`; });
    const q = t.length; t += `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${x.map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${o.length + 1}/Root 1 0 R/Info 5 0 R>>\nstartxref\n${q}\n%%EOF`;
    return new File([Uint8Array.from(t, c => c.charCodeAt(0))], fichier(nom), { type: 'application/pdf' });
  }
  const fichier = nom => { const n = simple(nom).normalize('NFC').replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim() || 'Setlist'; return `${/^set ?list/i.test(n) ? n : `Setlist ${n}`}.pdf`; };

  /* ---------- L'aperçu ---------- */
  const apercu = pages => pages.map(p => {
    const c = document.createElement('canvas'), D = Math.min(3, (devicePixelRatio || 1) * 1.6), x = c.getContext('2d'); c.width = L * D; c.height = H * D; x.scale(D, D); x.fillStyle = '#fff'; x.fillRect(0, 0, L, H);
    for (const e of p) {
      const v = Math.round(e.c * 255); x.fillStyle = x.strokeStyle = `rgb(${v},${v},${v})`;
      if (e.t == null) { x.lineWidth = e.w; x.beginPath(); x.moveTo(e.x, e.y); x.lineTo(e.X, e.Y); x.stroke(); } else { x.font = police(e.b).replace('100px', e.z + 'px'); x.textAlign = e.al === 'r' ? 'right' : 'left'; x.fillText(e.t, e.x, e.y); }
    }
    return c;
  });
  window.Scene = { composer, pdf, apercu };
})();
