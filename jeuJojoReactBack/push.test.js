// Lancer avec : npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedPushHost, cleanSubscription, buildPayload, runDailySend } from './push.js';

const goodKeys = { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' };
const good = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc123', keys: goodKeys };

test('seuls les services de notification connus sont acceptés', () => {
  for (const host of ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com', 'sg2p.notify.windows.com']) {
    assert.equal(isAllowedPushHost(host), true, host);
  }
  for (const host of ['example.com', 'localhost', '127.0.0.1', 'evil.fcm.googleapis.com.example.com', 'push.apple.com.evil.io', 'notify.windows.com.evil.io']) {
    assert.equal(isAllowedPushHost(host), false, host);
  }
});

test('un abonnement valide est accepté et nettoyé (champs en trop retirés)', () => {
  const cleaned = cleanSubscription({ ...good, expirationTime: null, extra: 'x' });
  assert.deepEqual(cleaned, good);
});

test('abonnements invalides refusés', () => {
  const bad = [
    null, 'texte', {}, { endpoint: good.endpoint }, { keys: goodKeys },
    { ...good, endpoint: 'http://fcm.googleapis.com/fcm/send/abc' }, // pas en https
    { ...good, endpoint: 'https://example.com/push' }, // service inconnu
    { ...good, endpoint: 'pas une adresse' },
    { ...good, endpoint: `https://fcm.googleapis.com/${'a'.repeat(1100)}` }, // trop long
    { ...good, keys: { p256dh: goodKeys.p256dh } },
    { ...good, keys: { p256dh: 'court', auth: goodKeys.auth } },
    { ...good, keys: { p256dh: goodKeys.p256dh, auth: '<script>alert(1)</script>' } },
    { ...good, keys: { p256dh: 42, auth: goodKeys.auth } },
  ];
  bad.forEach((input, i) => assert.equal(cleanSubscription(input), null, `cas ${i}`));
});

test('le contenu de la notification : titre, question, lien et étiquette du jour', () => {
  const payload = JSON.parse(buildPayload({ question: 'Combien de cœurs possède une pieuvre ?' }, '2026-12-07'));
  assert.equal(payload.title, 'Question du jour');
  assert.equal(payload.body, 'Combien de cœurs possède une pieuvre ?');
  assert.equal(payload.url, '/questionDuJour');
  assert.equal(payload.tag, 'qdj-2026-12-07');
});

test('une question trop longue est tronquée dans la notification', () => {
  const payload = JSON.parse(buildPayload({ question: 'a'.repeat(300) }, '2026-12-07'));
  assert.equal(payload.body.length, 138);
  assert.ok(payload.body.endsWith('…'));
});

test('envoi : tous les abonnés reçoivent la notification', async () => {
  const subs = Array.from({ length: 25 }, (_, i) => ({ endpoint: `e${i}` }));
  const received = [];
  const result = await runDailySend({ subscriptions: subs, send: async (s) => { received.push(s.endpoint); }, remove: async () => {} });
  assert.deepEqual(result, { total: 25, sent: 25, removed: 0, failed: 0 });
  assert.equal(new Set(received).size, 25);
});

test('envoi : un abonnement expiré (410 ou 404) est supprimé, une autre erreur est comptée sans supprimer', async () => {
  const subs = [{ endpoint: 'ok' }, { endpoint: 'gone' }, { endpoint: 'missing' }, { endpoint: 'panne' }];
  const removed = [];
  const result = await runDailySend({
    subscriptions: subs,
    send: async (s) => {
      if (s.endpoint === 'gone') throw Object.assign(new Error('gone'), { statusCode: 410 });
      if (s.endpoint === 'missing') throw Object.assign(new Error('nf'), { statusCode: 404 });
      if (s.endpoint === 'panne') throw Object.assign(new Error('serveur'), { statusCode: 500 });
    },
    remove: async (s) => { removed.push(s.endpoint); },
  });
  assert.deepEqual(result, { total: 4, sent: 1, removed: 2, failed: 1 });
  assert.deepEqual(removed.sort(), ['gone', 'missing']);
});

test('envoi : respecte le nombre d\'envois simultanés et accepte une liste vide', async () => {
  let running = 0;
  let max = 0;
  const subs = Array.from({ length: 30 }, (_, i) => ({ endpoint: `e${i}` }));
  await runDailySend({
    subscriptions: subs,
    concurrency: 4,
    send: async () => { running++; max = Math.max(max, running); await new Promise((r) => setTimeout(r, 2)); running--; },
    remove: async () => {},
  });
  assert.ok(max <= 4 && max > 1, `simultanés : ${max}`);
  assert.deepEqual(await runDailySend({ subscriptions: [], send: async () => {}, remove: async () => {} }), { total: 0, sent: 0, removed: 0, failed: 0 });
});

test('envoi : si la suppression d\'un abonnement échoue, l\'envoi continue', async () => {
  const result = await runDailySend({
    subscriptions: [{ endpoint: 'a' }, { endpoint: 'b' }],
    send: async (s) => { if (s.endpoint === 'a') throw Object.assign(new Error(), { statusCode: 410 }); },
    remove: async () => { throw new Error('base indisponible'); },
  });
  assert.equal(result.sent, 1);
  assert.equal(result.removed, 1);
});
