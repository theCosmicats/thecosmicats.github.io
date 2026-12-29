/* Fabrique la page du site à partir de contenu.json.
   Utilisé par la page d'administration (aperçu et publication). Ne contient aucun texte du groupe. */
(function (g) {
  const ICONES = {"instagram": "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077", "facebook": "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z", "youtube": "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"};
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  /* texte courant : espaces insécables avant la ponctuation française */
  const txt = (s) => esc(String(s == null ? "" : s).trim()).replace(/ ([:;!?»])/g, "&nbsp;$1").replace(/« /g, "«&nbsp;").replace(/\n+/g, "<br>");
  const lien = (u) => (/^https?:\/\//i.test(u || "") ? u : "");
  const pct = (v, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : d; };
  const minutes = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  const jourLocal = (d) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
  const V = 2; // à augmenter quand style.css ou site.js change
  const RESEAUX = [["instagram", "Instagram"], ["facebook", "Facebook"], ["youtube", "YouTube"]];

  function phraseChiffres(l) {
    const t = (l || []).filter((c) => c.nombre || c.texte).map((c) => (/^(19|20)\d\d$/.test(c.nombre) ? c.texte + " " + c.nombre : c.nombre + " " + c.texte).trim());
    return t.length ? t.join(", ") + "." : "";
  }
  function quand(x) {
    const d = new Date(x.date + "T12:00");
    return d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long", year: "numeric" }) + (x.heure ? ", " + x.heure : "");
  }

  /* opt.url : transforme un chemin de fichier (aperçu) ; opt.jour : date du jour ; opt.apercu : formulaires inactifs */
  function page(c, opt) {
    opt = opt || {};
    const url = (p) => esc(opt.url ? opt.url(p) : p);
    const S = Object.assign({ dates: true, ecouter: true, live: true, groupe: true, booker: true, news: true }, c.sections);
    const jour = opt.jour || jourLocal(new Date());
    const K = c.contact, O = c.ouverture, G = c.groupe, adresse = "https://thecosmicats.github.io/";
    const res = RESEAUX.filter(([k]) => lien(K[k]));
    const icone = (k) => `<svg aria-hidden="true"><use href="#i-${k}"/></svg>`;
    const dates = (c.concerts || []).filter((x) => /^\d{4}-\d\d-\d\d$/.test(x.date) && x.date >= jour).sort((a, b) => (a.date + (a.heure || "")).localeCompare(b.date + (b.heure || "")));
    const videos = (c.videos || []).filter((v) => /^[\w-]{11}$/.test(v.id));
    const photos = (c.photos || []).filter((p) => p.src);
    const montre = { dates: S.dates, ecouter: S.ecouter && (c.morceaux.length || c.reprises), live: S.live && (videos.length || photos.length), groupe: S.groupe, booker: S.booker };
    const menu = [["ecouter", "Écouter"], ["live", "En live"], ["groupe", "Le groupe"], ["booker", "Booker"]].filter(([k]) => montre[k]);
    const ld = {
      "@context": "https://schema.org", "@type": "MusicGroup", name: "The Cosmicats", genre: ["Rock", "Pop", "Groove"], url: adresse,
      foundingLocation: { "@type": "City", name: "Nantes" }, email: K.email,
      member: c.membres.map((m) => ({ "@type": "Person", name: m.prenom })), sameAs: res.map(([k]) => K[k]),
    };
    if (dates.length && S.dates) ld.event = dates.map((x) => ({ "@type": "MusicEvent", name: "The Cosmicats, " + x.lieu, startDate: x.date + (/^\d\dh\d\d$/.test(x.heure || "") ? "T" + x.heure.replace("h", ":") : ""), location: { "@type": "Place", name: x.lieu, address: x.ville || "Nantes" }, performer: { "@type": "MusicGroup", name: "The Cosmicats" } }));

    return `<!doctype html>
<html lang="fr">
<head>
<!-- Page fabriquée par l'administration du site (dossier admin) : modifier le contenu là-bas, pas ici. -->
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(c.site.titre)}</title>
<meta name="description" content="${esc(c.site.description)}">
<meta name="theme-color" content="#141545">
<link rel="canonical" href="${adresse}">
<meta property="og:type" content="website">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${esc(c.site.titre)}">
<meta property="og:description" content="${esc(c.site.description)}">
<meta property="og:url" content="${adresse}">
<meta property="og:image" content="${adresse}${esc(c.site.partage)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${url("images/icone.png")}" type="image/png">
<link rel="apple-touch-icon" href="${url("images/icone-iphone.png")}">
<link rel="preload" href="${url("polices/schibsted.woff2")}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${url("style.css")}?v=${V}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
</head>
<body data-mail="${esc(K.email)}" data-cle="${esc(K.cleFormulaire)}"${opt.apercu ? " data-apercu" : ""}>

<svg hidden xmlns="http://www.w3.org/2000/svg">${RESEAUX.map(([k]) => `<symbol id="i-${k}" viewBox="0 0 24 24"><path d="${ICONES[k]}"/></symbol>`).join("")}</svg>

<header style="--nom:${pct(O.telephone.nom, 81)}vw;--photo:${(Number(O.telephone.ratio) * 100 || 148.2).toFixed(1)}vw;--y:${pct(O.ordinateur.y, 20)}%">
  <picture class="fond">
    <source media="(max-aspect-ratio:4/5)" srcset="${url(O.telephone.src)}">
    <img src="${url(O.ordinateur.src)}" alt="Les musiciens de The Cosmicats" fetchpriority="high">
  </picture>
  <div class="texte">
    <nav aria-label="Sections">
      ${menu.map(([k, n]) => `<a href="#${k}">${n}</a>`).join("\n      ")}
    </nav>
    <h1>The Cosmicats</h1>
    <p class="devise">${txt(O.accroche)}</p>
    <p class="actions">${montre.booker ? `<a class="bouton" href="#booker">Booker le groupe</a>` : ""}${montre.ecouter ? `<a href="#ecouter">Écouter des extraits</a>` : ""}</p>
    <p class="logos">${res.map(([k, n]) => `<a href="${esc(K[k])}" aria-label="The Cosmicats sur ${n}">${icone(k)}</a>`).join("")}</p>
  </div>
</header>

<main>
${montre.dates ? `  <section id="dates"${dates.length ? "" : " hidden"}><div class="cadre">
    <h2>Prochaines dates</h2>
    <ul id="liste-dates">
      ${dates.map((x) => `<li data-date="${x.date}"><time datetime="${x.date}">${esc(quand(x))}</time><span><b>${txt(x.lieu)}</b>${x.ville ? ", " + txt(x.ville) : ""}${x.note ? `<small>${txt(x.note)}</small>` : ""}</span>${lien(x.lien) ? `<a href="${esc(x.lien)}" aria-label="Infos, ${esc(x.lieu)}">Infos</a>` : ""}</li>`).join("\n      ")}
    </ul>
  </div></section>

` : ""}${montre.ecouter ? `  <section id="ecouter"><div class="cadre">
    <h2>Ce que vous entendrez</h2>
    <div class="morceaux">
      ${c.morceaux.map((m) => `<div class="morceau" data-son="${url(m.son)}" data-onde="${esc(m.onde)}"><button type="button"></button><b>${txt(m.titre)}</b><div class="onde"></div><small>${minutes(m.duree)}</small></div>`).join("\n      ")}
    </div>
    ${c.reprises ? `<p class="reprises">Et des reprises à notre sauce&nbsp;: <span>${txt(c.reprises)}</span></p>` : ""}
  </div></section>

` : ""}${montre.live ? `  <section id="live"><div class="cadre">
    <h2>En live</h2>
    ${videos.length ? `<div class="videos" data-n="${Math.min(videos.length, 4)}">
      ${videos.map((v) => `<div><iframe src="https://www.youtube-nocookie.com/embed/${v.id}" title="${esc(v.titre || "Vidéo de The Cosmicats")}" loading="lazy" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`).join("\n      ")}
    </div>` : ""}
    ${photos.length ? `<div class="photos" data-n="${photos.length === 1 ? 1 : photos.length === 2 || photos.length === 4 ? 2 : 3}">
      ${photos.map((p) => `<img src="${url(p.src)}" width="1400" height="1050" loading="lazy" alt="${esc(p.description || "The Cosmicats sur scène")}" style="object-position:50% ${pct(p.y, 50)}%">`).join("\n      ")}
    </div>` : ""}
  </div></section>

` : ""}${montre.groupe ? `  <section id="groupe"><div class="cadre">
    <h2>Le groupe</h2>
    <p class="chapeau">${txt(G.intro)}</p>
    <ul class="membres" style="--n:${Math.min(6, Math.max(3, c.membres.length))}">
      ${c.membres.map((m) => `<li><img${m.dore ? ` class="nb"` : ""} src="${url(m.photo)}" width="360" height="360" alt="${esc(m.prenom + ", " + m.role)}" style="object-position:50% ${pct(m.y, 50)}%"><b>${txt(m.prenom)}</b>${txt(m.role)}</li>`).join("\n      ")}
    </ul>
    <div class="details">
      <div>
        <h3>Ce qu'on propose</h3>
        <ul class="offre">
          ${G.offre.filter(Boolean).map((o) => `<li>${txt(o)}</li>`).join("\n          ")}
        </ul>
      </div>
      <div>
        <h3>Où nous voir</h3>
        <p>${txt(G.ou)}</p>
        <p id="chiffres">${txt(phraseChiffres(G.chiffres))}</p>
      </div>
    </div>
  </div></section>

` : ""}${montre.booker ? `  <section id="booker"><div class="cadre">
    <div>
      <h2>Booker le groupe</h2>
      <p>${txt(c.booker)}</p>
      <p><a href="mailto:${esc(K.email)}">${esc(K.email)}</a></p>
    </div>
    <form id="demande">
      <label for="d-nom">Votre nom<input id="d-nom" name="nom" autocomplete="name" required></label>
      <label for="d-email">Votre e-mail<input id="d-email" name="email" type="email" autocomplete="email" required></label>
      <label for="d-structure">Salle ou structure<input id="d-structure" name="structure" autocomplete="organization"></label>
      <label for="d-tel">Téléphone<input id="d-tel" name="tel" type="tel" autocomplete="tel"></label>
      <label for="d-date" class="large">Date envisagée<input id="d-date" name="date"></label>
      <label for="d-msg" class="large">Le lieu, l'occasion, ce que vous avez en tête<textarea id="d-msg" name="msg" rows="2" required></textarea></label>
      <div class="large"><button class="bouton">Envoyer la demande</button><p id="demande-note" role="status">${K.cleFormulaire ? "La demande arrive directement dans la boîte mail du groupe." : "Le bouton ouvre votre messagerie avec la demande déjà rédigée pour le groupe."}</p></div>
    </form>
  </div></section>
` : ""}</main>

<footer><div class="cadre">
  ${S.news ? `<h2>Nos prochaines dates par e-mail</h2>
  <form id="news">
    <label for="n-email">Votre e-mail</label>
    <div><input id="n-email" name="email" type="email" autocomplete="email" required><button class="bouton">M'inscrire</button></div>
    <p id="news-note" role="status">Jamais revendu. Un simple mail pour vous désinscrire.</p>
  </form>
  ` : `<h2>Suivre The Cosmicats</h2>
  `}<p class="reseaux">${res.map(([k, n]) => `<a href="${esc(K[k])}">${icone(k)}${n}</a>`).join("")}</p>
</div></footer>

<script src="${url("site.js")}?v=${V}"></script>
</body>
</html>
`;
  }

  /* tous les fichiers cités par un contenu (photos et sons) */
  const fichiers = (c) => [...new Set([c.site.partage, c.ouverture.ordinateur.src, c.ouverture.telephone.src, ...c.morceaux.map((m) => m.son), ...c.photos.map((p) => p.src), ...c.membres.map((m) => m.photo)].filter(Boolean))];

  g.RENDU = { page, fichiers, quand, phraseChiffres, jourLocal, minutes, lien };
  if (typeof module !== "undefined" && module.exports) module.exports = g.RENDU;
})(typeof globalThis !== "undefined" ? globalThis : this);
