// Dialogue avec le serveur de licences (reglages.json > serveur). Tout passe par ici, côté programme.
const PRIVE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i;

module.exports = function creerLicence(reglages) {
  const base = () => {
    const u = String(reglages?.serveur || '').trim().replace(/\/+$/, '');
    let url;
    try { url = new URL(u); } catch { return null; }
    if (url.protocol === 'https:') return u;
    // Sans HTTPS, les mots de passe circuleraient en clair : accepté seulement sur ton réseau local.
    return url.protocol === 'http:' && PRIVE.test(url.hostname) ? u : null;
  };

  async function appeler(chemin, corps = {}, jeton) {
    const b = base();
    if (!b) throw new Error('Serveur de licences pas réglé : renseigne "serveur" (adresse en https://) dans reglages.json.');
    let r;
    try {
      r = await fetch(b + chemin, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) },
        body: JSON.stringify(corps),
        signal: AbortSignal.timeout(12000)
      });
    } catch (e) {
      const code = e?.cause?.code || e?.name;
      const raison = code === 'ECONNREFUSED' ? 'rien n’écoute à cette adresse : le serveur n’est pas lancé (ou mauvais port)'
        : code === 'ENOTFOUND' ? 'adresse introuvable : vérifie "serveur" dans reglages.json'
        : code === 'TimeoutError' ? 'pas de réponse (pare-feu ou serveur éteint)' : `erreur ${code || 'réseau'}`;
      throw Object.assign(new Error(`Serveur de licences injoignable (${b}) : ${raison}.`), { reseau: true });
    }
    let d = {};
    try { d = await r.json(); } catch { /* réponse vide */ }
    if (!r.ok || !d.ok) throw Object.assign(new Error(d.erreur || `Erreur du serveur (${r.status}).`), { statut: r.status });
    return d.valeur;
  }

  return { configure: () => Boolean(base()), appeler };
};
