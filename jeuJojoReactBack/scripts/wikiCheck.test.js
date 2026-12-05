// Lancer avec : npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyseWikiResponse, checkTitles } from './wikiCheck.js';

const response = {
  query: {
    normalized: [{ from: 'pieuvre', to: 'Pieuvre' }],
    redirects: [{ from: 'Titanic', to: 'RMS Titanic' }],
    pages: {
      1: { pageid: 1, title: 'Pieuvre' },
      2: { pageid: 2, title: 'RMS Titanic' },
      '-1': { title: 'Inexistant', missing: '' },
      3: { pageid: 3, title: 'Mercure', pageprops: { disambiguation: '' } },
    },
  },
};

test('wikiCheck : distingue liens corrects, introuvables et pages d\'homonymie (avec redirections)', () => {
  const result = analyseWikiResponse(['pieuvre', 'Titanic', 'Inexistant', 'Mercure'], response);
  assert.deepEqual(result.ok, ['pieuvre', 'Titanic']);
  assert.deepEqual(result.missing, ['Inexistant']);
  assert.deepEqual(result.disambiguation, ['Mercure']);
});

test('wikiCheck : interroge Wikipédia par paquets de 50 titres', async () => {
  const titles = Array.from({ length: 120 }, (_, i) => `Titre ${i}`);
  const urls = [];
  const fake = async (url) => {
    urls.push(url);
    return { ok: true, json: async () => ({ query: { pages: {} } }) };
  };
  const result = await checkTitles(titles, fake);
  assert.equal(urls.length, 3);
  assert.equal(result.missing.length, 120); // le faux serveur ne connaît aucune page
  assert.ok(urls[0].startsWith('https://fr.wikipedia.org/w/api.php'));
});

test('wikiCheck : une erreur de Wikipédia est signalée', async () => {
  await assert.rejects(() => checkTitles(['A'], async () => ({ ok: false, status: 503 })), /503/);
});
