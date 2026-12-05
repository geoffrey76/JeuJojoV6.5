// Lancer avec : npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { urlBase64ToUint8Array, isIos, isStandalone, pushAvailability } from './pushClient.js';

const iphoneUA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const androidUA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';
const desktopUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

const env = (userAgent, { standalone = false, permission = 'default', apis = true, platform = 'x', touch = 0 } = {}) => ({
  navigator: { userAgent, platform, maxTouchPoints: touch, standalone, ...(apis ? { serviceWorker: {} } : {}) },
  matchMedia: () => ({ matches: false }),
  ...(apis ? { PushManager: {}, Notification: { permission } } : {}),
});

test('urlBase64ToUint8Array décode une clé VAPID en octets', () => {
  const key = 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM';
  const bytes = urlBase64ToUint8Array(key);
  assert.equal(bytes.length, 65); // une clé publique P-256 non compressée fait 65 octets
  assert.equal(bytes[0], 4);
  assert.deepEqual([...urlBase64ToUint8Array('AQID')], [1, 2, 3]);
  assert.deepEqual([...urlBase64ToUint8Array('-_8')], [251, 255]); // caractères « - » et « _ » + remplissage manquant
});

test('reconnaît un iPhone, un iPad qui se fait passer pour un Mac, mais pas un Android ni un PC', () => {
  assert.equal(isIos(env(iphoneUA)), true);
  assert.equal(isIos(env(desktopUA.replace('Windows NT 10.0; Win64; x64', 'Macintosh; Intel Mac OS X 10_15_7'), { platform: 'MacIntel', touch: 5 })), true);
  assert.equal(isIos(env(desktopUA.replace('Windows NT 10.0; Win64; x64', 'Macintosh; Intel Mac OS X 10_15_7'), { platform: 'MacIntel', touch: 0 })), false);
  assert.equal(isIos(env(androidUA)), false);
  assert.equal(isIos(env(desktopUA)), false);
});

test('reconnaît un site ouvert depuis l\'écran d\'accueil', () => {
  assert.equal(isStandalone(env(iphoneUA, { standalone: true })), true);
  assert.equal(isStandalone(env(iphoneUA)), false);
  const installed = { ...env(androidUA), matchMedia: (q) => ({ matches: q === '(display-mode: standalone)' }) };
  assert.equal(isStandalone(installed), true);
});

test('iPhone dans Safari : on demande d\'abord d\'ajouter le site à l\'écran d\'accueil', () => {
  assert.equal(pushAvailability(env(iphoneUA)), 'ios-install');
  assert.equal(pushAvailability(env(iphoneUA, { standalone: true })), 'ready');
});

test('autres cas : prêt, bloqué ou non pris en charge', () => {
  assert.equal(pushAvailability(env(desktopUA)), 'ready');
  assert.equal(pushAvailability(env(androidUA)), 'ready');
  assert.equal(pushAvailability(env(desktopUA, { permission: 'denied' })), 'denied');
  assert.equal(pushAvailability(env(desktopUA, { apis: false })), 'unsupported');
});
