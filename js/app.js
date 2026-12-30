(function () {
  'use strict';
  function createApp(view, net) {
  const app = view.querySelector('.app');
  const $ = s => app.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  };

  /* ---------- الأفاتارات: 12 رجلاً (SVG) ---------- */
  // [غطاء الرأس، لون البشرة، اللحية، لون الثوب، نظارة]
  const LOOKS = [
    ['shemagh', 0, 'full', '#f4f1ea'], ['ghutra', 1, 'goatee', '#f4f1ea'], ['shemagh', 2, 'stubble', '#6b7280'], ['hair', 0, 'short', '#1f4e79'],
    ['ghutra', 0, 'full', '#d8c7a3', 1], ['cap', 2, 'full', '#f4f1ea'], ['hair', 1, 'stubble', '#7f1d1d', 1], ['shemagh', 1, 'mustache', '#334155'],
    ['ghutra', 2, 'short', '#f4f1ea'], ['bald', 0, 'full', '#14532d', 1], ['hair', 3, 'goatee', '#374151'], ['shemagh', 0, 'grey', '#f4f1ea', 1],
  ];
  const SKINS = [['#f2c49b', '#cf9468'], ['#e0a878', '#b77a4d'], ['#c68a5c', '#96603a'], ['#9c6a44', '#714528']];
  let uid = 0;
  function avatar(i, wink, extra) {
    const [head, tone, beard, robe, glasses] = LOOKS[i % LOOKS.length];
    const [skin, shade] = SKINS[tone], id = 'a' + (++uid);
    const hair = beard === 'grey' ? '#8d8a86' : '#23160f';
    const cloth = head === 'shemagh' || head === 'ghutra';
    const fill = head === 'shemagh' ? `url(#${id}p)` : `url(#${id}w)`;
    const path = (d, f, extra) => `<path d="${d}" fill="${f}" ${extra || ''}/>`;
    const line = (d, c, w, extra) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${extra || ''}/>`;
    let o = `<svg class="av" viewBox="0 0 200 200" aria-hidden="true"><defs>
      <radialGradient id="${id}s" cx=".45" cy=".38" r=".7"><stop offset=".45" stop-color="${skin}"/><stop offset="1" stop-color="${shade}"/></radialGradient>
      <linearGradient id="${id}w" x1="0" x2="1"><stop offset="0" stop-color="#d9d5cc"/><stop offset=".3" stop-color="#fff"/><stop offset=".75" stop-color="#fbfaf6"/><stop offset="1" stop-color="#cfcabf"/></linearGradient>
      <pattern id="${id}p" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#f6ebe6"/><path d="M0 2h10M2 0v10" stroke="#b4232a" stroke-width="2.4"/><rect x="5" y="5" width="3" height="3" fill="#b4232a"/></pattern>
      <clipPath id="${id}c"><circle cx="100" cy="100" r="99"/></clipPath></defs>
      <g clip-path="url(#${id}c)"><circle cx="100" cy="100" r="99" fill="#ffd97a"/>`;
    if (cloth) o += path('M40 190C36 120 40 22 100 22s64 98 60 168z', fill) + path('M40 190C36 120 40 22 100 22s64 98 60 168z', '#000', 'opacity=".12"');
    o += path('M22 200c4-38 34-46 56-50h44c22 4 52 12 56 50z', robe) + path('M80 126h40v30q-20 18-40 0z', shade)
      + line('M80 150l20 20 20-20', '#00000040', 3) + line('M100 170v30', '#00000033', 2) + '<circle cx="100" cy="180" r="2" fill="#0005"/>';
    // الأذنان والوجه
    o += `<ellipse cx="60" cy="96" rx="8" ry="12" fill="${shade}"/><ellipse cx="140" cy="96" rx="8" ry="12" fill="${shade}"/>`
      + path('M62 82C62 52 78 42 100 42s38 10 38 40c0 16-2 32-10 44-8 11-18 19-28 19s-20-8-28-19c-8-12-10-28-10-44z', `url(#${id}s)`);
    // اللحية والشارب
    const full = 'M62 98c3 14 8 20 14 21 6-8 14-10 24-10s18 2 24 10c6-1 11-7 14-21 3 34-12 62-38 62S59 132 62 98z';
    if (beard === 'full' || beard === 'grey') o += path(full, hair);
    if (beard === 'short') o += path(full, hair, 'opacity=".85" transform="translate(100 112) scale(.98 .82) translate(-100 -112)"');
    if (beard === 'stubble') o += path(full, hair, 'opacity=".28" transform="translate(100 112) scale(.98 .82) translate(-100 -112)"');
    if (beard === 'goatee') o += path('M84 130q16 6 32 0-2 22-16 22t-16-22z', hair) + line('M80 118q-2 12 6 16M120 118q2 12-6 16', hair, 4);
    o += path('M88 122q12 8 24 0-12 14-24 0z', '#a4504a') + line('M87 121q13 3 26-1', '#6d2a24', 2.2);
    if (beard !== 'stubble') o += path('M100 111c-8-4-17 0-22 9 9-2 15-1 22-3 7 2 13 1 22 3-5-9-14-13-22-9z', hair);
    // العينان والحاجبان والأنف
    const eye = x => `<path d="M${x - 10} 90q10-9 20 0-10 7-20 0z" fill="#fff"/><circle cx="${x}" cy="89.5" r="4" fill="#4a2b17"/><circle cx="${x}" cy="89.5" r="2" fill="#120a05"/><circle cx="${x + 1.5}" cy="88" r="1.1" fill="#fff"/>` + line(`M${x - 11} 90q11-11 22 0`, '#2b1a10', 2.4);
    o += eye(82) + (wink ? line('M108 90q10 6 20 0', '#2b1a10', 3) : eye(118));
    o += path('M68 80q13-9 29-2l-1 5q-14-5-28-3z', hair) + path(wink ? 'M132 72q-13-9-29-1l1 5q14-5 28-4z' : 'M132 80q-13-9-29-2l1 5q14-5 28-3z', hair);
    o += line('M97 90q0 10-5 16 2 4 8 4t8-4', shade, 2.6) + line('M103 90v13', '#fff5', 2.4);
    if (glasses) o += '<g fill="#bfe3ff33" stroke="#222" stroke-width="2.6"><rect x="67" y="80" width="29" height="20" rx="8"/><rect x="104" y="80" width="29" height="20" rx="8"/></g>' + line('M96 87q4-3 8 0M67 87l-8-3M133 87l8-3', '#222', 2.6);
    // غطاء الرأس أو الشعر
    if (cloth) {
      o += path('M56 98C48 46 66 24 100 24s52 22 44 74c-2-24-7-34-10-37-20-9-48-9-68 0-3 3-8 13-10 37z', fill)
        + path('M57 92C50 118 38 146 34 186l30 8c-6-36-2-62 2-104z', fill) + path('M143 92c7 26 19 54 23 94l-30 8c6-36 2-62-2-104z', fill)
        + line('M55 108q-6 40-4 78M145 108q6 40 4 78M76 34q-10 12-12 26M124 34q10 12 12 26', '#00000026', 2.5)
        + line('M63 49q37-17 74 0', '#14110f', 7) + line('M61 59q39-17 78 0', '#14110f', 7);
    } else if (head === 'cap') {
      o += path('M61 72C60 40 78 30 100 30s40 10 39 42c-24-10-54-10-78 0z', `url(#${id}w)`, 'stroke="#b9b2a4"') + line('M66 60q34-12 68 0M72 46q28-10 56 0', '#00000030', 2, 'stroke-dasharray="3 4"');
    } else if (head === 'hair') {
      o += path('M60 90C50 40 76 28 104 32c30 0 42 22 36 58-4-16-6-24-12-28-18 6-40 2-52-6-8 8-12 18-16 34z', hair) + line('M80 46q20-12 44-2', '#ffffff2e', 3);
    } else o += line('M80 54q18-9 34-2', '#ffffff66', 5);
    return o + (extra || '') + '</g><circle cx="100" cy="100" r="97" fill="none" stroke="#e3a21a" stroke-width="5"/></svg>';
  }
  /* ---------- نماذج الشعار: غيّر LOGO (من 1 إلى 6) لاختيار النموذج ---------- */
  const LOGO = 5;
  const badge = (inner, bg) => `<svg class="av" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="97" fill="${bg || '#ffd97a'}" stroke="#e3a21a" stroke-width="5"/>${inner}</svg>`;
  const mark = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#dc2626" stroke="#fff" stroke-width="5"/><text x="${x}" y="${y + r * .42}" text-anchor="middle" font-size="${r * 1.25}" font-weight="900" fill="#fff" font-family="Cairo,sans-serif">؟</text>`;
  const LOGOS = [
    // 1: الغمزة
    () => avatar(0, true, mark(148, 52, 27)),
    // 2: أنف الكذاب الطويل
    () => avatar(1, false, '<path d="M96 88C112 96 150 100 183 104c9 2 9 13 0 14-30 2-62 0-84-4-7-2-9-8-2-9z" fill="#e0a878" stroke="#96603a" stroke-width="2.5"/><ellipse cx="180" cy="111" rx="6" ry="5" fill="#d9775a" opacity=".6"/>'),
    // 3: القناع (وجه صادق يخفي وجهاً ماكراً)
    () => badge(`<g transform="rotate(14 128 106)"><path d="M88 50q44-18 84 0 4 76-42 104-46-28-42-104z" fill="#dc2626" stroke="#291c0e" stroke-width="4"/><path d="M104 80l24 10M156 80l-24 10" stroke="#291c0e" stroke-width="7" stroke-linecap="round"/><path d="M106 116q24 24 48-4" fill="none" stroke="#291c0e" stroke-width="6" stroke-linecap="round"/></g>
      <g transform="rotate(-12 80 110)"><path d="M36 56q42-18 84 0 4 78-42 106-46-28-42-106z" fill="#fffbeb" stroke="#291c0e" stroke-width="4"/><path d="M52 88q10-12 22 0M84 88q10-12 22 0M56 116q22 26 46 0" fill="none" stroke="#291c0e" stroke-width="6" stroke-linecap="round"/></g>`),
    // 4: العدسة المكبرة
    () => avatar(7, false, '<circle cx="122" cy="90" r="34" fill="#cdeeff" fill-opacity=".35" stroke="#291c0e" stroke-width="8"/><ellipse cx="122" cy="90" rx="21" ry="13" fill="#fff"/><circle cx="124" cy="90" r="10" fill="#4a2b17"/><circle cx="124" cy="90" r="5" fill="#120a05"/><circle cx="128" cy="86" r="3" fill="#fff"/><path d="M146 115l30 34" stroke="#291c0e" stroke-width="15" stroke-linecap="round"/>'),
    // 5: المشتبه بهم (مين فيهم؟)
    () => `<svg class="av" viewBox="8 10 184 178" aria-hidden="true">` + [[1, 14, 78], [8, 108, 78], [0, 56, 92]].map(([a, x, y]) => avatar(a, a === 0).replace('<svg class="av"', `<svg x="${x}" y="${y}" width="${a === 0 ? 90 : 78}" height="${a === 0 ? 90 : 78}"`)).join('') + mark(100, 50, 34) + '</svg>',
    // 6: صدق أو كذب
    () => badge('<path d="M28 44h92a14 14 0 0 1 14 14v40a14 14 0 0 1-14 14H70l-26 22 4-22H28a14 14 0 0 1-14-14V58a14 14 0 0 1 14-14z" fill="#22c55e" stroke="#fff" stroke-width="5"/><path d="M50 78l17 17 33-33" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M80 90h92a14 14 0 0 1 14 14v36a14 14 0 0 1-14 14h-18l4 24-30-24H80a14 14 0 0 1-14-14v-36a14 14 0 0 1 14-14z" fill="#dc2626" stroke="#fff" stroke-width="5"/><path d="M109 106l34 34M143 106l-34 34" stroke="#fff" stroke-width="11" stroke-linecap="round"/>'),
  ];
  window.MKLogos = LOGOS;
  const logo = () => `<div class="emblem">${LOGOS[LOGO - 1]()}</div>`;
  /* ---------- مؤشر المراحل ---------- */
  const STEPS = { LOBBY: 0, WRITING: 1, SHUFFLE: 2, VOTING: 3, REVEAL: 4, LEADERBOARD: 5, FINISHED: 5 };
  const HISTORY = 'usedQuestionIds';
  const history_ = {
    get() { try { return JSON.parse(localStorage.getItem(HISTORY)) || []; } catch (e) { return undefined; } },
    set(ids) { try { localStorage.setItem(HISTORY, JSON.stringify(ids)); } catch (e) {} },
  };
  const who = p => `<span class="who">${avatar(p.avatar)}<b>${esc(p.name)}</b></span>`;

  /* ---------- أدوات مشتركة ---------- */
  let deadline = null, screen = '', away = false;
  const backBtn = document.createElement('button');
  backBtn.type = 'button'; backBtn.className = 'back'; backBtn.textContent = '→ رجوع'; backBtn.hidden = true;
  view.appendChild(backBtn);
  backBtn.onclick = () => goBack();
  function ask(message, yes) {   // نافذة تأكيد خاصة: confirm ممنوعة في بعض المعاينات
    const box = document.createElement('div');
    box.className = 'modal';
    box.innerHTML = `<div class="card center" role="dialog" aria-modal="true"><h3>${message}</h3><button class="btn" data-yes>نعم، رجوع</button><button class="link" data-no>لا، خلني أكمل</button></div>`;
    view.appendChild(box);
    box.querySelector('[data-no]').onclick = () => box.remove();
    box.querySelector('[data-yes]').onclick = () => { box.remove(); yes(); };
    box.querySelector('[data-no]').focus();
  }
  function goHome() {
    net.onState = () => {};
    clearTimeout(revealTimer);
    deadline = null;
    view.classList.remove('host');
    try { history.replaceState(null, '', '/'); } catch (e) {}
    showHome();
  }
  function goBack() {
    const at = screen;
    if (at === 'p:help' || at === 'p:menu') return showHome();
    if (at === 'p:join') return showMenu();
    if (at === 'boot' || at.startsWith('h:')) {
      if (at === 'boot' || at.startsWith('h:LOBBY')) return location.assign('/');
      return ask('تنهي اللعبة وترجع لغرفة الانتظار؟ النقاط بتتصفّر', () => hostCmd('host:new'));
    }
    const lobby = at.startsWith('p:LOBBY');
    ask(lobby ? 'تطلع من اللعبة؟' : 'تطلع من اللعبة؟ تقدر ترجع بنفس نقاطك من «دخول لاعب»', async () => {
      away = true;
      if (session) await net.request('player:leave', { ...session, quit: lobby });
      if (lobby) { store.del(seatKey); session = null; }
      goHome();
    });
  }
  function drawDots(phase) {
    const dots = view.querySelector('.dots'), at = STEPS[phase];
    dots.innerHTML = at === undefined ? '' : Array.from({ length: 6 }, (_, i) => `<i class="${i === at ? 'on' : ''}"></i>`).join('');
  }
  setInterval(() => {
    const el = $('.timer');
    if (!el || deadline === null) return;
    const s = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    el.textContent = s;
    el.classList.toggle('hurry', s <= 5);
  }, 200);
  /* يعيد بناء الشاشة فقط عند تغيّر مفتاحها، حتى لا تتكرر الحركات ولا يضيع النص المكتوب */
  function paint(key, html) {
    if (screen === key) return false;
    screen = key;
    view.classList.remove('helping');
    backBtn.hidden = key === 'p:home';
    view.classList.toggle('has-back', key !== 'p:home');
    view.querySelectorAll('.modal').forEach(m => m.remove());
    if (/^p:(home|help|menu|join)/.test(key)) drawDots();
    app.innerHTML = `<section class="screen">${html}</section>`;
    scrollTo(0, 0);
    return true;
  }
  function toast(msg) {
    if (!msg) return;
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'alert');
    view.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  /* ================= المضيف ================= */
  let host = null, rounds = 10, writeSec = 45, voteSec = 20;
  const hostCmd = async (type, extra) => {
    const r = await net.request(type, { ...host, ...extra });
    if (!r.ok) toast(r.error);
  };
  const joinUrl = () => window.location.origin + '/play';   // ثابت لا يتغيّر

  async function startHost() {
    view.classList.remove('player'); view.classList.add('host');
    net.becomeHost();
    keepAwake();
    net.onState = renderHost;
    net.onTakeover = () => {
      screen = ''; deadline = null; drawDots();
      paint('boot', '<div class="card center"><h2>انفتحت شاشة العرض في جهاز ثاني</h2><p>شاشة وحدة بس تدير اللعبة.</p><button class="btn" id="retry">رجّعها هنا</button></div>');
      $('#retry').onclick = () => location.reload();
    };
    net.onReconnect = async () => {   // لو أعيد تشغيل السيرفر نفتح غرفة جديدة
      const r = await net.request('host:resume', host);
      if (!r.ok && !r.offline) location.reload();
    };
    net.onStatus = netLine;
    host = store.get('mk:host');
    let r = host && await net.request('host:resume', host);
    if (!r || !r.ok) {
      r = await net.request('host:create');
      if (r.ok) { host = { code: r.code, hostToken: r.hostToken }; store.set('mk:host', host); }
    }
    if (!r.ok) toast(r.error);
    setTimeout(() => { slow = true; netLine(); }, 6000);
  }
  /* تنبيه صغير لا يوقف الشاشة: بدون اتصال ما تقدر الجوالات تدخل */
  let slow = false;
  function netLine() {
    const el = $('#netline');
    if (el) el.textContent = !net.online && slow ? '⚠️ الجوالات ما تقدر تدخل الحين: ما فيه اتصال بـ Supabase. نحاول لحالنا…' : '';
  }
  /* نمنع شاشة العرض من النوم: لو نامت توقفت اللعبة */
  function keepAwake() {
    try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => {}); } catch (e) {}
  }

  function fit() {   // يصغّر المحتوى حتى يظهر كاملاً على التلفزيون بدون تمرير
    const el = $('.screen');
    if (!el || !view.offsetParent || !view.classList.contains('host')) return;
    el.style.zoom = 1;
    const room = innerHeight - 96, h = el.scrollHeight;
    if (h > room) el.style.zoom = Math.max(0.45, room / h);
  }

  const head = (v, title) => `<header><span class="pill">الجولة ${v.round} من ${v.totalRounds}</span><h1>${title}</h1><span class="pill">مين الكذاب؟</span></header>`;
  const question = v => `<div class="card question"><p>${esc(v.question.prompt)}</p></div>`;
  const board = list => `<ol class="board">${list.map((p, i) => `<li class="card r${p.rank}" style="--d:${i * 0.08}s"><em>#${p.rank}</em>${who(p)}${p.gain ? `<span class="plus">+${p.gain}</span>` : ''}<strong>${p.score}</strong></li>`).join('')}</ol>`;

  function renderHost(v) {
    deadline = v.remaining === null ? null : Date.now() + v.remaining;
    drawDots(v.phase);
    if (v.phase !== 'LOBBY' && v.usedIds) history_.set(v.usedIds);
    const key = 'h:' + v.phase + ':' + v.round;
    if (v.phase === 'LOBBY') {
      const url = joinUrl();
      if (paint(key, `<h1>امسح الباركود وادخل</h1><div class="lobby">
        <div class="card joinbox"><div id="qr" role="img" aria-label="باركود دخول اللعبة"></div>
          <div class="codeline">امسح الباركود بكاميرا الجوال</div><p id="joinhint" dir="ltr">${url.replace(/^https?:\/\//, '')}</p><p id="netline" class="err" role="status"></p></div>
        <div class="card"><h2>اللاعبون <span id="count"></span></h2><div id="players" class="chips"></div>
          <div class="rounds"><span>عدد الجولات</span>${[5, 8, 10, 12, 15].map(n => `<button data-r="${n}" class="${n === rounds ? 'on' : ''}">${n}</button>`).join('')}</div>
          <details class="settings"><summary>⚙️ إعدادات اللعبة</summary>
            <label>وقت الكتابة<select id="wsec">${[30, 45, 60].map(n => `<option value="${n}" ${n === writeSec ? 'selected' : ''}>${n} ثانية</option>`).join('')}</select></label>
            <label>وقت التصويت<select id="vsec">${[15, 20, 30].map(n => `<option value="${n}" ${n === voteSec ? 'selected' : ''}>${n} ثانية</option>`).join('')}</select></label>
            <button class="link" id="reset">🗑️ تصفير سجل الأسئلة السابقة</button></details>
          <button class="btn big" id="start">بدء اللعبة</button></div></div>`)) {
        const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
        $('#qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
        $('#qr').dataset.url = url;
        app.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
          rounds = +b.dataset.r;
          app.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', x === b));
        });
        $('#start').onclick = () => hostCmd('host:start', { rounds, writeSec, voteSec, usedIds: history_.get() });
        $('#wsec').onchange = e => { writeSec = +e.target.value; };
        $('#vsec').onchange = e => { voteSec = +e.target.value; };
        $('#reset').onclick = async () => { history_.set([]); await hostCmd('host:resetUsed'); toast('تم تصفير سجل الأسئلة'); };
        $('#players').onclick = e => { const b = e.target.closest('[data-kick]'); if (b) hostCmd('host:kick', { seat: +b.dataset.kick }); };
      }
      netLine();
      $('#count').textContent = `(${v.players.length}/20)`;
      $('#players').innerHTML = v.players.map(p => `<span class="chip ${p.online ? '' : 'off'}">${who(p)}<button data-kick="${p.seat}" aria-label="إزالة">✕</button></span>`).join('') || '<p>بانتظار أول لاعب…</p>';
      $('#start').disabled = v.players.length < 3;
      $('#start').textContent = v.players.length < 3 ? `باقي ${3 - v.players.length} لاعبين على الأقل` : 'بدء اللعبة';
    }
    else if (v.phase === 'WRITING') {
      paint(key, `${head(v, 'اكتبوا كذبة مقنعة')}${question(v)}<div class="timer"></div><div id="players" class="chips"></div>`);
      $('#players').innerHTML = v.players.map(p => `<span class="chip ${p.done ? 'done' : ''} ${p.online ? '' : 'off'}">${who(p)}<small>${p.done ? '✓ تم الإرسال' : p.online ? 'يكتب…' : 'غير متصل'}</small></span>`).join('');
    }
    else if (v.phase === 'SHUFFLE') {
      paint(key, `${head(v, 'الحقيقة تتخلط معاهم...')}${question(v)}<div class="shuffle">${Array.from({ length: v.cardCount }, (_, i) => `<div class="card opt" style="--d:${(i % 5) * 0.13}s;--x:${i % 2 ? 1 : -1}">؟</div>`).join('')}</div>`);
    }
    else if (v.phase === 'VOTING') {
      paint(key, `${head(v, 'صوّتوا للحقيقة')}${question(v)}<div class="grid">${v.cards.map((c, i) => `<div class="card opt pop" style="--d:${i * 0.07}s"><em>${i + 1}</em><span>${esc(c.text)}</span></div>`).join('')}</div>
        <div class="row"><div class="timer"></div><div class="card count">صوّت <b id="voted"></b></div></div>`);
      $('#voted').textContent = `${v.voted} من ${v.players.length}`;
    }
    else if (v.phase === 'REVEAL') {
      const order = [...v.cards].sort((a, b) => a.truth - b.truth || a.voters.length - b.voters.length);
      if (paint(key, `${head(v, 'خدعتهم؟ نقطة لك')}${question(v)}<div class="grid reveal ${order.length > 9 ? 'dense' : ''}">${order.map((c, i) => `
        <div class="rv ${c.truth ? 'truth' : 'lie'}" style="--d:${i * 1.1}s"><em>${c.num}</em><h3>${esc(c.text)}</h3>
          <div class="tag">${c.truth ? '✓ الحقيقة' : c.authors.length ? 'كذبة: ' + c.authors.map(a => esc(a.name) + (c.voters.length ? ` <span class="plus">+${c.voters.length}</span>` : '')).join(' و ') : 'كذبة اللعبة'}</div>
          <div class="victims"><small>${c.truth ? 'عرفوها:' : 'الضحايا:'}</small>${c.voters.map(p => `<span>${who(p)}${c.truth ? '<span class="plus">+1</span>' : ''}</span>`).join('') || '<span>ولا أحد</span>'}</div></div>`).join('')}</div>
        <p class="rule">نقطة للحقيقة + نقطة عن كل واحد انخدع بكذبتك</p><button class="btn" id="next">التالي ◀</button>`))
        $('#next').onclick = () => hostCmd('host:skip', { phase: 'REVEAL' });
    }
    else if (v.phase === 'LEADERBOARD') {
      if (paint(key, `${head(v, 'الترتيب')}${board(v.ranking)}<button class="btn" id="next">الجولة التالية ◀</button>`))
        $('#next').onclick = () => hostCmd('host:skip', { phase: 'LEADERBOARD' });
    }
    else if (v.phase === 'FINISHED') {
      const champs = v.ranking.filter(p => p.rank === 1);
      if (paint(key, `<h1>التتويج</h1><div class="trophy">🏆</div><h2 class="champ">${champs.map(p => esc(p.name)).join(' و ')}</h2>
        <div class="awards">${v.awards.map(a => `<div class="card pop"><i>${a.icon}</i><h3>${a.title}</h3><b>${a.names.map(esc).join(' و ') || '—'}</b><small>${a.count ? a.verb + ' ' + a.count + ' ' + (a.count > 2 && a.count < 11 ? 'مرات' : 'مرة') : ''}</small></div>`).join('')}</div>
        ${board(v.ranking.map(p => ({ ...p, gain: 0 })))}<button class="btn big" id="new">لعبة جديدة</button>`)) {
        $('#new').onclick = () => hostCmd('host:new');
        confetti();
      }
    }
    requestAnimationFrame(fit);
  }

  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = document.createElement('canvas'), x = c.getContext('2d');
    c.className = 'confetti'; c.width = innerWidth; c.height = innerHeight; view.appendChild(c);
    const colors = ['#dc2626', '#22c55e', '#2563eb', '#fff', '#a855f7', '#ea580c'];
    const bits = Array.from({ length: 220 }, (_, i) => ({ x: Math.random() * c.width, y: -Math.random() * c.height, v: 2 + Math.random() * 4, r: Math.random() * 6, c: colors[i % 6] }));
    const t0 = performance.now();
    (function step(t) {
      x.clearRect(0, 0, c.width, c.height);
      for (const b of bits) {
        b.y += b.v; b.r += 0.08; b.x += Math.sin(b.r);
        x.save(); x.translate(b.x, b.y); x.rotate(b.r); x.fillStyle = b.c; x.fillRect(-5, -3, 10, 6); x.restore();
      }
      if (t - t0 < 7000) requestAnimationFrame(step); else c.remove();
    })(t0);
  }

  /* ================= اللاعب ================= */
  let session = null, seatKey = 'mk:player', revealTimer = null, draft = { round: 0, text: '' };

  function startPlayer(params) {
    view.classList.add('player');
    const seat = params.get('seat');   // أكثر من لاعب على نفس الجهاز: ?seat=1
    if (seat) seatKey += ':' + seat;
    session = store.get(seatKey);
    net.onState = renderPlayer;
    net.onReconnect = resume;
    if (session && session.code !== window.MKRoom) session = null;
    if (session) {
      paint('p:offline', '<div class="card center"><h2>نرجّعك للعبة…</h2><button class="link" id="leave">دخول من جديد</button></div>');
      $('#leave').onclick = leave;
      resume();
    }
    else if (/\/play\/?$/.test(location.pathname) || seat) showJoin();   // رابط الباركود
    else showHome();
  }
  async function resume() {
    if (!session || away) return;
    const r = await net.request('player:resume', session);
    if (r.ok) return;
    if (r.offline) { paint('p:offline', '<div class="card"><h2>نحاول نرجّعك…</h2><p>' + esc(r.error) + '</p><button class="link" id="leave">دخول من جديد</button></div>'); const b = $('#leave'); if (b) b.onclick = leave; setTimeout(() => screen === 'p:offline' && resume(), 3000); }
    else { leave(); toast(r.error); }
  }
  /* ---------- الشاشة الرئيسية والشرح ---------- */
  function showHome() {
    view.classList.add('player'); screen = '';
    paint('p:home', `<div class="hero">${logo()}<h1 class="logo">مين الكذاب؟</h1><p class="slogan">اكذب بذكاء.. واكشف الحقيقة</p></div>
      <button class="btn big" id="go">▶ ابدأ اللعبة</button><button class="btn big alt" id="help">❓ شرح اللعبة</button>`);
    $('#go').onclick = showMenu;
    $('#help').onclick = showHelp;
  }
  function showHelp() {
    const steps = [['📱', 'ادخلوا اللعبة', 'افتحوا شاشة العرض، وكل لاعب يمسح الباركود بجواله. من 3 إلى 20 لاعباً.'],
      ['✍️', 'اكتب كذبة', 'يظهر سؤال ناقص، اكتب إجابة غلط لكنها مقنعة. عندك 45 ثانية.'],
      ['🔀', 'الخلط', 'تنخلط الكذبات مع الإجابة الحقيقية بدون أسماء.'],
      ['🗳️', 'صوّت', 'اختر اللي تظنه الحقيقة خلال 20 ثانية. ما تقدر تصوّت لكذبتك.'],
      ['🎭', 'الكشف', 'تنكشف الحقيقة، ومين كتب كل كذبة، ومين انخدع فيها.'],
      ['🏆', 'الفوز', 'بعد كل الجولات يتتوّج صاحب أعلى نقاط.']];
    screen = '';
    paint('p:help', `<h1>طريقة اللعب</h1><div class="steps">${steps.map(([icon, t, d], i) => `<div class="card step"><i>${icon}</i><div><h3><em>${i + 1}</em>${t}</h3><p>${d}</p></div></div>`).join('')}</div>
      <div class="points"><span><b>+1</b> إذا عرفت الحقيقة</span><span><b>+1</b> عن كل واحد انخدع بكذبتك</span></div><button class="btn big" id="back">فهمت، رجوع</button>`);
    view.classList.add('helping');
    fitHelp();
    $('#back').onclick = showHome;
  }
  function fitHelp() {   // الشرح كله في شاشة واحدة: نصغّره بقدر ما يلزم
    const el = $('.screen');
    if (!el || screen !== 'p:help') return;
    el.style.zoom = 1;
    const space = innerHeight - 68;
    if (el.scrollHeight > space) el.style.zoom = space / el.scrollHeight;
  }
  function showMenu() {
    screen = '';
    paint('p:menu', `<div class="hero">${logo()}<h1>كيف بتلعب؟</h1></div>
      <button class="btn big" id="mkroom">📺 شاشة العرض</button><button class="btn big" id="joinroom">📱 دخول لاعب</button>`);
    $('#mkroom').onclick = () => { location.href = '/host'; };
    $('#joinroom').onclick = () => {
      away = false;
      net.onState = renderPlayer;
      net.onReconnect = resume;
      if (session) resume(); else showJoin();
    };
  }

  function leave() { store.del(seatKey); session = null; screen = ''; showJoin(); }

  function showJoin() {
    let pick = Math.floor(Math.random() * 12);
    paint('p:join', `<h1 class="logo">مين الكذاب؟</h1><form class="card" id="join">
      <label>اسمك المستعار<input id="name" maxlength="14" autocomplete="off" placeholder="مثلاً: أبو الأفكار"></label>
      <div class="avatars">${LOOKS.map((_, i) => `<button type="button" data-a="${i}" class="${i === pick ? 'on' : ''}" aria-label="أفاتار ${i + 1}">${avatar(i)}</button>`).join('')}</div>
      <button class="btn big">ادخل اللعبة</button></form>`);
    app.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      pick = +b.dataset.a;
      app.querySelectorAll('[data-a]').forEach(x => x.classList.toggle('on', x === b));
    });
    $('#join').onsubmit = async e => {
      e.preventDefault();
      const c = window.MKRoom, name = $('#name').value;
      // الحالة تصل قبل الرد، لذلك renderPlayer يتجاهلها حتى نحفظ الجلسة
      const btn = $('#join .btn');
      if (btn.disabled) return;
      btn.disabled = true; btn.textContent = 'جاري الدخول…';
      const r = await net.request('player:join', { code: c, name, avatar: pick });
      btn.disabled = false; btn.textContent = 'ادخل اللعبة';
      if (!r.ok) return toast(r.error);
      session = { code: c, token: r.token, roomCode: c, playerToken: r.token };
      store.set(seatKey, session);
      resume();
    };
  }

  async function playerCmd(type, extra) {
    const r = await net.request(type, { ...session, ...extra });
    if (!r.ok) toast(r.error);
    return r;
  }

  function renderPlayer(v) {
    if (!session || away) return;
    if (v.gone) { leave(); return toast('أزالك المضيف من اللعبة'); }
    deadline = v.remaining === null ? null : Date.now() + v.remaining;
    drawDots(v.phase);
    clearTimeout(revealTimer);
    const me = v.me, bar = `<div class="me">${who(me)}<strong>${me.score} نقطة</strong></div>`;
    const key = 'p:' + v.phase + ':' + v.round;
    const q = () => `<div class="card question"><p>${esc(v.question.prompt)}</p></div>`;

    if (v.phase === 'LOBBY') {
      paint(key, `${bar}<div class="card center">${avatar(me.avatar)}<h2>${esc(me.name)}</h2><p>أنت اللاعب رقم <b>${me.seat}</b></p><p class="wait">بانتظار المضيف يبدأ…</p></div>`);
    }
    else if (v.phase === 'WRITING') {
      if (v.submitted) paint(key + ':sent', `${bar}<div class="card center"><div class="big-icon">🤫</div><h2>انقفلت كذبتك</h2><p class="quote">${esc(v.submitted)}</p><p class="wait">بانتظار الباقين…</p></div>`);
      else if (paint(key, `${bar}<div class="timer small"></div>${q()}<form class="card" id="lie"><input id="text" maxlength="50" autocomplete="off" placeholder="اكتب كذبة مقنعة" aria-label="كذبتك"><p class="err" id="err" role="alert"></p><button class="btn big">أرسل</button></form>`)) {
        const input = $('#text');
        if (draft.round === v.round) input.value = draft.text;
        input.oninput = () => { draft = { round: v.round, text: input.value }; $('#err').textContent = ''; };
        $('#lie').onsubmit = async e => {
          e.preventDefault();
          const btn = e.target.querySelector('button');
          btn.disabled = true;
          const r = await net.request('player:lie', { ...session, text: input.value });
          btn.disabled = false;
          if (!r.ok && $('#err')) $('#err').textContent = r.error;
        };
      }
    }
    else if (v.phase === 'SHUFFLE') paint(key, `${bar}<div class="card center"><div class="big-icon spin">🔀</div><h2>الحقيقة تتخلط معاهم...</h2></div>`);
    else if (v.phase === 'VOTING') {
      if (v.vote) paint(key + ':done', `${bar}<div class="card center"><div class="big-icon">✅</div><h2>وصل صوتك</h2><p class="quote">${esc(v.cards.find(c => c.id === v.vote).text)}</p><p class="wait">طالع الشاشة…</p></div>`);
      else if (paint(key, `${bar}<div class="timer small"></div>${q()}<h2 class="ask">وش الحقيقة؟</h2><div class="choices">${v.cards.map(c => `<button class="choice" data-c="${c.id}" ${c.mine ? 'disabled' : ''}><span>${esc(c.text)}</span>${c.mine ? '<small>كذبتك</small>' : ''}</button>`).join('')}</div>`))
        app.querySelectorAll('[data-c]').forEach(b => b.onclick = () => playerCmd('player:vote', { cardId: b.dataset.c }));
    }
    else if (v.phase === 'REVEAL') {
      const r = v.result;
      const show = () => paint(key + ':result', `${bar}${q()}<div class="card center ${r.gotTruth ? 'win' : 'lose'}"><div class="big-icon">${r.gotTruth ? '🎯' : r.voted ? '🙈' : '⏰'}</div>
        <h2>${r.gotTruth ? 'أصبت الحقيقة!' : r.voted ? 'انخدعت!' : 'ما صوّت هالمرة'}</h2><p>الحقيقة: <b>${esc(v.answer)}</b></p>
        <p>خدعت <b>${r.fooled}</b> ${r.fooled === 1 ? 'لاعب' : 'لاعبين'}</p><p class="plus huge">+${r.points}</p><p>مجموعك <b>${me.score}</b> · ترتيبك <b>#${me.rank}</b></p></div>`);
      if (screen === key + ':result' || !v.wait) { screen = ''; show(); }
      else { paint(key, `${q()}<div class="card center"><div class="big-icon">👀</div><h2>طالع الشاشة!</h2></div>`); revealTimer = setTimeout(show, v.wait); }
    }
    else if (v.phase === 'LEADERBOARD') paint(key, `${bar}<div class="card center"><h2>ترتيبك</h2><p class="huge">#${me.rank}</p><p>مجموعك <b>${me.score}</b></p><p class="wait">استعد للجولة الجاية…</p></div>`);
    else if (v.phase === 'FINISHED') paint(key, `${bar}<div class="card center"><div class="big-icon">${me.rank === 1 ? '🏆' : '🎉'}</div><h2>${me.rank === 1 ? 'أنت البطل!' : 'انتهت اللعبة'}</h2><p class="huge">#${me.rank}</p><p>مجموعك <b>${me.score}</b></p>${v.awards.map(a => `<p class="quote">${a}</p>`).join('')}<p class="wait">المضيف يقدر يبدأ لعبة جديدة</p></div>`);
  }

  addEventListener('resize', () => { fit(); fitHelp(); });
  // الجوال يرجع من الخلفية: نطلب آخر شاشة
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (view.classList.contains('host')) keepAwake(); else if (session && !away && screen.startsWith('p:') && !/^p:(home|help|menu|join)/.test(screen)) resume();
  });
  return { startHost, startPlayer, showHome, fit, warn: toast };
  }

  /* ---------- التوجيه: / الرئيسية، /play للاعبين، /host لشاشة العرض ---------- */
  const root = document.getElementById('root');
  const cfg = window.MK_CONFIG;
  const problem = message => { root.querySelector('.app').innerHTML = `<p style="text-align:center;padding:40px 16px;font-weight:800">${message}</p>`; };
  if (!cfg || !window.supabase) return problem('تعذّر تحميل اللعبة. حدّث الصفحة.');
  const net = new window.MKTransport(cfg.supabaseUrl, cfg.supabaseKey, window.MKPicker.normalizeQuestions(window.MK_QUESTIONS));
  const main = createApp(root, net);
  if (/\/host\/?$/.test(location.pathname)) main.startHost();
  else main.startPlayer(new URLSearchParams(location.search));
})();
