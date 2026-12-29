/* Icônes au trait, 24 × 24. */
(() => {
  const P = {
    bar: '<path d="M6 9v10a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2V9"/><path d="M17 11h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2"/><path d="M5 9a3 3 0 0 1 1-5.8A4 4 0 0 1 13 3a3 3 0 0 1 4.500 2.600A2.500 2.500 0 0 1 17 9z"/><path d="M10 13v4M13 13v4"/>',
    'cafe-concert': '<circle cx="15.500" cy="8.500" r="5"/><path d="m11.800 12-7.300 7.500M12 5l7 7M4.500 19.500 7 21"/>',
    restaurant: '<path d="M4 3v5a3 3 0 0 0 6 0V3M7 3v18"/><path d="M19 21V3c-2.500 1-4 3.500-4 7v4h4"/>',
    brasserie: '<path d="M8 3h8l.700 6a4.700 4.700 0 0 1-9.400 0z"/><path d="M12 14v7M8.500 21h7M7.600 8h8.800"/>',
    guinguette: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>',
    asso: '<circle cx="9" cy="8" r="3.500"/><path d="M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500a5 5 0 0 1 3 4.500v1"/>',
    camping: '<path d="M12 5 3 20h18zM12 5l1.500-2.500M12 5l-1.500-2.500M12 13l-4 7M12 13l4 7"/>',
    salle: '<path d="M3 4h18v3c-2 0-3 2-3 5H6c0-3-1-5-3-5z"/><path d="M4 20v-3h16v3M8 17v-2M16 17v-2"/>',
    festival: '<path d="M5 21V4M5 4l13 3.500L5 12"/><path d="M12 21h8M16 21v-6"/>',
    'salle-fetes': '<circle cx="15.500" cy="8.500" r="5"/><path d="m11.900 12.100-7.900 7.900M7 17l2.500 2.500"/>',
    ponctuel: '<path d="m3 9 9-5 9 5zM5 9v9M10 9v9M14 9v9M19 9v9M3 20h18"/>',
    club: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.500"/><path d="M6.500 12A5.500 5.500 0 0 1 12 6.500"/>',
    autre: '<path d="M12 21s7-6 7-11.500a7 7 0 0 0-14 0C5 15 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
    cherche: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
    bas: '<path d="m6 9 6 6 6-6"/>', droite: '<path d="m9 6 6 6-6 6"/>', ok: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
    points: '<g fill="currentColor" stroke="none"><circle cx="5.500" cy="12" r="1.600"/><circle cx="12" cy="12" r="1.600"/><circle cx="18.500" cy="12" r="1.600"/></g>',
    reveil: '<circle cx="12" cy="13" r="7"/><path d="M12 9.500V13l2 2M5 3.500 2.500 6M19 3.500 21.500 6M6.500 19 5 21M17.500 19l1.500 2"/>',
    cal: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4M16 3v4M4 10h16m-11 5 2 2 4-4"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/>',
    tel: '<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1.500 1.500 0 0 1-1.500 1.500A15.500 15.500 0 0 1 3.500 5.500 1.500 1.500 0 0 1 5 4z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.500 7 8.500 6 8.500-6"/>', qui: '<circle cx="12" cy="8" r="4"/><path d="M5 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1"/>',
    fb: '<path d="M14 21v-8h3l.500-3.500H14V7.500c0-1 .400-1.700 1.800-1.700h1.900V2.700C17.200 2.600 16.200 2.500 15.200 2.500c-2.900 0-4.700 1.700-4.700 4.700v2.300H7V13h3.500v8z"/>',
    ig: '<rect x="4" y="4" width="16" height="16" rx="4.500"/><circle cx="12" cy="12" r="3.600"/><circle cx="16.700" cy="7.300" r=".700" fill="currentColor"/>',
    web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3.800 6 3.800 9s-.800 6-3.800 9c-3-3-3.800-6-3.800-9S9 6 12 3z"/>',
    corbeille: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>', envoi: '<path d="M21 3 3 10l7 3.500L14 21zM21 3 10 13.500"/>',
    cible: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/><path d="M12 2.500V6M12 18v3.500M2.500 12H6M18 12h3.500"/>',
    note: '<path d="M5 4h14v11l-5 5H5zM14 20v-5h5M8.500 9h7M8.500 12.500h4"/>', lien: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>',
    bulle: '<path d="M4 5h16v11H11l-4 4v-4H4z"/>', export: '<path d="M12 4v11m-4-4 4 4 4-4M5 20h14"/>', import: '<path d="M12 15V4M8 8l4-4 4 4M5 20h14"/>', retour: '<path d="M4 9h11a5 5 0 0 1 0 10h-4M4 9l4-4M4 9l4 4"/>'
  };
  Object.assign(P, {
    lecture: '<path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/>', pause: '<path d="M8.500 5.500v13M15.500 5.500v13" stroke-width="3"/>',
    musique: '<circle cx="7" cy="17.500" r="2.500"/><circle cx="17" cy="15.500" r="2.500"/><path d="M9.500 17.500V6l10-2v11.500"/>', liste: '<path d="M4 6h12M4 11h12M4 16h7"/><circle cx="16" cy="17.500" r="2"/><path d="M18 17.500V10l3-.700"/>',
    poignee: '<g fill="currentColor" stroke="none"><circle cx="9" cy="6" r="1.500"/><circle cx="15" cy="6" r="1.500"/><circle cx="9" cy="12" r="1.500"/><circle cx="15" cy="12" r="1.500"/><circle cx="9" cy="18" r="1.500"/><circle cx="15" cy="18" r="1.500"/></g>',
    gauche: '<path d="m15 6-6 6 6 6"/>', imprimer: '<path d="M7 9V4h10v5M7 17H4v-7h16v7h-3"/><path d="M7 14h10v6H7z"/>'
  });
  window.ico = (n, t = 22) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.autre}</svg>`;
})();
