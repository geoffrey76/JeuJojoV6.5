// Lancer avec : npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { isChristmasSeason, readDecorEnabled, saveDecorEnabled, snowAllowed, SNOWFLAKES, STORAGE_KEY } from './christmas.js';

test('la déco est visible du 1er décembre au 6 janvier, et pas en dehors', () => {
  const day = (y, m, d) => new Date(y, m - 1, d, 12, 0, 0); // heure locale, midi
  assert.equal(isChristmasSeason(day(2026, 11, 30)), false);
  for (const [m, d] of [[12, 1], [12, 8], [12, 25], [12, 31], [1, 1], [1, 6]]) {
    assert.equal(isChristmasSeason(day(2026, m, d)), true, `${d}/${m}`);
  }
  for (const [m, d] of [[1, 7], [2, 14], [7, 14], [10, 31]]) {
    assert.equal(isChristmasSeason(day(2027, m, d)), false, `${d}/${m}`);
  }
});

test('la déco est activée par défaut, et le choix de la personne est mémorisé', () => {
  const memory = {};
  const storage = { getItem: (k) => (k in memory ? memory[k] : null), setItem: (k, v) => { memory[k] = v; } };
  assert.equal(readDecorEnabled(storage), true);
  saveDecorEnabled(false, storage);
  assert.equal(memory[STORAGE_KEY], 'off');
  assert.equal(readDecorEnabled(storage), false);
  saveDecorEnabled(true, storage);
  assert.equal(readDecorEnabled(storage), true);
});

test('si le stockage est indisponible (navigation privée...), rien ne plante et la déco reste activée', () => {
  const broken = { getItem: () => { throw new Error('refusé'); }, setItem: () => { throw new Error('refusé'); } };
  assert.equal(readDecorEnabled(broken), true);
  assert.doesNotThrow(() => saveDecorEnabled(false, broken));
  assert.equal(readDecorEnabled(undefined), true);
});

test('pas de neige sur le tir spatial, de la neige partout ailleurs', () => {
  assert.equal(snowAllowed('/tirSpatial'), false);
  for (const path of ['/', '/memory', '/4aLaSuite1Player', '/questionDuJour', '/contact']) assert.equal(snowAllowed(path), true, path);
});

test('flocons : quatorze, bien répartis, dans des valeurs raisonnables', () => {
  assert.equal(SNOWFLAKES.length, 14);
  assert.equal(new Set(SNOWFLAKES.map((f) => f.left)).size, 14, 'positions toutes différentes');
  for (const f of SNOWFLAKES) {
    assert.ok(f.left >= 0 && f.left < 100);
    assert.ok(f.size >= 3 && f.size <= 6);
    assert.ok(f.duration >= 14 && f.duration <= 23);
    assert.ok(f.delay <= 0 && f.delay >= -19);
    assert.ok(Math.abs(f.drift) <= 30);
    assert.ok(f.opacity >= 0.55 && f.opacity <= 0.85);
  }
  // les durées ne sont pas toutes les mêmes : les flocons ne tombent pas en rang
  assert.ok(new Set(SNOWFLAKES.map((f) => f.duration)).size >= 5);
});
