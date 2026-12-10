// Lancer avec : npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUESTIONS, START_DATE, brusselsDate, dayIndex, questionForDate, publicQuestion, checkAnswer, archive, wikiUrl, isDateString,
} from './index.js';

// Date située n jours après `date` (les tests suivent START_DATE : on peut la changer sans casser les tests)
const addDays = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const strip = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

//---------------------------------- La banque ----------------------------------

test('banque : au moins 100 questions, avec les 6 champs bien remplis', () => {
  assert.ok(QUESTIONS.length >= 100, `seulement ${QUESTIONS.length} questions`);
  for (const q of QUESTIONS) {
    assert.ok(q.category && q.question && q.explanation && q.wiki, `champ manquant (question ${q.id})`);
    assert.equal(q.options.length, 3, `question ${q.id} : il faut 3 propositions`);
    assert.ok(q.question.trim().endsWith('?'), `question ${q.id} : devrait finir par ?`);
  }
});

test('banque : propositions toutes différentes, explication de longueur raisonnable', () => {
  for (const q of QUESTIONS) {
    assert.equal(new Set(q.options.map(strip)).size, 3, `question ${q.id} : propositions en double`);
    assert.ok(q.explanation.length >= 50 && q.explanation.length <= 400, `question ${q.id} : explication de ${q.explanation.length} caractères`);
    assert.ok(!q.wiki.includes('_'), `question ${q.id} : mets des espaces dans le titre Wikipédia`);
  }
});

test('banque : pas de question en double', () => {
  assert.equal(new Set(QUESTIONS.map((q) => strip(q.question))).size, QUESTIONS.length);
});

test('banque : la question ne contient pas déjà la bonne réponse', () => {
  for (const q of QUESTIONS) {
    const answer = strip(q.options[q.answerIndex]);
    if (answer.length < 6) continue; // réponses courtes (« 2 », « Au », « Huit ») : sans objet
    assert.ok(!strip(q.question).includes(answer), `question ${q.id} donne sa réponse : « ${q.question} »`);
  }
});

test('banque : la bonne réponse est répartie à parts égales entre A, B et C', () => {
  const counts = [0, 0, 0];
  QUESTIONS.forEach((q) => counts[q.answerIndex]++);
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `répartition : ${counts}`);
  QUESTIONS.forEach((q) => assert.ok(q.answerIndex >= 0 && q.answerIndex < 3));
});

test('banque : les catégories alternent d\'un jour à l\'autre', () => {
  for (let i = 1; i < 60; i++) {
    assert.notEqual(QUESTIONS[i].category, QUESTIONS[i - 1].category, `deux « ${QUESTIONS[i].category} » de suite (jours ${i} et ${i + 1})`);
  }
});

//---------------------------------- Les dates ----------------------------------

test('la date du jour suit l\'heure de Bruxelles (hiver et été)', () => {
  assert.equal(brusselsDate(new Date('2026-12-06T22:59:00Z')), '2026-12-06'); // 23 h 59 à Bruxelles
  assert.equal(brusselsDate(new Date('2026-12-06T23:00:00Z')), '2026-12-07'); // minuit à Bruxelles
  assert.equal(brusselsDate(new Date('2026-07-01T21:59:00Z')), '2026-07-01'); // 23 h 59 en heure d'été
  assert.equal(brusselsDate(new Date('2026-07-01T22:00:00Z')), '2026-07-02');
});

test('une même date donne toujours la même question, et deux jours de suite sont différents', () => {
  const day = addDays(START_DATE, 13);
  assert.equal(questionForDate(day).id, questionForDate(day).id);
  assert.notEqual(questionForDate(day).id, questionForDate(addDays(day, 1)).id);
});

test('la première question est posée le jour du lancement, et avant on reste sur la première', () => {
  assert.equal(dayIndex(START_DATE), 0);
  assert.equal(questionForDate(START_DATE).id, 1);
  assert.equal(questionForDate('2020-01-01').id, 1);
  assert.equal(dayIndex(addDays(START_DATE, 1)), 1);
});

test('la série recommence quand la banque est épuisée', () => {
  const n = QUESTIONS.length;
  const day = (offset) => addDays(START_DATE, offset);
  assert.equal(questionForDate(day(n - 1)).id, n);
  assert.equal(questionForDate(day(n)).id, 1);
  // la série ne repasse jamais deux fois par la même question avant d'avoir tout vu
  const seen = new Set(Array.from({ length: n }, (_, i) => questionForDate(day(i)).id));
  assert.equal(seen.size, n);
});

test('changement d\'heure : le passage heure d\'été / heure d\'hiver ne saute ni ne répète aucun jour', () => {
  for (const [from, days] of [['2027-03-26', 5], ['2027-10-29', 5]]) {
    let previous = null;
    for (let i = 0; i < days; i++) {
      const date = new Date(Date.parse(`${from}T12:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10);
      const index = dayIndex(date);
      if (previous !== null) assert.equal(index, previous + 1);
      previous = index;
    }
  }
});

test('isDateString n\'accepte que AAAA-MM-JJ', () => {
  assert.equal(isDateString('2026-12-07'), true);
  assert.equal(isDateString('07/12/2026'), false);
  assert.equal(isDateString(undefined), false);
});

//---------------------------------- Réponses et archive ----------------------------------

test('la question publique ne révèle ni la réponse ni l\'explication', () => {
  const json = JSON.stringify(publicQuestion(questionForDate(START_DATE)));
  assert.ok(!/answerIndex|explanation|wiki/.test(json));
  const q = questionForDate(START_DATE);
  assert.ok(!json.includes(q.explanation));
});

test('checkAnswer donne le bon verdict et le lien Wikipédia', () => {
  const q = questionForDate(START_DATE);
  const good = checkAnswer(q, q.answerIndex);
  assert.equal(good.correct, true);
  assert.equal(good.answerIndex, q.answerIndex);
  assert.match(good.link, /^https:\/\/fr\.wikipedia\.org\/wiki\//);
  for (const wrong of [0, 1, 2].filter((i) => i !== q.answerIndex)) assert.equal(checkAnswer(q, wrong).correct, false);
  assert.equal(checkAnswer(q, 'x').correct, false);
});

test('wikiUrl : espaces, accents et apostrophes bien codés', () => {
  assert.equal(wikiUrl('Pieuvre'), 'https://fr.wikipedia.org/wiki/Pieuvre');
  assert.equal(wikiUrl('La Nuit étoilée'), 'https://fr.wikipedia.org/wiki/La_Nuit_%C3%A9toil%C3%A9e');
  assert.equal(wikiUrl("Éléphant de savane d'Afrique"), "https://fr.wikipedia.org/wiki/%C3%89l%C3%A9phant_de_savane_d'Afrique");
});

test('archive : les jours précédents, du plus récent au plus ancien, avec réponses, jamais avant le lancement', () => {
  const list = archive(addDays(START_DATE, 3), 7);
  assert.equal(list.length, 3); // les 3 jours depuis le lancement seulement
  assert.deepEqual(list.map((x) => x.date), [addDays(START_DATE, 2), addDays(START_DATE, 1), START_DATE]);
  list.forEach((x) => assert.ok(x.explanation && x.link && Number.isInteger(x.answerIndex)));
  assert.equal(archive(START_DATE).length, 0);
  assert.equal(archive(addDays(START_DATE, 40), 7).length, 7);
});
