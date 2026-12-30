const test = require('node:test');
const assert = require('node:assert');
const questions = require('../data/load');
const { isTooClose, normalize } = require('../js/engine');
const { textKey } = require('../js/picker');

test('بنك الأسئلة سليم', () => {
  const problems = [];
  assert(questions.length >= 442, String(questions.length));
  assert.equal(new Set(questions.map(q => q.id)).size, questions.length);
  const keys = new Map();
  for (const q of questions) {
    const k = textKey(q);
    if (keys.has(k)) problems.push(`مكرر ${q.id} و ${keys.get(k)}`);
    keys.set(k, q.id);
    if (q.fallbackLies.length < 3) problems.push(`${q.id}: كذبات قليلة`);
    for (const f of q.fallbackLies) if (isTooClose(f, q)) problems.push(`${q.id} ${q.answer} ~ ${f}`);
    if (new Set(q.fallbackLies.map(normalize)).size !== q.fallbackLies.length) problems.push(`${q.id}: كذبتان متطابقتان`);
    if (q.answer.length > 50) problems.push(`${q.id}: إجابة طويلة`);
  }
  assert.deepEqual(problems, []);
});
