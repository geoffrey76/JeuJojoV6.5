// Notifications push : vérification des abonnements, contenu du message et envoi à tous les abonnés.
// Les parties qui parlent à Internet (bibliothèque web-push, MongoDB) sont passées en paramètres : on peut tout tester.

// Un abonnement identifie un navigateur chez son service de notifications (Google, Mozilla, Apple, Microsoft).
// On n'accepte que ces adresses : sinon quelqu'un pourrait enregistrer l'adresse d'un autre site et faire envoyer
// des requêtes par ton serveur.
export function isAllowedPushHost(hostname) {
  const host = String(hostname).toLowerCase();
  return (
    host === 'fcm.googleapis.com' ||
    host === 'android.googleapis.com' ||
    host.endsWith('.push.services.mozilla.com') ||
    host === 'push.services.mozilla.com' ||
    host.endsWith('.push.apple.com') ||
    host.endsWith('.notify.windows.com')
  );
}

const BASE64URL = /^[A-Za-z0-9_-]{16,200}$/;

// Renvoie l'abonnement nettoyé { endpoint, keys: { p256dh, auth } } ou null s'il est invalide
export function cleanSubscription(input) {
  if (!input || typeof input !== 'object') return null;
  const { endpoint, keys } = input;
  if (typeof endpoint !== 'string' || endpoint.length > 1024) return null;
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !isAllowedPushHost(url.hostname)) return null;
  if (!keys || typeof keys.p256dh !== 'string' || typeof keys.auth !== 'string') return null;
  if (!BASE64URL.test(keys.p256dh) || !BASE64URL.test(keys.auth)) return null;
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}

// Le contenu de la notification : la question, tronquée si elle est longue
export function buildPayload(item, date) {
  const body = item.question.length > 140 ? `${item.question.slice(0, 137)}…` : item.question;
  return JSON.stringify({ title: 'Question du jour', body, url: '/questionDuJour', tag: `qdj-${date}` });
}

// Envoie à tous les abonnés, quelques-uns à la fois. Un abonnement expiré (erreur 404 ou 410) est supprimé.
export async function runDailySend({ subscriptions, send, remove, concurrency = 10 }) {
  let sent = 0;
  let removed = 0;
  let failed = 0;
  let next = 0;
  async function worker() {
    while (next < subscriptions.length) {
      const sub = subscriptions[next++];
      try {
        await send(sub);
        sent++;
      } catch (error) {
        if (error && (error.statusCode === 404 || error.statusCode === 410)) {
          try {
            await remove(sub);
          } catch {
            // on réessaiera au prochain envoi
          }
          removed++;
        } else {
          failed++;
        }
      }
    }
  }
  const workers = Math.min(concurrency, subscriptions.length);
  await Promise.all(Array.from({ length: workers }, worker));
  return { total: subscriptions.length, sent, removed, failed };
}
