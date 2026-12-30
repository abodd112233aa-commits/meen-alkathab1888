/* اختيار أسئلة اللعبة: توزيع متوازن، بلا فئتين متتاليتين، بلا تكرار بين الجلسات. */
(function (root) {
  'use strict';
  const categoryOf = q => {
    const c = q?.category || q?.topic;
    if (!c) console.warn('سؤال بدون فئة:', q?.id, q?.prompt);
    return c || 'عام';
  };

  /* يقبل مصفوفة أو {questions:[...]} ويوحّد أسماء الحقول */
  function normalizeQuestions(raw) {
    const list = Array.isArray(raw) ? raw : raw && raw.questions;
    if (!Array.isArray(list)) throw new Error('ملف الأسئلة لازم يكون مصفوفة أسئلة');
    const out = list.map((q, i) => ({
      id: String(q.id ?? i + 1), category: categoryOf(q), topic: q.topic || categoryOf(q),
      prompt: q.prompt || q.question, answer: String(q.answer ?? ''),
      fallbackLies: q.fallbackLies || [], aliases: q.aliases || [],
    })).filter(q => q.prompt && q.answer);
    if (!out.length) throw new Error('ما فيه أسئلة صالحة: كل سؤال يحتاج prompt و answer');
    return out;
  }

  /* النص الأساسي للسؤال بعد حذف لواحق مثل (نسخة 2) */
  const textKey = q => q.prompt.replace(/[(（[]\s*نسخة[^)）\]]*[)）\]]/g, '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

  function shuffle(a, random) {   // Fisher-Yates
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* يرجّع {questions, usedIds}. لا يُعاد سؤال ظهر من قبل حتى يُستهلك البنك كله، ثم يبدأ من جديد. */
  function pickRoundQuestions(allQuestions, totalRounds, { usedIds = [], random = Math.random } = {}) {
    let used = new Set(usedIds.map(String));
    const taken = new Set(), ids = new Set();
    const bank = shuffle([...allQuestions], random);          // خلط البنك كاملاً
    const categories = shuffle([...new Set(bank.map(categoryOf))], random);
    const picked = new Map(categories.map(c => [c, []]));
    const available = q => !ids.has(q.id) && !taken.has(textKey(q));

    function takeOne(c) {
      const q = bank.find(x => categoryOf(x) === c && !used.has(x.id) && available(x));
      if (!q) return false;
      ids.add(q.id);
      taken.add(textKey(q));
      picked.get(c).push(q);
      return true;
    }
    let n = 0;
    function fill() {   // دورة على الفئات التي بقي فيها أسئلة جديدة
      for (let progress = true; n < totalRounds && progress;) {
        progress = false;
        for (const c of categories) if (n < totalRounds && takeOne(c)) { n++; progress = true; }
      }
    }
    fill();
    if (n < totalRounds && used.size) {                       // انتهى البنك: نصفّر السجل ونخلط من جديد
      used = new Set();
      shuffle(bank, random);
      fill();
    }
    // الترتيب: عشوائي بدون فئتين متتاليتين
    const questions = [];
    let last = null, left = [...picked.values()].reduce((s, a) => s + a.length, 0);
    while (left) {
      const open = categories.filter(c => picked.get(c).length);
      let choices = open.filter(c => c !== last);
      if (!choices.length) choices = open;                  // فقط إذا ما فيه إلا فئة واحدة
      const max = Math.max(...choices.map(c => picked.get(c).length));
      if (max * 2 >= left) choices = choices.filter(c => picked.get(c).length === max);
      last = choices[Math.floor(random() * choices.length)];
      questions.push(picked.get(last).pop());
      left--;
    }
    return { questions, usedIds: [...used] };
  }

  const api = { pickRoundQuestions, normalizeQuestions, categoryOf, textKey };
  if (typeof module !== 'undefined') module.exports = api; else root.MKPicker = api;
})(typeof window !== 'undefined' ? window : globalThis);
