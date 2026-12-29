{
  const C = window.CONTENU || {};
  const MAIL = "cosmicats.band@gmail.com";
  const $ = (id) => document.getElementById(id);
  const el = (tag, texte, attrs = {}) => {
    const n = document.createElement(tag);
    if (texte) n.textContent = texte;
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  };

  /* Chiffres, en une phrase */
  const ch = (C.chiffres || []).map((c) => (/^(19|20)\d\d$/.test(c.nombre) ? c.texte + " " + c.nombre : c.nombre + " " + c.texte));
  if (ch.length) $("chiffres").textContent = (ch.length > 1 ? ch.slice(0, -1).join(", ") + ", " : "") + ch[ch.length - 1] + ".";

  /* Concerts à venir, le plus proche en premier */
  const t = new Date();
  const jour = [t.getFullYear(), String(t.getMonth() + 1).padStart(2, "0"), String(t.getDate()).padStart(2, "0")].join("-");
  const dates = (C.concerts || []).filter((x) => /^\d{4}-\d\d-\d\d$/.test(x.date) && x.date >= jour).sort((a, b) => a.date.localeCompare(b.date));
  $("liste-dates").append(...dates.map((x) => {
    const quand = new Date(x.date + "T12:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
    const li = el("li"), lieu = el("span");
    lieu.append(el("b", x.lieu), x.ville ? ", " + x.ville : "");
    li.append(el("time", quand + (x.heure ? ", " + x.heure : ""), { datetime: x.date }), lieu);
    if (/^https?:\/\//.test(x.lien || "")) li.append(el("a", "Infos", { href: x.lien, "aria-label": "Infos, " + x.lieu }));
    return li;
  }));
  $("dates").hidden = !dates.length;

  /* Vidéos YouTube */
  const videos = (C.videos || []).filter((v) => /^[\w-]{11}$/.test(v.id));
  $("videos").append(...videos.map((v) => {
    const d = el("div");
    d.append(el("iframe", "", { src: "https://www.youtube-nocookie.com/embed/" + v.id, title: v.titre, loading: "lazy", allow: "autoplay; encrypted-media; fullscreen; picture-in-picture", allowfullscreen: "", referrerpolicy: "strict-origin-when-cross-origin" }));
    return d;
  }));
  $("videos").hidden = !videos.length;

  /* Extraits : la forme d'onde est celle du morceau, on peut cliquer dedans */
  const son = new Audio();
  son.preload = "none";
  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>';
  const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';
  let actif = null;
  const etat = (m, joue) => {
    m.btn.innerHTML = joue ? PAUSE : PLAY;
    m.btn.setAttribute("aria-label", (joue ? "Mettre en pause " : "Écouter ") + m.nom);
  };
  const avance = (m, p) => { m.plein.style.width = p * 100 + "%"; m.curseur.value = p * 100; };
  const lire = (m, p) => {
    if (actif !== m) {
      if (actif) { etat(actif, false); avance(actif, 0); }
      actif = m;
      son.src = m.src;
    }
    if (p != null) {
      if (son.readyState) son.currentTime = p * son.duration;
      else son.addEventListener("loadedmetadata", () => { son.currentTime = p * son.duration; }, { once: true });
    }
    etat(m, true);
    son.play().catch((e) => { if (e.name !== "AbortError") etat(m, false); });
  };
  for (const n of document.querySelectorAll(".morceau")) {
    const o = n.dataset.onde, zone = n.querySelector(".onde");
    const trace = [...o].map((c, i) => "M" + (i * 4 + 1.5) + " " + (20 - c * 2) + "V" + (20 + c * 2)).join("");
    const svg = '<svg viewBox="0 0 ' + o.length * 4 + ' 40" preserveAspectRatio="none" aria-hidden="true"><path d="' + trace + '"/></svg>';
    zone.innerHTML = svg + "<div>" + svg + '</div><input type="range" min="0" max="100" step="0.5" value="0">';
    const m = { src: n.dataset.son, nom: n.querySelector("b").textContent, btn: n.querySelector("button"), plein: zone.querySelector("div"), curseur: zone.querySelector("input") };
    const taille = () => { m.plein.firstChild.style.width = zone.clientWidth + "px"; };
    new ResizeObserver(taille).observe(zone);
    taille();
    m.curseur.setAttribute("aria-label", "Position dans " + m.nom);
    etat(m, false);
    m.btn.onclick = () => { if (actif === m && !son.paused) { son.pause(); etat(m, false); } else lire(m); };
    m.curseur.oninput = () => { const p = m.curseur.value / 100; avance(m, p); lire(m, p); };
  }
  son.ontimeupdate = () => { if (actif && son.duration) avance(actif, son.currentTime / son.duration); };
  son.onended = () => { etat(actif, false); avance(actif, 0); };

  /* Formulaires */
  const direct = !!C.cleFormulaire;
  const envoyer = async (form, note, sujet, corps, champs, merci) => {
    if (!direct) {
      note.textContent = "Votre messagerie s'ouvre avec l'e-mail déjà rédigé, il reste à l'envoyer. Rien ne s'ouvre ? Écrivez à " + MAIL + ".";
      location.href = "mailto:" + MAIL + "?subject=" + encodeURIComponent(sujet) + "&body=" + encodeURIComponent(corps);
      return;
    }
    const bouton = form.querySelector("button");
    bouton.disabled = true;
    note.textContent = "Envoi en cours…";
    try {
      const r = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ ...champs, access_key: C.cleFormulaire, subject: sujet, replyto: champs.email }),
      });
      if (!r.ok) throw 0;
      note.textContent = merci;
      form.reset();
    } catch {
      note.textContent = "L'envoi n'a pas fonctionné. Réessayez ou écrivez à " + MAIL + ".";
    }
    bouton.disabled = false;
  };
  if (!direct) $("demande-note").textContent = "Le bouton ouvre votre messagerie avec la demande déjà rédigée pour le groupe.";

  $("demande").onsubmit = (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    const corps = [v.msg, "", "Date envisagée : " + (v.date || "à définir"), "Salle / structure : " + (v.structure || "non précisé"), "Téléphone : " + (v.tel || "non précisé"), "", v.nom, v.email].join("\r\n");
    envoyer(e.target, $("demande-note"), "Demande de concert, " + (v.structure || v.nom), corps, v, "Demande envoyée. On vous répond par e-mail.");
  };
  $("news").onsubmit = (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    envoyer(e.target, $("news-note"), "Inscription aux news", "Bonjour, je veux recevoir les news de The Cosmicats à cette adresse : " + v.email, v, "Inscription enregistrée.");
  };
}
