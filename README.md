# Les jeux de JoJo

Petit site de jeux : nombre à deviner, pendu, balles de couleurs, memory (1 ou 2 joueurs), 4 à la suite (2 joueurs ou contre l'ordinateur), tir spatial et question du jour.

- `jeuJojoReactFront` : site React, construit avec Vite
- `jeuJojoReactBack` : API Express (meilleur score du Memory et top 10 du Tir spatial dans MongoDB, formulaire de contact via Resend). Il sert aussi le site compilé : un seul service suffit.

## Développement en local

Il faut Node.js 20.19 ou plus récent.

```bash
npm --prefix jeuJojoReactFront install
npm --prefix jeuJojoReactBack install
cp jeuJojoReactBack/.env.example jeuJojoReactBack/.env   # puis remplir les valeurs

npm run dev:back    # API sur http://localhost:8800
npm run dev:front   # site sur http://localhost:3000 (les appels /api sont redirigés vers le back)
```

## Mise en ligne sur Render (un seul « Web Service »)

| Réglage | Valeur |
| --- | --- |
| Build Command | `npm run build` |
| Start Command | `npm start` |
| Variables d'environnement | `MONGODB_USERNAME`, `MONGODB_PASSWORD`, `RESEND_API_KEY`, `USER_MAIL`, éventuellement `NODE_VERSION=22` |

Le service répond aussi sur `/healthz` pour vérifier que le serveur et la base sont joignables.

## Pourquoi Resend ?

Depuis le 26 septembre 2025, Render bloque le SMTP (ports 25, 465, 587) sur les services gratuits, ce qui empêchait Nodemailer/Gmail d'envoyer les messages. Resend reçoit les messages par HTTPS, qui n'est pas bloqué.

## Tests

Les règles du Memory (`memoryLogic.js`), du tir spatial (`shooterLogic.js`) et du 4 à la suite avec son adversaire ordinateur (`connect4Logic.js`) sont dans `jeuJojoReactFront/src/game/`, sans React, et testées avec :

```bash
npm --prefix jeuJojoReactFront test
```

## Tir spatial : top 10, musique et bruitage

- Les 10 meilleurs scores sont stockés dans MongoDB (base `jeuJojo`, collection `tirSpatial`, créée automatiquement) et servis par `GET` / `POST /api/tirSpatial/scores`.
- Musique : `src/sounds/dream-protocol-space-invaders-classic-arcade-game-116826.mp3` (Dream-Protocol, Pixabay), mentionnée dans le pied de page de la page du jeu. Boutons « Musique » et « Tirs » sous le jeu, touche `M` pour la musique ; le choix est mémorisé sur l'appareil.
- Le bruit de tir est fabriqué par le code (`src/game/sound.js`, Web Audio) : aucun fichier, donc libre de droits.

## 4 à la suite contre l'ordinateur

- `/4aLaSuite` : menu (contre l'ordinateur ou 2 joueurs) ; `/4aLaSuite1Player` : partie contre l'ordinateur ; `/4aLaSuite2Players` : le jeu à deux joueurs d'origine.
- L'ordinateur (`src/game/connect4Logic.js`) utilise un minimax avec élagage alpha-bêta, entièrement dans le navigateur : pas de serveur, pas de bibliothèque, quelques Ko de mémoire.
- Niveaux, réglables dans `LEVEL_SETTINGS` : facile (hasard, gagne s'il le peut, bloque 6 fois sur 10), moyen (4 coups d'avance, 15 % de coups au hasard), difficile (7 coups d'avance, sans faute volontaire).

## Question du jour et notifications

- Page `/questionDuJour` : une question à trois choix par jour (le jour change à minuit, heure de Bruxelles), avec une explication et un lien Wikipédia après la réponse, plus l'archive des 7 derniers jours.
- La banque (`jeuJojoReactBack/questions/data.js`, 108 questions) : une ligne par question. Quand elle est épuisée, la série recommence au début. `START_DATE` (dans `questions/index.js`) est le jour de la première question : à régler le jour du lancement.
- Les bonnes réponses ne quittent le serveur qu'après la réponse du visiteur (`/api/question/answer`).
- `npm run verifier-liens --prefix jeuJojoReactBack` (avec Internet) contrôle que chaque article Wikipédia cité existe.
- Notifications : `public/sw.js` (service worker, sans cache) + `src/lib/pushClient.js` côté navigateur, `push.js` et les routes `/api/push/*` côté serveur. Les abonnements sont dans la collection MongoDB `pushSubscriptions`, le journal des envois dans `pushSends`.

### Mise en route des notifications (une seule fois)

1. Générer les clés : `npx web-push generate-vapid-keys`.
2. Sur Render (Environment), ajouter `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` et `CRON_SECRET` (un long mot de passe de ton choix). `VAPID_SUBJECT` est facultatif : `USER_MAIL` sert par défaut.
3. Sur https://cron-job.org (gratuit), créer une tâche : adresse `https://TON-SITE.onrender.com/api/push/send-daily`, méthode **POST**, un en-tête `x-cron-secret` avec la valeur de `CRON_SECRET`, une fois par jour à l'heure voulue (fuseau Europe/Brussels).
4. Un deuxième appel le même jour n'envoie rien (`alreadySent`). Pour forcer un nouvel envoi : ajouter `?force=1` à l'adresse.

Sur iPhone, les notifications ne marchent que si le site a été ajouté à l'écran d'accueil (iOS 16.4 minimum).

## Déco de Noël

- Une guirlande sous l'en-tête et quelques flocons, du 1er décembre au 6 janvier ; ensuite elle disparaît toute seule (`src/lib/christmas.js`).
- Un petit bouton « Déco : oui / non » dans le pied de page permet de la retirer (choix gardé sur l'appareil). Pas de neige sur le tir spatial ; pas de neige ni de scintillement pour les personnes qui demandent moins d'animations.
- Pour la retirer pour de bon : supprimer `<ChristmasDecor />` dans `App.jsx` et `<DecorToggle />` dans `Footer.jsx`.
