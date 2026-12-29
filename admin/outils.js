/* Outils photo et audio. Tout se passe dans le navigateur : rien n'est envoyé avant « Publier ». */
window.OUTILS = (() => {
  const toile = (l, h) => { const c = document.createElement("canvas"); c.width = Math.round(l); c.height = Math.round(h); return c; };

  /* --- Photos --- */
  async function lireImage(blob) {
    if (window.createImageBitmap) { try { return await createImageBitmap(blob, { imageOrientation: "from-image" }); } catch { /* on tente la balise img */ } }
    const u = URL.createObjectURL(blob), i = new Image();
    try { i.src = u; await i.decode(); return i; }
    catch { throw new Error("Ce fichier n'est pas une photo lisible. Essayez en JPEG ou PNG."); }
    finally { setTimeout(() => URL.revokeObjectURL(u), 5000); }
  }
  /* Réduit la photo. La redessiner retire aussi la position GPS et les autres données cachées. */
  async function reduire(blob, max) {
    const i = await lireImage(blob), k = Math.min(1, max / Math.max(i.width, i.height)), c = toile(i.width * k, i.height * k);
    const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(i, 0, 0, c.width, c.height);
    return c;
  }
  /* Floute un disque : l'image y est ramenée à quelques pixels, le visage n'est plus récupérable. */
  function flouter(c, px, py, r) {
    const m = r * 1.25, x0 = Math.max(0, px - m), y0 = Math.max(0, py - m), l = Math.min(c.width, px + m) - x0, h = Math.min(c.height, py + m) - y0;
    if (l < 2 || h < 2) return;
    const petit = toile(6, 6); let p = petit.getContext("2d"); p.imageSmoothingQuality = "high";
    const moyen = toile(24, 24), q = moyen.getContext("2d"); q.imageSmoothingQuality = "high";
    q.drawImage(c, x0, y0, l, h, 0, 0, 24, 24); p.drawImage(moyen, 0, 0, 6, 6);
    const z = toile(l, h), t = z.getContext("2d"); t.imageSmoothingQuality = "high"; t.drawImage(petit, 0, 0, l, h);
    const g = t.createRadialGradient(px - x0, py - y0, r * 0.9, px - x0, py - y0, m);
    g.addColorStop(0, "#000"); g.addColorStop(1, "transparent");
    t.globalCompositeOperation = "destination-in"; t.fillStyle = g; t.fillRect(0, 0, l, h);
    c.getContext("2d").drawImage(z, x0, y0);
  }
  function copie(c) { const n = toile(c.width, c.height); n.getContext("2d").drawImage(c, 0, 0); return n; }
  function recadrer(c, l, h, y) {
    const k = Math.max(l / c.width, h / c.height), n = toile(l, h), x = n.getContext("2d"); x.imageSmoothingQuality = "high";
    x.drawImage(c, (l - c.width * k) / 2, (h - c.height * k) * (y == null ? 0.4 : y), c.width * k, c.height * k); return n;
  }
  const enJpeg = (c) => new Promise((ok, non) => c.toBlob((b) => (b ? ok(b) : non(new Error("La photo n'a pas pu être enregistrée."))), "image/jpeg", 0.86));

  /* --- Audio --- */
  const DEBITS = {
    1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
    2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
  };
  /* Repère les trames d'un MP3, ce qui permet de le couper sans perte de qualité. */
  function trames(o) {
    let p = 0;
    if (o[0] === 0x49 && o[1] === 0x44 && o[2] === 0x33) p = 10 + ((o[6] & 127) << 21 | (o[7] & 127) << 14 | (o[8] & 127) << 7 | (o[9] & 127)) + (o[5] & 16 ? 10 : 0);
    const l = []; let t = 0, rate = 0;
    while (p + 4 < o.length) {
      const v = (o[p + 1] >> 3) & 3, couche = (o[p + 1] >> 1) & 3, d = o[p + 2] >> 4, s = (o[p + 2] >> 2) & 3;
      if (o[p] !== 0xff || (o[p + 1] & 0xe0) !== 0xe0 || v === 1 || couche !== 1 || d === 0 || d === 15 || s === 3) { p++; if (++rate > 200000) break; continue; }
      const freq = [44100, 48000, 32000][s] / (v === 3 ? 1 : v === 2 ? 2 : 4), debit = DEBITS[v === 3 ? 1 : 2][d] * 1000;
      const n = Math.floor((v === 3 ? 144 : 72) * debit / freq) + ((o[p + 2] >> 1) & 1), dur = (v === 3 ? 1152 : 576) / freq;
      if (p + n > o.length) break;
      let entete = false;
      if (!l.length) { const tete = String.fromCharCode(...o.subarray(p, p + Math.min(n, 60))); entete = /Xing|Info|VBRI/.test(tete); }
      if (!entete) { l.push([p, n, t]); t += dur; }
      p += n; rate = 0;
    }
    return { liste: l, duree: t };
  }
  async function ouvrirMp3(blob) {
    const o = new Uint8Array(await blob.arrayBuffer()), f = trames(o);
    if (f.liste.length < 40) throw new Error("Ce fichier n'est pas un MP3 lisible. Exportez le morceau en MP3, puis réessayez.");
    return { octets: o, ...f };
  }
  function couper(m, debut, duree) {
    const l = m.liste.filter(([, , t]) => t >= debut && t < debut + duree);
    return new Blob(l.map(([p, n]) => m.octets.subarray(p, p + n)), { type: "audio/mpeg" });
  }
  /* Volume du morceau en n barres de 1 à 9 */
  async function onde(blob, n) {
    const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext; let c;
    try { c = new Ctx(1, 1, 22050); } catch { c = new Ctx(1, 1, 44100); }
    const donnees = await blob.arrayBuffer();
    const b = await new Promise((ok, non) => { const r = c.decodeAudioData(donnees, ok, () => non(new Error("Ce son n'a pas pu être lu."))); if (r && r.catch) r.catch(() => {}); });
    const s = b.getChannelData(0), k = Math.floor(s.length / n), v = [];
    for (let i = 0; i < n; i++) { let e = 0, q = 0; for (let j = i * k; j < (i + 1) * k; j += 8) { e += s[j] * s[j]; q++; } v.push(Math.sqrt(e / Math.max(1, q))); }
    const m = Math.max(...v) || 1;
    return { duree: b.duration, barres: v.map((x) => Math.max(1, Math.round(9 * Math.pow(x / m, 1.4)))).join("") };
  }

  /* Accepte les différentes formes d'adresse YouTube */
  const idYoutube = (u) => { u = String(u).trim(); const m = /(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live)\/)([\w-]{11})(?![\w-])/.exec(u); return m ? m[1] : /^[\w-]{11}$/.test(u) ? u : ""; };
  const enBase64 = (blob) => new Promise((ok, non) => { const f = new FileReader(); f.onload = () => ok(f.result.split(",")[1]); f.onerror = non; f.readAsDataURL(blob); });
  const nomFichier = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "fichier";

  return { reduire, flouter, copie, recadrer, enJpeg, ouvrirMp3, couper, onde, idYoutube, enBase64, nomFichier };
})();
