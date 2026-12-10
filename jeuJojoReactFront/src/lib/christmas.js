// Déco de Noël : saison, préférence de la personne et position des flocons.
// Ici, tout est testable avec `npm test` ; l'affichage est dans components/ChristmasDecor.jsx.

export const STORAGE_KEY = 'jojoChristmasDecor';
export const DECOR_EVENT = 'jojo-decor-change';

// La déco apparaît du 1er décembre au 6 janvier, puis disparaît toute seule (date de l'appareil)
export function isChristmasSeason(date = new Date()) {
  const month = date.getMonth(); // 0 = janvier, 11 = décembre
  return month === 11 || (month === 0 && date.getDate() <= 6);
}

// La personne peut retirer la déco ; son choix est gardé sur son appareil (activée par défaut)
export function readDecorEnabled(storage = globalThis.localStorage) {
  try {
    return storage.getItem(STORAGE_KEY) !== 'off';
  } catch (error) {
    return true;
  }
}
export function saveDecorEnabled(enabled, storage = globalThis.localStorage) {
  try {
    storage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
  } catch (error) {
    // stockage indisponible : sans importance
  }
}

// Pas de neige sur le tir spatial : les flocons blancs pourraient se confondre avec les tirs
export const snowAllowed = (pathname) => pathname !== '/tirSpatial';

// 14 flocons, répartis de façon régulière mais sans motif visible (valeurs fixes : pas de hasard à chaque affichage)
export const SNOWFLAKES = Array.from({ length: 14 }, (_, i) => ({
  left: (i * 37 + 11) % 100, // position horizontale, en %
  size: 3 + ((i * 5) % 4), // diamètre : 3 à 6 px
  duration: 14 + ((i * 7) % 10), // durée de la chute : 14 à 23 s
  delay: -((i * 11) % 20), // départs décalés (négatif = déjà en chemin à l'affichage)
  drift: ((i * 13) % 61) - 30, // dérive sur le côté : -30 à +30 px
  opacity: Math.round((0.55 + ((i * 3) % 4) * 0.1) * 100) / 100, // 0,55 à 0,85
}));
