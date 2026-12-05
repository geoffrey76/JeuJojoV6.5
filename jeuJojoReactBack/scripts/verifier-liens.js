import { QUESTIONS } from '../questions/index.js';
import { checkTitles } from './wikiCheck.js';

const titles = [...new Set(QUESTIONS.map((q) => q.wiki))];
console.log(`Vérification de ${titles.length} articles Wikipédia…`);
try {
  const result = await checkTitles(titles);
  console.log(`✔ ${result.ok.length} liens corrects`);
  if (result.missing.length) console.log(`✘ Articles introuvables (${result.missing.length}) :\n  - ${result.missing.join('\n  - ')}`);
  if (result.disambiguation.length) console.log(`⚠ Pages d'homonymie (${result.disambiguation.length}), à préciser :\n  - ${result.disambiguation.join('\n  - ')}`);
  if (result.missing.length || result.disambiguation.length) process.exitCode = 1;
} catch (error) {
  console.error(`Impossible de vérifier : ${error.message}. Vérifie ta connexion Internet.`);
  process.exitCode = 1;
}
