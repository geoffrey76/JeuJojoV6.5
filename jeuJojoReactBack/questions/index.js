// Question du jour : choix de la question selon la date, vérification des réponses, lien Wikipédia.
// Rien ici ne dépend d'Express ni de MongoDB : tout est testable avec `npm test`.

import { RAW_QUESTIONS } from './data.js';

// Premier jour de la série (la question n° 1 est posée ce jour-là). À modifier le jour du lancement.
export const START_DATE = '2026-12-15';
export const TIME_ZONE = 'Europe/Brussels';

// Transforme une ligne de la banque en question complète, la bonne réponse étant placée en A, B ou C à tour de rôle
function build([category, question, correct, wrong, explanation, wiki], i) {
  const position = i % 3;
  const options = [...wrong];
  options.splice(position, 0, correct);
  return { category, question, options, answerIndex: position, explanation, wiki };
}

// Ordre de présentation : on fait défiler les catégories à tour de rôle pour varier les sujets d'un jour à l'autre
function roundRobin(rows) {
  const groups = new Map();
  rows.forEach((row) => {
    if (!groups.has(row[0])) groups.set(row[0], []);
    groups.get(row[0]).push(row);
  });
  const lists = [...groups.values()];
  const ordered = [];
  while (lists.some((list) => list.length > 0)) {
    for (const list of lists) if (list.length > 0) ordered.push(list.shift());
  }
  return ordered;
}

export const QUESTIONS = roundRobin(RAW_QUESTIONS).map((row, i) => ({ id: i + 1, ...build(row, i) }));

// Date du jour à Bruxelles, au format AAAA-MM-JJ (le jour change à minuit heure belge, quelle que soit l'heure du serveur)
export function brusselsDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(now);
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

const dayNumber = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
};

export const isDateString = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

// Numéro (à partir de 0) du jour dans la série ; avant le lancement, on reste sur la première question
export function dayIndex(dateStr) {
  return Math.max(0, dayNumber(dateStr) - dayNumber(START_DATE));
}

// La question d'une date donnée ; quand la banque est épuisée, elle recommence au début
export function questionForDate(dateStr) {
  return { date: dateStr, ...QUESTIONS[dayIndex(dateStr) % QUESTIONS.length] };
}

// Ce que le visiteur voit AVANT d'avoir répondu : surtout pas la bonne réponse ni l'explication
export function publicQuestion(item) {
  return { date: item.date, category: item.category, question: item.question, options: item.options };
}

export function wikiUrl(title) {
  return `https://fr.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
}

// Ce que le visiteur voit APRÈS avoir répondu (ou dans l'archive)
export function fullAnswer(item) {
  return { answerIndex: item.answerIndex, explanation: item.explanation, link: wikiUrl(item.wiki) };
}

export function checkAnswer(item, choice) {
  return { correct: choice === item.answerIndex, ...fullAnswer(item) };
}

// Les questions des derniers jours (sans aujourd'hui), de la plus récente à la plus ancienne, avec leurs réponses
export function archive(todayStr, days = 7) {
  const items = [];
  const today = dayNumber(todayStr);
  for (let back = 1; back <= days; back++) {
    const date = new Date((today - back) * 86_400_000).toISOString().slice(0, 10);
    if (dayNumber(date) < dayNumber(START_DATE)) break; // rien avant le lancement
    const item = questionForDate(date);
    items.push({ ...publicQuestion(item), ...fullAnswer(item) });
  }
  return items;
}
