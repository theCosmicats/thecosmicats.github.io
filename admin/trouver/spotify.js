/* Lire une playlist ou un album avec l'interface officielle de Spotify. Pas de serveur ni de clé secrète :
   chacun se connecte à son compte (« Authorization Code with PKCE ») et l'accès reste sur son appareil.
   L'identifiant de l'app Spotify du groupe (« Client ID ») n'est pas secret. */
window.Spotify = (() => {
  'use strict';
  const CLE = 'cosmicats-spotify', DEPART = 'cosmicats-spotify-depart', COMPTES = 'https://accounts.spotify.com/', API = 'https://api.spotify.com/v1';
  const ADRESSE = new URL('.', location.href.split(/[?#]/)[0]).href; // à déclarer telle quelle dans l'app Spotify
  const lire = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const ecrire = (k, v) => { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch { /* stockage bloqué */ } };
  const erreur = (texte, quoi) => Object.assign(new Error(texte), { quoi });
  const b64 = o => btoa(String.fromCharCode(...o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const hasard = n => b64(crypto.getRandomValues(new Uint8Array(n)));

  async function demander(client, champs) {
    let r, x;
    try { r = await fetch(COMPTES + 'api/token', { method: 'POST', body: new URLSearchParams({ client_id: client, ...champs }) }); x = await r.json().catch(() => ({})); } catch { throw erreur('Spotify est injoignable. Vérifie ta connexion.'); }
    if (r.ok) return { client, acces: x.access_token, fin: Date.now() + x.expires_in * 1000, ...(x.refresh_token ? { suite: x.refresh_token } : {}) };
    if (x.error === 'invalid_client') throw erreur("Spotify ne reconnaît pas l'identifiant de l'app.", 'client');
    if (r.status === 429 || r.status >= 500) throw erreur('Spotify est occupé. Réessaie dans un instant.');
    throw erreur('La connexion à Spotify a expiré.', 'connexion');
  }

  /* ---------- Connexion ---------- */
  async function connecter(client, garder) {
    const secret = hasard(48), etat = hasard(12), defi = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))));
    ecrire(DEPART, { secret, etat, client, garder, le: Date.now() });
    location.assign(COMPTES + 'authorize?' + new URLSearchParams({ client_id: client, response_type: 'code', redirect_uri: ADRESSE, state: etat, code_challenge_method: 'S256', code_challenge: defi, scope: 'playlist-read-private playlist-read-collaborative' }));
  }
  /* Au retour de Spotify, l'adresse porte un code valable une fois : on l'échange et on nettoie l'adresse. */
  let retour = null;
  const q = new URLSearchParams(location.search);
  if (q.has('state') && (q.has('code') || q.has('error'))) {
    const d = lire(DEPART); ecrire(DEPART); history.replaceState(null, '', ADRESSE + '#repertoire');
    if (d && d.etat === q.get('state') && Date.now() - d.le < 9e5) {
      const attente = q.has('error') ? Promise.reject(erreur(q.get('error') === 'access_denied' ? "Tu n'as pas autorisé l'accès à Spotify." : `Spotify a refusé la connexion (${q.get('error').slice(0, 60)}).`))
        : demander(d.client, { grant_type: 'authorization_code', code: q.get('code'), redirect_uri: ADRESSE, code_verifier: d.secret }).then(x => ecrire(CLE, x));
      attente.catch(() => {}); retour = { garder: d.garder, attente };
    }
  }
  const connecte = client => { const x = lire(CLE); return !!x && x.client === client; };
  const deconnecter = () => ecrire(CLE);

  /* Un seul renouvellement à la fois, même avec deux onglets : Spotify change la clé à chaque fois. */
  const seul = f => navigator.locks ? navigator.locks.request(CLE, f) : f();
  const jeton = perime => seul(async () => {
    const x = lire(CLE); if (!x) throw erreur('Connecte-toi à Spotify.', 'connexion');
    if (x.acces !== perime && x.fin > Date.now() + 60000) return x.acces;
    try { const n = { ...x, ...await demander(x.client, { grant_type: 'refresh_token', refresh_token: x.suite }) }; ecrire(CLE, n); return n.acces; } catch (e) { if (e.quoi === 'connexion') deconnecter(); throw e; }
  });
  async function api(chemin) {
    let perime;
    for (let essai = 0; ; essai++) {
      const cle = await jeton(perime); let r;
      try { r = await fetch(API + chemin, { headers: { Authorization: 'Bearer ' + cle } }); } catch { throw erreur('Spotify est injoignable. Vérifie ta connexion.'); }
      if (r.ok) return r.json();
      if (r.status === 401 && !essai) { perime = cle; continue; }
      if (r.status === 429 && essai < 3) { const s = +r.headers.get('retry-after') || 2; if (s <= 10) { await new Promise(ok => setTimeout(ok, s * 1000)); continue; } }
      if (r.status === 401) { deconnecter(); throw erreur('La connexion à Spotify a expiré.', 'connexion'); }
      if (r.status === 403) throw erreur("Spotify refuse l'accès. La personne qui a créé l'app doit ajouter ton compte dans « User Management », et avoir Spotify Premium.");
      if (r.status === 404 || r.status === 400) throw erreur("Spotify ne donne pas accès à cette page. La playlist est privée, ou créée par Spotify : copie ses morceaux dans une playlist à toi, puis réessaie.");
      throw erreur('Spotify est occupé. Réessaie dans un instant.');
    }
  }

  /* ---------- Lecture ---------- */
  function lien(t) {
    const m = t.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(playlist|album|track)\/([A-Za-z0-9]{10,40})/i) || t.match(/spotify:(playlist|album|track):([A-Za-z0-9]{10,40})/i);
    return m && { type: m[1].toLowerCase(), id: m[2] };
  }
  const morceau = x => x && x.name && x.type !== 'episode' ? { titre: x.name, artiste: (x.artists || []).map(a => a.name).filter(Boolean).join(', '), duree: Math.round((x.duration_ms || 0) / 1000), ...(x.id ? { spotify: x.id } : {}) } : null;
  const MAX = 500;
  async function contenu({ type, id }) {
    if (type === 'track') { const x = morceau(await api('/tracks/' + id)); return { nom: x.titre, total: 1, morceaux: [x] }; }
    const album = type === 'album', tete = await api(album ? '/albums/' + id : `/playlists/${id}?fields=name`), pas = album ? 50 : 100, l = []; let total = 0;
    for (let i = 0; i < MAX; i += pas) {
      const p = await api(album ? `/albums/${id}/tracks?limit=${pas}&offset=${i}` : `/playlists/${id}/items?limit=${pas}&offset=${i}`);
      total = p.total; l.push(...p.items.map(x => morceau(album ? x : x && (x.item || x.track)))); if (!p.next) break;
    }
    return { nom: tete.name, total, morceaux: l.filter(Boolean) };
  }
  const playlists = async () => (await api('/me/playlists?limit=50')).items.filter(Boolean).map(p => ({ id: p.id, nom: p.name, total: (p.items || p.tracks || {}).total }));

  return { ADRESSE, retour: () => { const r = retour; retour = null; return r; }, connecter, connecte, deconnecter, lien, contenu, playlists };
})();
