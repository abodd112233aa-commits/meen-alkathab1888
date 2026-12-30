/* طبقة الاتصال عبر Supabase Realtime (Broadcast + Presence). بدون جداول وبدون SQL.
   شاشة العرض هي التي تدير اللعبة (MK.Hub)، والجوالات ترسل أوامرها لها وتستقبل ما يخصها فقط.
   القنوات:  mk-room          حضور الأجهزة + «شاشة العرض جاهزة»
             mk-room-up       أوامر اللاعبين (يشترك فيها المضيف فقط)
             mk-room-c-CID    ردود وشاشة جهاز واحد */
(function () {
  'use strict';
  const TIMEOUT = 8000;
  const ROOM = '1000';                       // غرفة واحدة دائمة
  const NAME = 'mk-room';
  const HOST_KEY = 'mk:room';
  const randomId = () => Array.from(crypto.getRandomValues(new Uint32Array(3)), n => n.toString(36)).join('');

  class SupabaseTransport {
    constructor(url, key, questions) {
      this.client = window.supabase.createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
      this.questions = questions;
      this.onState = () => {}; this.onReconnect = () => {}; this.onTakeover = () => {};
      this.onStatus = () => {};               // المضيف: هل الاتصال جاهز؟
      this.online = false; this.stopped = false;
      this.cid = randomId();
      this.hub = null;
      this.pending = new Map(); this.n = 0;
      this.peers = new Map();                // المضيف: قناة كل جهاز
      this.last = new Map();                 // المضيف: آخر شاشة أُرسلت لكل جهاز
      this.joined = null; this.hosting = null;
      this.backlog = [];                     // أوامر وصلت قبل ما تجهز الغرفة
    }

    /* يشترك في قناة ويرجّع وعداً يكتمل عند أول اتصال */
    subscribe(channel, onSubscribed) {
      let count = 0;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('TIMED_OUT')), TIMEOUT);
        channel.subscribe(status => {
          if (status === 'SUBSCRIBED') { clearTimeout(timer); onSubscribed && onSubscribed(count++); resolve(channel); }
          else if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') && !count) { clearTimeout(timer); reject(new Error(status)); }
        });
      });
    }
    broadcast(channel, event, payload) { return channel.send({ type: 'broadcast', event, payload }); }

    /* ---------- جهاز اللاعب ---------- */
    connect() {
      if (this.joined) return this.joined;
      const inbox = this.client.channel(`${NAME}-c-${this.cid}`)
        .on('broadcast', { event: 'res' }, ({ payload }) => {
          const done = this.pending.get(payload.rid);
          if (done) { this.pending.delete(payload.rid); done(payload.res); }
        })
        .on('broadcast', { event: 'state' }, ({ payload }) => this.onState(payload));
      this.up = this.client.channel(`${NAME}-up`);
      const lobby = this.client.channel(NAME, { config: { presence: { key: this.cid } } })
        .on('broadcast', { event: 'host-up' }, () => this.onReconnect());
      this.joined = Promise.all([
        this.subscribe(inbox, n => { if (n) this.onReconnect(); }),
        this.subscribe(lobby, () => lobby.track({ at: Date.now() })),
      ]);
      this.joined.catch(() => {
        this.joined = null;
        for (const ch of [inbox, lobby, this.up]) this.client.removeChannel(ch);
      });
      return this.joined;
    }

    async request(type, data) {
      if (type.startsWith('host:')) return this.hostRequest(type, data);
      const closed = { ok: false, offline: true, error: 'شاشة العرض مو مفتوحة. افتحوها على التلفزيون وحاول مرة ثانية' };
      try { await this.connect(); }
      catch (e) { console.warn(e); return { ok: false, offline: true, error: 'ما قدرنا نوصل. تأكد من الإنترنت وحاول مرة ثانية' }; }
      const rid = this.cid + '-' + (++this.n);
      const answer = new Promise(resolve => {
        this.pending.set(rid, resolve);
        setTimeout(() => { if (this.pending.delete(rid)) resolve(closed); }, TIMEOUT);
      });
      this.up.httpSend('req', { cid: this.cid, rid, type, data }).catch(e => {
        console.warn(e);
        const done = this.pending.get(rid);
        if (done) { this.pending.delete(rid); done(closed); }
      });
      return answer;
    }

    /* ---------- شاشة العرض ---------- */
    becomeHost() {
      if (this.hub) return;
      this.hub = new window.MK.Hub({
        questions: this.questions,
        fixedCode: ROOM,
        send: (cid, view) => this.deliver(cid, view),
        // sessionStorage خاص بتبويب المضيف: يسترجع اللعبة بعد تحديث الصفحة
        onSave: room => { try { sessionStorage.setItem(HOST_KEY, JSON.stringify(room.s)); } catch (e) {} },
      });
      try {
        const snap = JSON.parse(sessionStorage.getItem(HOST_KEY));
        if (snap) this.hub.addRoom(window.MK.Room.restore(snap, this.questions, r => this.hub.publish(r)));
      } catch (e) {}
    }
    async hostRequest(type, data) {
      try {
        // اللعبة والباركود يفتحون فوراً، والاتصال يصير في الخلفية
        if (type === 'host:create' || type === 'host:resume') this.openRoom();
        const result = this.hub.handle(this.cid, type, data);
        if (this.hub.rooms.size) this.backlog.splice(0).forEach(m => this.receive(m));
        return result;
      } catch (e) {
        console.warn(e);
        return { ok: false, offline: true, error: 'ما وصلنا للاتصال' };
      }
    }
    openRoom() {
      if (this.hosting || this.stopped) return;
      this.hosting = this.listen().then(() => this.setOnline(true)).catch(async e => {
        console.warn(e);
        this.setOnline(false);
        try { await this.client.removeAllChannels(); } catch (x) {}
        this.peers.clear(); this.last.clear();
        setTimeout(() => { this.hosting = null; this.openRoom(); }, 3000);   // نعيد المحاولة لحالنا
      });
    }
    setOnline(online) { this.online = online; this.onStatus(online); }
    async listen() {
      const lobby = this.client.channel(NAME, { config: { presence: { key: this.cid } } });
      const up = this.client.channel(`${NAME}-up`).on('broadcast', { event: 'req' }, ({ payload }) => this.receive(payload));
      let over = false, rejoined = false;
      const takeover = () => {
        if (over) return;
        over = true; this.stopped = true;
        this.client.removeChannel(up); this.client.removeChannel(lobby);
        for (const room of this.hub.rooms.values()) room.destroy();
        this.hub.rooms.clear();
        this.onTakeover();
      };
      lobby
        // شاشة انفتحت في جهاز ثاني: آخر وحدة هي اللي تدير
        .on('broadcast', { event: 'host-up' }, ({ payload }) => { if (payload && payload.claim && payload.id !== this.cid) takeover(); })
        .on('presence', { event: 'sync' }, () => {
          if (!rejoined) return;             // بعد انقطاع: إذا فيه شاشة ثانية نتركها لها
          rejoined = false;
          const others = Object.entries(lobby.presenceState()).some(([key, list]) => key !== this.cid && list.some(p => p.host));
          if (others) return takeover();
          this.broadcast(lobby, 'host-up', { id: this.cid });
        })
        .on('presence', { event: 'leave' }, ({ key, currentPresences }) => {
          if (over || currentPresences.length) return;     // ما زال متصلاً
          this.hub.disconnect(key);
          this.drop(key);
        });
      const onLobby = count => { rejoined = count > 0; lobby.track({ host: true }); };
      await Promise.all([this.subscribe(up), this.subscribe(lobby, onLobby)]);
      this.broadcast(lobby, 'host-up', { id: this.cid, claim: true });
    }
    receive(m) {
      // من الشبكة نقبل أوامر اللاعبين فقط
      if (!m || !/^player:/.test(m.type) || !m.data || String(m.data.code) !== ROOM || !/^[a-z0-9]{6,40}$/.test(m.cid)) return;
      if (!this.hub.rooms.size) return this.backlog.push(m);
      if (m.type === 'player:join' || m.type === 'player:resume') this.last.delete(m.cid);
      const res = this.hub.handle(m.cid, m.type, m.data);
      this.toPeer(m.cid, 'res', { rid: m.rid, res });
    }
    deliver(cid, view) {
      if (cid === this.cid) return queueMicrotask(() => this.onState(view));
      // لا نرسل شاشة لم تتغير (يوفّر رسائل Supabase). العدّاد لا يُحسب تغييراً
      const key = JSON.stringify({ ...view, remaining: 0, wait: 0 });
      if (this.last.get(cid) === key) return;
      this.last.set(cid, key);
      this.toPeer(cid, 'state', view);
    }
    toPeer(cid, event, payload) {
      let peer = this.peers.get(cid);
      if (!peer) {
        const channel = this.client.channel(`${NAME}-c-${cid}`);
        peer = { channel, queue: this.subscribe(channel) };
        this.peers.set(cid, peer);
      }
      // طابور لكل جهاز حتى تصل الرسائل بالترتيب
      peer.queue = peer.queue.then(async ch => { await this.broadcast(ch, event, payload); return ch; })
        .catch(e => { console.warn(e); this.drop(cid); return peer.channel; });
    }
    drop(cid) {
      const peer = this.peers.get(cid);
      this.peers.delete(cid); this.last.delete(cid);
      if (peer) this.client.removeChannel(peer.channel);
    }
  }

  window.MKTransport = SupabaseTransport;
  window.MKRoom = ROOM;
})();
