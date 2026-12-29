{
  const MAIL = document.body.dataset.mail, CLE = document.body.dataset.cle, APERCU = "apercu" in document.body.dataset;
  const $ = (id) => document.getElementById(id);

  /* Concerts : les dates passées depuis la dernière publication disparaissent */
  if ($("dates")) {
    const t = new Date();
    const jour = [t.getFullYear(), String(t.getMonth() + 1).padStart(2, "0"), String(t.getDate()).padStart(2, "0")].join("-");
    for (const li of $("liste-dates").querySelectorAll("li")) if (li.dataset.date < jour) li.remove();
    $("dates").hidden = !$("liste-dates").children.length;
  }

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
  const direct = !!CLE;
  const envoyer = async (form, note, sujet, corps, champs, merci) => {
    if (APERCU) { note.textContent = "Aperçu : rien n'est envoyé."; return; }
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
        body: JSON.stringify({ ...champs, access_key: CLE, subject: sujet, replyto: champs.email }),
      });
      if (!r.ok) throw 0;
      note.textContent = merci;
      form.reset();
    } catch {
      note.textContent = "L'envoi n'a pas fonctionné. Réessayez ou écrivez à " + MAIL + ".";
    }
    bouton.disabled = false;
  };
  if ($("demande")) $("demande").onsubmit = (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    const corps = [v.msg, "", "Date envisagée : " + (v.date || "à définir"), "Salle / structure : " + (v.structure || "non précisé"), "Téléphone : " + (v.tel || "non précisé"), "", v.nom, v.email].join("\r\n");
    envoyer(e.target, $("demande-note"), "Demande de concert, " + (v.structure || v.nom), corps, v, "Demande envoyée. On vous répond par e-mail.");
  };
  if ($("news")) $("news").onsubmit = (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    envoyer(e.target, $("news-note"), "Inscription aux news", "Bonjour, je veux recevoir les news de The Cosmicats à cette adresse : " + v.email, v, "Inscription enregistrée.");
  };
}
