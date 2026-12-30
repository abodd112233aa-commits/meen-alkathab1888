/* محرك اللعبة (مصدر الحقيقة الوحيد). يشتغل في متصفح شاشة العرض. */
(function (root) {
  'use strict';
  const picker = root.MKPicker || require('./picker');
  const DURATION = { WRITING: 45000, SHUFFLE: 4000, VOTING: 20000, LEADERBOARD: 8000 };
  const MIN_PLAYERS = 3, MAX_PLAYERS = 20, MAX_LIE = 50, MIN_CARDS = 4;

  /* ---------- مطابقة النص العربي ---------- */
  const digits = s => s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
                       .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  const stripMarks = s => s.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '');
  function normalize(s) {
    return digits(stripMarks(String(s).normalize('NFKC'))).toLowerCase()
      .replace(/[أإآٱ]/g, 'ا').replace(/ؤ/g, 'و').replace(/[ئى]/g, 'ي').replace(/ء/g, '').replace(/ة/g, 'ه')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/)
      .map(w => w.length > 3 && w.startsWith('ال') ? w.slice(2) : w).join(' ');
  }
  /* شكل موحّد للعرض حتى لا يفضح التشكيل أو الترقيم صاحب الكذبة */
  const display = s => digits(stripMarks(String(s))).replace(/\s+/g, ' ').replace(/^[\s.,،!؟?…"'«»]+|[\s.,،!؟?…"'«»]+$/g, '');

  function distance(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++)
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  function isTooClose(lie, q) {
    const l = normalize(lie), lc = l.replace(/ /g, '');
    return [q.answer, ...(q.aliases || [])].some(ans => {
      const a = normalize(ans), ac = a.replace(/ /g, '');
      if (lc === ac) return true;
      if ((' ' + l + ' ').includes(' ' + a + ' ')) return true;   // الإجابة ضمن النص
      if (/\d/.test(ac + lc)) return false;                        // الأرقام: تطابق تام فقط
      const allowed = ac.length >= 9 ? 2 : ac.length >= 5 ? 1 : 0; // خطأ إملائي بسيط
      return allowed > 0 && distance(lc, ac) <= allowed;
    });
  }

  const rnd = n => {
    const c = root.crypto || require('crypto').webcrypto;
    return c.getRandomValues(new Uint32Array(1))[0] % n;
  };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const token = () => Array.from({ length: 4 }, () => rnd(2 ** 31).toString(36)).join('');
  const fail = error => ({ ok: false, error });

  class Room {
    constructor(code, questions, onChange) {
      this.questions = questions;
      this.onChange = onChange || (() => {});
      this.s = {
        code, hostToken: token(), phase: 'LOBBY', players: [], totalRounds: 10, round: 0,
        used: [], plan: [], current: null, writeSec: 45, voteSec: 20, qid: null, cards: [], votes: {}, deadline: null, nextSeat: 1, awards: null,
      };
      this.timer = null;
    }
    static restore(snapshot, questions, onChange) {
      const r = new Room(snapshot.code, questions, onChange);
      r.s = snapshot;
      r.s.players.forEach(p => { p.online = false; });
      if (r.s.deadline) r.arm(Math.max(500, r.s.deadline - Date.now()));
      return r;
    }
    get q() { return this.questions.find(q => q.id === this.s.qid); }
    player(tok) { return this.s.players.find(p => p.token === tok); }
    changed() { this.onChange(this); }
    destroy() { clearTimeout(this.timer); }

    arm(ms) {
      clearTimeout(this.timer);
      this.s.deadline = Date.now() + ms;
      this.timer = setTimeout(() => this.advance(), ms);
    }
    disarm() { clearTimeout(this.timer); this.s.deadline = null; }

    /* ---------- أوامر اللاعبين ---------- */
    join(name, avatar) {
      name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 14);
      if (!name) return fail('اكتب اسمك المستعار');
      if (this.s.players.length >= MAX_PLAYERS) return fail('الغرفة ممتلئة (20 لاعباً)');
      if (this.s.players.some(p => normalize(p.name) === normalize(name))) return fail('الاسم مستخدم، اختر غيره');
      const p = {
        token: token(), seat: this.s.nextSeat++, name, avatar: Math.abs(parseInt(avatar, 10) || 0) % 12,
        online: true, score: 0, fooled: 0, truths: 0, victim: 0, lie: null, round: null,
      };
      this.s.players.push(p);
      this.changed();
      return { ok: true, token: p.token };
    }
    submitLie(tok, text) {
      const p = this.player(tok);
      if (!p) return fail('انتهت جلستك');
      if (this.s.phase !== 'WRITING') return fail('انتهى وقت الكتابة');
      if (p.lie) return fail('أرسلت كذبتك بالفعل');
      const raw = String(text || '');
      if (raw.trim().length > MAX_LIE) return fail('الحد الأقصى 50 حرفاً');
      const lie = display(raw);
      if (!lie || !normalize(lie)) return fail('اكتب كذبة أولاً');
      if (isTooClose(lie, this.q)) return fail('هذي قريبة جداً من الحقيقة! اكتب كذبة مختلفة 😉');
      p.lie = lie;
      if (!this.checkAllDone()) this.changed();
      return { ok: true };
    }
    vote(tok, cardId) {
      const p = this.player(tok);
      if (!p) return fail('انتهت جلستك');
      if (this.s.phase !== 'VOTING') return fail('انتهى وقت التصويت');
      if (this.s.votes[tok]) return fail('صوّتّ بالفعل');
      const card = this.s.cards.find(c => c.id === cardId);
      if (!card) return fail('خيار غير موجود');
      if (card.authors.includes(tok)) return fail('ما تقدر تصوّت لكذبتك!');
      this.s.votes[tok] = card.id;
      if (!this.checkAllDone()) this.changed();
      return { ok: true };
    }
    setOnline(tok, online) {
      const p = this.player(tok);
      if (p && p.online !== online) { p.online = online; this.changed(); }
    }
    checkAllDone() {
      const active = this.s.players.filter(p => p.online);
      if (!active.length) return false;
      const done = this.s.phase === 'WRITING' ? active.every(p => p.lie)
        : this.s.phase === 'VOTING' ? active.every(p => this.s.votes[p.token]) : false;
      if (done) this.advance();
      return done;
    }

    /* ---------- أوامر المضيف ---------- */
    start(rounds, opts = {}) {
      if (this.s.phase !== 'LOBBY') return fail('اللعبة بدأت');
      if (this.s.players.length < MIN_PLAYERS) return fail('نحتاج 3 لاعبين على الأقل');
      const clamp = (v, lo, hi, def) => Math.min(hi, Math.max(lo, parseInt(v, 10) || def));
      this.s.writeSec = clamp(opts.writeSec, 20, 90, 45);
      this.s.voteSec = clamp(opts.voteSec, 10, 60, 20);
      // سجل الأسئلة السابقة يأتي من localStorage عند المضيف
      const history = Array.isArray(opts.usedIds) ? opts.usedIds.slice(0, 5000).map(String) : this.s.used;
      const { questions, usedIds } = picker.pickRoundQuestions(this.questions, clamp(rounds, 3, 20, 10), { usedIds: history, random: () => rnd(1e9) / 1e9 });
      this.s.used = usedIds;
      this.s.plan = questions.map(q => q.id);
      this.s.totalRounds = questions.length;
      this.s.round = 0;
      this.nextRound();
      return { ok: true };
    }
    kick(seat) {
      if (this.s.phase !== 'LOBBY') return fail('الإزالة متاحة في اللوبي فقط');
      this.s.players = this.s.players.filter(p => p.seat !== seat);
      this.changed();
      return { ok: true };
    }
    skip(phase) {
      // phase يمنع القفز مرتين لو انتهى المؤقت مع الضغطة
      if (phase !== this.s.phase || !['REVEAL', 'LEADERBOARD'].includes(phase)) return fail('');
      this.advance();
      return { ok: true };
    }
    newGame() {
      this.disarm();
      Object.assign(this.s, { phase: 'LOBBY', round: 0, qid: null, current: null, plan: [], cards: [], votes: {}, awards: null });
      this.s.players.forEach(p => Object.assign(p, { score: 0, fooled: 0, truths: 0, victim: 0, lie: null, round: null }));
      this.changed();
      return { ok: true };
    }

    /* ---------- انتقال المراحل ---------- */
    nextRound() {
      const q = this.questions.find(x => x.id === this.s.plan[this.s.round]);
      if (!this.s.used.includes(q.id)) this.s.used.push(q.id);
      // الفئة محفوظة داخل الجولة نفسها
      const current = { id: q.id, prompt: q.prompt, category: picker.categoryOf(q), topic: q.topic || picker.categoryOf(q) };
      Object.assign(this.s, { phase: 'WRITING', round: this.s.round + 1, qid: q.id, current, cards: [], votes: {} });
      this.s.players.forEach(p => { p.lie = null; p.round = null; });
      this.arm(this.s.writeSec * 1000);
      this.changed();
    }
    resetUsed() { this.s.used = []; this.changed(); return { ok: true }; }
    buildCards() {
      const q = this.q, byKey = new Map();
      for (const p of this.s.players) {
        if (!p.lie) continue;
        const key = normalize(p.lie);
        if (!byKey.has(key)) byKey.set(key, { text: p.lie, authors: [], truth: false });
        byKey.get(key).authors.push(p.token);               // الكذبات المتطابقة تندمج
      }
      // كذبة احتياطية بدل كل من لم يرسل، ولا تقل الخيارات عن 4
      const target = Math.max(MIN_CARDS - 1, byKey.size + this.s.players.filter(p => !p.lie).length);
      for (const f of shuffle([...q.fallbackLies])) {
        if (byKey.size >= target) break;
        const key = normalize(f);
        if (!byKey.has(key)) byKey.set(key, { text: display(f), authors: [], truth: false });
      }
      const cards = shuffle([...byKey.values(), { text: display(q.answer), authors: [], truth: true }]);
      cards.forEach((c, i) => { c.id = 'c' + (i + 1); });   // المعرّف يعتمد على الترتيب بعد الخلط فقط
      this.s.cards = cards;
    }
    score() {
      const gain = new Map(this.s.players.map(p => [p.token, { voted: false, gotTruth: false, fooled: 0, points: 0 }]));
      for (const [tok, cardId] of Object.entries(this.s.votes)) {
        const voter = this.player(tok), card = this.s.cards.find(c => c.id === cardId);
        if (!voter || !card) continue;
        const g = gain.get(tok);
        g.voted = true;
        if (card.truth) { g.gotTruth = true; g.points++; voter.truths++; continue; }
        voter.victim++;
        for (const a of card.authors) {                      // كل مؤلف لكذبة مدمجة يأخذ نقطة
          const author = this.player(a);
          if (author) { gain.get(a).fooled++; gain.get(a).points++; author.fooled++; }
        }
      }
      this.s.players.forEach(p => { p.round = gain.get(p.token); p.score += p.round.points; });
    }
    revealMs() { return Math.min(30000, 7000 + this.s.cards.length * 1600); }
    advance() {
      const phase = this.s.phase;
      if (phase === 'WRITING') { this.buildCards(); this.s.phase = 'SHUFFLE'; this.arm(DURATION.SHUFFLE); }
      else if (phase === 'SHUFFLE') { this.s.phase = 'VOTING'; this.arm(this.s.voteSec * 1000); }
      else if (phase === 'VOTING') { this.score(); this.s.phase = 'REVEAL'; this.arm(this.revealMs()); }
      else if (phase === 'REVEAL') {
        if (this.s.round >= this.s.totalRounds) { this.s.phase = 'FINISHED'; this.s.awards = this.computeAwards(); this.disarm(); }
        else { this.s.phase = 'LEADERBOARD'; this.arm(DURATION.LEADERBOARD); }
      }
      else if (phase === 'LEADERBOARD') return this.nextRound();
      else return;
      this.changed();
    }
    computeAwards() {
      return [['fooled', '🦊', 'الأمكر', 'خدع'], ['truths', '🎯', 'صائد الحقيقة', 'أصاب'], ['victim', '🙈', 'أكثر ضحية', 'انخدع']]
        .map(([k, icon, title, verb]) => {
          const max = Math.max(0, ...this.s.players.map(p => p[k]));
          return { icon, title, verb, count: max, names: max ? this.s.players.filter(p => p[k] === max).map(p => p.name) : [] };
        });
    }

    /* ---------- ما يُرسل للشاشات (لا إجابة ولا مؤلفين قبل REVEAL) ---------- */
    pub(p) { return { seat: p.seat, name: p.name, avatar: p.avatar, online: p.online, score: p.score }; }
    ranking() {
      const sorted = [...this.s.players].sort((a, b) => b.score - a.score || a.seat - b.seat);
      return sorted.map(p => ({ ...this.pub(p), rank: 1 + sorted.filter(o => o.score > p.score).length, gain: p.round ? p.round.points : 0 }));
    }
    base() {
      const s = this.s;
      return {
        code: s.code, phase: s.phase, round: s.round, totalRounds: s.totalRounds,
        remaining: s.deadline ? Math.max(0, s.deadline - Date.now()) : null,
        question: s.current && s.phase !== 'LOBBY' ? { prompt: s.current.prompt, category: s.current.category, topic: s.current.topic } : null,
      };
    }
    hostView() {
      const s = this.s, v = this.base();
      v.role = 'host';
      v.players = s.players.map(p => ({
        ...this.pub(p),
        done: s.phase === 'WRITING' ? !!p.lie : s.phase === 'VOTING' ? !!s.votes[p.token] : false,
      }));
      v.voted = Object.keys(s.votes).length;
      v.usedIds = s.used;
      if (s.phase === 'SHUFFLE') v.cardCount = s.cards.length;
      if (s.phase === 'VOTING') v.cards = s.cards.map(c => ({ id: c.id, text: c.text }));
      if (s.phase === 'REVEAL') {
        const who = tok => { const p = this.player(tok); return { name: p.name, avatar: p.avatar }; };
        v.cards = s.cards.map((c, i) => ({
          num: i + 1, text: c.text, truth: c.truth, authors: c.authors.map(who),
          voters: s.players.filter(p => s.votes[p.token] === c.id).map(p => who(p.token)),
        }));
      }
      if (s.phase === 'LEADERBOARD' || s.phase === 'FINISHED') v.ranking = this.ranking();
      if (s.phase === 'FINISHED') v.awards = s.awards;
      return v;
    }
    playerView(tok) {
      const p = this.player(tok);
      if (!p) return { role: 'player', gone: true };
      const s = this.s, v = this.base();
      v.role = 'player';
      v.me = { ...this.pub(p), rank: this.ranking().find(r => r.seat === p.seat).rank };
      if (s.phase === 'WRITING') v.submitted = p.lie;
      if (s.phase === 'VOTING') {
        v.cards = s.cards.map(c => ({ id: c.id, text: c.text, mine: c.authors.includes(tok) }));
        v.vote = s.votes[tok] || null;
      }
      if (s.phase === 'REVEAL') {
        v.result = p.round || { voted: false, gotTruth: false, fooled: 0, points: 0 };
        v.answer = s.cards.find(c => c.truth).text;
        // لا نحرق المفاجأة: الجوال يعرض النتيجة بعد ما تنكشف البطاقات على الشاشة
        v.wait = Math.max(0, Math.min(25000, s.cards.length * 1100) - (this.revealMs() - v.remaining));
      }
      if (s.phase === 'FINISHED') v.awards = s.awards.filter(a => a.names.includes(p.name)).map(a => a.icon + ' ' + a.title);
      return v;
    }
  }

  /* موزّع الرسائل بين شاشة العرض وجوالات اللاعبين */
  class Hub {
    constructor({ questions, send, onSave, fixedCode }) {
      this.fixedCode = fixedCode;
      this.questions = questions; this.send = send; this.onSave = onSave || (() => {});
      this.rooms = new Map(); this.conns = new Map();
    }
    addRoom(room) { this.rooms.set(room.s.code, room); return room; }
    publish(room) {
      room.touched = Date.now();
      for (const [cid, c] of this.conns)
        if (c.code === room.s.code) this.send(cid, c.token ? room.playerView(c.token) : room.hostView());
      this.onSave(room);
    }
    bind(cid, code, tok) {
      for (const [other, c] of this.conns)           // اتصال واحد لكل لاعب
        if (tok && c.token === tok && other !== cid) this.conns.delete(other);
      this.conns.set(cid, { code, token: tok });
    }
    handle(cid, type, d) {
      d = d || {};
      if (type === 'host:create') {
        if (this.rooms.size >= 500) return fail('السيرفر ممتلئ');
        let code = this.fixedCode;
        if (!code) do { code = String(1000 + rnd(9000)); } while (this.rooms.has(code));
        const room = this.addRoom(new Room(code, this.questions, r => this.publish(r)));
        this.bind(cid, code, null);
        this.publish(room);
        return { ok: true, code, hostToken: room.s.hostToken };
      }
      const room = this.rooms.get(String(d.code));
      if (!room) return fail('ما لقينا غرفة بهذا الكود');
      if (type.startsWith('host:')) {
        if (d.hostToken !== room.s.hostToken) return fail('غير مصرح');
        this.bind(cid, room.s.code, null);
        if (type === 'host:resume') { this.send(cid, room.hostView()); return { ok: true }; }
        if (type === 'host:start') return room.start(d.rounds, d);
        if (type === 'host:resetUsed') return room.resetUsed();
        if (type === 'host:skip') return room.skip(d.phase);
        if (type === 'host:kick') return room.kick(d.seat);
        if (type === 'host:new') return room.newGame();
      }
      if (type === 'player:join') {
        const res = room.join(d.name, d.avatar);
        if (res.ok) { this.bind(cid, room.s.code, res.token); this.send(cid, room.playerView(res.token)); }
        return res;
      }
      if (!room.player(d.token)) return fail('انتهت جلستك');
      this.bind(cid, room.s.code, d.token);
      if (type === 'player:lie' || type === 'player:vote') room.setOnline(d.token, true);   // اللي يلعب متصل
      if (type === 'player:leave') {      // quit يحذف اللاعب من اللوبي؛ غير ذلك خروج مؤقت
        if (d.quit && room.s.phase === 'LOBBY') { room.s.players = room.s.players.filter(p => p.token !== d.token); room.changed(); }
        this.disconnect(cid);
        return { ok: true };
      }
      if (type === 'player:resume' || type === 'player:ping') {
        room.setOnline(d.token, true);
        if (type === 'player:resume') this.send(cid, room.playerView(d.token));
        return { ok: true };
      }
      if (type === 'player:lie') return room.submitLie(d.token, d.text);
      if (type === 'player:vote') return room.vote(d.token, d.cardId);
      return fail('أمر غير معروف');
    }
    disconnect(cid) {
      const c = this.conns.get(cid);
      this.conns.delete(cid);
      const room = c && this.rooms.get(c.code);
      if (!room || !c.token) return;
      room.setOnline(c.token, false);
      setTimeout(() => room.checkAllDone(), 5000);   // مهلة حتى لا يقطع تحديثُ الصفحة المرحلة
    }
  }

  const api = { Room, Hub, normalize, isTooClose, DURATION };
  if (typeof module !== 'undefined') module.exports = api; else root.MK = api;
})(typeof window !== 'undefined' ? window : globalThis);
