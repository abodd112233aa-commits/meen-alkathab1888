const test = require('node:test');
const assert = require('node:assert');
const { pickRoundQuestions, categoryOf } = require('../js/picker');

const bank = cats => cats.flatMap(c => Array.from({ length: 20 }, (_, i) => ({ id: `${c}-${i}`, category: c, prompt: `سؤال ${c} ${i}`, answer: 'x' })));
const six = bank(['أ', 'ب', 'ج', 'د', 'هـ', 'و']);

test('توزيع متوازن بدون فئتين متتاليتين', () => {
  for (let t = 0; t < 500; t++) {
    const n = 3 + (t % 18);
    const { questions } = pickRoundQuestions(six, n);
    assert.equal(questions.length, n);
    assert.equal(new Set(questions.map(q => q.id)).size, n);
    const counts = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'].map(c => questions.filter(q => q.category === c).length);
    assert(Math.max(...counts) - Math.min(...counts) <= 1, String(counts));
    questions.forEach((q, i) => i && assert.notEqual(q.category, questions[i - 1].category));
  }
});

test('لا تكرار بين الألعاب حتى يُستهلك البنك كله', () => {
  let usedIds = [];
  const seen = new Set();
  for (let g = 0; g < 10; g++) {                       // 10 ألعاب × 12 = كل الأسئلة الـ120
    const r = pickRoundQuestions(six, 12, { usedIds });
    r.questions.forEach(q => { assert(!seen.has(q.id)); seen.add(q.id); });
    usedIds = r.usedIds.concat(r.questions.map(q => q.id));
  }
  // بقيت فئة واحدة فيها جديد: تُستخدم كلها ولا تُصفَّر الفئات المستهلكة
  const history = six.filter(q => q.category !== 'أ').map(q => q.id);
  const r = pickRoundQuestions(six, 12, { usedIds: history });
  assert(r.questions.every(q => q.category === 'أ'));
  assert.equal(r.usedIds.length, history.length);
  // بقي 3 فقط: تظهر الثلاثة ثم يبدأ البنك من جديد
  const last = pickRoundQuestions(six, 12, { usedIds: six.slice(3).map(q => q.id) });
  assert.equal(new Set(last.questions.map(q => q.id)).size, 12);
  assert(six.slice(0, 3).every(q => last.questions.some(x => x.id === q.id)));
  assert.deepEqual(last.usedIds, []);
});

test('نسخ السؤال نفسه لا تظهر معاً، والفئة من topic عند غيابها', () => {
  const copies = [1, 2, 3].map(i => ({ id: String(i), category: 'أ', prompt: `عاصمة كذا (نسخة ${i})`, answer: 'x' }));
  assert.equal(pickRoundQuestions(copies, 3).questions.length, 1);
  assert.equal(categoryOf({ topic: 'جغرافيا' }), 'جغرافيا');
});
