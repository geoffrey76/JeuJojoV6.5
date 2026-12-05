// Vérifie que les articles Wikipédia cités dans la banque existent (et ne sont pas des pages d'homonymie).
// Lancer chez soi, avec Internet : npm run verifier-liens

// Analyse la réponse de l'API de Wikipédia pour une série de titres demandés
export function analyseWikiResponse(titles, json) {
  const query = json.query || {};
  const toNormalized = new Map((query.normalized || []).map((n) => [n.from, n.to]));
  const toRedirect = new Map((query.redirects || []).map((r) => [r.from, r.to]));
  const pages = new Map(Object.values(query.pages || {}).map((page) => [page.title, page]));
  const result = { ok: [], missing: [], disambiguation: [] };
  for (const title of titles) {
    const normalized = toNormalized.get(title) || title;
    const final = toRedirect.get(normalized) || normalized;
    const page = pages.get(final);
    if (!page || page.missing !== undefined) result.missing.push(title);
    else if (page.pageprops && page.pageprops.disambiguation !== undefined) result.disambiguation.push(title);
    else result.ok.push(title);
  }
  return result;
}

export async function checkTitles(titles, fetchFn = fetch) {
  const total = { ok: [], missing: [], disambiguation: [] };
  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50);
    const url = 'https://fr.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageprops&ppprop=disambiguation&titles='
      + encodeURIComponent(batch.join('|'));
    const response = await fetchFn(url, { headers: { 'User-Agent': 'jeujojo-verification-liens/1.0' } });
    if (!response.ok) throw new Error(`Wikipédia a répondu ${response.status}`);
    const part = analyseWikiResponse(batch, await response.json());
    total.ok.push(...part.ok);
    total.missing.push(...part.missing);
    total.disambiguation.push(...part.disambiguation);
  }
  return total;
}
