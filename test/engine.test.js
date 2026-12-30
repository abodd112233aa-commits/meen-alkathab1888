const test = require('node:test');
const assert = require('node:assert');
const { Room, isTooClose } = require('../js/engine');
const questions = require('../data/load');

const rooms = [];
test.afterEach(() => rooms.splice(0).forEach(r => r.destroy()));
function setup(n = 3) {
  const room = new Room('1234', questions);
  rooms.push(room);
  const t = Array.from({ length: n }, (_, i) => room.join('لاعب' + i, i).token);
  room.start(5);
  return { room, t };
}
const card = (room, fn) => room.s.cards.find(fn).id;

test('رفض الإجابة الحقيقية وما يشبهها', () => {
  const q = { answer: 'الأنديز' };
  for (const s of ['الأنديز', 'انديز', 'الأَنْدِيز', 'جبال الانديز', 'الانديس']) assert(isTooClose(s, q), s);
  assert(!isTooClose('الهيمالايا', q));
  assert(isTooClose('٣', { answer: '3' }));
  assert(!isTooClose('13', { answer: '3' }));
  for (const x of questions) for (const f of x.fallbackLies) assert(!isTooClose(f, x), `${x.answer} / ${f}`);
});

test('دمج الكذبات المتطابقة ونقاط المؤلفين ومنع التصويت للنفس', () => {
  const { room, t } = setup(4);
  room.submitLie(t[0], 'إجابة مزيفة'); room.submitLie(t[1], 'اجابه مزيفه');
  room.submitLie(t[2], 'شي ثاني'); room.submitLie(t[3], 'شي ثالث');
  assert.equal(room.s.phase, 'SHUFFLE');               // انتقال تلقائي
  assert.equal(room.s.cards.length, 4);                // 3 كذبات + الحقيقة
  room.advance();
  const merged = card(room, c => c.authors.length === 2);
  assert(!room.vote(t[0], merged).ok);
  room.vote(t[0], card(room, c => c.truth));
  room.vote(t[1], card(room, c => c.authors[0] === t[2]));
  room.vote(t[2], merged); room.vote(t[3], merged);
  assert.equal(room.s.phase, 'REVEAL');
  assert.deepEqual(room.s.players.map(p => p.score), [3, 2, 1, 0]);
  room.destroy();
});

test('لا تتسرب الإجابة أو المؤلف قبل الكشف، وانتهاء الوقت', () => {
  const { room, t } = setup(3);
  const clean = () => {
    for (const view of [room.hostView(), room.playerView(t[1])])
      assert(!/"(truth|authors|answer|authorId|token|fallbackLies)"/.test(JSON.stringify(view)));
  };
  clean();
  assert(!JSON.stringify(room.playerView(t[1])).includes('كذبتي السرية'));
  room.submitLie(t[0], 'كذبتي السرية');
  assert(!JSON.stringify(room.hostView()).includes('كذبتي السرية'));
  room.advance(); clean();                             // انتهى الوقت: كذبات احتياطية
  assert.equal(room.s.cards.length, 4);
  room.advance(); clean();
  room.advance();                                      // لم يصوّت أحد
  assert.deepEqual(room.s.players.map(p => p.score), [0, 0, 0]);
  room.destroy();
});

test('لعبة كاملة بـ20 لاعباً ثم لعبة جديدة', () => {
  const { room, t } = setup(20);
  assert(!room.join('زيادة', 0).ok);
  for (let r = 1; r <= 5; r++) {
    t.forEach((tok, i) => assert(room.submitLie(tok, 'كذبة ' + 'ب'.repeat(i + 1)).ok));
    room.advance();
    t.forEach(tok => room.vote(tok, card(room, c => c.truth)));
    room.advance();
    if (r < 5) room.advance();
  }
  assert.equal(room.s.phase, 'FINISHED');
  assert.equal(room.s.players[0].score, 5);
  assert.equal(room.hostView().awards.length, 3);
  room.newGame();
  assert.equal(room.s.phase, 'LOBBY');
  assert.equal(room.s.players[0].score, 0);
});
