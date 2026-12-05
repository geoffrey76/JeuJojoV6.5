// Côté navigateur : s'abonner aux notifications, s'en désabonner, savoir ce que l'appareil permet.
// Les fonctions qui dépendent du navigateur reçoivent l'environnement en paramètre : on peut donc les tester.

// La clé publique du serveur arrive en « base64 URL » ; le navigateur la veut en octets
export function urlBase64ToUint8Array(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

export function isIos(env = globalThis) {
  const nav = env.navigator || {};
  const ua = nav.userAgent || '';
  // Les iPad récents se font passer pour un Mac : on les reconnaît à leur écran tactile
  return /iPhone|iPad|iPod/i.test(ua) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
}

export function isStandalone(env = globalThis) {
  const nav = env.navigator || {};
  return Boolean(nav.standalone) || Boolean(env.matchMedia && env.matchMedia('(display-mode: standalone)').matches);
}

// Ce que l'on peut proposer à la personne :
// 'unsupported' (navigateur trop ancien), 'ios-install' (iPhone : il faut d'abord ajouter le site à l'écran d'accueil),
// 'denied' (notifications bloquées), 'ready' (on peut demander l'autorisation).
export function pushAvailability(env = globalThis) {
  if (isIos(env) && !isStandalone(env)) return 'ios-install';
  const hasApis = 'serviceWorker' in (env.navigator || {}) && 'PushManager' in env && 'Notification' in env;
  if (!hasApis) return 'unsupported';
  if (env.Notification.permission === 'denied') return 'denied';
  return 'ready';
}

async function readJson(response) {
  try {
    return await response.json();
  } catch (error) {
    return {};
  }
}

// Abonnement actuel de cet appareil (ou null), sans rien demander à la personne
export async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration('/');
  return registration ? registration.pushManager.getSubscription() : null;
}

// À appeler après un clic : le navigateur demande alors l'autorisation
export async function subscribeToPush() {
  const keyResponse = await fetch('/api/push/key');
  const { key } = await readJson(keyResponse);
  if (!key) throw new Error("Les notifications ne sont pas encore activées sur ce site.");
  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('permission-refusee');
  const subscription = (await registration.pushManager.getSubscription())
    || (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) }));
  const response = await fetch('/api/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscription: subscription.toJSON() }),
  });
  if (!response.ok) {
    const { message } = await readJson(response);
    await subscription.unsubscribe().catch(() => {});
    throw new Error(message || "L'inscription a échoué.");
  }
}

export async function unsubscribeFromPush() {
  const subscription = await currentSubscription();
  if (!subscription) return;
  const { endpoint } = subscription;
  await subscription.unsubscribe();
  await fetch('/api/push/unsubscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint }),
  }).catch(() => {}); // si le serveur dort, l'abonnement expiré sera supprimé au prochain envoi
}
