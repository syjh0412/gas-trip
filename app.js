(function () {
  'use strict';
  var T = window.TRIP, CFG = window.TRIP_CONFIG || {};
  var KEY = 'gastrip.v1';
  var app = document.getElementById('app');
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var DEST = {}; T.dests.forEach(function (d) { DEST[d.id] = d; });

  /* ---------- 상태 ---------- */
  var S = { profile: null, miles: 0, mi: {}, combo: 0, flags: {}, wear: {}, look: {}, badges: {}, pos: {}, seen: {}, done: {}, stamps: {}, ans: {}, data: {}, lines: {}, lab: {}, chain: {}, booths: [], exam: null, gen: {}, deb: {}, refl: {}, bigtxt: '' };
  try { var raw = localStorage.getItem(KEY); if (raw) { var o = JSON.parse(raw); for (var k in o) S[k] = o[k]; } } catch (e) { }
  function wipeProgress() { for (var gk in S) if (gk !== 'profile') S[gk] = Array.isArray(S[gk]) ? [] : (S[gk] && typeof S[gk] === 'object') ? {} : (typeof S[gk] === 'number' ? 0 : typeof S[gk] === 'string' ? '' : null); }
  // 선생님(대표님)·참관으로 눌러 본 기록은 남기지 않는다: 새로 들어오면 빈 상태에서 시작
  if (S.profile && S.profile.cls === '0' && !sessionStorage.getItem('gastrip.tpin') && !sessionStorage.getItem('gastrip.guest')) { S.profile = null; wipeProgress(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  function teacherFresh() { if (!S.profile || S.profile.cls === '0') { wipeProgress(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } } }
  var stTimer = null;
  function save() {
    if (isG()) return;
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { }
    if (CFG.API_URL && S.profile && !isT()) { clearTimeout(stTimer); stTimer = setTimeout(function () { post({ key: 'state', val: S }); }, 5000); }
  }
  function post(o) {
    o.cls = S.profile.cls; o.num = S.profile.num; o.name = S.profile.name;
    return fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(o) }).then(function (r) { return r.json(); });
  }

  /* ---------- 서버 연동 (선택) ---------- */
  var timers = {};
  function syncSend_(body, retry) {
    return fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body }).then(function (r) { return r.json(); }).then(function (res) {
      if (res && res.error) throw new Error(res.error);
    }).catch(function () {
      // 구글 시트 쓰기가 몰려 실패했을 수 있어, 조금 있다 한 번만 다시 보낸다 (그래도 안 되면 포기)
      if (retry) setTimeout(function () { syncSend_(body, false); }, 4000);
    });
  }
  var EXPK = { boyle: 1, charles: 1, vac: 1 }; // 그래프 실험 자료: 시트(기록)와 Firebase(빠른 모아 보기) 두 곳에 저장
  function expFB(key, val) { if (!EXPK[key] || !S.profile || isT() || !window.LiveFB || !window.LiveFB.ready()) return null; return window.LiveFB.putExp(key, S.profile.cls, S.profile.num, val); }
  function expUp(key, val) { // 모둠 자료 모으기 버튼: 시트에 기록을 올리고, Firebase가 있으면 그쪽이 끝나는 대로 바로 모은다
    var sheet = tpost({ cls: S.profile.cls, num: S.profile.num, name: S.profile.name, key: key, val: val }).catch(function () { });
    var fb = expFB(key, val); return fb ? fb.catch(function () { return sheet; }) : sheet;
  }
  function expGet(cls, kind) { // 모둠·학급·학년 그래프 자료 읽기: Firebase에서 바로, 안 되면(또는 비어 있으면) 시트에서
    var viaSheet = function () { return apiGet({ cls: cls, key: kind }); };
    if (!window.LiveFB || !window.LiveFB.ready()) return viaSheet();
    return window.LiveFB.expRows(kind, cls).then(function (r) { return r.rows.length ? r : viaSheet(); }, viaSheet);
  }
  function sync(key, val) {
    if (EXPK[key]) { var ef = expFB(key, val); if (ef) ef.catch(function () { }); }
    if (!CFG.API_URL || !S.profile || isT()) return;
    clearTimeout(timers[key]);
    timers[key] = setTimeout(function () {
      var body = JSON.stringify({ cls: S.profile.cls, num: S.profile.num, name: S.profile.name, key: key, val: val });
      syncSend_(body, true);
    }, 800);
  }
  function apiGet(params) {
    var qs = Object.keys(params).map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).join('&');
    return fetch(CFG.API_URL + '?' + qs).then(function (r) { return r.json(); });
  }
  window.GTX = { // 정기시험 연습실(exam.js)이 쓰는 다리
    me: function () { return S.profile; }, isT: function () { return isT(); }, isG: function () { return isG(); }, isTP: function () { return isTP(); },
    getX: function () { return S.xm || null; }, setX: function (x) { S.xm = x; save(); }, sync: function (k, v) { sync(k, v); }, mile: function (k, n) { mile(k, n); }
  };
  function syncProgress() { sync('progress', { stamps: S.stamps, done: S.done, booths: S.booths, exam: S.exam, miles: S.miles, rank: rank().name, badges: Object.keys(S.badges).length }); }

  /* ---------- 도장 ---------- */
  function stampCount() { var n = 0; for (var s in S.stamps) for (var k in S.stamps[s]) n++; return n; }
  function guestOpen() { var g = CFG.GUEST_OPEN; if (!g) return true; var n = Date.now(); return n >= new Date(g.from).getTime() && n < new Date(g.to).getTime(); }
  function isG() { // 참관 모드는 정해진 시간에만 열린다. 시간이 지나면 참관 입장이 풀린다
    if (!sessionStorage.getItem('gastrip.guest')) return false;
    if (guestOpen()) return true;
    sessionStorage.removeItem('gastrip.guest'); sessionStorage.removeItem('gastrip.gpin'); if (S && S.profile && S.profile.cls === '0' && !sessionStorage.getItem('gastrip.tpin')) S.profile = null;
    return false;
  }
  var G_UPTO = 'T3'; // 참관 선생님은 이 차시까지만 열어 본다
  function gLocked(d) { return isGO() && T.dests.indexOf(d) > T.dests.indexOf(DEST[G_UPTO]); }
  function isTP() { return !!sessionStorage.getItem('gastrip.tpin'); } // 교사 비밀번호로 들어온 교사(참관 선생님은 마일·배지를 받는다)
  function isT() { return !!sessionStorage.getItem('gastrip.tpin') || isG(); }
  function rankIdx() { var n = stampCount(), ix = 0; for (var j = 1; j < T.ranks.length; j++) { if (S.miles >= T.ranks[j].min && n >= (T.ranks[j].st || 0)) ix = j; else break; } return ix; }
  function rank() { return T.ranks[rankIdx()]; }
  /* ---------- 마일 · 배지 ---------- */
  function mile(key, n) {
    if (isTP() || !n) return; var had = S.mi[key] || 0; if (n <= had) return;
    var before = rankIdx(); S.mi[key] = n; S.miles += n - had; save(); chip('+' + (n - had) + ' 마일');
    var after = rankIdx(); if (after > before) setTimeout(function () { celebrate(before, after); }, celDelay);
    badges(); var m = $('#mcount'); if (m) m.textContent = S.miles;
  }
  var celDelay = 700;
  function celebrate(before, after) {
    var old = $('.celeb'); if (old) { before = Math.min(before, +old.dataset.from); old.remove(); }
    var r = T.ranks[after], next = T.ranks[after + 1], it = T.items.filter(function (x) { return x.at > before && x.at <= after; }), cols = ['#FFD43B', '#FF7A59', '#4CC777', '#2F9BFF', '#B46BFF', '#fff'], conf = '';
    for (var j = 0; j < 36; j++) conf += '<i style="left:' + (Math.random() * 100).toFixed(1) + '%;background:' + cols[j % 6] + ';animation-delay:' + (Math.random() * 1.6).toFixed(2) + 's;animation-duration:' + (2.4 + Math.random() * 2).toFixed(2) + 's"></i>';
    var save0 = S.wear; S.wear = {}; it.forEach(function (x) { S.wear[x.id] = true; }); var face = mascot(150); S.wear = save0;
    var el = document.createElement('div'); el.className = 'celeb'; el.dataset.from = before; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '승급 축하');
    el.innerHTML = '<div class="conf" aria-hidden="true">' + conf + '</div><div class="celbox"><p class="lvup">LEVEL UP!</p><div class="celface">' + face + '</div><p class="celfrom">Lv.' + (before + 1) + ' ' + T.ranks[before].name + ' →</p><h2>Lv.' + (after + 1) + ' ' + r.name + '</h2><p class="celmsg">축하해요, <b>' + esc(S.profile.name) + '</b> 가이드님! ' + S.miles + ' 마일을 모아 승급했어요.</p>' +
      (it.length ? '<div class="celnew"><b>🎁 새로 열린 꾸미기</b>' + it.map(function (x) { return '<span>' + x.name + '</span>'; }).join('') + '</div>' : '') + (after === 7 && CFG.COUPONS !== false ? '<div class="celnew"><b>🎟️ 수석 가이드 쿠폰</b><span>대표님께 보여 주세요</span></div>' : '') +
      '<p class="celnext">' + (next ? '다음 목표: <b>Lv.' + (after + 2) + ' ' + next.name + '</b> (' + next.min + ' 마일' + (next.st ? ', 도장 ' + next.st + '개' : '') + ')' : '가장 높은 등급에 올랐어요!') + '</p><div class="btns ctr"><button class="btn yel big" data-act="celebok">계속 여행하기</button><a class="btn" href="#home/rank" data-act="celebok">등급 안내 보기</a></div></div>';
    document.body.appendChild(el); var ok = el.querySelector('button'); if (ok) ok.focus();
  }
  function chip(txt) { var c = document.createElement('div'); c.className = 'chip'; c.textContent = txt; document.body.appendChild(c); setTimeout(function () { c.remove(); }, 1500); }
  function predictHits() { var n = 0; T.dests.forEach(function (d) { d.steps.forEach(function (st, si) { if (st.type === 'predict') st.items.forEach(function (it, j) { var a = S.ans[d.id + '.' + si + '.' + j]; if (a && a.first === it.a && S.refl[d.id] && S.refl[d.id].pick != null) n++; }); }); }); return n; }
  function kindCount(k) { var n = 0; for (var s in S.stamps) if (S.stamps[s][k]) n++; return n; }
  var BADGES = [
    { id: 'start', ic: '👣', n: '첫 발자국', d: '첫 마일을 모았어요', t: function () { return S.miles > 0; } },
    { id: 'pred', ic: '🔮', n: '예측왕', d: '예측을 5번 맞혔어요', t: function () { return predictHits() >= 5; } },
    { id: 'c3', ic: '🔥', n: '3연속 정답', d: '문제를 3번 연속 한 번에 맞혔어요', t: function () { return S.flags.c3; } },
    { id: 'c5', ic: '⚡', n: '5연속 정답', d: '문제를 5번 연속 한 번에 맞혔어요', t: function () { return S.flags.c5; } },
    { id: 'blank', ic: '🗝️', n: '빈칸 탐험가', d: '안내 카드 12장의 빈칸을 모두 열었어요', t: function () { return Object.keys(S.seen).length >= 12; } },
    { id: 'sharp', ic: '🎯', n: '한 번에 콕', d: '내 측정값으로 그래프의 점을 한 번도 틀리지 않고 찍었어요', t: function () { return S.flags.sharp; } },
    { id: 'see', ic: '🧪', n: '실험왕', d: '‘실험’ 도장 3개', t: function () { return kindCount('see') >= 3; } },
    { id: 'meas', ic: '🔎', n: '규칙 탐정', d: '‘규칙’ 도장 3개', t: function () { return kindCount('meas') >= 3; } },
    { id: 'part', ic: '⚛️', n: '입자 박사', d: '‘입자’ 도장 3개', t: function () { return kindCount('part') >= 3; } },
    { id: 'line', ic: '🗣️', n: '친절한 안내', d: '여행 안내 한 줄을 5번 썼어요', t: function () { return Object.keys(S.lines).filter(function (k) { return S.lines[k].length >= 15; }).length >= 5; } },
    { id: 'booth', ic: '🎪', n: '부스 마니아', d: '부스 6곳을 체험했어요', t: function () { return S.booths.length >= 6; } },
    { id: 'pass', ic: '🎓', n: '자격 취득', d: '자격시험 14문항 이상', t: function () { return S.exam && S.exam.best >= 14; } },
    { id: 'retry', ic: '💪', n: '다시 도전', d: '틀린 문제를 다시 풀었어요', t: function () { return S.flags.retry; } },
    { id: 'full', ic: '💯', n: '만점 가이드', d: '자격시험 만점', t: function () { return S.exam && S.exam.best >= S.exam.total; } }
  ].concat(T.dests.map(function (d) { return { id: 'd' + d.id, ic: d.icon, n: d.place, d: d.place + ' 여행을 마쳤어요', t: function () { return destProgress(d) >= d.steps.length; }, trip: 1 }; }));
  function badges() {
    if (isTP()) return;
    BADGES.forEach(function (b) { if (!S.badges[b.id] && b.t()) { S.badges[b.id] = Date.now(); save(); setTimeout(function () { toast('<div class="rkup">' + b.ic + '</div><p><b>' + (b.trip ? '여행 스티커' : '배지') + ' 획득!</b> ' + b.n + '</p>'); }, b.trip ? 2200 : 1700); } });
  }
  function couponOK(id) { if (id === 'c1') return ['01', '02', '03'].some(function (s) { return S.stamps[s] && Object.keys(S.stamps[s]).length >= 3; }); if (id === 'c2') return !!(S.exam && S.exam.best >= 14); return rankIdx() >= 7; }
  function award(std, kind) {
    S.stamps[std] = S.stamps[std] || {};
    if (S.stamps[std][kind]) return;
    var b0 = rankIdx();
    S.stamps[std][kind] = Date.now(); save(); celDelay = 3300; mile('st.' + std + kind, 10); celDelay = 700;
    if (!isTP() && rankIdx() > b0) setTimeout(function () { if (!$('.celeb')) celebrate(b0, rankIdx()); }, 3350);
    stampCeremony(std, kind);
  }
  /* 도장 찍기: 여권이 펼쳐지고 → 한 장 넘어가고 → 도장이 "쾅" */
  var busyUntil = 0, AC = null;
  function ac() {
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (AC.state === 'suspended') AC.resume();
    return AC.state === 'closed' ? null : AC;
  }
  function noiseBuf(a, sec, fade) { var b = a.createBuffer(1, Math.floor(a.sampleRate * sec), a.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (fade ? 1 - i / d.length : 1); return b; }
  function sndFlip() {
    var a = ac(); if (!a) return; var t = a.currentTime, src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = noiseBuf(a, 0.26, true); f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(1600, t); f.frequency.linearRampToValueAtTime(3800, t + 0.22);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    src.connect(f).connect(g).connect(a.destination); src.start(t);
  }
  function sndThud() {
    var a = ac(); if (!a) return; var t = a.currentTime, o = a.createOscillator(), g = a.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.3);
    var src = a.createBufferSource(), f = a.createBiquadFilter(), g2 = a.createGain();
    src.buffer = noiseBuf(a, 0.08, true); f.type = 'lowpass'; f.frequency.value = 900; g2.gain.value = 0.35;
    src.connect(f).connect(g2).connect(a.destination); src.start(t);
  }
  function stampCeremony(std, kind) {
    document.querySelectorAll('.pst').forEach(function (x) { x.remove(); });
    var k = T.kinds[kind], sd = T.stds[std], reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var slots = ['see', 'meas', 'part'].map(function (kk) {
      var kd = T.kinds[kk];
      if (kk !== kind) return '<div class="pslot">' + stampHTML(std, kk, true) + '</div>';
      return '<div class="pslot new" style="--c:' + kd.color + '"><div class="stamp empty"><b>' + kd.name + '</b></div><div class="stamp hit" style="--c:' + kd.color + '"><b>' + kd.name + '</b><small>' + sd.short + '</small></div><i class="ring"></i><div class="stamper" aria-hidden="true"><i></i><b></b></div></div>';
    }).join('');
    var nm = S.profile ? esc(S.profile.name) : '';
    var el = document.createElement('div'); el.className = 'pst'; el.setAttribute('role', 'status');
    el.innerHTML = '<div class="pin"><div class="pmove"><div class="pbook">' +
      '<div class="ppage"><p class="pph"><b>' + sd.code + '</b>' + sd.short + '</p><div class="pslots">' + slots + '</div><p class="ppf">VISA · GAS SAFE TRAVEL</p></div>' +
      '<div class="pcover"><div class="pface"><small>PARTICLE PASSPORT</small><span class="pemb" aria-hidden="true">✈</span><b>입자 여권</b><small>기체 안전 여행사</small></div><div class="pback"></div></div>' +
      '<div class="pleaf"><div class="pface lines"><span>TRAVEL RECORD</span></div><div class="pback pid">' + mascot(52) + '<b>' + nm + '</b><small>통통 입자 여행 가이드</small><small>도장 ' + stampCount() + ' / 9</small></div></div>' +
      '</div></div></div><p class="pmsg">여권에 <b>‘' + k.name + '’ 도장</b>이 찍혔어요! <small>' + sd.short + '</small></p>';
    document.body.appendChild(el);
    var T0 = 3400; busyUntil = Date.now() + T0;
    function bye() { if (el.parentNode) el.remove(); busyUntil = 0; }
    el.addEventListener('click', bye);
    setTimeout(bye, T0);
    if (!reduce) { setTimeout(sndFlip, 380); setTimeout(sndFlip, 920); setTimeout(sndThud, 1460); }
    else sndThud();
  }
  function toast(html) {
    var wait = busyUntil - Date.now(); if (wait > 0) { setTimeout(function () { toast(html); }, wait + 50); return; }
    document.querySelectorAll('.toast').forEach(function (x) { x.remove(); });
    var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.innerHTML = html;
    document.body.appendChild(t); setTimeout(function () { t.classList.add('out'); }, 2600); setTimeout(function () { t.remove(); }, 3200);
  }
  function stampHTML(std, kind, small) {
    var k = T.kinds[kind], got = S.stamps[std] && S.stamps[std][kind];
    return '<div class="stamp' + (got ? '' : ' empty') + (small ? ' sm' : '') + '" style="--c:' + k.color + '"><b>' + k.name + '</b>' + (small ? '' : '<small>' + (got ? '확인' : k.desc) + '</small>') + '</div>';
  }

  /* ---------- 객관식 ---------- */
  var MCQ = {};
  function mcq(key, item, mode, no) {
    MCQ[key] = { item: item, mode: mode, no: no };
    var st = S.ans[key], lock = st && mode !== 'free' && (mode !== 'retry' || st.c === item.a);
    var h = '<div class="mcq" id="q-' + key + '"><p class="q">' + (no ? '<span class="qn">' + no + '</span>' : '') + esc(item.q).replace(/\n/g, '<br>') + '</p><div class="opts' + (item.opts[0].fig ? ' figs' : '') + '">';
    item.opts.forEach(function (o, i) {
      var cls = 'opt';
      if (st && st.c === i) cls += mode === 'free' ? ' pick' : i === item.a ? ' ok' : ' no';
      if (lock && i === item.a && mode !== 'retry') cls += ' ok';
      h += '<button class="' + cls + '" data-act="mcq" data-key="' + key + '" data-i="' + i + '"' + (lock ? ' disabled' : '') + '>' + (o.fig ? figSVG(o.fig, item.fx, item.fy) : '<span class="on">' + '①②③④⑤'[i] + '</span>' + esc(o)) + '</button>';
    });
    h += '</div>';
    if (st) {
      if (mode === 'free') h += '<p class="fb pick">🔮 <b>내 예측을 적어 두었어요.</b> 맞았는지는 아직 몰라요. 오늘 여행에서 직접 확인하고, 마지막 ‘돌아보기’에서 다시 만나요. 생각이 바뀌면 다른 답을 눌러도 돼요.</p>';
      else if (mode === 'retry' && st.c !== item.a) h += '<p class="fb no">' + (item.no ? esc(item.no) : '다시 생각해 보세요. 무엇이 같고 무엇이 달랐는지 떠올려요.') + '</p>';
      else h += '<p class="fb ' + (st.c === item.a ? 'ok' : 'no') + '"><b>' + (mode === 'free' ? (st.c === item.a ? '예측이 맞았어요. ' : '예측과 달랐네요. ') : (st.c === item.a ? '맞았어요. ' : '아쉬워요. ')) + '</b>' + esc(item.ex) + '</p>';
    }
    if (mode === 'free' && isT()) h += '<p class="tiny tans">교사용 · 정답 ' + '①②③④⑤'[item.a] + ' · ' + esc(item.ex) + '</p>';
    return h + '</div>';
  }
  function figSVG(kind, fx, fy) {
    var p = { inv: 'M22 12 C26 52 46 70 104 76', up: 'M20 80 L104 14', upi: 'M20 58 L104 14', flat: 'M20 44 L104 44', down: 'M20 14 L104 76' }[kind];
    return '<svg viewBox="0 0 120 104" class="fig" role="img" aria-label="그래프 보기"><path d="M18 6V82H112" fill="none" stroke="#1B1F3B" stroke-width="2.5"/><path d="' + p + '" fill="none" stroke="#2F4BD8" stroke-width="4" stroke-linecap="round"/><text x="65" y="99" text-anchor="middle" font-size="11">' + esc(fx) + '</text><text x="9" y="46" text-anchor="middle" font-size="11" transform="rotate(-90 9 46)">' + esc(fy) + '</text><text x="12" y="92" font-size="10">0</text></svg>';
  }
  function allRight(prefix, items) { return items.every(function (it, i) { if (it.skip) return true; var a = S.ans[prefix + i]; return a && a.c === it.a; }); }
  function allAnswered(prefix, items) { return items.every(function (it, i) { return it.skip || S.ans[prefix + i]; }); }

  /* ---------- 라우팅 ---------- */
  var cur = { dest: null, step: 0 }, sim = null;
  var LIVE_T = null;
  function route() {
    if (typeof syLock === 'function' && syLock()) { var sh = SY.st.h; if (location.hash !== sh) { location.replace(sh); toast('<p>🔗 지금은 선생님 화면을 따라가는 중이에요.</p>'); return; } }
    if (typeof qzLive === 'function' && cur && cur.dest && qzLive() && location.hash !== '#d/' + cur.dest.id + '/' + cur.slide) { location.replace('#d/' + cur.dest.id + '/' + cur.slide); toast('<p>🎮 다 함께 퀴즈가 끝날 때까지 이 화면에 있어요.</p>'); return; }
    clearInterval(LIVE_T); camBtnSync();
    if (sim) { sim.stop(); sim = null; }
    brkClose();
    if (SENS.dev && !/^#d\/T[23]\//.test(location.hash)) sDisconnect();
    MCQ = {};
    var h = location.hash.replace(/^#/, '').split('/');
    if (!S.profile && isT()) { S.profile = { cls: '0', num: '0', name: isG() ? '참관 선생님' : '대표님' }; save(); }
    if ((!S.profile || !sessionStorage.getItem('gastrip.in')) && !isT() && h[0] !== 'teacher') return viewRegister(S.profile);
    if (h[0] === 'd' && DEST[h[1]] && gLocked(DEST[h[1]])) { location.hash = '#home'; setTimeout(function () { chip('참관 모드에서는 3차시까지 볼 수 있어요'); }, 50); return; }
    if (h[0] === 'd' && DEST[h[1]]) return viewDest(DEST[h[1]], h[2] == null ? -1 : Math.max(0, parseInt(h[2], 10) || 0));
    cur = { dest: null };
    if (h[0] === 'teacher') return viewTeacher();
    viewHome(h[1]);
  }
  window.addEventListener('hashchange', function () { route(); window.scrollTo(0, 0); });

  /* ---------- 실시간 현황판용: 지금 어느 화면인지 가볍게 알린다 (화면 그림은 보내지 않음) ---------- */
  var LIVE = { last: '', key: '', since: 0, sent: 0 };
  function liveLabel() {
    if (cur && cur.dest) { var d = cur.dest, st = cur.step != null ? d.steps[cur.step] : null; return d.icon + ' ' + d.place + ' · ' + (st ? st.title : '시작') + ' (' + ((cur.slide || 0) + 1) + '/' + (cur.slides ? cur.slides.length : '?') + ')'; }
    return '🗺️ 여행 지도';
  }
  function liveTick() {
    if (!CFG.LIVE_MONITOR || !CFG.API_URL || !S.profile || isT() || !sessionStorage.getItem('gastrip.in')) return;
    var lb = liveLabel(), now = Date.now(), vis = document.visibilityState !== 'hidden';
    if (lb !== LIVE.last) { LIVE.last = lb; LIVE.since = now; }
    var fb = liveFB(), lq = liveLq(), wr = liveWr(), key = lb + '|' + vis + '|' + (lq ? lq.q + ':' + lq.c : '') + '|' + JSON.stringify(wr), due = key !== LIVE.key ? now - LIVE.sent > (fb ? 800 : 3000) : now - LIVE.sent > 60000;
    if (!due) return;
    LIVE.key = key; LIVE.sent = now;
    var val = { w: lb, since: LIVE.since, t: now, v: vis ? 1 : 0, m: S.miles, lq: lq, wr: wr };
    if (!fb) return sync('live', val);
    // Firebase가 설정돼 있으면 접속 신호는 Firebase로만 보낸다 (구글 스크립트를 거치지 않아 1초 안에 선생님 화면에 닿는다). 실패하면 예전 길로.
    window.LiveFB.send(S.profile, val).catch(function () { sync('live', val); });
  }
  function liveFB() { return !!(window.LiveFB && window.LiveFB.ready()); }
  // 선생님 화면에서 반 학생들의 '지금 위치'를 읽는다: Firebase에 구글 로그인돼 있으면 거기서(바로 반영), 아니면 구글 스크립트 캐시에서
  function liveReq(c) {
    var viaGas = function () { return tpost({ action: 'livec', cls: c, pin: sessionStorage.getItem('gastrip.tpin') }); };
    if (!liveFB() || !window.LiveFB.teacher()) return viaGas();
    return window.LiveFB.rows(c).then(function (r) { TS.fbErr = ''; return r; }, function (e) { TS.fbErr = /permission/i.test(String(e && e.message)) ? '이 구글 계정은 읽기 권한이 없어요. Firebase 규칙(firebase-rules.json)에 적은 선생님 이메일로 로그인해 주세요.' : 'Firebase에서 읽지 못했어요. (' + ((e && e.message) || e) + ')'; return viaGas(); });
  }
  function liveFast() { return liveFB() && window.LiveFB.teacher(); }
  function liveWr() { // 이 차시에서 쓴 글(일반화·생각 나누기·여행 안내 한 줄·돌아보기)을 선생님 화면에 바로 보이게 함께 보낸다
    var d = cur && cur.dest; if (!d) return null; var id = d.id, o = {}, n = 0, g = S.gen && S.gen[id], v = S.deb && S.deb[id], r = S.refl && S.refl[id], l = S.lines && S.lines[id];
    if (g && genText(g)) { o.gen = genText(g).slice(0, 400); n++; }
    if (v && (v.pick != null || v.why)) { o.deb = { p: v.pick, w: String(v.why || '').slice(0, 400) }; n++; }
    if (l && l.trim()) { o.line = l.trim().slice(0, 300); n++; }
    if (r && (r.fa || r.tx)) { o.refl = String(r.fa || r.tx).slice(0, 300); n++; }
    if (!n) return null; o.d = id; return o;
  }
  function liveLq() { // 설명 카드의 '듣고 골라요' 질문: 지금 이 카드에 있으면 내 답을 함께 알린다
    var d = cur && cur.dest, sl = cur && cur.sl; if (!d || !sl || sl.k !== 'card') return null;
    var st = d.steps[sl.si], c = st && st.cards && st.cards[sl.j]; if (!c || !c.lq) return null;
    var k = pfx(d, sl.si) + 'lq' + sl.j, a = S.ans[k]; return { q: k, c: a ? a.c : null, f: a ? a.first : null };
  }
  setInterval(liveTick, 1000); document.addEventListener('visibilitychange', liveTick);
  if (isTP() && liveFB()) window.LiveFB.boot().catch(function () { }); // 선생님 기기: 수업 화면의 '학생 응답'도 Firebase로 바로 보도록 미리 연결

  /* ---------- 등록 ---------- */
  var SCENE = '<svg class="skyscene" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
    '<circle cx="1040" cy="130" r="74" fill="#FFD43B"/><circle cx="1040" cy="130" r="104" fill="#FFD43B" opacity=".25"/>' +
    '<g fill="#fff"><g class="cl1"><ellipse cx="190" cy="150" rx="90" ry="34"/><ellipse cx="250" cy="126" rx="58" ry="36"/><ellipse cx="140" cy="132" rx="46" ry="28"/></g><g class="cl2"><ellipse cx="860" cy="300" rx="80" ry="28"/><ellipse cx="910" cy="280" rx="50" ry="30"/></g><g class="cl1"><ellipse cx="480" cy="90" rx="60" ry="22"/><ellipse cx="520" cy="76" rx="38" ry="22"/></g></g>' +
    '<path d="M-20 430 Q 300 250 620 330 T 1230 210" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="4 18" stroke-linecap="round"/>' +
    '<g class="plane" transform="translate(905 262) rotate(-17)"><path d="M0 0l64-10 26-34h14l-10 34 34-4q14 4 0 12l-34 0 12 34h-14l-28-30-62-2z" fill="#fff" stroke="#1B1F3B" stroke-width="5" stroke-linejoin="round"/></g>' +
    '<g class="balloon" transform="translate(150 380)"><path d="M0-90c50 0 78 36 78 74 0 40-40 70-60 96h-36c-20-26-60-56-60-96 0-38 28-74 78-74z" fill="#FF7A59" stroke="#1B1F3B" stroke-width="5"/><path d="M0-90c-20 30-20 130-10 170M0-90c20 30 20 130 10 170" fill="none" stroke="#1B1F3B" stroke-width="4"/><path d="M-18 80v22M18 80v22" stroke="#1B1F3B" stroke-width="4"/><rect x="-22" y="100" width="44" height="30" rx="6" fill="#C98A3C" stroke="#1B1F3B" stroke-width="5"/></g>' +
    '<path d="M0 800V650q200-110 420-30t420-40 360 20v200z" fill="#7BD88F"/><path d="M0 800V710q260-90 560-20t640-50v160z" fill="#4CC777"/>' +
    '<g transform="translate(980 640)"><rect x="-6" y="-70" width="12" height="80" fill="#1B1F3B"/><path d="M6-70h70l-16 16 16 16H6z" fill="#FFD43B" stroke="#1B1F3B" stroke-width="5" stroke-linejoin="round"/></g></svg>';
  var ROSTER = null, ROSTER_TRIED = false;
  function maskName(n) { n = String(n || ''); return n.length <= 1 ? n : n.length === 2 ? n[0] + '*' : n[0] + new Array(n.length - 1).join('*') + n[n.length - 1]; }
  function viewRegister(old) {
    var api = !!CFG.API_URL; cur = { dest: null };
    if (api && !ROSTER_TRIED) { ROSTER_TRIED = true; apiGet({ roster: 1 }).then(function (r) { if (r && r.roster && Object.keys(r.roster).length) { ROSTER = r.roster; if ($('#regform')) viewRegister(old); } }).catch(function () { }); }
    var hasR = !!ROSTER, classes = hasR ? Object.keys(ROSTER).sort(function (x, y) { return x - y; }) : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    app.innerHTML = '<main class="gate">' + SCENE + '<div class="gatebox"><div class="passtop"><span class="comms">' + esc(CFG.SCHOOL_EN || 'GAS SAFE TRAVEL') + ' · BOARDING PASS</span><span class="ptplane" aria-hidden="true">✈</span></div><div class="passbody"><div class="ghead">' + mascot(74, 1) + '<div><h1>통통 입자 여행</h1><span class="season">기체의 성질 · 기체 안전 여행사</span></div></div><p class="sub">가이드 신분을 확인합니다.' + (api ? ' 처음이면 여권 암호를 정하고, 다음부터는 같은 암호로 들어오세요.' : '') + '</p>' +
      '<form id="regform"><div class="row2"><label>반<select name="cls"><option value="">선택</option>' + classes.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></label><label>번호<select name="num" disabled><option value="">반 먼저</option></select></label></div>' +
      '<div class="idcard" id="idcard" aria-live="polite"><div class="av">' + mascot(44, 1) + '</div><div class="small">반과 번호를 고르면 ' + (hasR ? '이름이 나와요' : '여권이 만들어져요') + '</div></div>' +
      '<label id="nmrow"' + (hasR ? ' hidden' : '') + '>이름<input name="gname" maxlength="10" autocomplete="off" data-lpignore="true" data-1p-ignore placeholder="이름"></label>' +
      (api ? '<label>여권 암호 <span class="small">— 나만의 비밀번호. 처음이면 지금 정하세요 (2~8자)</span><span class="pw"><input name="gcode" type="text" class="secret" maxlength="8" autocomplete="off" autocapitalize="off" spellcheck="false" lang="ko" data-lpignore="true" data-1p-ignore placeholder="예) 풍선, 블루문"><button type="button" class="eye" data-act="eye">보기</button></span></label>' : '') +
      '<button class="go" type="submit">여행사 입장</button></form>' +
      '<p class="small" id="gmsg2" role="status">' + (api ? '기록은 대표님의 구글 시트에 자동 저장됩니다.' : '⚠ 서버가 연결되지 않아 기록이 이 기기에만 저장됩니다.') + '</p>' +
      '<button class="ghost" data-act="gteach">대표님(선생님)으로 입장</button><div id="gtbox" hidden class="gtbox"><label>교사 비밀번호<input id="gpin" type="text" class="secret" inputmode="numeric" autocomplete="off" data-lpignore="true" data-1p-ignore></label><button class="ghost in" data-act="gtgo">들어가기</button></div>' +
      (guestOpen() ? '<button class="tlinkb" data-act="gguest">🎩 참관 오셨나요? 둘러보기</button>' : '') +
      '<div id="ggbox" hidden class="gtbox col"><p class="small"><b>둘러보기 전용</b> 입장입니다. 모든 여행지의 화면을 잠금 없이 넘겨 보실 수 있고, 해 보신 활동은 저장되지 않습니다.</p>' + (CFG.GUEST_HASH ? '<label>참관 비밀번호<input id="ggpin" type="text" class="secret" inputmode="numeric" maxlength="12" autocomplete="off" data-lpignore="true" data-1p-ignore></label><p class="small" id="ggmsg" role="status" aria-live="polite"></p>' : '') + '<button class="ghost in" data-act="ggo">둘러보기 시작</button></div></div></div></main>';
    var f = $('#regform'), card = $('#idcard'), av = '<div class="av">' + mascot(44, 1) + '</div>';
    function entry() { return hasR ? (ROSTER[f.cls.value] || []).filter(function (x) { return String(x.num) === f.num.value; })[0] : null; }
    function nums() {
      var list = hasR ? (ROSTER[f.cls.value] || []).map(function (x) { return x.num; }).sort(function (x, y) { return x - y; }) : (f.cls.value ? Array.apply(null, Array(40)).map(function (_, i) { return i + 1; }) : []);
      f.num.disabled = !list.length; f.num.innerHTML = '<option value="">' + (list.length ? '선택' : '반 먼저') + '</option>' + list.map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + '번</option>'; }).join('');
      $('#nmrow').hidden = hasR && !!list.length;
    }
    function draw() {
      var c = f.cls.value, n = f.num.value, e = entry(), nm = e ? maskName(e.name) : f.gname.value.trim();
      if (!c || !n) card.innerHTML = av + '<div class="small">' + (c ? '번호를 고르세요' : '반과 번호를 고르면 ' + (hasR ? '이름이 나와요' : '여권이 만들어져요')) + '</div>';
      else if (!nm) card.innerHTML = av + '<div class="small">' + esc(c) + '반 ' + esc(n) + '번 · 이름을 쓰세요</div>';
      else card.innerHTML = av + '<div><div class="nm">' + esc(nm) + (e ? ' <span class="small">— 내 이름 맞나요?</span>' : '') + '</div><div class="small">' + esc(c) + '반 ' + esc(n) + '번 · ' + (e ? (e.set ? '여권 암호를 입력하세요' : '<b class="first">첫 입장!</b> 여권 암호를 새로 정하세요') : T.ranks[0].name) + '</div></div>';
    }
    f.cls.addEventListener('change', function () { nums(); draw(); }); f.num.addEventListener('change', draw); f.gname.addEventListener('input', draw);
    if (old && old.cls !== '0') { f.cls.value = old.cls; nums(); f.num.value = old.num; f.gname.value = old.name; draw(); }
    f.addEventListener('submit', function (ev) {
      ev.preventDefault(); var m = $('#gmsg2'), btn = f.querySelector('.go'), e = entry();
      var c = f.cls.value, n = f.num.value, nm = e ? e.name : f.gname.value.trim(), code = api ? f.gcode.value.trim() : '';
      if (!c || !n) { m.innerHTML = '<b class="warn">반과 번호를 고르세요.</b>'; return; }
      if (!nm) { m.innerHTML = '<b class="warn">이름을 쓰세요.</b>'; return; }
      if (api && (code.length < 2 || code.length > 8)) { m.innerHTML = '<b class="warn">여권 암호는 2~8자로 정하세요.</b>'; return; }
      function enter(res) {
        var same = S.profile && S.profile.cls === c && S.profile.num === n, state = res && res.state;
        if (!same) { var keep = { profile: null, miles: 0, mi: {}, combo: 0, flags: {}, wear: {}, look: {}, badges: {}, pos: {}, seen: {}, done: {}, stamps: {}, ans: {}, data: {}, lines: {}, lab: {}, chain: {}, booths: [], exam: null, xm: null, gen: {}, deb: {}, refl: {}, bigtxt: '' }; for (var k0 in keep) S[k0] = keep[k0]; }
        var locXm = S.xm; if (state && (state.miles || 0) >= (S.miles || 0)) { for (var k in state) S[k] = state[k]; }
        S.xm = xMergeRecG(locXm, state && state.xm) || null; /* 시험 연습은 두 기기 기록을 문항별로 합친다 */
        S.profile = { cls: c, num: n, name: (res && res.name) || nm, v: 2 }; ['gastrip.guest', 'gastrip.gpin', 'gastrip.tpin'].forEach(function (x) { sessionStorage.removeItem(x); }); sessionStorage.setItem('gastrip.in', '1'); try { if (code) sessionStorage.setItem('gastrip.code', code); } catch (x) { } save(); syncProgress(); route(); toast('<div class="rkup">🧳</div><p>환영합니다, <b>' + esc(S.profile.name) + '</b> ' + rank().name + '님!</p>');
      }
      if (!api) return enter(null);
      btn.disabled = true; btn.textContent = '확인 중…';
      tpost({ action: 'login', cls: c, num: n, name: nm, code: code }).then(function (r) {
        if (r.error) { btn.disabled = false; btn.textContent = '여행사 입장'; m.innerHTML = '<b class="warn">' + (/lock|Exception/i.test(String(r.error)) ? '서버가 잠시 바빠요. 3~5초 뒤에 다시 눌러 주세요.' : esc(r.error)) + '</b>'; return; }
        enter(r);
      }).catch(function () { m.innerHTML = '<b class="warn">서버에 연결하지 못해 이 기기에만 저장해요.</b>'; enter(null); });
    });
  }
  var INK = '#1B1F3B';
  var WEAR = {
    scarf: '<path d="M22 74q28 14 56 0l-2 9q-26 12-52 0z" fill="#E8590C" stroke="#1B1F3B" stroke-width="3"/><path d="M62 83l4 13 8-3-3-12z" fill="#E8590C" stroke="#1B1F3B" stroke-width="3"/><path d="M30 80l2-4M40 83l2-4M50 84l2-4M60 83l2-4" stroke="#FFD8A8" stroke-width="2" stroke-linecap="round"/>',
    headset: '<path d="M17 52a33 33 0 0 1 66 0" fill="none" stroke="#1B1F3B" stroke-width="5"/><rect x="10" y="48" width="11" height="18" rx="4" fill="#A61E6E" stroke="#1B1F3B" stroke-width="3"/><rect x="79" y="48" width="11" height="18" rx="4" fill="#A61E6E" stroke="#1B1F3B" stroke-width="3"/><path d="M16 64q4 12 18 12" fill="none" stroke="#1B1F3B" stroke-width="3"/><circle cx="35" cy="76" r="3" fill="#1B1F3B"/>',
    glasses: '<rect x="27" y="39" width="21" height="15" rx="5" fill="#1B1F3B"/><rect x="52" y="39" width="21" height="15" rx="5" fill="#1B1F3B"/><path d="M47 45h6" stroke="#1B1F3B" stroke-width="4"/><path d="M31 43l5-2M56 43l5-2" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>',
    hat: '<path d="M24 30q26-26 52 0z" fill="#2F4BD8" stroke="#1B1F3B" stroke-width="4" stroke-linejoin="round"/><path d="M27 25q23-6 46 0" stroke="#FFD43B" stroke-width="4" fill="none"/><path d="M16 31h62" stroke="#1B1F3B" stroke-width="6" stroke-linecap="round"/>',
    crown: '<path d="M30 25l5-17 15 12 15-12 5 17z" fill="#FFD43B" stroke="#1B1F3B" stroke-width="4" stroke-linejoin="round"/><circle cx="50" cy="20" r="3" fill="#F03E3E"/><circle cx="37" cy="21" r="2" fill="#4DABF7"/><circle cx="63" cy="21" r="2" fill="#4DABF7"/>',
    flag: '<path d="M8 70V26" stroke="#1B1F3B" stroke-width="4" stroke-linecap="round"/><path d="M8 26l20 7-20 7z" fill="#0B7A4B" stroke="#1B1F3B" stroke-width="3" stroke-linejoin="round"/>',
    ribbon: '<path d="M62 22l-12 8 3-14zM62 22l14-4-3 13z" fill="#FF6B9E" stroke="#1B1F3B" stroke-width="3" stroke-linejoin="round"/><circle cx="62" cy="22" r="4" fill="#FF8FB8" stroke="#1B1F3B" stroke-width="3"/>',
    bowtie: '<path d="M50 84l-11-6v12zM50 84l11-6v12z" fill="#F03E3E" stroke="#1B1F3B" stroke-width="3" stroke-linejoin="round"/><circle cx="50" cy="84" r="3.5" fill="#C92A2A" stroke="#1B1F3B" stroke-width="2.5"/>',
    flower: '<g transform="translate(30 24)"><circle cx="0" cy="-6" r="5" fill="#FFF3BF" stroke="#1B1F3B" stroke-width="2"/><circle cx="6" cy="-1" r="5" fill="#FFF3BF" stroke="#1B1F3B" stroke-width="2"/><circle cx="3" cy="6" r="5" fill="#FFF3BF" stroke="#1B1F3B" stroke-width="2"/><circle cx="-4" cy="5" r="5" fill="#FFF3BF" stroke="#1B1F3B" stroke-width="2"/><circle cx="-6" cy="-2" r="5" fill="#FFF3BF" stroke="#1B1F3B" stroke-width="2"/><circle r="4" fill="#FCC419" stroke="#1B1F3B" stroke-width="2"/></g>',
    sprout: '<path d="M50 18v-10" stroke="#2B8A3E" stroke-width="3.5" stroke-linecap="round"/><path d="M50 10q-12-8-16 2q10 4 16-2zM50 8q10-10 16-2q-8 6-16 2z" fill="#69DB7C" stroke="#1B1F3B" stroke-width="2.5" stroke-linejoin="round"/>',
    halo: '<ellipse cx="50" cy="12" rx="18" ry="5" fill="none" stroke="#FFD43B" stroke-width="5"/><ellipse cx="50" cy="12" rx="18" ry="5" fill="none" stroke="#1B1F3B" stroke-width="1.5" opacity=".5"/>'
  };
  var WEAR_BACK = {
    wings: '<path d="M20 50q-20-22-16 6q-8 10 14 10z" fill="#E7F5FF" stroke="#1B1F3B" stroke-width="3" stroke-linejoin="round"/><path d="M80 50q20-22 16 6q8 10-14 10z" fill="#E7F5FF" stroke="#1B1F3B" stroke-width="3" stroke-linejoin="round"/><path d="M10 52q4 4 10 4M90 52q-4 4-10 4" stroke="#A5D8FF" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
  };
  var WEAR_ORDER = ['scarf', 'bowtie', 'headset', 'glasses', 'hat', 'ribbon', 'flower', 'sprout', 'crown', 'halo', 'flag'];
  var LOOK = {
    body: [['yellow', '노랑', '#FFE57A', '#FFB300'], ['peach', '복숭아', '#FFD3B8', '#FF8A5B'], ['pink', '분홍', '#FFC2DA', '#F0508A'], ['berry', '딸기', '#FF9AA6', '#E03150'], ['lilac', '라벤더', '#E0CCFF', '#9663F0'], ['sky', '하늘', '#B8E2FF', '#3B8BEB'], ['mint', '민트', '#B6F5D8', '#20B07A'], ['lime', '연두', '#DDF59A', '#69B82A'], ['cloud', '구름', '#FFFFFF', '#B9C2E0'], ['night', '밤하늘', '#7C8BEA', '#2B2F7B'], ['choco', '초코', '#D9A77F', '#8A5530'], ['rainbow', '무지개', '', '']],
    eyes: [['dot', '동글'], ['shine', '반짝'], ['happy', '웃는'], ['wink', '윙크'], ['sleepy', '졸린'], ['star', '별'], ['heart', '하트'], ['cool', '새침']],
    mouth: [['smile', '방긋'], ['grin', '활짝'], ['tongue', '메롱'], ['cat', '고양이'], ['o', '오!'], ['tiny', '쪼끔'], ['teeth', '이빨']],
    cheek: [['pink', '분홍 볼'], ['coral', '주황 볼'], ['shy', '부끄 볼'], ['none', '볼 없음']],
    pattern: [['none', '없음'], ['dots', '물방울'], ['spark', '반짝이'], ['freckle', '주근깨'], ['stripe', '줄무늬'], ['heart', '하트']],
    move: [['right', '오른쪽'], ['left', '왼쪽'], ['both', '양쪽'], ['off', '끄기']]
  };
  var PREV = null;
  var LOOK0 = { body: 'yellow', eyes: 'shine', mouth: 'smile', cheek: 'pink', pattern: 'none', move: 'right' };
  function lookOf() { var L = {}, s = (S && S.look) || {}; for (var k in LOOK0) L[k] = s[k] || LOOK0[k]; return L; }
  var MID = 0, MSEED = Math.random().toString(36).slice(2, 6);
  function eyesSVG(e, dark) {
    var c = dark ? '#fff' : INK, hl = dark ? INK : '#fff';
    if (e === 'dot') return '<circle cx="39" cy="47" r="5" fill="' + c + '"/><circle cx="61" cy="47" r="5" fill="' + c + '"/>';
    if (e === 'shine') return '<ellipse cx="39" cy="47" rx="6" ry="7.5" fill="' + c + '"/><ellipse cx="61" cy="47" rx="6" ry="7.5" fill="' + c + '"/><circle cx="41" cy="44" r="2.6" fill="' + hl + '"/><circle cx="63" cy="44" r="2.6" fill="' + hl + '"/><circle cx="37.5" cy="50" r="1.2" fill="' + hl + '"/><circle cx="59.5" cy="50" r="1.2" fill="' + hl + '"/>';
    if (e === 'happy') return '<path d="M32 49q7-9 14 0M54 49q7-9 14 0" fill="none" stroke="' + c + '" stroke-width="4.5" stroke-linecap="round"/>';
    if (e === 'wink') return '<ellipse cx="39" cy="47" rx="6" ry="7.5" fill="' + c + '"/><circle cx="41" cy="44" r="2.6" fill="' + hl + '"/><path d="M54 48q7-6 14 0" fill="none" stroke="' + c + '" stroke-width="4.5" stroke-linecap="round"/>';
    if (e === 'sleepy') return '<path d="M32 47q7 6 14 0M54 47q7 6 14 0" fill="none" stroke="' + c + '" stroke-width="4" stroke-linecap="round"/>';
    if (e === 'star') return [39, 61].map(function (x) { return '<path transform="translate(' + x + ' 47)" d="M0-8l2.4 5 5.6.6-4.2 3.8 1.2 5.6L0 4.2-5 7l1.2-5.6L-8-2.4l5.6-.6z" fill="' + (dark ? '#FFE066' : '#FAB005') + '" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/>'; }).join('');
    if (e === 'heart') return [39, 61].map(function (x) { return '<path transform="translate(' + x + ' 47)" d="M0 6C-9 0-8-7-4-7c2 0 3 1 4 3c1-2 2-3 4-3c4 0 5 7-4 13z" fill="#F03E6E" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/>'; }).join('');
    if (e === 'cool') return '<path d="M32 45h14M54 45h14" stroke="' + c + '" stroke-width="3" stroke-linecap="round"/><path d="M33 47q6 6 12 0M55 47q6 6 12 0" fill="' + c + '"/>';
    return '';
  }
  function mouthSVG(m, dark) {
    var c = dark ? '#fff' : INK;
    if (m === 'smile') return '<path d="M40 61q10 9 20 0" fill="none" stroke="' + c + '" stroke-width="4.5" stroke-linecap="round"/>';
    if (m === 'grin') return '<path d="M38 59h24q-1 14-12 14t-12-14z" fill="#7A1F2B" stroke="' + c + '" stroke-width="3.5" stroke-linejoin="round"/><path d="M43 69q7-5 14 0q-3 4-7 4t-7-4z" fill="#FF8787"/>';
    if (m === 'tongue') return '<path d="M40 61q10 9 20 0" fill="none" stroke="' + c + '" stroke-width="4.5" stroke-linecap="round"/><path d="M47 66v4q3 5 6 0v-4" fill="#FF6B81" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>';
    if (m === 'cat') return '<path d="M40 61q5 6 10 0q5 6 10 0" fill="none" stroke="' + c + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>';
    if (m === 'o') return '<ellipse cx="50" cy="64" rx="5" ry="6" fill="#7A1F2B" stroke="' + c + '" stroke-width="3.5"/>';
    if (m === 'tiny') return '<path d="M46 63q4 3 8 0" fill="none" stroke="' + c + '" stroke-width="3.5" stroke-linecap="round"/>';
    if (m === 'teeth') return '<path d="M40 60q10 10 20 0z" fill="#7A1F2B" stroke="' + c + '" stroke-width="3.5" stroke-linejoin="round"/><path d="M44 61h12v3h-12z" fill="#fff"/>';
    return '';
  }
  function cheekSVG(c) {
    if (c === 'none') return '';
    if (c === 'shy') return '<g stroke="#F06595" stroke-width="2" stroke-linecap="round"><path d="M24 59l3-4M28 60l3-4M32 61l3-4M65 61l3-4M69 60l3-4M73 59l3-4"/></g>';
    var col = c === 'coral' ? '#FF922B' : '#FF6B9E';
    return '<ellipse cx="29" cy="59" rx="7" ry="4.2" fill="' + col + '" opacity=".55"/><ellipse cx="71" cy="59" rx="7" ry="4.2" fill="' + col + '" opacity=".55"/>';
  }
  function patSVG(p, dark) {
    var w = dark ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.6)';
    if (p === 'dots') return '<circle cx="28" cy="36" r="4" fill="' + w + '"/><circle cx="74" cy="34" r="3" fill="' + w + '"/><circle cx="22" cy="66" r="3.5" fill="' + w + '"/><circle cx="78" cy="68" r="4.5" fill="' + w + '"/><circle cx="50" cy="80" r="3" fill="' + w + '"/><circle cx="64" cy="26" r="2.5" fill="' + w + '"/>';
    if (p === 'spark') return [[26, 34, 5], [76, 66, 6], [70, 30, 3.5], [30, 74, 3.5]].map(function (a) { return '<path transform="translate(' + a[0] + ' ' + a[1] + ') scale(' + (a[2] / 6) + ')" d="M0-6Q1-1 6 0Q1 1 0 6Q-1 1-6 0Q-1-1 0-6z" fill="#fff" opacity=".9"/>'; }).join('');
    if (p === 'freckle') return '<g fill="#B5651D" opacity=".55"><circle cx="25" cy="54" r="1.4"/><circle cx="29" cy="52" r="1.4"/><circle cx="27" cy="57" r="1.4"/><circle cx="75" cy="54" r="1.4"/><circle cx="71" cy="52" r="1.4"/><circle cx="73" cy="57" r="1.4"/></g>';
    if (p === 'stripe') return '<g stroke="' + w + '" stroke-width="5" stroke-linecap="round"><path d="M10 30h80M8 74h84"/></g>';
    if (p === 'heart') return [[26, 34], [76, 70], [72, 30]].map(function (a) { return '<path transform="translate(' + a[0] + ' ' + a[1] + ') scale(.6)" d="M0 6C-9 0-8-7-4-7c2 0 3 1 4 3c1-2 2-3 4-3c4 0 5 7-4 13z" fill="#fff" opacity=".75"/>'; }).join('');
    return '';
  }
  function moveSVG(m) {
    var r = '<path d="M89 44l9-2M87 32l7-6M89 56l8 3" stroke="' + INK + '" stroke-width="4" stroke-linecap="round" opacity=".75"/>', l = '<path d="M11 44l-9-2M13 32l-7-6M11 56l-8 3" stroke="' + INK + '" stroke-width="4" stroke-linecap="round" opacity=".75"/>';
    return m === 'right' ? r : m === 'left' ? l : m === 'both' ? r + l : '';
  }
  function mascot(sz, plain, lookOver) {
    var w = plain === 1 || plain === 3 ? {} : JSON.parse(JSON.stringify(S.wear || {})), ex = '', back = '';
    if (plain === 2 && PREV) w[PREV] = true;
    var L = plain === 1 ? JSON.parse(JSON.stringify(LOOK0)) : lookOf(); if (lookOver) for (var k in lookOver) L[k] = lookOver[k];
    WEAR_ORDER.forEach(function (k) { if (w[k]) ex += WEAR[k]; }); if (w.wings) back = WEAR_BACK.wings;
    var id = 'm' + MSEED + (++MID), b = LOOK.body.filter(function (x) { return x[0] === L.body; })[0] || LOOK.body[0], dark = L.body === 'night' || L.body === 'choco';
    var grad = L.body === 'rainbow' ? '<linearGradient id="' + id + 'g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF8787"/><stop offset=".25" stop-color="#FFD43B"/><stop offset=".5" stop-color="#8CE99A"/><stop offset=".75" stop-color="#74C0FC"/><stop offset="1" stop-color="#B197FC"/></linearGradient>'
      : '<radialGradient id="' + id + 'g" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="' + b[2] + '"/><stop offset="1" stop-color="' + b[3] + '"/></radialGradient>';
    var moving = !(w.headset) && L.move;
    return '<svg class="pmascot" width="' + sz + '" height="' + sz + '" viewBox="0 0 100 100" aria-hidden="true"><defs>' + grad + '<clipPath id="' + id + 'c"><circle cx="50" cy="52" r="32"/></clipPath></defs>' +
      '<ellipse cx="50" cy="92" rx="26" ry="4" fill="#1B1F3B" opacity=".12"/>' + back +
      '<circle cx="50" cy="52" r="34" fill="url(#' + id + 'g)" stroke="' + INK + '" stroke-width="4.5"/>' +
      '<g clip-path="url(#' + id + 'c)">' + patSVG(L.pattern, dark) + '</g>' +
      '<ellipse cx="36" cy="32" rx="10" ry="6" fill="#fff" opacity=".55" transform="rotate(-30 36 32)"/><circle cx="26" cy="42" r="2.5" fill="#fff" opacity=".6"/>' +
      cheekSVG(L.cheek) + eyesSVG(L.eyes, dark) + mouthSVG(L.mouth, dark) + (moving ? moveSVG(L.move) : '') + ex + '</svg>';
  }
  function lookPicker() {
    var L = lookOf(), h = '';
    var grp = function (k, label, fn) { return '<div class="lkgrp"><p class="lkh">' + label + '</p><div class="lkrow">' + LOOK[k].map(function (o) { var on = L[k] === o[0]; return '<button class="lk' + (on ? ' on' : '') + '" data-act="look" data-k="' + k + '" data-v="' + o[0] + '" aria-pressed="' + on + '" title="' + o[1] + '">' + fn(o) + '<small>' + o[1] + '</small></button>'; }).join('') + '</div></div>'; };
    var mini = function (over) { return mascot(46, 3, over); };
    h += grp('body', '🎨 몸 색깔', function (o) { return mini({ body: o[0] }); });
    h += grp('eyes', '👀 눈', function (o) { return mini({ eyes: o[0] }); });
    h += grp('mouth', '👄 입', function (o) { return mini({ mouth: o[0] }); });
    h += grp('cheek', '🌸 볼', function (o) { return mini({ cheek: o[0] }); });
    h += grp('pattern', '✨ 무늬', function (o) { return mini({ pattern: o[0] }); });
    h += grp('move', '💨 움직임 표시', function (o) { return mini({ move: o[0] }); });
    return h;
  }

  /* ---------- 홈 ---------- */
  function destProgress(d) { var n = 0; d.steps.forEach(function (s, i) { if (S.done[d.id] && S.done[d.id][i]) n++; }); return n; }
  var HTAB = 'trip';
  function viewHome(tab) {
    if (tab && ['trip', 'pass', 'bag', 'me', 'rank'].indexOf(tab) >= 0) HTAB = tab;
    var P = { trip: '', pass: '', bag: '', me: '', rank: '' };
    badges();
    var ri = rankIdx(), r = T.ranks[ri], n = stampCount(), next = T.ranks[ri + 1], nx = '';
    if (next) { var needM = Math.max(0, next.min - S.miles), needS = Math.max(0, (next.st || 0) - n); nx = '<b>' + next.name + '</b>까지 ' + [needM ? needM + ' 마일' : '', needS ? '도장 ' + needS + '개' : ''].filter(Boolean).join(', ') + ' 남았어요'; } else nx = '가장 높은 등급이에요!';
    var lo = r.min, hi = next ? next.min : r.min + 1, pc = next ? Math.min(100, (S.miles - lo) / (hi - lo) * 100) : 100;
    var h = '<header class="top"><div class="who">' + mascot(72) + '<div><a class="rk" href="#home/rank">Lv.' + (ri + 1) + ' ' + r.name + ' ›</a><h1>' + esc(S.profile.name) + ' <small>' + esc(S.profile.cls) + '반 ' + esc(S.profile.num) + '번</small></h1></div><div class="mbox"><b>' + S.miles + '</b><span>마일</span></div><button class="btn sm outbtn" data-act="reset">나가기</button></div>' +
      '<div class="mbar" role="img" aria-label="다음 등급까지 진행"><i style="width:' + pc.toFixed(0) + '%"></i></div><p class="nx">' + nx + '</p></header><main class="home">' + (isG() ? '<p class="tbar"><b>🎩 참관 모드</b> 1~3차시를 잠금 없이 둘러보실 수 있어요. 활동하시면 학생처럼 마일이 쌓이고 여권에 도장이 찍혀요(이 기기에만 남고 학생 기록에는 들어가지 않아요). <a href="#teacher">1학년 ' + GCLS + '반 기록 보기</a> · <button class="linkbtn" data-act="tlogout">참관 끝내기</button></p>' : isT() ? '<p class="tbar"><b>교사 모드</b> 모든 장을 잠금 없이 넘길 수 있고, 마일과 기록은 쌓이지 않아요. <a href="#teacher">대표님 사무실</a> <button class="linkbtn" data-act="tlogout">교사 모드 끄기</button></p>' : '');
    P.pass += '<section class="card passport"><h2>내 입자 여권 <span class="cnt">도장 ' + n + ' / 9</span></h2><div class="pgrid">';
    ['01', '02', '03'].forEach(function (s) {
      P.pass += '<div class="prow"><div class="pstd"><b>' + T.stds[s].short + '</b><span>' + T.stds[s].code + '</span></div>' + stampHTML(s, 'see') + stampHTML(s, 'meas') + stampHTML(s, 'part') + '</div>';
    });
    P.pass += '</div><p class="tiny">도장은 성취기준마다 3개예요. <b>🧪 실험</b>: 직접 실험해서 변화를 확인하면 · <b>🔎 규칙</b>: 실험 결과에서 규칙을 찾아 문장으로 쓰면 · <b>⚛️ 입자</b>: 입자로 까닭을 설명하면 찍혀요. 출발 질문(예측)에는 도장이 없어요.</p></section>';
    P.pass += '<section class="card"><h2>📒 내 일반화 노트</h2><p class="tiny" style="margin:0 0 8px">앞 차시에서 찾은 규칙을 뒤 차시에서 입자로 다듬어요.</p><ol class="gnote">' + T.dests.filter(function (x) { return x.steps.some(function (y) { return y.type === 'gen'; }); }).map(function (x) { var gs = x.steps.filter(function (y) { return y.type === 'gen'; })[0], t = genText(S.gen[x.id]); return '<li><small>' + x.period + ' · ' + (gs.mode === 'tmp' ? '규칙 찾기' : '일반화') + '</small>' + (t ? esc(t) : '<em>아직 쓰지 않았어요</em>') + '</li>'; }).join('') + (S.bigtxt ? '<li class="big"><small>9차시 · 큰 질문에 답하기</small>' + esc(S.bigtxt) + '</li>' : '') + '</ol></section>';
    P.trip += '<section class="card bigq"><p class="cqlab">🧭 이번 여행의 큰 질문</p><p class="cqtx">' + T.big.q + '</p><p class="tiny">여행지마다 작은 탐구 질문에 답하며 문장을 다듬고, 마지막 자격시험 날 이 큰 질문에 내 말로 답해요. 내 문장은 ‘내 여권’에 모여요.</p></section>';
    P.trip += '<ol class="route">';
    T.dests.forEach(function (d) {
      var p = destProgress(d), tot = d.steps.length, fin = p >= tot;
      if (gLocked(d)) { P.trip += '<li><span class="dcard glock" style="--c:' + d.color + '" aria-disabled="true"><span class="dic">🔒</span><span class="dtx"><small>' + d.period + ' · ' + d.page + '</small><b>' + d.place + '</b><em>참관 모드에서는 3차시까지 볼 수 있어요</em></span></span></li>'; return; }
      P.trip += '<li><a class="dcard' + (fin ? ' fin' : '') + '" href="#d/' + d.id + '" style="--c:' + d.color + '"><span class="dic">' + d.icon + '</span><span class="dtx"><small>' + d.period + ' · ' + d.page + '</small><b>' + d.place + '</b><em' + (d.cq ? ' class="dcq" title="' + esc(d.title) + '">🧭 ' + d.cq : '>' + d.title) + '</em></span><span class="dpg">' + (fin ? '완료' : p + '/' + tot) + '</span></a></li>';
    });
    P.trip += '</ol>';
    P.trip += '<section class="card xpcard"><h2>📝 정기시험 연습실</h2><p>기체의 성질 단원을 <b>정기시험 형식</b>으로 연습해요. 선택형 14문항을 한 문제씩 <b>조건 찾기 → ○/✕ 판단 → 답 고르기</b>로 풀고, 다 맞히면 <b>실전 모드</b>가 열려요. 논술형 2문항은 언제든 써 볼 수 있어요.</p>' + (S.xm && S.xm.pts ? '<p class="tiny">지금까지 연습 점수 <b>' + S.xm.pts + '점</b></p>' : '') + '<button class="btn pri" data-act="xprac">연습실 들어가기 →</button></section>';
    var got = BADGES.filter(function (b) { return S.badges[b.id]; }).length;
    P.bag += '<section class="card"><h2>여행 가방 <span class="cnt">' + got + ' / ' + BADGES.length + '</span></h2><p class="tiny" style="margin:0 0 10px">여행지를 마치면 스티커를, 특별한 일을 해내면 배지를 얻어요. 눌러서 조건을 볼 수 있어요.</p><div class="bgrid">' +
      BADGES.map(function (b) { var on = S.badges[b.id]; return '<button class="bdg' + (on ? ' on' : '') + '" data-act="bdg" data-n="' + esc(b.n) + '" data-d="' + esc(b.d) + '" aria-label="' + esc(b.n) + (on ? ' 획득' : ' 아직') + '"><span>' + (on ? b.ic : '❔') + '</span><small>' + b.n + '</small></button>'; }).join('') + '</div><p class="tiny" id="bdgmsg" aria-live="polite"></p></section>';
    P.me += '<section class="card"><h2>내 입자 꾸미기</h2><div class="wearbox"><div class="wearme">' + mascot(140, 2) + (PREV ? '<small>미리 보기</small>' : '') + '<div class="lkbtns"><button class="btn sm" data-act="lookrand">🎲 아무거나</button><button class="btn sm ghost" data-act="lookreset">↺ 처음 모습</button></div></div><div class="lkall">' + lookPicker() + '</div></div>' +
      '<p class="tiny">기체 입자는 쉬지 않고 움직여요. 💨 움직임 표시는 그 움직임을 나타내는 선이에요. 모양과 색은 꾸미기일 뿐, 진짜 입자는 아주 작아서 색도 얼굴도 없어요.</p></section>' +
      '<section class="card"><h2>여행 아이템 <span class="cnt">등급이 오르면 열려요</span></h2><div class="wearlist">' +
      T.items.map(function (it) { var open = ri >= it.at || isT(); return '<button class="wr' + (S.wear[it.id] ? ' on' : '') + '" data-act="wear" data-id="' + it.id + '" data-lock="' + (open ? '' : '1') + '" aria-pressed="' + !!S.wear[it.id] + '">' + (open ? '' : '🔒 ') + it.name + (open ? '' : '<small>Lv.' + (it.at + 1) + '</small>') + '</button>'; }).join('') + '</div><p class="tiny">' + (PREV ? '잠긴 아이템을 미리 보고 있어요. 등급이 오르면 쓸 수 있어요.' : '🔒 잠긴 아이템도 누르면 어떤 모습인지 미리 볼 수 있어요.') + '</p></section>';
    P.rank += '<section class="card lvnow"><div class="lvface">' + mascot(96) + '</div><div><p class="rk">지금 내 등급</p><h2>Lv.' + (ri + 1) + ' ' + r.name + '</h2><p>' + nx + '</p><div class="mbar dark"><i style="width:' + pc.toFixed(0) + '%"></i></div><p class="tiny">' + S.miles + ' 마일 · 도장 ' + n + '개</p></div></section>';
    P.rank += '<section class="card"><h2>마일은 이렇게 모아요</h2><ul class="earn">' + [['🗝️', '안내 카드의 빈칸을 모두 열기', '+2'], ['🔮', '출발 질문에 예측하기 (맞았는지는 돌아보기에서)', '+2'], ['📝', '문제를 한 번에 맞히기', '+3 (틀리면 +1)'], ['🧾', '정기시험 연습실 (처음에 맞히면 2점·다시 풀어 맞히면 1점·논술 제출 3점·실전 첫 제출은 맞힌 수만큼)', '연습 점수만큼'], ['🔥', '3번, 5번 연속으로 맞히기', '+3, +5'], ['🔬', '실험 활동 마치기 (점토, 입자 모형, 그래프, 입자로 설명하기)', '+6 ~ +10'], ['🗣️', '여행 안내 한 줄 쓰기', '+6'], ['📘', '도장 받기', '+10'], ['🎓', '자격시험', '맞힌 문항 × 2']].map(function (x) { return '<li><span>' + x[0] + '</span><div>' + x[1] + '</div><b>' + x[2] + '</b></li>'; }).join('') + '</ul></section>';
    P.rank += '<section class="card"><h2>등급과 선물</h2><ol class="rklist">' + T.ranks.map(function (x, j) { var gift = T.items.filter(function (it) { return it.at === j; }).map(function (it) { return '🎁 ' + it.name; }); if (j === 7 && CFG.COUPONS !== false) gift.push('🎟️ 쿠폰'); return '<li class="' + (j === ri ? 'cur' : j < ri ? 'past' : '') + '"><span class="lv">' + (j < ri ? '✓ ' : '') + 'Lv.' + (j + 1) + '</span><b>' + x.name + (gift.length ? '<em>' + gift.join(' · ') + '</em>' : '') + '</b><span class="rq">' + x.min + ' 마일' + (x.st ? ' · 도장 ' + x.st + '개' : '') + '</span></li>'; }).join('') + '</ol><p class="tiny">Lv.6부터는 마일만으로는 오를 수 없어요. 입자로 설명해서 도장을 모아야 해요.</p></section>';
    if (CFG.COUPONS !== false) P.me += '<section class="card"><h2>대표님 쿠폰</h2><ul class="cpn">' + T.coupons.map(function (c) { var ok = couponOK(c.id); return '<li class="' + (ok ? 'on' : '') + '"><span>' + (ok ? '🎟️' : '🔒') + '</span><div><b>' + c.name + '</b><small>' + c.cond + '</small></div><em>' + (ok ? '대표님께 보여 주세요' : '아직') + '</em></li>'; }).join('') + '</ul></section>';
    if (S.exam) P.pass += '<section class="card"><h2>자격시험 기록</h2><p>최고 점수 <b>' + S.exam.best + ' / ' + S.exam.total + '</b>' + (S.exam.best >= 14 ? ' · 입자 가이드 자격 취득' : '') + '</p></section>';
    var tabs = [['trip', '🗺️ 여행 일정'], ['pass', '📘 내 여권 ' + n + '/9'], ['bag', '🧳 여행 가방 ' + got + '/' + BADGES.length], ['me', '😀 내 입자'], ['rank', '🎖️ 등급 안내']];
    h += '<nav class="htabs" aria-label="메뉴">' + tabs.map(function (t) { return '<a href="#home/' + t[0] + '" class="' + (HTAB === t[0] ? 'on' : '') + '"' + (HTAB === t[0] ? ' aria-current="page"' : '') + '>' + t[1] + '</a>'; }).join('') + '</nav>' + P[HTAB];
    h += '<p class="tlink">' + (isG() ? '' : '<a href="#teacher">대표님 사무실</a> · ') + '<button class="linkbtn" data-act="reset"' + (CFG.API_URL ? '' : ' data-wipe="1"') + '>' + (CFG.API_URL ? '나가기 (다른 사람이 쓰기)' : '기록 지우고 새로 시작') + '</button></p></main>';
    app.innerHTML = h;
  }

  /* ---------- 여행지 ---------- */
  function markDone(d, i) {
    S.done[d.id] = S.done[d.id] || {};
    if (S.done[d.id][i]) return;
    S.done[d.id][i] = Date.now(); save();
    var st = d.steps[i]; mile('s.' + d.id + '.' + i, { exp: 4, presslab: 6, tlab: 6, sim: 6, data: 10, vac: 10, pumpsim: 6, chain: 8, line: 6, booth: 6, gen: 8, debate: 4, reflect: 3, bigidea: 8 }[st.type] || 0);
    if (st.stamp && d.std && (!st.stampAll || d.steps.every(function (x, k) { return x.stamp !== st.stamp || S.done[d.id][k]; }))) award(d.std, st.stamp); // stampAll: 같은 도장 단계를 모두 마쳐야
    syncProgress();
  }
  var ROAD = ['관계 맺기', '집중하기', '조사하기', '조직하기', '일반화하기', '전이하기', '성찰하기']; // 개념기반 탐구 단계 (Marschall & French)
  function roadIdx(sl, st) {
    if (sl.k === 'q') return 0; if (sl.k === 'pq') return 5;
    if (sl.k === 'card') return st && st.grp ? 2 : 1;
    if (sl.k === 'ex' || sl.k === 'labs' || sl.k === 'expa' || sl.k === 'expb') return 2;
    if (!st) return -1; var t = st.type;
    if (t === 'motion') return st.road != null ? st.road : 3;
    if (t === 'presslab' || t === 'tlab' || t === 'data' || t === 'vac' || t === 'exp' || t === 'booth' || t === 'pick') return 2; if (t === 'sim' || t === 'pumpsim' || t === 'chain') return 3; if (t === 'gen' || t === 'debate') return 4; if (t === 'line' || t === 'quiz' || t === 'exam' || t === 'bigidea') return 5; if (t === 'reflect') return 6; return -1;
  }
  function slStage(d, s) { return roadIdx(s, s.si != null ? d.steps[s.si] : null); }
  function grpName(d, s) { var st = s.si != null ? d.steps[s.si] : null; if (s.k === 'ex') return '생활 속 예'; if (s.k === 'labs') return '실험 목록'; if (st && st.grp) return st.grp; if (st && st.type === 'exp' && T.exps[st.code]) return T.exps[st.code].title; return st ? st.title : ''; }
  function grpKey(s) { var st = s.si != null && cur.dest ? cur.dest.steps[s.si] : null; if (st && st.grp) return 'g:' + st.grp; return s.si + (s.k === 'ex' ? 'x' : s.k === 'labs' ? 'l' : ''); }
  function roadHTML(sl, st) {
    var r = roadIdx(sl, st); if (r < 0) return '';
    var d = cur.dest, all = cur.slides || [], cnt = ROAD.map(function () { return 0; });
    all.forEach(function (s) { var x = slStage(d, s); if (x >= 0) cnt[x]++; });
    var h = '<ol class="road" aria-label="오늘의 길">' + ROAD.map(function (n, j) { return '<li class="' + (j < r ? 'past' : j === r ? 'now' : '') + (cnt[j] ? '' : ' none') + '"' + (j === r ? ' aria-current="step"' : '') + '><button data-act="road" data-r="' + j + '">' + n + (cnt[j] ? ' <small>' + cnt[j] + '장</small>' : '') + '</button></li>'; }).join('') + '</ol>';
    var gs = [], gm = {};
    all.forEach(function (s, x) { if (slStage(d, s) !== r) return; var key = grpKey(s); if (!gm[key]) { gm[key] = { name: grpName(d, s), first: x, idx: [] }; gs.push(gm[key]); } gm[key].idx.push(x); });
    if (gs.length > 1 || (gs[0] && gs[0].idx.length > 1)) {
      h += '<div class="subroad" aria-label="' + ROAD[r] + ' 구성">' + gs.map(function (g, gi) {
        var here = g.idx.indexOf(cur.slide), done = g.idx.every(function (x) { return slideDone(d, all[x]); });
        var num = r === 2 && gs.length > 1 ? ROAD[r] + (gi + 1) + ' · ' : '';
        return '<button class="' + (here >= 0 ? 'on' : '') + (done ? ' ok' : '') + '" data-act="roadg" data-t="' + g.first + '">' + (done ? '✓ ' : '') + num + esc(g.name) + ' <small>' + (here >= 0 ? (here + 1) + '/' : '') + g.idx.length + '장</small></button>';
      }).join('') + '</div>';
    }
    return h;
  }
  function slideGo(t) {
    var d = cur.dest, sl = cur.slides; if (!d || !sl || t === cur.slide) return;
    if (!isT() && !d.open) for (var y = 0; y < t; y++) if (!slideDone(d, sl[y])) { chip('앞 단계를 먼저 마쳐야 갈 수 있어요'); if (y < cur.slide) location.hash = '#d/' + d.id + '/' + y; return; }
    location.hash = '#d/' + d.id + '/' + t;
  }
  function roadGo(j) {
    var d = cur.dest, sl = cur.slides; if (!d || !sl) return;
    var t = -1; for (var x = 0; x < sl.length; x++) if (roadIdx(sl[x], sl[x].si != null ? d.steps[sl[x].si] : null) === j) { t = x; break; }
    if (t < 0) { chip('이번 차시에는 ‘' + ROAD[j] + '’ 단계가 없어요'); return; }
    if (t === cur.slide) return;
    if (!isT() && !d.open) for (var y = 0; y < t; y++) if (!slideDone(d, sl[y])) { chip('앞 단계를 먼저 마쳐야 갈 수 있어요'); if (y < cur.slide) location.hash = '#d/' + d.id + '/' + y; return; }
    location.hash = '#d/' + d.id + '/' + t;
  }
  function sumHTML(d) {
    var gs = d.steps.filter(function (x) { return x.type === 'gen'; })[0], my = gs && genText(S.gen[d.id]), full = gs && gs.mode !== 'tmp';
    var mine = my ? '<article class="bigcard mygen"><h3>📒 ' + (full ? '내가 만든 일반화' : '내가 찾은 규칙') + '</h3><p>“' + esc(my) + '”</p></article>' : '';
    if (!d.sum) return mine;
    if (full) return mine + '<article class="bigcard sumcard"><h3>📘 가이드 노트 · 오늘 배운 것</h3>' + (mine ? '<p class="tiny">이 세 줄이 선배 가이드가 정리한 노트예요. 위의 내 문장과 비교해서 빠진 것이 있는지 찾아봐요.</p>' : '<p class="tiny">이 세 줄이 선배 가이드가 정리한 노트예요. ‘일반화하기’에서 내 문장을 쓰면 위에 함께 보여요.</p>') + '<ol>' + d.sum.map(function (l) { return '<li>' + esc(l).replace(/\[([^\]]+)\]/g, '<b>$1</b>') + '</li>'; }).join('') + '</ol></article>';
    var k = 'sum.' + d.id, done = S.seen[k];
    return mine + '<article class="bigcard sumcard"><h3>오늘 배운 것</h3><ol>' + d.sum.map(function (l) { return '<li>' + esc(l).replace(/\[([^\]]+)\]/g, function (m, w) { return done ? '<b class="blank on">' + w + '</b>' : '<b class="blank" data-act="sblank" role="button" tabindex="0">' + w + '</b>'; }) + '</li>'; }).join('') + '</ol>' + (done ? '' : '<p class="tiny">노란 칸을 눌러 확인해요.</p>') + '</article>';
  }
  function isDone(d, i) { return !!(S.done[d.id] && S.done[d.id][i]); }
  function stepOrder(d) { // 'after'가 있는 단계는 그 번호 단계 바로 뒤에 보여 준다 (단계 번호 자체는 그대로)
    var o = []; d.steps.forEach(function (st, si) { if (st.after == null) { o.push(si); var af = []; d.steps.forEach(function (s2, j) { if (s2.after === si) af.push(j); }); af.sort(function (x, y) { return (d.steps[x].ord || 0) - (d.steps[y].ord || 0) || x - y; }); af.forEach(function (j) { o.push(j); }); } }); return o; // 같은 단계 뒤에 여럿이면 ord가 작은 것부터
  }
  function ckey(d, st) { return d.id + (st && st.ck ? '.' + st.ck : ''); }
  function buildSlides(d) {
    var a = [{ k: 'hero' }];
    stepOrder(d).forEach(function (si) { var st = d.steps[si];
      if (st.type === 'predict') st.items.forEach(function (it, j) { a.push({ k: 'q', si: si, j: j, n: st.items.length }); });
      else if (st.type === 'cards') { st.cards.forEach(function (c, j) { a.push({ k: 'card', si: si, j: j, n: st.cards.length }); }); if (st.examples) a.push({ k: 'ex', si: si }); if (st.labs) a.push({ k: 'labs', si: si }); }
      else if (st.type === 'quiz' && !st.live) st.ids.forEach(function (id, j) { a.push({ k: 'pq', si: si, j: j, id: id, n: st.ids.length }); });
      else if (st.type === 'exp') { a.push({ k: 'expa', si: si }); a.push({ k: 'expb', si: si }); }
      else a.push({ k: 'whole', si: si });
    });
    a.push({ k: 'clear' }); return a;
  }
  function covered(d, st, j) { return st.cover != null && j >= st.cover && !isT() && !S.seen[d.id + '.uncover']; }
  function slideDone(d, sl) {
    var st = sl.si != null ? d.steps[sl.si] : null;
    if (sl.k === 'q') return !!S.ans[pfx(d, sl.si) + sl.j];
    if (sl.k === 'pq') return !!S.ans['p.' + sl.id];
    if (sl.k === 'card') return !!S.seen[pfx(d, sl.si) + sl.j] || (st && st.cover != null && sl.j >= st.cover);
    if (sl.k === 'whole') return DONE[st.type](d, st, sl.si);
    if (sl.k === 'expa') return !!S.seen[pfx(d, sl.si) + 'ea'];
    if (sl.k === 'expb') return expbDone(d, st, sl.si);
    return true;
  }
  function teacherResetDest(d) { // 교사 모드: 그 여행지를 다시 들어오면(목록에서 새로 클릭) 방금 눌러 본 기록을 지운다
    if (S.team) delete S.team[d.id]; delete S.done[d.id]; delete S.refl[d.id]; delete S.deb[d.id]; delete S.gen[d.id]; delete S.lines[d.id];
    Object.keys(S.seen).forEach(function (k) { if (k.indexOf(d.id + '.') === 0 || k === 'sum.' + d.id) delete S.seen[k]; });
    Object.keys(S.ans).forEach(function (k) { if (k.indexOf(d.id + '.') === 0) delete S.ans[k]; });
    Object.keys(S.chain).forEach(function (k) { if (k === d.id || k.indexOf(d.id + '.') === 0) delete S.chain[k]; });
    d.steps.forEach(function (st) {
      if (st.type === 'presslab') delete S.lab.press;
      else if (st.type === 'vac') delete S.lab.vac;
      else if (st.type === 'pumpsim') delete S.lab.pump;
      else if (st.type === 'tlab') delete S.lab.tlab;
      else if (st.type === 'data') delete S.data[st.kind];
      else if (st.type === 'quiz') st.ids.forEach(function (id) { delete S.ans['p.' + id]; });
      else if (st.type === 'bigidea') S.bigtxt = '';
    });
  }
  function viewDest(d, k) {
    S.pos = S.pos || {}; S.seen = S.seen || {};
    var slides = buildSlides(d);
    if (k < 0 && isTP()) teacherResetDest(d); // 참관 선생님은 한 활동이 남아야 도장·마일이 이어진다
    if (k < 0) k = isTP() ? 0 : (S.pos[d.id] || 0);
    if (k >= slides.length) k = slides.length - 1;
    S.pos[d.id] = k; save();
    var sl = slides[k], st = sl.si != null ? d.steps[sl.si] : null, body = '', kick = st ? st.title + (sl.n > 1 ? ' ' + (sl.j + 1) + ' / ' + sl.n : '') : '';
    cur = { dest: d, step: sl.si, slide: k, slides: slides, sl: sl };
    var cvEnd = -1; slides.forEach(function (q, x) { var qs = q.si != null ? d.steps[q.si] : null; if (q.k === 'card' && qs && qs.cover != null) cvEnd = x; });
    if (cvEnd >= 0 && k > cvEnd && !isT() && !S.seen[d.id + '.uncover']) { S.seen[d.id + '.uncover'] = 1; save(); } // 집중하기를 지나 앞으로 나간 뒤에는 가렸던 카드를 다시 볼 수 있다
    if (sl.k !== 'hero' && sl.k !== 'clear') body = roadHTML(sl, st);
    if (sl.k === 'hero') body = '<div class="hero"><div class="hic">' + d.icon + '</div><p class="s-kicker">' + d.period + ' · ' + d.page + '</p><h1 class="s-title">' + d.place + '</h1><p class="hsub">' + d.title + '</p>' + (d.video ? '<div class="hvbox"><video class="hvid" src="' + d.video + '" autoplay muted loop playsinline preload="auto" aria-label="' + esc(d.place) + ' 도입 영상"></video><button class="hvsnd" type="button" data-act="vsound">🔊 소리 켜기</button></div>' : '') + '<p class="hintro">' + d.intro + '</p>' + (d.cq ? '<div class="cqbox"><span>🧭 오늘의 탐구 질문</span><b>' + d.cq + '</b></div>' : '') + (d.std ? '<p class="hstd"><b>' + T.stds[d.std].code + '</b> ' + T.stds[d.std].text + '</p>' : '') + '</div>';
    else if (sl.k === 'q') body += '<p class="s-kicker">' + kick + '</p>' + (st.note ? '<p class="note">' + st.note + '</p>' : '') + mcq(pfx(d, sl.si) + sl.j, st.items[sl.j], 'free', 0);
    else if (sl.k === 'pq') body += '<p class="s-kicker">' + kick + '</p>' + mcq('p.' + sl.id, T.pool[sl.id], 'quiz', 0);
    else if (sl.k === 'card') {
      var c = st.cards[sl.j], seen = S.seen[pfx(d, sl.si) + sl.j];
      if (covered(d, st, sl.j)) body += '<p class="s-kicker">' + kick + '</p><article class="bigcard lookup"><div class="luic">👀</div><h2 class="s-title">고개를 들어 선생님을 봐요</h2><p class="s-body">' + (c.lq ? '선생님 설명을 잘 듣고, 아래 질문에 답해요.' : '지금은 선생님이 설명하는 시간이에요. 태블릿은 잠시 내려놓고, 선생님과 큰 화면에 집중해요.') + '</p>' + (c.lq ? '<div class="lqbox"><p class="lqh">🎧 듣고 골라요</p>' + mcq(pfx(d, sl.si) + 'lq' + sl.j, c.lq, 'retry', 0) + '</div>' : '') + '<p class="tiny">선생님이 넘기라고 하면 ‘다음 ▶’을 눌러요. 수업에서 이 부분을 지나간 뒤에는 다시 와서 내용을 볼 수 있어요.</p></article>';
      else body += '<p class="s-kicker">' + kick + '</p><article class="bigcard"><h2 class="s-title">' + c.h + '</h2><p class="s-body">' + (seen ? c.b : c.b.replace(/<b>/g, '<b class="blank" data-act="blank" role="button" tabindex="0">')) + '</p>' + (c.lq && isT() ? '<div class="tlq"><p class="tlqh">🎧 설명 뒤 학생 화면 질문</p>' + (isTP() && CFG.API_URL ? '<p class="tlqlive" id="tlqlive" data-k="' + pfx(d, sl.si) + 'lq' + sl.j + '" data-a="' + c.lq.a + '" data-n="' + c.lq.opts.length + '">학생 응답 불러오는 중…</p>' : '') + '<p class="tlqq">' + c.lq.q + '</p><ol>' + c.lq.opts.map(function (o, x) { return '<li' + (x === c.lq.a ? ' class="ok"' : '') + '>' + o + (x === c.lq.a ? ' ✓' : '') + '</li>'; }).join('') + '</ol></div>' : '') + '</article>';
    }
    else if (sl.k === 'ex') body += exSimHTML(d, st, sl.si);
    else if (sl.k === 'expa') body += expaHTML(d, st, sl.si);
    else if (sl.k === 'expb') body += expbHTML(d, st, sl.si);
    else if (sl.k === 'labs') body += '<p class="s-kicker">' + st.title + ' · 오늘 수업에서 하는 실험</p>' + labsHTML(st);
    else if (sl.k === 'clear') {
      var got = d.std ? ['see', 'meas', 'part'].map(function (x) { return stampHTML(d.std, x); }).join('') : '', ni = T.dests.indexOf(d) + 1, nd = T.dests[ni];
      body = '<div class="hero"><div class="hic">🏁</div><h1 class="s-title">' + d.place + ' 여행 끝!</h1>' + sumHTML(d) + (d.std ? '<p class="hsub">' + T.stds[d.std].short + ' 도장</p><div class="clr">' + got + '</div>' : '') + '<div class="btns ctr">' + (nd ? '<a class="btn yel" href="#d/' + nd.id + '/0">다음 여행지: ' + nd.icon + ' ' + nd.place + '</a>' : '') + '<a class="btn" href="#home">내 여권 보기</a></div></div>';
    }
    else body += expSwitch(d, st) + '<p class="s-kicker">' + kick + '</p>' + (st.stamp && d.std ? '<p class="goal" style="--c:' + T.kinds[st.stamp].color + '">' + (S.stamps[d.std] && S.stamps[d.std][st.stamp] ? '‘' + T.kinds[st.stamp].name + '’ 도장은 이미 받았어요 ✓' : (st.stampAll ? (st.stampNote || '같은 도장이 걸린 활동을 모두 마치면') + ' <b>‘' + T.kinds[st.stamp].name + '’ 도장</b>을 받아요.' : '이 활동을 마치면 <b>‘' + T.kinds[st.stamp].name + '’ 도장</b>을 받아요.')) + '</p>' : '') + (st.note ? '<p class="note">' + st.note + '</p>' : '') + '<div id="stepbody">' + STEP[st.type](d, st, sl.si) + '</div>';
    app.innerHTML = '<div class="stage" style="--c:' + d.color + '" data-kind="' + sl.k + '" data-type="' + (st ? st.type : '') + '" data-si="' + (sl.si == null ? '' : sl.si) + '" data-j="' + (sl.j == null ? '' : sl.j) + '" data-id="' + (sl.id || '') + '">' +
      '<div class="stg-top"><a class="btn sm exit" href="#home">✕ 나가기</a><span class="ttl">' + d.icon + ' ' + d.period + ' · ' + d.place + '</span><span class="mtop" aria-label="모은 마일">🧳 <b id="mcount">' + S.miles + '</b></span><span class="num">' + (k + 1) + ' / ' + slides.length + '</span></div>' +
      '<div class="pbar"><i style="width:' + ((k + 1) / slides.length * 100).toFixed(1) + '%"></i></div>' +
      '<div class="stg-body" id="stgbody"><div class="slide t-' + sl.k + (st ? ' y-' + st.type : '') + '">' + body + '</div></div>' +
      '<div class="stg-nav"><button class="btn prev" data-act="go" data-d="-1"' + (k === 0 ? ' disabled' : '') + '>◀ 이전</button><span class="hintkey" id="hintkey"></span><button class="btn pri next" data-act="go" data-d="1" id="next">' + (k === slides.length - 1 ? '여권으로 🏁' : '다음 ▶') + '</button></div></div>';
    if (sl.k === 'whole' && AFTER[st.type]) AFTER[st.type](d, st, sl.si);
    if (sl.k === 'ex') exSimInit(d, st, sl.si);
    if (d.id === 'T3' && sl.k === 'hero' && isT() && !isG() && CFG.OPEN_CLASS) { // 공개 수업 쉬는 시간 화면: config.js의 OPEN_CLASS를 켠 교사 화면에서만
      var hb = $('.hero'); if (hb) { var bb = document.createElement('button'); bb.type = 'button'; bb.className = 'btn sm brkbtn'; bb.textContent = '☕ 쉬는 시간 화면 띄우기'; bb.addEventListener('click', brkShow); hb.appendChild(bb); }
      if (!sessionStorage.getItem('gastrip.brk')) { sessionStorage.setItem('gastrip.brk', '1'); brkShow(); }
    }
    clearInterval(LQ_T); if ($('#tlqlive')) { lqPoll(); LQ_T = setInterval(lqPoll, liveFast() ? 1000 : 4000); }
    clearInterval(WR_T); if (isTP() && CFG.API_URL && st && WRK[st.type] && sl.k === 'whole') { var sb = $('.slide'); if (sb) { var wd = document.createElement('div'); wd.className = 'card twr'; wd.id = 'twr'; wd.dataset.k = WRK[st.type]; wd.dataset.d = d.id; wd.innerHTML = '<p class="h4">📝 학생 글 바로 보기</p><p class="tiny">불러오는 중…</p>'; sb.appendChild(wd); wrPoll(); WR_T = setInterval(wrPoll, liveFast() ? 1500 : 5000); } }
    var be = $('#stgbody'), tx = null, ty = null;
    be.addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
    be.addEventListener('touchend', function (e) { if (tx === null) return; var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6 && !e.target.closest('textarea,input,select,canvas,svg,.tbl')) go(dx < 0 ? 1 : -1); tx = null; }, { passive: true });
    check();
  }
  // 교사 화면: 설명 카드의 '듣고 골라요' 질문에 학생들이 답했는지 4초마다 본다 (접속 신호 캐시만 읽음, 이름 대신 번호)
  var LQ_T = null, LQ_BUSY = 0, WR_T = null, WR_BUSY = 0, WRK = { gen: 'gen', debate: 'deb', line: 'line', reflect: 'refl' };
  function wrPoll() { // 교사 화면: 일반화·생각 나누기·처음 질문으로 돌아가기·돌아보기 장에서 학생 글을 5초마다 (번호만)
    var el = $('#twr'); if (!el) { clearInterval(WR_T); return; } if (WR_BUSY) return; WR_BUSY = 1;
    var cls = (typeof SY !== 'undefined' && SY && SY.on && SY.cls) ? SY.cls : ((typeof TS !== 'undefined' && TS && TS.cls) || '1'), k = el.dataset.k, id = el.dataset.d;
    var dd = T.dests.filter(function (x) { return x.id === id; })[0], dst = dd && dd.steps.filter(function (x) { return x.type === 'debate'; })[0];
    liveReq(cls).then(function (res) {
      WR_BUSY = 0; var e2 = $('#twr'); if (!e2 || e2.dataset.k !== k) return;
      if (!res || res.error) { e2.innerHTML = '<p class="h4">📝 학생 글 바로 보기</p><p class="tiny">불러오지 못했어요' + (res && res.error ? ' (' + esc(res.error) + ')' : '') + '</p>'; return; }
      var rows = (res.rows || []).slice().sort(function (a, b) { return a.num - b.num; }), li = '', n = 0, cnt = k === 'deb' && dst && dst.opts ? dst.opts.map(function () { return 0; }) : null;
      rows.forEach(function (r) {
        var w = r.val && r.val.wr; if (!w || w.d !== id || !w[k]) return; var tx;
        if (k === 'deb') { if (cnt && w.deb.p != null) cnt[w.deb.p]++; tx = (w.deb.p != null && dst ? '<em>' + esc(dst.opts[w.deb.p]) + '</em> ' : '') + esc(w.deb.w || ''); }
        else tx = esc(w[k]);
        n++; li += '<li><b>' + esc(r.num) + '번</b> ' + tx + '</li>';
      });
      e2.innerHTML = '<p class="h4">📝 학생 글 바로 보기 <small>' + cls + '반 · ' + n + '명 · ' + (liveFast() ? '바로바로 새로' : '5초마다 새로') + '</small></p>' +
        (cnt && n ? '<p class="tiny">' + dst.opts.map(function (o, j) { return esc(o) + ' ' + cnt[j] + '명'; }).join(' · ') + '</p>' : '') +
        '<ul class="plain twrl">' + (li || '<li class="none">아직 쓴 학생이 없어요.</li>') + '</ul>';
    }).catch(function () { WR_BUSY = 0; });
  }
  function lqPoll() {
    var el = $('#tlqlive'); if (!el) { clearInterval(LQ_T); return; } if (LQ_BUSY) return; LQ_BUSY = 1;
    var cls = (typeof SY !== 'undefined' && SY && SY.on && SY.cls) ? SY.cls : ((typeof TS !== 'undefined' && TS && TS.cls) || '1'), k = el.dataset.k, A = +el.dataset.a, N = +el.dataset.n;
    liveReq(cls).then(function (res) {
      LQ_BUSY = 0; var e2 = $('#tlqlive'); if (!e2 || e2.dataset.k !== k) return;
      if (!res || res.error) { e2.textContent = '학생 응답을 불러오지 못했어요' + (res && res.error ? ' (' + res.error + ')' : ''); return; }
      var rows = (res.rows || []).filter(function (r) { return r.val && r.val.v !== 0; }), here = [], ans = 0, ok = 0, cnt = [], wait = [], away = 0;
      for (var i = 0; i < N; i++) cnt.push(0);
      rows.forEach(function (r) { var q = r.val.lq; if (!q || q.q !== k) { away++; return; } here.push(r); if (q.c == null) { wait.push(r.num); return; } ans++; cnt[q.c]++; if (q.c === A) ok++; });
      wait.sort(function (a, b) { return a - b; });
      e2.innerHTML = '<b>' + cls + '반 응답 ' + ans + ' / ' + here.length + '명</b>' + (ans ? ' · 정답 ' + ok + '명 · ' + cnt.map(function (n, j) { return '①②③④⑤'[j] + ' ' + n; }).join('  ') : '') +
        (wait.length ? '<br>아직: ' + wait.join(', ') + '번' : (here.length ? '<br>이 카드의 학생은 모두 답했어요 ✓' : '')) + (away ? '<br><span class="tiny">다른 화면에 있는 학생 ' + away + '명</span>' : '');
    }).catch(function () { LQ_BUSY = 0; var e2 = $('#tlqlive'); if (e2) e2.textContent = '학생 응답을 불러오지 못했어요 (인터넷 연결 확인)'; });
  }
  // 3차시 공개 수업 쉬는 시간에 TV에 띄워 두는 화면
  var BRK = null;
  function brkShow() {
    if ($('#brk')) return;
    var t0 = '14:25'; try { t0 = localStorage.getItem('gastrip.brkt') || t0; } catch (e) { } // 공개 수업 6교시 시작 14:25
    var ov = document.createElement('div'); ov.id = 'brk'; ov.className = 'brk'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '쉬는 시간 화면');
    ov.innerHTML = '<canvas class="brkc" aria-hidden="true"></canvas><div class="brkin">' +
      '<p class="brk1">📡 통통 입자 여행 · 3차시 센서 연구소</p>' +
      '<h1 class="brkt">기체의 부피를 바꾸면 압력은 왜 달라질까?</h1>' +
      '<p class="brk2">무선 센서와 바이브코딩 웹앱 활용 탐구 · 고천중학교 1학년 과학</p>' +
      '<div class="brkmid"><div class="brkclk"><b id="brkclk">--:--</b><span id="brkcd"></span></div><figure class="brkqr"><img src="media/qr-app.svg" alt="통통 입자 여행 주소 QR 코드"><figcaption>📱 통통 입자 여행<br><small>syjh0412.github.io/gas-trip</small></figcaption></figure></div>' +
      '<div class="brkcols"><section><h2>🧳 입자 가이드 여러분</h2><ul><li>태블릿에서 <b>통통 입자 여행</b>을 열고 <b>📡 3차시 센서 연구소</b>에 들어가 기다려요.</li><li>모둠 자리에 앉아 <b>A팀(💉 주사기)</b>과 <b>B팀(🎈 감압 용기)</b>을 정해 둬요.</li><li>실험 기구와 센서는 대표님 안내가 있을 때까지 만지지 않아요.</li></ul></section>' +
      '<section><h2>🙇 참관해 주신 선생님께</h2><ul><li>2026. 11. 30.(월) 6교시 <b>14:25</b> · 3층 과학실</li><li>학생들이 쓰는 웹앱을 <b>참관 모드</b>로 함께 보실 수 있어요.</li><li>수업 나눔 <b>15:20~15:50</b> (희망하시는 분)</li></ul></section></div>' +
      '<div class="brkbar"><label>수업 시작 시각 <input type="text" id="brktm" inputmode="numeric" maxlength="5" placeholder="14:25" value="' + esc(t0) + '"></label><button type="button" class="btn sm" id="brkfs">⛶ 전체 화면</button><button type="button" class="btn yel" id="brkgo">수업 시작 ▶</button></div></div>';
    document.body.appendChild(ov);
    var cv = ov.querySelector('.brkc'), g = cv.getContext('2d'), P = [], fl = [], raf = 0, W = 0, H = 0, last = performance.now();
    var red = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function fit() { var r = Math.min(2, window.devicePixelRatio || 1); W = ov.clientWidth; H = ov.clientHeight; cv.width = W * r; cv.height = H * r; g.setTransform(r, 0, 0, r, 0, 0); }
    fit(); for (var i = 0; i < 46; i++) { var an = Math.random() * 6.283, sp = 60 + Math.random() * 40; P.push({ x: Math.random() * W, y: Math.random() * H, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp }); }
    function frame(now) {
      raf = requestAnimationFrame(frame); var dt = Math.min(0.05, (now - last) / 1000); last = now; if (red) dt = 0;
      g.clearRect(0, 0, W, H);
      P.forEach(function (p) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.x < 10) { p.x = 10; p.vx = Math.abs(p.vx); fl.push({ x: 4, y: p.y, t: 0 }); } if (p.x > W - 10) { p.x = W - 10; p.vx = -Math.abs(p.vx); fl.push({ x: W - 4, y: p.y, t: 0 }); }
        if (p.y < 10) { p.y = 10; p.vy = Math.abs(p.vy); fl.push({ x: p.x, y: 4, t: 0 }); } if (p.y > H - 10) { p.y = H - 10; p.vy = -Math.abs(p.vy); fl.push({ x: p.x, y: H - 4, t: 0 }); }
        g.globalAlpha = 0.35; g.strokeStyle = '#FF8A1F'; g.lineWidth = 3; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.22, p.y - p.vy * 0.22); g.stroke();
        g.globalAlpha = 0.9; g.fillStyle = '#FFD43B'; g.beginPath(); g.arc(p.x, p.y, 9, 0, 6.283); g.fill(); g.lineWidth = 2; g.strokeStyle = '#0d1030'; g.stroke();
      });
      fl = fl.filter(function (f) { f.t += dt; return f.t < 0.35; });
      fl.forEach(function (f) { var k = f.t / 0.35, rg = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, 10 + 30 * k); rg.addColorStop(0, 'rgba(255,240,170,' + (0.9 * (1 - k)) + ')'); rg.addColorStop(1, 'rgba(255,212,59,0)'); g.globalAlpha = 1; g.fillStyle = rg; g.beginPath(); g.arc(f.x, f.y, 10 + 30 * k, 0, 6.283); g.fill(); });
      g.globalAlpha = 1;
    }
    raf = requestAnimationFrame(frame);
    function tick() {
      var n = new Date(), c = $('#brkclk'), cd = $('#brkcd'), tv = $('#brktm'); if (!c) return;
      c.textContent = (n.getHours() < 10 ? '0' : '') + n.getHours() + ':' + (n.getMinutes() < 10 ? '0' : '') + n.getMinutes();
      var m = tv && /^(\d{1,2}):(\d\d)$/.exec(tv.value.trim()), txt = '';
      if (m) { var s = new Date(n); s.setHours(+m[1], +m[2], 0, 0); var left = Math.round((s - n) / 1000); txt = left > 0 ? '수업 시작까지 ' + Math.floor(left / 60) + '분 ' + (left % 60 < 10 ? '0' : '') + (left % 60) + '초' : '곧 수업을 시작해요'; }
      cd.textContent = txt;
    }
    tick(); var iv = setInterval(tick, 1000);
    ov.querySelector('#brktm').addEventListener('input', function (e) { try { localStorage.setItem('gastrip.brkt', e.target.value); } catch (x) { } tick(); });
    ov.querySelector('#brkgo').addEventListener('click', brkClose);
    ov.querySelector('#brkfs').addEventListener('click', function () { var de = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (de.requestFullscreen) de.requestFullscreen().catch(function () { }); });
    window.addEventListener('resize', fit);
    BRK = function () { cancelAnimationFrame(raf); clearInterval(iv); window.removeEventListener('resize', fit); };
  }
  function brkClose() { var ov = $('#brk'); if (BRK) { BRK(); BRK = null; } if (ov) ov.remove(); }
  function go(dir) {
    var d = cur.dest; if (!d || $('.celeb')) return;
    if (dir > 0 && cur.locked) { toast('<p>🔒 ' + cur.why + '</p>'); return; }
    if (syLock()) { toast('<p>🔗 지금은 선생님 화면을 따라가는 중이에요. 선생님이 넘겨 줄 거예요.</p>'); return; }
    if (qzLive()) { toast('<p>🎮 다 함께 퀴즈가 끝날 때까지 이 화면에 있어요.</p>'); return; } // 퀴즈 중에는 학생이 다른 장으로 가지 못한다
    var ni = cur.slide + dir; if (ni < 0) return;
    if (ni >= cur.slides.length) { location.hash = '#home'; return; }
    location.replace('#d/' + d.id + '/' + ni);
  }
  document.addEventListener('keydown', function (e) {
    if (!cur.dest) return;
    if (e.target.classList && e.target.classList.contains('blank') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.click(); return; }
    if ($('#brk')) { if (e.key === 'Escape') brkClose(); return; }
    if ($('.celeb')) { if (e.key === 'Escape') $('.celeb').remove(); return; }
    if (e.target.closest && e.target.closest('input,textarea,select,button,a')) return;
    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(1); } else if (e.key === 'ArrowLeft') go(-1);
  });
  function check() {
    var d = cur.dest; if (!d) return; var sl = cur.sl, st = sl.si != null ? d.steps[sl.si] : null;
    if (st && DONE[st.type](d, st, sl.si)) markDone(d, sl.si);
    var ok = slideDone(d, sl), hk = $('#hintkey'), nx = $('#next'); if (!hk) return;
    cur.locked = !ok && !isT() && !d.open && !(st && st.free && sl.k === 'whole');
    cur.why = sl.k === 'card' ? '노란 빈칸을 모두 눌러 확인하세요' : (sl.k === 'q' || sl.k === 'pq') ? '질문에 답하면 넘어갈 수 있어요' : (st ? TODO[st.type] : '');
    if (sl.k === 'expa' || sl.k === 'expb') cur.why = sl.k === 'expa' ? '실험을 마치면 ‘우리 모둠 실험 완료’를 눌러요' : '질문에 답하고, 설명을 끝까지 보고, 빈칸을 눌러요';
    if (st && !ok && !isT() && !d.open && (st.type === 'vac' || st.team)) { // 2팀 교대 실험: 한 실험만 끝내도 그 실험의 입자 모형과 '입자로 설명하기'로 갈 수 있다
      var dd = dataDoneIn(d), vd = vacDoneIn(d), pass = st.type === 'vac' ? (dd ? '주사기 실험을 끝냈으니 넘어가도 돼요. 감압 용기 측정은 실험 바구니를 바꾼 뒤 돌아와서 해요' : '') :
        st.team === 'syr' ? (vd && !dd ? 'B팀(감압 용기 먼저)은 넘어가서 펌프 모형부터 해도 돼요. 주사기 쪽 모형과 설명은 주사기 실험을 한 뒤 돌아와서 해요' : '') :
        (dd && !vd ? 'A팀(주사기 먼저)은 넘어가도 돼요. 펌프 쪽 모형과 설명은 감압 용기 실험을 한 뒤 돌아와서 해요' : '');
      if (pass) { cur.locked = false; hk.className = 'hintkey lockmsg'; hk.textContent = pass; nx.classList.remove('lock'); nx.setAttribute('aria-disabled', false); return; }
      if (st.type === 'vac') cur.why = '주사기 실험이나 감압 용기 실험 중 하나를 끝내면 넘어갈 수 있어요';
    }
    if (st && st.free && sl.k === 'whole' && !ok && !isT() && !d.open) { var hk0 = $('#hintkey'); if (hk0) { hk0.className = 'hintkey lockmsg'; hk0.textContent = 'B팀(감압 용기 먼저)은 넘어가도 돼요. 주사기 측정은 실험 바구니를 바꾼 뒤 꼭 돌아와서 해요'; } nx.classList.remove('lock'); nx.setAttribute('aria-disabled', false); return; }
    nx.classList.toggle('lock', cur.locked); nx.setAttribute('aria-disabled', cur.locked);
    hk.className = 'hintkey' + (cur.locked ? ' lockmsg' : ok && sl.k !== 'hero' && sl.k !== 'clear' && sl.k !== 'ex' && sl.k !== 'labs' ? ' okmsg' : '');
    hk.textContent = cur.locked ? '🔒 ' + cur.why : (hk.className.indexOf('okmsg') > 0 ? '✓ 완료 · ' : '') + '← → 키 · 밀어서 넘기기';
    if (st && st.type === 'vac' && ok && !isT() && !dataDoneIn(d)) hk.textContent = '✓ 감압 용기 완료 · 넘어가도 돼요. 주사기 측정은 실험 바구니를 바꾼 뒤 돌아와서 해요';
  }
  var STEP = {}, AFTER = {}, DONE = {}, TODO = {};
  function pfx(d, i) { return d.id + '.' + i + '.'; }
  function itemsHTML(d, st, i, mode) { var live = st.items.filter(function (it) { return !it.skip; }), n = 0; return st.items.map(function (it, j) { if (it.skip) return ''; n++; return mcq(pfx(d, i) + j, it, mode, live.length > 1 ? n : 0); }).join(''); } // skip: 빼 둔 질문(번호 자리는 그대로 둬서 이미 저장된 답이 섞이지 않게)

  // 예측
  STEP.predict = function (d, st, i) { return itemsHTML(d, st, i, 'free'); };
  DONE.predict = function (d, st, i) { return allAnswered(pfx(d, i), st.items); };
  TODO.predict = '질문에 모두 답해 보세요';

  // 안내 카드

  // 생활 속 예 시뮬레이션
  var EXSIM = {
    '높은 산의 과자 봉지': { v: 'P', lo: 1, hi: 0.7, kind: 'bag', ctl: '오르는 높이', a: '산 아래', b: '산꼭대기', obj: '봉지 속 기체' },
    '잠수부의 공기 방울': { v: 'P', lo: 3, hi: 1, kind: 'bubble', ctl: '방울의 위치', a: '깊은 물속', b: '수면 근처', obj: '방울 속 기체' },
    '비행기에서 먹먹한 귀': { v: 'P', lo: 1, hi: 0.8, kind: 'ear', ctl: '비행기 높이', a: '땅', b: '하늘 높이', obj: '고막 안쪽 공기' },
    '점핑 볼': { v: 'P', lo: 1, hi: 1.6, kind: 'ball', ctl: '올라타 누르는 정도', a: '그냥 둠', b: '꾹 누름', obj: '공 속 기체' },
    '운동화 공기 주머니': { v: 'P', lo: 1, hi: 2, kind: 'shoe', ctl: '발로 누르는 정도', a: '발을 뗌', b: '땅을 디딤', obj: '주머니 속 기체' },
    '압축 천연가스(CNG) 버스': { v: 'P', lo: 1, hi: 8, kind: 'cng', ctl: '가하는 압력', a: '보통', b: '아주 큰 압력', obj: '천연가스' },
    '냉장고 속 페트병': { v: 'T', lo: 25, hi: 3, kind: 'bottle', ctl: '병 속 기체의 온도', a: '실온 25 ℃', b: '냉장고 3 ℃', obj: '병 속 기체' },
    '찌그러진 탁구공': { v: 'T', lo: 20, hi: 80, kind: 'pong', ctl: '공 속 기체의 온도', a: '20 ℃', b: '뜨거운 물 80 ℃', obj: '공 속 기체' },
    '햇빛 아래 과자 봉지': { v: 'T', lo: 20, hi: 45, kind: 'sunbag', ctl: '봉지 속 기체의 온도', a: '그늘 20 ℃', b: '햇빛 45 ℃', obj: '봉지 속 기체' },
    '열기구': { v: 'T', lo: 20, hi: 100, kind: 'hot', ctl: '풍선 속 기체의 온도', a: '20 ℃', b: '버너로 가열 100 ℃', obj: '풍선 속 기체' },
    '추운 날의 풍선': { v: 'T', lo: 22, hi: -10, kind: 'cold', ctl: '풍선 속 기체의 온도', a: '실내 22 ℃', b: '바깥 -10 ℃', obj: '풍선 속 기체' },
    '스르르 움직이는 그릇': { v: 'T', lo: 20, hi: 70, kind: 'bowl', ctl: '그릇 밑 기체의 온도', a: '20 ℃', b: '뜨거운 그릇 70 ℃', obj: '그릇 밑 기체' }
  };
  function exState(c, x) {
    var val = c.lo + (c.hi - c.lo) * x, V, Vv, sp = 1, N = 30;
    if (c.v === 'P') { V = c.lo / val; Vv = V; }
    else { var tk = val + 273, t0 = c.lo + 273; V = tk / t0; Vv = 1 + 3 * (V - 1); sp = Math.max(0.35, 1 + 2.5 * (V - 1)); }
    if (c.kind === 'hot') { N = Math.round(30 * (1 - 3 * (1 - 1 / V))); }
    return { val: val, V: V, Vv: Vv, sp: sp, N: N };
  }
  function exScene(c, x, s) {
    var v = s.Vv, k = c.kind, ink = '#1B1F3B', o = '';
    var bagPath = function (cx, cy, w, h, b) { return '<path d="M' + (cx - w / 2) + ' ' + (cy - h / 2) + ' Q' + cx + ' ' + (cy - h / 2 - b * 0.6) + ' ' + (cx + w / 2) + ' ' + (cy - h / 2) + ' Q' + (cx + w / 2 + b) + ' ' + cy + ' ' + (cx + w / 2) + ' ' + (cy + h / 2) + ' Q' + cx + ' ' + (cy + h / 2 + b * 0.6) + ' ' + (cx - w / 2) + ' ' + (cy + h / 2) + ' Q' + (cx - w / 2 - b) + ' ' + cy + ' ' + (cx - w / 2) + ' ' + (cy - h / 2) + 'Z" fill="#FFD43B" stroke="' + ink + '" stroke-width="3"/><path d="M' + (cx - w / 2) + ' ' + (cy - h / 2) + 'h' + w + 'M' + (cx - w / 2) + ' ' + (cy + h / 2) + 'h' + w + '" stroke="' + ink + '" stroke-width="5" stroke-dasharray="3 3"/><text x="' + cx + '" y="' + (cy + 6) + '" text-anchor="middle" font-size="16" font-weight="700">과자</text>'; };
    if (k === 'bag') { o = '<path d="M0 220 L120 60 L200 160 L250 110 L320 220Z" fill="#B5E3DD" stroke="' + ink + '" stroke-width="2"/><circle cx="' + (40 + x * 80) + '" cy="' + (200 - x * 135) + '" r="7" fill="#D6336C"/>' + bagPath(235, 70, 70, 70, (v - 1) * 70); }
    else if (k === 'sunbag') { o = '<circle cx="50" cy="45" r="' + (18 + x * 14) + '" fill="#FFB020" opacity="' + (0.3 + x * 0.7) + '"/>' + bagPath(180, 125, 110, 110, (v - 1) * 90); }
    else if (k === 'bubble') { o = '<rect x="0" y="20" width="320" height="200" fill="#BFE3FF"/><path d="M0 20 q20 -8 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" fill="none" stroke="#2F4BD8" stroke-width="3"/><text x="8" y="214" font-size="13">깊이 ' + Math.round((1 - x) * 20) + ' m</text><circle cx="160" cy="' + (195 - x * 150) + '" r="' + (14 * Math.cbrt(s.V) * 1.4) + '" fill="#fff" fill-opacity="0.7" stroke="' + ink + '" stroke-width="3"/><g transform="translate(70,' + (180 - x * 10) + ')"><ellipse cx="0" cy="0" rx="34" ry="12" fill="#1B1F3B"/><circle cx="30" cy="-4" r="9" fill="#FFD9A8" stroke="' + ink + '" stroke-width="2"/></g>'; }
    else if (k === 'ear') { var bl = (v - 1) * 120; o = '<text x="10" y="22" font-size="13">✈️ 높이 ' + Math.round(x * 10) + ' km</text><rect x="0" y="80" width="150" height="70" fill="#FFE2C6" stroke="' + ink + '" stroke-width="2"/><text x="20" y="72" font-size="13">바깥쪽(귓구멍)</text><rect x="170" y="70" width="150" height="90" fill="#FFF3E8" stroke="' + ink + '" stroke-width="2"/><text x="190" y="62" font-size="13">고막 안쪽 공기</text><path d="M160 80 Q' + (160 - bl) + ' 115 160 150" fill="none" stroke="#D6336C" stroke-width="5"/><text x="120" y="185" font-size="13" fill="#D6336C">고막</text>'; }
    else if (k === 'ball') { var ry = 60 * v, rx = 60 / Math.sqrt(v); o = '<rect x="0" y="200" width="320" height="20" fill="#C9CEE8"/><ellipse cx="160" cy="' + (200 - ry) + '" rx="' + rx + '" ry="' + ry + '" fill="#FF8FB1" stroke="' + ink + '" stroke-width="3"/><path d="M160 ' + (200 - 2 * ry - 4) + 'v-14" stroke="' + ink + '" stroke-width="4"/><rect x="' + (160 - 34) + '" y="' + (200 - 2 * ry - 30) + '" width="68" height="14" rx="6" fill="#FFD9A8" stroke="' + ink + '" stroke-width="2"/><text x="160" y="' + (200 - 2 * ry - 38) + '" text-anchor="middle" font-size="13">' + (x > 0.1 ? '⬇ 누르는 힘' : '') + '</text>'; }
    else if (k === 'shoe') { var hp = 34 * v; o = '<rect x="0" y="200" width="320" height="20" fill="#C9CEE8"/><rect x="60" y="' + (200 - hp - 16) + '" width="200" height="16" rx="6" fill="#fff" stroke="' + ink + '" stroke-width="3"/><rect x="60" y="184" width="200" height="16" rx="6" fill="#fff" stroke="' + ink + '" stroke-width="3"/><rect x="110" y="' + (184 - hp) + '" width="100" height="' + hp + '" rx="10" fill="#8EC5FF" fill-opacity="0.6" stroke="' + ink + '" stroke-width="2"/><path d="M60 ' + (200 - hp - 16) + ' q0 -70 90 -70 h60 q50 0 50 70" fill="#E9ECF5" stroke="' + ink + '" stroke-width="3"/><text x="160" y="' + (184 - hp / 2 + 5) + '" text-anchor="middle" font-size="12">공기 주머니</text><text x="160" y="40" text-anchor="middle" font-size="14">' + (x > 0.1 ? '⬇ 발로 누르는 힘' : '') + '</text>'; }
    else if (k === 'cng') { var pw = 220 * v; o = '<rect x="40" y="80" width="240" height="80" rx="12" fill="#fff" stroke="' + ink + '" stroke-width="3"/><rect x="50" y="88" width="' + Math.max(8, pw) + '" height="64" rx="8" fill="#8EC5FF" fill-opacity="' + (0.3 + 0.7 * (1 - v)) + '"/><rect x="' + (50 + Math.max(8, pw)) + '" y="84" width="12" height="72" fill="' + ink + '"/><rect x="' + (62 + Math.max(8, pw)) + '" y="115" width="' + (280 - 62 - Math.max(8, pw) + 30) + '" height="10" fill="' + ink + '"/><text x="160" y="190" text-anchor="middle" font-size="14">부피를 줄인 천연가스를 가스통에 저장해요</text><text x="160" y="60" text-anchor="middle" font-size="13">압력 ' + s.val.toFixed(1) + '배</text>'; }
    else if (k === 'bottle') { var bw = 70 * Math.min(1, v), cr = 1 - Math.min(1, v); o = '<rect x="80" y="20" width="160" height="195" rx="10" fill="#E3F2FF" stroke="' + ink + '" stroke-width="2"/><text x="160" y="40" text-anchor="middle" font-size="13">냉장고</text><path d="M' + (160 - bw / 2) + ' 80 q' + (cr * 30) + ' 40 0 80 q' + (-cr * 30) + ' 30 0 50 h' + bw + ' q' + (cr * 30) + ' -30 0 -50 q' + (-cr * 30) + ' -40 0 -80 z" fill="#fff" stroke="' + ink + '" stroke-width="3"/><rect x="146" y="62" width="28" height="18" rx="3" fill="' + ink + '"/>'; }
    else if (k === 'pong') { var dep = Math.max(0, 28 * (1 - x)); o = '<rect x="40" y="110" width="240" height="100" rx="10" fill="' + (x > 0.5 ? '#FFC9A8' : '#E3F2FF') + '" stroke="' + ink + '" stroke-width="2"/><text x="160" y="200" text-anchor="middle" font-size="13">' + Math.round(s.val) + ' ℃ 물</text><path d="M110 110 A50 50 0 1 1 210 110 Q160 ' + (110 - dep * 2 + 0) + ' 110 110Z" fill="#fff" stroke="' + ink + '" stroke-width="3"/>'; }
    else if (k === 'hot') { var up = x * 26, fl = 6 + x * 16; o = '<g transform="translate(0,' + (16 - up) + ')"><path d="M160 30 C90 30 90 120 140 150 L180 150 C230 120 230 30 160 30Z" fill="#FF8FB1" stroke="' + ink + '" stroke-width="3"/><path d="M152 158 q8 ' + (-fl) + ' 16 0" fill="#FFB020" stroke="#D6336C" stroke-width="2"/><rect x="145" y="168" width="30" height="20" fill="#C9A26B" stroke="' + ink + '" stroke-width="2"/><path d="M142 150 L148 168 M178 150 L172 168" stroke="' + ink + '" stroke-width="2"/></g><rect x="0" y="210" width="320" height="10" fill="#B5E3DD"/><text x="300" y="30" text-anchor="end" font-size="13">' + (x > 0.6 ? '⬆ 떠오름' : '') + '</text>'; }
    else if (k === 'cold') { var r = 50 * Math.cbrt(v); o = '<rect x="0" y="0" width="320" height="220" fill="' + (x > 0.5 ? '#E3F2FF' : '#FFF6E6') + '"/>' + (x > 0.5 ? '<text x="30" y="40" font-size="20">❄️</text><text x="270" y="70" font-size="20">❄️</text>' : '<text x="30" y="40" font-size="14">🏠 실내</text>') + '<circle cx="160" cy="100" r="' + r + '" fill="#FF6B6B" stroke="' + ink + '" stroke-width="3"/><path d="M160 ' + (100 + r) + ' l-6 10 h12z" fill="#FF6B6B" stroke="' + ink + '" stroke-width="2"/><path d="M160 ' + (110 + r) + ' q10 30 0 60" fill="none" stroke="' + ink + '" stroke-width="2"/>'; }
    else if (k === 'bowl') { var lift = Math.max(0, (v - 1) * 40), sh = x * 30; o = '<rect x="0" y="170" width="320" height="50" fill="#D8C7A0" stroke="' + ink + '" stroke-width="2"/><rect x="0" y="166" width="320" height="4" fill="#8EC5FF"/><g transform="translate(' + sh + ',' + (-lift) + ')"><path d="M90 166 Q90 90 160 90 Q230 90 230 166Z" fill="#fff" stroke="' + ink + '" stroke-width="3"/><text x="160" y="140" text-anchor="middle" font-size="13">그릇 밑 기체</text></g><text x="160" y="40" text-anchor="middle" font-size="13">' + (x > 0.3 ? '그릇이 살짝 들려 스르르' : '') + '</text>'; }
    return '<svg viewBox="0 0 320 220" class="exscene" role="img" aria-label="' + esc(c.ctl) + '에 따라 변하는 모습">' + o + '</svg>';
  }
  function exSimHTML(d, st, si) {
    var k = pfx(d, si), cur0 = S.seen[k + 'xi'] || 0;
    return '<p class="s-kicker">' + st.title + ' · 생활 속 예 시뮬레이션</p><div class="extabs">' + st.examples.map(function (e, j) { return '<button class="' + (j === cur0 ? 'on' : '') + '" data-act="extab" data-j="' + j + '">' + (S.seen[k + 'x' + j] ? '✓ ' : '') + esc(e[0]) + '</button>'; }).join('') + '</div><div id="exbox"></div>';
  }
  function exSimInit(d, st, si) {
    var k = pfx(d, si), j = S.seen[k + 'xi'] || 0, e = st.examples[j], c = EXSIM[e[0]], box = $('#exbox'); if (!box) return;
    if (!c) { box.innerHTML = '<div class="card"><b>' + esc(e[0]) + '</b><p>' + esc(e[1]) + '</p></div>'; return; }
    var x = 0;
    box.innerHTML = '<div class="exgrid"><div class="card"><div id="exsc"></div><label class="exctl"><span>' + esc(c.ctl) + '</span><input type="range" id="exr" min="0" max="100" value="0"><span class="exends"><i>' + esc(c.a) + '</i><i>' + esc(c.b) + '</i></span></label></div>' +
      '<div class="card"><p class="tiny"><b>' + esc(c.obj) + '</b>을 크게 확대한 모습</p><canvas id="exc" width="300" height="200" role="img" aria-label="' + esc(c.obj) + ' 입자 모형"></canvas><div id="exg" class="gauges"></div></div></div>' +
      '<div class="card exnote"><b>' + esc(e[0]) + '</b> ' + esc(e[1]) + (c.v === 'T' ? '<p class="tiny">눈에 잘 보이도록 변화를 실제보다 크게 그렸어요.</p>' : '') + '</div>';
    var cv = $('#exc'), ctx = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = 300 * dpr; cv.height = 200 * dpr; ctx.scale(dpr, dpr);
    var ps = []; for (var n = 0; n < 40; n++) { var an = Math.random() * 6.283; ps.push({ x: 0.1 + Math.random() * 0.8, y: 0.1 + Math.random() * 0.8, vx: Math.cos(an), vy: Math.sin(an) }); }
    var run = true, s = exState(c, 0), fr = 0;
    function paint() {
      $('#exsc').innerHTML = exScene(c, x, s);
      var vt = c.v === 'P' ? '바깥 압력 ' + s.val.toFixed(2) + ' 기압' : '온도 ' + Math.round(s.val) + ' ℃';
      var bar = function (nm, pct, t) { return '<div class="g"><span>' + nm + '</span><div class="gb"><i style="width:' + Math.max(3, Math.min(100, pct)) + '%"></i></div><b>' + t + '</b></div>'; };
      $('#exg').innerHTML = bar(c.v === 'P' ? '바깥 압력' : '온도', c.v === 'P' ? s.val / Math.max(c.lo, c.hi) * 100 : (s.val + 20) / 120 * 100, vt.split(' ').slice(1).join(' ')) +
        (c.kind === 'hot' ? bar('풍선 속 입자 수', s.N / 30 * 100, s.N + '개') : bar('부피', s.V / Math.max(exState(c, 0).V, exState(c, 1).V) * 100, s.V.toFixed(2) + '배')) +
        bar('입자의 운동 빠르기', s.sp / 2 * 100, s.sp > 1.05 ? '빨라짐' : s.sp < 0.95 ? '느려짐' : '그대로');
    }
    function tick() {
      if (!run || !document.body.contains(cv)) return;
      var side = c.kind === 'hot' ? 1 : Math.max(0.3, Math.min(1, Math.sqrt(s.Vv) * 0.62)), W = 280 * side, H = 180 * (c.kind === 'hot' ? 1 : Math.max(0.45, Math.min(1, Math.sqrt(s.Vv) * 0.62))) / 1, x0 = (300 - W) / 2, y0 = (200 - H) / 2, nShow = c.kind === 'hot' ? s.N : 30;
      ctx.clearRect(0, 0, 300, 200); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1B1F3B'; ctx.lineWidth = 3; ctx.fillRect(x0, y0, W, H); ctx.strokeRect(x0, y0, W, H);
      ps.forEach(function (p, i) {
        p.x += p.vx * 0.006 * s.sp; p.y += p.vy * 0.006 * s.sp;
        if (p.x < 0.03 || p.x > 0.97) { p.vx *= -1; p.x = Math.max(0.03, Math.min(0.97, p.x)); }
        if (p.y < 0.03 || p.y > 0.97) { p.vy *= -1; p.y = Math.max(0.03, Math.min(0.97, p.y)); }
        if (i >= nShow) return;
        ctx.beginPath(); ctx.arc(x0 + p.x * W, y0 + p.y * H, 6, 0, 6.283); ctx.fillStyle = '#FFD43B'; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
      });
      requestAnimationFrame(tick);
    }
    $('#exr').addEventListener('input', function () { x = this.value / 100; s = exState(c, x); paint(); if (x >= 0.95 && !S.seen[k + 'x' + j]) { S.seen[k + 'x' + j] = 1; save(); mile('ex.' + k + j, 1); var tb = document.querySelector('.extabs [data-j="' + j + '"]'); if (tb) tb.textContent = '✓ ' + e[0]; } });
    sim = { stop: function () { run = false; } };
    paint(); requestAnimationFrame(tick);
  }

  function exHTML(st) { return '<ul class="exs">' + st.examples.map(function (e) { return '<li><b>' + e[0] + '</b>' + e[1] + '</li>'; }).join('') + '</ul>'; }
  function labsHTML(st) { return '<ul class="labs">' + st.labs.map(function (l) { return '<li><div><b>' + l.name + '</b><span>' + l.note + '</span></div><a class="btn sm" target="_blank" rel="noopener" href="' + boothURL('#slides/' + l.booth) + '">실험 안내 열기</a></li>'; }).join('') + '</ul>'; }
  STEP.cards = function () { return ''; };
  DONE.cards = function () { return true; };

  // 3D 모션 슬라이드 (4차시: 201쪽 그림 7, 202~203쪽 생활 속 보일 법칙) — motion4.js는 이 단계를 열 때만 불러온다
  STEP.motion = function (d, st, i) {
    var k = pfx(d, i), j = S.seen[k + 'mi'] || 0;
    return (st.scenes.length < 2 ? '<div hidden>' : '<div class="extabs motabs">') + st.scenes.map(function (s, n) { return '<button class="' + (n === j ? 'on' : '') + '" data-act="motab" data-j="' + n + '">' + (S.seen[k + 'm' + n] ? '✓ ' : '') + esc(s[1]) + '</button>'; }).join('') + '</div><div class="card mobox" id="mobox"><p class="tiny">3D 장면을 불러오는 중…</p></div>';
  };
  var loadMo = null;
  AFTER.motion = function (d, st, i) {
    var k = pfx(d, i), j = S.seen[k + 'mi'] || 0, box = $('#mobox'); if (!box || !st.scenes[j]) return;
    if (!S.seen[k + 'm' + j]) { S.seen[k + 'm' + j] = 1; save(); check(); }
    var no3d = function (t) { var b2 = $('#mobox'); if (b2) b2.innerHTML = '<p>' + t + '</p>'; };
    if (!window.WebGLRenderingContext) return no3d('이 기기에서는 3D 장면을 볼 수 없어요.');
    loadMo = loadMo || new Promise(function (ok, no) {
      if (window.GasMotion4) return ok(window.GasMotion4);
      var sc = document.createElement('script'); sc.type = 'module'; sc.src = 'motion4.js?v=3';
      sc.onload = function () { window.GasMotion4 ? ok(window.GasMotion4) : no(); }; sc.onerror = no;
      document.head.appendChild(sc);
    });
    var my = { stop: function () { } }; sim = my;
    loadMo.then(function (m) {
      if (sim !== my || !$('#mobox')) return;
      var c = m.mount($('#mobox'), st.scenes[j][0], { onRemount: function (c2) { if (c2) sim = c2; } });
      if (!c) { sim = null; return no3d('이 기기에서는 3D 장면을 볼 수 없어요.'); }
      sim = c;
    }).catch(function (e) { loadMo = null; if (sim === my) sim = null; no3d('3D 장면을 불러오지 못했어요. 다시 들어와 보세요.'); if (window.console) console.warn(e); });
  };
  DONE.motion = function (d, st, i) { return st.scenes.every(function (s, n) { return S.seen[pfx(d, i) + 'm' + n]; }); };
  TODO.motion = '위의 장면 탭을 모두 눌러 살펴봐요';
  function boothURL(hash) { return (CFG.BOOTH_URL || 'https://syjh0412.github.io/gas-booth/').split('#')[0] + (hash || ''); }


  // 직접 하는 실험 (1~2차시)
  function expaHTML(d, st, i) {
    var e = T.exps[st.code], ok = S.seen[pfx(d, i) + 'ea'];
    return '<p class="s-kicker">' + st.title + ' · 실험 방법</p><h2 class="s-title">' + esc(e.title) + '</h2><p class="hook">' + esc(e.hook) + '</p>' +
      '<div class="expgrid"><div class="card expart"><svg role="img" aria-label="' + esc(e.title) + ' 실험 그림" viewBox="0 0 660 300">' + e.art + '</svg></div>' +
      '<div><div class="card"><h3>준비물</h3><div class="mchips">' + e.materials.map(function (m) { return '<span class="mchip">' + esc(m) + '</span>'; }).join('') + '</div></div>' +
      '<div class="card"><h3>실험 방법</h3><ol class="esteps">' + e.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol></div></div></div>' +
      '<div class="expgrid"><div class="card safe"><h3>⚠️ 안전</h3><ul class="plain">' + e.safety.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="card tips"><h3>💡 잘하는 요령</h3><ul class="plain">' + e.tips.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div></div>' +
      '<div class="btns ctr">' + (ok ? '<span class="tag okt">✓ 실험 완료</span>' : '<button class="btn yel" data-act="expdone">✓ 우리 모둠 실험 완료</button>') + '</div>';
  }
  function expbDone(d, st, i) {
    var e = T.exps[st.code], k = pfx(d, i), an = S.ans[k + 'ew'];
    return !!(an && an.c === e.ws.a && (S.seen[k + 'wy'] || 0) >= e.why.length && S.seen[k + 'ef']);
  }
  function expbHTML(d, st, i) {
    var e = T.exps[st.code], k = pfx(d, i), n = S.seen[k + 'wy'] || 0, fdone = S.seen[k + 'ef'];
    var f = esc(e.ws.f).replace(/\[([^\]]+)\]/g, function (m, w) { return fdone ? '<b class="blank on">' + w + '</b>' : '<b class="blank" data-act="eblank" role="button" tabindex="0">' + w + '</b>'; });
    return '<p class="s-kicker">' + st.title + ' · 결과와 까닭</p><h2 class="s-title">' + esc(e.title) + '</h2>' +
      '<div class="card"><h3>결과 확인</h3>' + mcq(k + 'ew', { q: e.ws.q, opts: e.ws.o, a: e.ws.a, ex: e.law }, 'retry', 0) + '</div>' +
      '<div class="card"><h3>모둠에서 이야기해 보기</h3><ol class="esteps">' + e.qs.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ol>' +
      '<ul class="plain why">' + e.why.map(function (w, j) { return j < n ? '<li>' + esc(w) + '</li>' : ''; }).join('') + '</ul>' +
      (n < e.why.length ? '<button class="btn" data-act="whynext">설명 한 줄씩 보기 (' + n + '/' + e.why.length + ')</button>' : '') + '</div>' +
      (n >= e.why.length ? '<article class="bigcard"><h3>한 문장으로 정리</h3><p class="s-body">' + f + '</p></article>' : '');
  }
  DONE.exp = function (d, st, i) { return !!S.seen[pfx(d, i) + 'ea'] && expbDone(d, st, i); };
  TODO.exp = '실험을 하고 결과와 까닭을 확인해요';

  // 점토 실험실
  var LABC = { fw: ['가득', '넓은 바닥', 1, '(가)'], fn: ['가득', '좁은 뚜껑', 4, '(나)'], hn: ['반', '좁은 뚜껑', 2, '(다)'], hw: ['반', '넓은 바닥', 0.5, '(라)'] };
  STEP.presslab = function (d, st, i) {
    var L = S.lab.press = S.lab.press || { f: 'f', a: 'w', tried: {} };
    return '<div class="lab card"><div class="labctl"><div><span class="lb">물의 양 (누르는 힘)</span><div class="seg"><button data-act="lab" data-k="f" data-v="f">가득</button><button data-act="lab" data-k="f" data-v="h">반</button></div></div><div><span class="lb">세우는 방향 (닿는 넓이)</span><div class="seg"><button data-act="lab" data-k="a" data-v="w">넓은 바닥</button><button data-act="lab" data-k="a" data-v="n">좁은 뚜껑</button></div></div></div><div id="labview"></div></div><div id="labq"></div>';
  };
  AFTER.presslab = function (d, st, i) { drawLab(d, st, i); };
  var labAnim = 0;
  function drawLab(d, st, i, replay) {
    var L = S.lab.press, key = L.f + L.a, c = LABC[key];
    document.querySelectorAll('.seg button').forEach(function (b) { b.classList.toggle('on', L[b.dataset.k] === b.dataset.v); });
    var U = 16, CY = 190, CX0 = 30, CX1 = 290, wide = L.a === 'w', full = L.f === 'f', foot = wide ? 96 : 26, bw = 70, bx = 160 - bw / 2, bodyH = 120;
    var bottle = wide
      ? '<rect x="112" y="170" width="96" height="10" fill="#fff" stroke="#1B1F3B" stroke-width="3"/><rect x="' + bx + '" y="50" width="' + bw + '" height="' + bodyH + '" rx="10" fill="#fff" stroke="#1B1F3B" stroke-width="3"/><rect x="' + (bx + 3) + '" y="' + (full ? 58 : 110) + '" width="' + (bw - 6) + '" height="' + (full ? 109 : 57) + '" rx="6" fill="#8EC5FF"/><rect x="147" y="34" width="26" height="18" rx="3" fill="#1B1F3B"/>'
      : '<rect x="147" y="162" width="26" height="18" rx="3" fill="#1B1F3B"/><rect x="' + bx + '" y="42" width="' + bw + '" height="' + bodyH + '" rx="10" fill="#fff" stroke="#1B1F3B" stroke-width="3"/><rect x="' + (bx + 3) + '" y="' + (full ? 50 : 102) + '" width="' + (bw - 6) + '" height="' + (full ? 109 : 57) + '" rx="6" fill="#8EC5FF"/><rect x="112" y="32" width="96" height="10" fill="#fff" stroke="#1B1F3B" stroke-width="3"/>';
    var lines = '', ruler = '';
    for (var k = 1; k <= 4; k++) lines += '<line x1="' + (CX0 + 3) + '" x2="' + (CX1 - 3) + '" y1="' + (CY + k * U) + '" y2="' + (CY + k * U) + '" stroke="#8A5A3C" stroke-opacity="0.35" stroke-width="1.5" stroke-dasharray="4 4"/>';
    for (var h = 0; h <= 8; h++) { var yy = CY + h * U / 2, mj = h % 2 === 0; ruler += '<line x1="302" x2="' + (mj ? 318 : 311) + '" y1="' + yy + '" y2="' + yy + '" stroke="#1B1F3B" stroke-width="' + (mj ? 2.2 : 1.4) + '"/>' + (mj ? '<text x="322" y="' + (yy + 5) + '" font-size="15" font-weight="700">' + (h / 2) + '</text>' : ''); }
    var svg = '<svg viewBox="0 0 360 300" class="labsvg" role="img" aria-label="점토 위에 페트병을 놓는 모습. 눌린 깊이 ' + c[2] + '칸">' +
      '<rect x="' + CX0 + '" y="' + CY + '" width="' + (CX1 - CX0) + '" height="84" rx="6" fill="#E9B48A" stroke="#1B1F3B" stroke-width="3"/>' +
      '<rect id="ldent" x="' + (160 - foot / 2) + '" y="' + CY + '" width="' + foot + '" height="0" fill="#F3F5FB" stroke="#1B1F3B" stroke-width="2"/>' + lines +
      '<line x1="302" x2="302" y1="' + CY + '" y2="' + (CY + 4 * U) + '" stroke="#1B1F3B" stroke-width="2"/>' + ruler + '<text x="300" y="' + (CY - 10) + '" font-size="13" fill="#555">깊이(칸)</text>' +
      '<line id="lmark" x1="' + (160 + foot / 2) + '" x2="302" y1="' + CY + '" y2="' + CY + '" stroke="#D6336C" stroke-width="2" stroke-dasharray="5 4" opacity="0"/>' +
      '<g id="lbot">' + bottle + '</g>' +
      '<text id="ldep" x="350" y="24" font-size="16" font-weight="700" text-anchor="end">눌린 깊이 0칸</text></svg>';
    var rows = function () { return Object.keys(L.tried).map(function (k2) { var x = LABC[k2]; return '<tr' + (k2 === key ? ' class="cur"' : '') + '><td>' + (x[3] || '') + '</td><td>' + x[0] + '</td><td>' + x[1] + '</td><td><b>' + x[2] + '칸</b></td></tr>'; }).join(''); };
    $('#labview').innerHTML = '<div class="labgrid"><div>' + svg + '<div class="btns" style="justify-content:center"><button class="btn sm" data-act="labreplay">↻ 다시 놓기</button></div></div><table class="tbl"><caption>내 실험 기록</caption><thead><tr><th></th><th>물의 양</th><th>닿는 면</th><th>눌린 깊이</th></tr></thead><tbody id="labrows">' + rows() + '</tbody></table></div>';
    var n0 = Object.keys(L.tried).length;
    $('#labq').innerHTML = n0 >= 4 ? itemsHTML(d, st, i, 'retry') : '<p class="hint">병을 놓아 보고, 조건을 바꿔 ' + (4 - n0) + '가지를 더 해 보면 질문이 나와요.</p>';
    var my = ++labAnim, g = $('#lbot'), dent = $('#ldent'), lab = $('#ldep'), mark = $('#lmark'), D = c[2] * U, t0 = performance.now(), T1 = 450, T2 = 1100;
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function setPos(drop, dep) { g.setAttribute('transform', 'translate(0,' + (10 + drop + dep) + ')'); dent.setAttribute('height', dep); lab.textContent = '눌린 깊이 ' + (Math.round(dep / U * 10) / 10) + '칸'; mark.setAttribute('y1', CY + dep); mark.setAttribute('y2', CY + dep); mark.setAttribute('opacity', dep > 0.5 ? 1 : 0); }
    function finish() {
      setPos(0, D); lab.textContent = '눌린 깊이 ' + c[2] + '칸';
      var first = !L.tried[key]; L.tried[key] = 1; save();
      var tb = $('#labrows'); if (tb) tb.innerHTML = rows();
      if (first) { var n = Object.keys(L.tried).length; $('#labq').innerHTML = n >= 4 ? itemsHTML(d, st, i, 'retry') : '<p class="hint">조건을 바꿔 ' + (4 - n) + '가지를 더 해 보면 질문이 나와요.</p>'; check(); }
    }
    if (reduce) { finish(); return; }
    setPos(-70, 0);
    (function step(now) {
      if (my !== labAnim || !document.body.contains(g)) return;
      var t = now - t0;
      if (t < T1) { var q = t / T1; setPos(-70 * (1 - q * q), 0); }
      else if (t < T1 + T2) { var r = (t - T1) / T2, ez = 1 - Math.pow(1 - r, 3); setPos(0, D * ez); }
      else { finish(); return; }
      requestAnimationFrame(step);
    })(t0);
  }
  DONE.presslab = function (d, st, i) { return Object.keys((S.lab.press || { tried: {} }).tried).length >= 4 && allRight(pfx(d, i), st.items); };
  TODO.presslab = '네 가지 조건을 모두 실험하고 질문에 답해요';

  // 입자 모형
  STEP.sim = function (d, st, i) {
    var ctl = st.mode === 'box' ? '<label class="sl">입자 수 <output id="simo">25개</output><input type="range" id="simr" min="10" max="60" step="5" value="25"></label>'
      : st.mode === 'syringe' ? '<label class="sl">주사기 부피 <output id="simo">20 mL</output><input type="range" id="simr" min="7" max="20" step="1" value="20" aria-label="주사기 부피. 왼쪽으로 옮기면 피스톤을 밀어요"></label><p class="tiny" style="margin:4px 0 0">◀ 왼쪽으로 옮기면 피스톤을 밀어요</p>'
      : st.mode === 'boyle' ? '<label class="sl">바깥 압력 <output id="simo">1.0기압</output><input type="range" id="simr" min="0.5" max="2" step="0.1" value="1"></label>'
        : '<label class="sl">온도 <output id="simo">20 ℃</output><input type="range" id="simr" min="0" max="80" step="5" value="20"></label>';
    ctl += '<p class="tiny hint3d" id="hint3d" hidden>👆 그림을 옆으로 끌면 돌려 볼 수 있어요 (두 번 누르면 처음 방향)</p><button type="button" class="btn sm snd" id="simsnd" hidden aria-pressed="true">🔊 충돌 소리 켜짐</button>';
    return '<div class="simbox card"><canvas id="simc" width="640" height="320" role="img" aria-label="입자 모형. 노란 입자들이 용기 안에서 움직이며 벽에 충돌한다."></canvas><div class="simctl">' + ctl + '<p id="simst" class="simst" aria-live="polite"></p></div><div id="simg" class="gauges"></div>' + (st.mode === 'syringe' ? '<div id="simx"></div>' : '') + '</div><div class="qcol">' + itemsHTML(d, st, i, 'retry') + '</div>';
  };
  AFTER.sim = function (d, st) {
    var s2 = sim = new Sim($('#simc'), st.mode);
    sim3d(s2, st.mode);
  };
  // 입자 모형(2·3·4·6차시): 3D로 바꿔 보여 주고, 안 되는 기기에서는 위의 2D 모형을 그대로 써요.
  var load3d = null;
  function sim3d(s2, mode) {
    if (!window.WebGLRenderingContext) return;
    load3d = load3d || new Promise(function (ok, no) {
      if (window.GasSim3D) return ok(window.GasSim3D);
      var sc = document.createElement('script'); sc.type = 'module'; sc.src = 'sim3d.js';
      sc.onload = function () { window.GasSim3D ? ok(window.GasSim3D) : no(); }; sc.onerror = no;
      document.head.appendChild(sc);
    });
    load3d.then(function (m) {
      var cv = $('#simc');
      if (sim !== s2 || !cv) return;
      var s3 = (m.particles3D || m.syringe3D)({ mode: mode, canvas: cv, slider: $('#simr'), out: $('#simo'), status: $('#simst'), gauges: $('#simg'), extra: $('#simx'), sound: $('#simsnd'), data: mode === 'syringe' ? boyleRows() : null });
      if (!s3) return;
      s2.stop(); sim = s3;
      var h = $('#hint3d'); if (h) h.hidden = false;
    }).catch(function (e) { load3d = null; if (window.console) console.warn('3D 모형을 쓰지 못해 2D 모형을 보여 줘요.', e); });
  }
  // 학생이 '자료 입력과 그래프'에 넣은 값 → [부피(mL), 압력(기압)]
  function boyleRows() {
    var D = S.data && S.data.boyle; if (!D || !D.rows) return null;
    var f = D.unit === 'kPa' ? 1 / 101.325 : D.unit === 'hPa' ? 1 / 1013.25 : 1;
    var rows = validRows(D).map(function (r) { return [r[0], r[1] * f]; }).filter(function (r) { return r[0] > 0 && r[1] > 0; });
    return rows.length ? { rows: rows, sample: !!D.sample } : null;
  }
  DONE.sim = function (d, st, i) { return allRight(pfx(d, i), st.items); };
  TODO.sim = '모형을 움직여 보고 질문에 답해요';

  function Sim(cv, mode) {
    var ctx = cv.getContext('2d'), W = 640, H = 320, self = this, run = true;
    var dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; ctx.scale(dpr, dpr);
    var VV = 20, x0 = mode === 'syringe' ? 70 : 50, y0 = mode === 'box' ? 40 : 60, bh = mode === 'box' ? 240 : 200, w = mode === 'box' ? 540 : 270, tw = w, R = 7, V0 = 2.4, sp = 1, P = 1, Tc = 20, ps = [], hits = [], wall = [[], [], [], []], frame = 0;
    function add(n) { while (ps.length < n) { var a = Math.random() * 6.283; ps.push({ x: x0 + R + Math.random() * (w - 2 * R), y: y0 + R + Math.random() * (bh - 2 * R), vx: Math.cos(a), vy: Math.sin(a) }); } ps.length = n; }
    add(mode === 'box' ? 25 : 28);
    var r = $('#simr'), out = $('#simo');
    function ctl() {
      var v = parseFloat(r.value);
      if (mode === 'box') { add(v); out.textContent = v + '개'; }
      else if (mode === 'boyle') { P = v; tw = 270 / P; out.textContent = v.toFixed(1) + '기압'; }
      else if (mode === 'syringe') { VV = v; tw = 19 * v; out.textContent = v + ' mL'; }
      else { Tc = v; sp = Math.sqrt((273 + v) / 293); tw = 270 * (273 + v) / 293; out.textContent = v + ' ℃'; }
    }
    r.addEventListener('input', ctl); ctl(); w = tw;
    function bar(name, val, txt) { return '<div class="g"><span>' + name + '</span><div class="gb"><i style="width:' + Math.max(4, Math.min(100, val)) + '%"></i></div><b>' + txt + '</b></div>'; }
    function lv(x) { return x < 0.8 ? '작음' : x > 1.25 ? '큼' : '보통'; }
    function tick() {
      if (!run || !document.body.contains(cv)) return;
      frame++;
      var moving = Math.abs(tw - w) > 0.6; if (moving) w += (tw - w) * 0.03; else w = tw;
      var now = performance.now(), v = V0 * sp;
      ps.forEach(function (p) {
        p.x += p.vx * v; p.y += p.vy * v;
        if (p.x < x0 + R) { p.x = x0 + R; if (p.vx < 0) { p.vx = -p.vx; hits.push(now); wall[3].push(now); } }
        if (p.x > x0 + w - R) { p.x = x0 + w - R; if (p.vx > 0) { p.vx = -p.vx; hits.push(now); wall[1].push(now); } }
        if (p.y < y0 + R) { p.y = y0 + R; if (p.vy < 0) { p.vy = -p.vy; hits.push(now); wall[0].push(now); } }
        if (p.y > y0 + bh - R) { p.y = y0 + bh - R; if (p.vy > 0) { p.vy = -p.vy; hits.push(now); wall[2].push(now); } }
      });
      while (hits.length && hits[0] < now - 3000) hits.shift();
      wall.forEach(function (a) { while (a.length && a[0] < now - 3000) a.shift(); });
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1B1F3B'; ctx.lineWidth = 4;
      ctx.fillRect(x0, y0, w, bh); ctx.strokeRect(x0, y0, w, bh);
      if (mode === 'syringe') {
        ctx.fillStyle = '#1B1F3B'; ctx.fillRect(x0 + w, y0 - 8, 14, bh + 16); ctx.fillRect(x0 + w + 14, y0 + bh / 2 - 7, 70, 14); ctx.fillRect(x0 + w + 84, y0 + bh / 2 - 34, 12, 68);
        ctx.fillStyle = '#868E96'; ctx.fillRect(x0 - 26, y0 + bh / 2 - 12, 22, 24); ctx.font = '700 13px sans-serif'; ctx.fillStyle = '#1B1F3B'; ctx.textAlign = 'center'; ctx.fillText('막음', x0 - 15, y0 + bh / 2 + 34);
        for (var mm = 0; mm <= 20; mm++) { var tx = x0 + mm * 19; ctx.beginPath(); ctx.moveTo(tx, y0 + bh + 4); ctx.lineTo(tx, y0 + bh + (mm % 5 === 0 ? 16 : 10)); ctx.lineWidth = 2; ctx.strokeStyle = '#1B1F3B'; ctx.stroke(); if (mm % 5 === 0) ctx.fillText(mm, tx, y0 + bh + 32); }
        ctx.fillText('mL', x0 + 20 * 19 + 28, y0 + bh + 32); ctx.textAlign = 'left';
        if (tw < 19 * 20 - 1) { ctx.fillStyle = '#A61E6E'; ctx.font = '700 14px sans-serif'; ctx.fillText('◀ 미는 힘', x0 + w + 100, y0 + bh / 2 - 44); }
      } else if (mode !== 'box') {
        ctx.fillStyle = '#1B1F3B'; ctx.fillRect(x0 + w, y0 - 8, 14, bh + 16); ctx.fillRect(x0 + w + 14, y0 + bh / 2 - 7, 60, 14);
        var na = mode === 'boyle' ? Math.round(P * 3) : 3; ctx.strokeStyle = '#A61E6E'; ctx.fillStyle = '#A61E6E'; ctx.lineWidth = 3;
        for (var k = 0; k < na; k++) { var ay = y0 + (k + 1) * bh / (na + 1) + (k >= na / 2 ? 14 : -14), ax = x0 + w + 96; ctx.beginPath(); ctx.moveTo(ax + 34, ay); ctx.lineTo(ax, ay); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ax - 8, ay); ctx.lineTo(ax + 4, ay - 7); ctx.lineTo(ax + 4, ay + 7); ctx.fill(); }
        ctx.font = '700 14px sans-serif'; ctx.fillText('바깥 압력', Math.min(W - 70, x0 + w + 84), y0 - 14);
      }
      ctx.strokeStyle = '#1B1F3B'; ctx.lineWidth = 2;
      ps.forEach(function (p) { ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, 6.283); ctx.fillStyle = '#FFD43B'; ctx.fill(); ctx.stroke(); });
      if (mode === 'box') {
        ctx.fillStyle = '#1B1F3B'; ctx.font = '700 17px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('위 ' + wall[0].length + '번', x0 + w / 2, y0 - 12); ctx.fillText('아래 ' + wall[2].length + '번', x0 + w / 2, y0 + bh + 26);
        ctx.save(); ctx.translate(x0 - 14, y0 + bh / 2); ctx.rotate(-1.5708); ctx.fillText('왼쪽 ' + wall[3].length + '번', 0, 0); ctx.restore();
        ctx.save(); ctx.translate(x0 + w + 22, y0 + bh / 2); ctx.rotate(1.5708); ctx.fillText('오른쪽 ' + wall[1].length + '번', 0, 0); ctx.restore(); ctx.textAlign = 'left';
      }
      if (frame % 12 === 0) {
        var g = '', vol = w / 270;
        if (mode === 'box') { g = bar('입자 수', ps.length / 60 * 100, ps.length + '개') + bar('충돌 횟수 (3초)', hits.length / 3.2, hits.length + '번'); $('#simst').textContent = '네 벽의 숫자를 비교해 보세요.'; }
        else if (mode === 'syringe') {
          var pv = 20 / (w / 19);
          g = bar('주사기 속 부피', w / 19 / 20 * 100, (w / 19).toFixed(0) + ' mL') + bar('충돌 횟수 (3초)', hits.length / 3.2, hits.length + '번') + bar('기체의 압력', pv / 3 * 100, '약 ' + pv.toFixed(1) + '기압') + bar('입자 수 · 크기 · 빠르기', 47, '그대로');
          $('#simst').textContent = moving ? '피스톤이 움직이는 중…' : VV === 20 ? '처음 상태예요. 피스톤을 밀어 부피를 줄여 보세요.' : '공간이 좁아져 같은 수의 입자가 벽에 더 자주 부딪혀요 → 압력이 커져요';
        }
        else if (mode === 'boyle') {
          g = bar('기체의 부피', vol * 50, lv(vol)) + bar('충돌 횟수 (3초)', hits.length / 3.2, hits.length + '번') + bar('입자의 운동 빠르기', 50, '그대로') + bar('입자 수', 47, '28개 그대로');
          $('#simst').textContent = moving ? (tw < w ? '바깥 압력이 더 커요 → 피스톤이 안으로 밀려요' : '기체의 압력이 더 커요 → 피스톤이 밖으로 밀려요') : '바깥 압력 = 기체의 압력 → 피스톤이 멈췄어요';
        } else {
          g = bar('입자의 운동 빠르기', sp * sp * 50, lv(sp * sp)) + bar('충돌 세기', sp * sp * 50, lv(sp * sp)) + bar('기체의 부피', vol * 50, lv(vol)) + bar('입자 수', 47, '28개 그대로');
          $('#simst').textContent = moving ? (tw > w ? '입자가 벽을 더 세게 밀어요 → 피스톤이 밖으로 밀려요' : '입자가 벽을 약하게 밀어요 → 피스톤이 안으로 밀려요') : '바깥 압력 = 기체의 압력 → 피스톤이 멈췄어요';
        }
        $('#simg').innerHTML = g;
      }
      requestAnimationFrame(tick);
    }
    this.stop = function () { run = false; };
    requestAnimationFrame(tick);
  }

  // 감압 용기 측정
  var VSTEP = 2; // 펌프질 몇 번마다 기록하는지
  var VACS = [[0, 1.00], [2, 0.72], [4, 0.54], [6, 0.43], [8, 0.36], [10, 0.32], [12, 0.29], [14, 0.27], [16, 0.25], [18, 0.24], [20, 0.23], [22, 0.22], [24, 0.21], [26, 0.21], [28, 0.20], [30, 0.20]];
  var VMAX = 24; // 펌프질 24번까지(기록 12번 + 처음)
  function vacNext(rows) { return rows.length ? rows[rows.length - 1][0] + VSTEP : 0; }
  function vacS() { return S.lab.vac = S.lab.vac || { rows: [], sample: false }; }
  /* 모둠 번호: 3차시 '먼저 할 실험 고르기'에서 한 번 고르면 주사기·감압 용기 자료에 함께 쓴다 */
  function teamOf(d) { return d && S.team ? String(S.team[d.id] || '') : ''; }
  function teamFix(d) { // 고른 모둠 번호를 두 실험 자료에 맞춰 넣고, 바뀌었으면 다시 보낸다
    var g = teamOf(d); if (!g) return;
    if (d.steps.some(function (x) { return x.type === 'data' && x.kind === 'boyle'; })) { var D = getData('boyle'); if (String(D.group || '') !== g) { D.group = g; if (!D.sample && validRows(D).length) sync('boyle', { group: g, unit: D.unit, rows: validRows(D), sample: false }); } }
    if (d.steps.some(function (x) { return x.type === 'vac'; })) { var V = vacS(); if (String(V.group || '') !== g) { V.group = g; if (V.rows.length && !V.sample) sync('vac', { group: g, rows: V.rows }); } }
    save();
  }
  STEP.vac = function (d, st, i) { teamFix(d);
    var bt = !!navigator.bluetooth || isT();
    return '<div class="card sens"><h3>📡 감압 용기 속 기압 재기</h3><p class="tiny" style="margin:0 0 8px">대기압온도센서를 켜서 풍선과 함께 감압 용기에 넣고 뚜껑을 닫은 뒤 연결해요. 먼저 처음 기압을 기록하고, <b>펌프질을 2번(끝까지 당겼다가 끝까지 밀기를 두 번) 할 때마다</b> 숫자가 멈추면 기록 버튼을 눌러요.</p>' +
      (bt ? '<div class="slive"><span id="slive">–</span><small>기압</small></div><p class="tiny" id="stemp"></p><p class="tiny" id="sstat" aria-live="polite"></p><div class="btns"><button class="btn pri" id="sconn" data-act="sconn">📡 센서 연결</button><button class="btn yel" data-act="vrec" disabled id="vrecb">기록하기</button></div><p class="turn">👥 <b>한 사람씩 차례로</b> 재요. 센서는 한 번에 태블릿 한 대에만 연결돼요. 내 측정이 끝나면 <b>‘내 차례 끝 · 연결 끊기’</b>를 눌러야 다음 친구가 연결할 수 있어요.</p>' : '<p class="tiny">이 기기에서는 센서를 연결할 수 없어요. 아래에 기압을 직접 써서 기록해요.</p>') +
      '<div class="vacman"><label>손으로 기록 <input id="vacin" type="number" step="0.01" min="0" max="1.2" inputmode="decimal" placeholder="예: 0.85"> 기압</label><button class="btn sm" data-act="vadd">추가</button></div>' +
      '<div class="btns"><button class="btn sm" data-act="vundo">마지막 기록 지우기</button><button class="btn sm" data-act="vclear">처음부터 다시</button><button class="btn sm" data-act="vsample">예시 자료 보기</button></div></div>' +
      '<div id="vacbox"></div>' +
      (CFG.API_URL ? '<div class="card gath"><h3>👥 모둠 자료 모으기</h3><p class="tiny" style="margin:0 0 8px">' + (teamOf(d) ? '내 기록을 마쳤으면 버튼만 눌러요. <b>' + esc(teamOf(d)) + '모둠</b> 모둠원의 기록이 아래에 함께 모여요.' : '내 기록을 마쳤으면, 모둠원과 <b>같은 모둠 번호</b>를 쓰고 버튼을 눌러요. 모둠원의 기록이 아래에 함께 모여요.') + '</p><div class="vacman"><label>모둠 <input id="vgroup" type="number" min="1" max="12" inputmode="numeric" value="' + esc(String(vacS().group || '')) + '" placeholder="번호"' + (teamOf(d) ? ' readonly title="우리 팀 고르기에서 정한 모둠 번호"' : '') + '></label><button class="btn sm pri" data-act="vgather">👥 모둠 자료 모으기</button></div><p class="tiny" id="vgmsg" aria-live="polite"></p><div id="vacgrp"></div></div>' : '') +
      '<div id="vacq"></div>';
  };
  AFTER.vac = function (d, st, i) { drawVac(d, st, i); sPaint(); var gi = $('#vgroup'); if (gi) gi.addEventListener('change', function () { var V = vacS(); V.group = gi.value.trim(); save(); if (V.rows.length && !V.sample) sync('vac', { group: V.group, rows: V.rows }); }); };
  function vacGraph(rows, ser) {
    var W = 560, H = 300, L = 62, R = 20, Tp = 20, B = 50, xm = VMAX, ym = 1.1; (ser || []).concat([{ rows: rows }]).forEach(function (q) { q.rows.forEach(function (r) { xm = Math.max(xm, r[0]); }); });
    var X = function (x) { return L + x / xm * (W - L - R); }, Y = function (y) { return H - B - y / ym * (H - Tp - B); }, s = '';
    for (var g = 0; g <= 22; g++) { var yv = g * 0.05, mj = g % 2 === 0; s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(yv) + '" y2="' + Y(yv) + '" class="' + (mj ? 'gl' : 'gm') + '"/>' + (g % 4 === 0 ? '<text x="' + (L - 8) + '" y="' + (Y(yv) + 5) + '" text-anchor="end" class="gt">' + yv.toFixed(1) + '</text>' : ''); }
    for (var k = 0; k <= xm; k++) s += '<line y1="' + Y(0) + '" y2="' + Y(ym) + '" x1="' + X(k) + '" x2="' + X(k) + '" class="' + (k % 2 ? 'gm' : 'gl') + '"/>' + (k % 2 ? '' : '<text x="' + X(k) + '" y="' + (H - B + 22) + '" text-anchor="middle" class="gt">' + k + '</text>');
    s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(0) + '" y2="' + Y(0) + '" class="gax"/><line x1="' + L + '" x2="' + L + '" y1="' + Y(0) + '" y2="' + Y(ym) + '" class="gax"/>';
    s += '<text x="' + ((L + W - R) / 2) + '" y="' + (H - 6) + '" text-anchor="middle" class="gn">펌프질 횟수 (번)</text><text transform="translate(16,' + ((Tp + H - B) / 2) + ') rotate(-90)" text-anchor="middle" class="gn">용기 속 기압</text>';
    (ser || []).forEach(function (q) { if (q.rows.length > 1) s += '<polyline fill="none" stroke="' + q.color + '" stroke-width="2" stroke-dasharray="5 4" points="' + q.rows.map(function (r) { return X(r[0]) + ',' + Y(r[1]); }).join(' ') + '"/>'; q.rows.forEach(function (r) { s += '<circle cx="' + X(r[0]) + '" cy="' + Y(r[1]) + '" r="5" fill="' + q.color + '" stroke="#1B1F3B" stroke-width="1.5"/>'; }); });
    if (rows.length > 1) s += '<polyline fill="none" stroke="#2F4BD8" stroke-width="3" points="' + rows.map(function (r) { return X(r[0]) + ',' + Y(r[1]); }).join(' ') + '"/>';
    rows.forEach(function (r) { s += '<circle cx="' + X(r[0]) + '" cy="' + Y(r[1]) + '" r="' + (ser ? 4.5 : 7) + '" fill="' + (ser ? '#2F4BD8' : '#FFD43B') + '" stroke="#1B1F3B" stroke-width="' + (ser ? 1.5 : 2.5) + '"/>'; });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="graph vacg" role="img" aria-label="펌프질 횟수에 따른 용기 속 기압 그래프">' + s + '</svg>';
  }
  function drawVac(d, st, i) {
    var V = vacS(), rows = V.rows, box = $('#vacbox'); if (!box) return;
    var vb = $('#vrecb'); if (vb) vb.textContent = !rows.length ? '처음 기압 기록 (펌프질 전)' : vacNext(rows) > VMAX ? '✓ 펌프질 ' + VMAX + '번까지 기록 끝' : '펌프질 ' + vacNext(rows) + '번 뒤 기압 기록 (' + rows.length + '/' + (VMAX / VSTEP) + ')';
    box.innerHTML = '<div class="card">' + (V.sample ? '<p class="tiny"><b>예시 자료</b>예요. 우리 모둠이 잰 값으로 바꾸려면 ‘처음부터 다시’를 눌러요.</p>' : '') +
      '<div class="vsplit"><div>' + (rows.length ? '<div class="scroll"><table class="tbl"><thead><tr><th>펌프질 횟수</th><th>용기 속 기압</th><th>앞 기록보다 줄어든 기압</th></tr></thead><tbody>' + rows.map(function (r, k) { return '<tr><td>' + (r[0] ? r[0] + '번' : '처음') + '</td><td>' + r[1].toFixed(2) + '</td><td>' + (k ? (rows[k - 1][1] - r[1]).toFixed(2) : '–') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="hint">처음 기압부터 기록해요. 기록하면 여기에 표가 만들어져요.</p>') + '</div><div>' + vacGraph(rows) + '</div></div></div>';
    var gb = $('#vacgrp'), G = V.gather && V.gather.members && V.gather.members.length ? V.gather.members : null;
    if (gb) {
      if (G) {
        G.forEach(function (m) { if (m.me && !V.sample) m.rows = rows.map(function (r) { return r.slice(); }); });
        var mx = 0; G.forEach(function (m) { m.rows.forEach(function (r) { mx = Math.max(mx, r[0]); }); });
        var av = []; for (var k = 0; k <= mx; k++) { var vs = G.map(function (m) { var c = m.rows.filter(function (r) { return r[0] === k; })[0]; return c ? c[1] : null; }).filter(function (v) { return v != null; }); if (vs.length) av.push([k, vs.reduce(function (t, v) { return t + v; }, 0) / vs.length, vs.length]); }
        var ser = G.map(function (m, j) { return { rows: m.rows, color: GCOL[j % GCOL.length], label: m.label }; });
        gb.innerHTML = '<h4 class="gh4">' + esc(String(V.group)) + '모둠 ' + G.length + '명의 기록</h4><div class="scroll"><table class="tbl gtab"><thead><tr><th>펌프질 횟수</th>' + G.map(function (m) { return '<th>' + esc(m.label) + '</th>'; }).join('') + '<th class="avg">평균</th></tr></thead><tbody>' +
          av.map(function (r) { return '<tr><td>' + (r[0] ? r[0] + '번' : '처음') + '</td>' + G.map(function (m) { var c = m.rows.filter(function (x) { return x[0] === r[0]; })[0]; return '<td>' + (c ? c[1].toFixed(2) : '–') + '</td>'; }).join('') + '<td class="avg">' + r[1].toFixed(2) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
          (V.gshow ? '<h4 class="gh4" id="vgg">📈 우리 모둠 그래프 <small>모둠원마다 다른 색 · 파란 선은 모둠 평균</small></h4><div class="vgwrap">' + vacGraph(av.map(function (r) { return [r[0], r[1]]; }), ser) + '</div>' +
            '<div class="clegend">' + ser.map(function (q) { return '<span><i style="background:' + q.color + '"></i>' + esc(q.label) + '</span>'; }).join('') + '<span><i style="background:#2F4BD8"></i><b>모둠 평균</b></span></div>' : '') +
          '<div class="btns">' + (V.gshow ? '' : '<button class="btn pri" data-act="vgshow">📈 그래프 불러오기 · 모둠 그래프 열기</button>') + '<button class="btn sm" data-act="vmine">모둠 자료 닫기</button></div>';
      } else gb.innerHTML = '';
    }
    $('#vacq').innerHTML = rows.length >= 6 ? itemsHTML(d, st, i, 'retry') : '<p class="hint">펌프질 ' + (5 * VSTEP) + '번까지(기록 6개) 하면 질문이 나와요. (지금 기록 ' + rows.length + '개)</p>' + tPrevQ(st.items, '기록 6개 뒤 학생 화면에 나오는 질문');
  }
  function vacPush(p) { var V = vacS(); if (V.sample) { V.rows = []; V.sample = false; } var vx = vacNext(V.rows); if (vx > VMAX) { chip('펌프질 ' + VMAX + '번까지 다 기록했어요. 밸브를 열어 1기압으로 되돌리고 다음 친구에게 넘겨요'); return; } V.rows.push([vx, Math.round(p * 100) / 100]); save(); sync('vac', { group: V.group || '', rows: V.rows }); chip((vx ? '펌프질 ' + vx + '번' : '처음') + ' → ' + p.toFixed(2) + ' 기압'); }
  function vGather(d, st, i) {
    var V = vacS(), m = $('#vgmsg'), gi = $('#vgroup'); if (gi) V.group = gi.value.trim();
    if (!V.group) { m.innerHTML = '<b class="warn">먼저 ‘모둠’ 칸에 모둠 번호를 쓰세요.</b>'; if (gi) gi.focus(); return; }
    save(); m.textContent = '내 값을 올리고 모둠 자료를 모으는 중…';
    var up = V.rows.length && !V.sample ? expUp('vac', { group: V.group, rows: V.rows }) : Promise.resolve();
    up.then(function () { return expGet(S.profile.cls, 'vac'); }).then(function (res) {
      if (res.error) throw new Error(res.error);
      var mem = (res.rows || []).filter(function (r) { return r.val && r.val.rows && r.val.rows.length && !r.val.sample && String(r.val.group) === String(V.group); }).map(function (r) { var me = String(r.num) === String(S.profile.num); return { label: r.num + '번' + (me ? '(나)' : ''), rows: r.val.rows, num: r.num, me: me }; }).sort(function (p, q) { return p.num - q.num; });
      V.gather = { members: mem, t: Date.now() }; save(); drawVac(d, st, i);
      var m2 = $('#vgmsg'); if (m2) m2.textContent = mem.length ? V.group + '모둠 ' + mem.length + '명의 자료를 모았어요. 아직 안 올린 모둠원이 있으면 잠시 뒤 다시 눌러요.' : '아직 올라온 자료가 없어요. 기압을 기록하고 다시 눌러 보세요.';
    }).catch(function () { var m3 = $('#vgmsg'); if (m3) m3.textContent = '자료를 모으지 못했어요. 잠시 뒤에 다시 눌러 보세요.'; });
  }
  function vacOwn(d, st, i) { var V = S.lab.vac; return !!(V && V.rows.length >= 6 && allRight(pfx(d, i), st.items)); }
  function vacDoneIn(d) { for (var k = 0; k < d.steps.length; k++) if (d.steps[k].type === 'vac') return vacOwn(d, d.steps[k], k); return false; }
  function dataDoneIn(d) { for (var k = 0; k < d.steps.length; k++) if (d.steps[k].type === 'data' && !DONE.data(d, d.steps[k], k)) return false; return true; }
  DONE.vac = function (d, st, i) { return vacOwn(d, st, i); };
  TODO.vac = '펌프질 10번까지(2번마다) 기압을 기록하고 질문에 답해요';

  // 펌프 속 입자 모형
  function Pump(cv) {
    var ctx = cv.getContext('2d'), W = 640, H = 320, run = true, dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr; ctx.scale(dpr, dpr);
    var CX0 = 24, CX1 = 330, CY0 = 30, CY1 = 300, GA0 = 112, GA1 = 218, PY0 = 96, PY1 = 234, LMIN = 22, LMAX = 236, HB0 = CX1 + 2, HB1 = CX1 + 40, R = 6, V0 = 3.2, N0 = 64;
    var L = LMIN, tL = LMIN, ph = 'idle', A = false, B = false, ps = [], hist = [N0], strokes = 0, hits = [], frame = 0, pushT = 0, auto = 0, br = 18, bx = 177, by = 160;
    function inBalloon(x, y) { var dx = x - bx, dy = y - by; return dx * dx + dy * dy < (br + R + 4) * (br + R + 4); }
    while (ps.length < N0) { var x = CX0 + R + Math.random() * (CX1 - CX0 - 2 * R), y = CY0 + R + Math.random() * (CY1 - CY0 - 2 * R); if (inBalloon(x, y)) continue; var an = Math.random() * 6.283; ps.push({ x: x, y: y, vx: Math.cos(an), vy: Math.sin(an), r: 'c' }); }
    function nC() { return ps.filter(function (p) { return p.r === 'c'; }).length; }
    function bar(name, val, txt) { return '<div class="g"><span>' + name + '</span><div class="gb"><i style="width:' + Math.max(3, Math.min(100, val)) + '%"></i></div><b>' + txt + '</b></div>'; }
    var self = this;
    this.pull = function () { if (ph !== 'idle') return; ph = 'pull'; A = true; B = false; tL = LMAX; paintBtns(); };
    this.push = function () { if (ph !== 'pulled') return; ph = 'push'; A = false; B = true; tL = LMIN; pushT = 0; paintBtns(); };
    this.auto = function () { auto = 5; if (ph === 'idle') self.pull(); else if (ph === 'pulled') self.push(); };
    this.reset = function () { ps.forEach(function (p) { if (p.r !== 'c') p.r = 'x'; }); ps = ps.filter(function (p) { return p.r === 'c'; }); while (ps.length < N0) { var x = CX0 + R + Math.random() * (CX1 - CX0 - 2 * R), y = CY0 + R + Math.random() * (CY1 - CY0 - 2 * R); if (inBalloon(x, y)) continue; var an = Math.random() * 6.283; ps.push({ x: x, y: y, vx: Math.cos(an), vy: Math.sin(an), r: 'c' }); } hist = [N0]; strokes = 0; ph = 'idle'; A = B = false; L = tL = LMIN; auto = 0; paintBtns(); };
    function paintBtns() { var a = $('#ppull'), b = $('#ppush'); if (a) a.disabled = ph !== 'idle'; if (b) b.disabled = ph !== 'pulled'; }
    paintBtns();
    function tick() {
      if (!run || !document.body.contains(cv)) return;
      frame++; var now = performance.now();
      if (L !== tL) { var st = (LMAX - LMIN) / 55; L = tL > L ? Math.min(tL, L + st) : Math.max(tL, L - st); }
      else if (ph === 'pull') { ph = 'pulled'; pushT = 0; paintBtns(); }
      if (ph === 'pulled') { pushT++; if (auto && pushT > 150) self.push(); }
      if (ph === 'push' && L === tL) { pushT++; if (pushT > 25) { ps.forEach(function (p) { if (p.r === 'p') { p.r = 'o'; p.x = (HB0 + HB1) / 2; p.y = PY0 + 4; p.vx = 0; p.vy = -1; } }); if (pushT > 40) { ph = 'idle'; B = false; strokes++; hist.push(nC()); paintBtns(); var S2 = S.lab.pump = S.lab.pump || { n: 0 }; S2.n++; save(); var ph0 = $('#pumphint'); if (ph0 && S2.n >= 3 && cur.dest) { var sd = cur.dest.steps[cur.sl.si]; ph0.parentNode.innerHTML = itemsHTML(cur.dest, sd, cur.sl.si, 'retry'); } check(); if (auto) { auto--; if (auto) setTimeout(function () { self.pull(); }, 300); } } } }
      var px = CX1 + L, tb = Math.min(112, 18 * Math.pow(N0 / Math.max(4, nC()), 1.2)); br += (tb - br) * 0.05; // 처음엔 작게, 입자가 줄수록 크게 (눈에 잘 띄도록 실제보다 과장)
      ps.forEach(function (p) {
        p.x += p.vx * V0; p.y += p.vy * V0;
        if (p.r === 'c') {
          if (p.x < CX0 + R) { p.x = CX0 + R; p.vx = Math.abs(p.vx); hits.push(now); }
          if (p.y < CY0 + R) { p.y = CY0 + R; p.vy = Math.abs(p.vy); hits.push(now); }
          if (p.y > CY1 - R) { p.y = CY1 - R; p.vy = -Math.abs(p.vy); hits.push(now); }
          if (p.x > CX1 - R) { if (A && p.y > GA0 + R && p.y < GA1 - R && p.vx > 0) { if (p.x > CX1 + R) p.r = 'p'; } else { p.x = CX1 - R; p.vx = -Math.abs(p.vx); hits.push(now); } }
          var dx = p.x - bx, dy = p.y - by, dd = Math.sqrt(dx * dx + dy * dy), mn = br + R;
          if (dd < mn && dd > 0) { var nx = dx / dd, ny = dy / dd, dot = p.vx * nx + p.vy * ny; p.x = bx + nx * mn; p.y = by + ny * mn; if (dot < 0) { p.vx -= 2 * dot * nx; p.vy -= 2 * dot * ny; } }
        } else if (p.r === 'p') {
          if (p.y < PY0 + R) { if (B && p.x > HB0 + R && p.x < HB1 - R) { if (p.y < PY0 - R) p.r = 'o'; } else { p.y = PY0 + R; p.vy = Math.abs(p.vy); } }
          if (p.y > PY1 - R) { p.y = PY1 - R; p.vy = -Math.abs(p.vy); }
          if (p.x > px - R) { p.x = px - R; p.vx = -Math.abs(p.vx); }
          if (p.x < CX1 + R) { if (A && p.y > GA0 + R && p.y < GA1 - R && p.vx < 0) { if (p.x < CX1 - R) p.r = 'c'; } else { p.x = CX1 + R; p.vx = Math.abs(p.vx); } }
        } else if (p.r === 'o') { p.vy = -Math.abs(p.vy) - 0.02; if (p.y < -12) p.r = 'x'; }
      });
      ps = ps.filter(function (p) { return p.r !== 'x'; });
      while (hits.length && hits[0] < now - 3000) hits.shift();
      // draw
      ctx.clearRect(0, 0, W, H); ctx.lineWidth = 4; ctx.strokeStyle = '#1B1F3B';
      ctx.fillStyle = '#fff'; ctx.fillRect(CX0, CY0, CX1 - CX0, CY1 - CY0); ctx.fillRect(CX1, PY0, L, PY1 - PY0);
      ctx.beginPath(); ctx.moveTo(CX1, GA0); ctx.lineTo(CX1, CY0); ctx.lineTo(CX0, CY0); ctx.lineTo(CX0, CY1); ctx.lineTo(CX1, CY1); ctx.lineTo(CX1, GA1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(CX1, GA0); ctx.lineTo(CX1, PY0); ctx.lineTo(HB0, PY0); ctx.moveTo(HB1, PY0); ctx.lineTo(px, PY0); ctx.moveTo(CX1, GA1); ctx.lineTo(CX1, PY1); ctx.lineTo(px, PY1); ctx.stroke();
      // valves
      ctx.lineWidth = 5; ctx.strokeStyle = A ? '#2E9E5B' : '#D6336C'; ctx.beginPath(); if (A) { ctx.moveTo(CX1, GA0); ctx.lineTo(CX1 + 30, GA0 + 10); } else { ctx.moveTo(CX1, GA0); ctx.lineTo(CX1, GA1); } ctx.stroke();
      ctx.strokeStyle = B ? '#2E9E5B' : '#D6336C'; ctx.beginPath(); if (B) { ctx.moveTo(HB1, PY0); ctx.lineTo(HB1 - 8, PY0 - 30); } else { ctx.moveTo(HB0, PY0); ctx.lineTo(HB1, PY0); } ctx.stroke();
      // piston + handle
      ctx.fillStyle = '#1B1F3B'; ctx.fillRect(px, PY0 + 3, 12, PY1 - PY0 - 6); ctx.fillRect(px + 12, (PY0 + PY1) / 2 - 5, 34, 10); ctx.fillRect(px + 46, (PY0 + PY1) / 2 - 34, 14, 68); ctx.font = '700 13px sans-serif'; ctx.fillText('손잡이', Math.min(W - 48, px + 34), (PY0 + PY1) / 2 + 52);
      // balloon
      ctx.lineWidth = 3; ctx.strokeStyle = '#1B1F3B'; ctx.fillStyle = '#FF8FB1'; ctx.beginPath(); ctx.arc(bx, by, br, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx - 6, by + br + 8); ctx.lineTo(bx + 6, by + br + 8); ctx.lineTo(bx, by + br - 1); ctx.closePath(); ctx.fillStyle = '#FF8FB1'; ctx.fill(); ctx.stroke();
      // particles
      ctx.lineWidth = 2; ps.forEach(function (p) { ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, 6.283); ctx.fillStyle = p.r === 'c' ? '#FFD43B' : p.r === 'p' ? '#7FD1FF' : '#C9CEE6'; ctx.fill(); ctx.stroke(); });
      ctx.fillStyle = '#1B1F3B'; ctx.font = '700 15px sans-serif'; ctx.fillText('감압 용기', CX0 + 8, CY0 - 10); ctx.fillText('펌프 통', CX1 + 20, PY1 + 22); ctx.fillText('바깥', HB1 + 6, PY0 - 34);
      ctx.font = '700 13px sans-serif'; ctx.fillText('밸브 ①', CX1 - 50, GA0 - 8); ctx.fillText('밸브 ②', HB1 + 4, PY0 - 8);
      if (frame % 10 === 0) {
        var n = nC();
        $('#simst').textContent = { idle: strokes ? '펌프질 ' + strokes + '번 끝. 다시 손잡이를 당겨 보세요.' : '손잡이를 당겨 보세요.', pull: '당기는 중: 펌프 통이 넓어지고 밸브 ①이 열려요. 용기 속 입자 일부가 움직이다가 넓어진 펌프 통으로 들어가요.', pulled: '입자가 용기와 펌프 통에 고르게 퍼졌어요. 이제 손잡이를 밀어요.', push: '미는 중: 밸브 ①은 닫히고 밸브 ②가 열려요. 펌프 통에 들어온 입자가 바깥으로 나가요.' }[ph];
        $('#simg').innerHTML = bar('용기 속 입자 수', n / N0 * 100, n + '개') + bar('용기 속 기압 (처음 1기압)', n / N0 * 100, (n / N0).toFixed(2) + ' 기압') + bar('용기 벽 충돌 횟수 (3초)', hits.length / 4, hits.length + '번') + bar('풍선 크기', br / 112 * 100, br < 26 ? '처음 정도' : br < 60 ? '커짐' : '많이 커짐');
        var hb = $('#phist'); if (hb) hb.innerHTML = hist.map(function (v, k) { return '<div class="ph"><i style="height:' + Math.max(2, Math.round(v / N0 * 80)) + 'px"></i><b>' + v + '</b><span>' + (k ? k + '번' : '처음') + '</span></div>'; }).join('');
      }
      requestAnimationFrame(tick);
    }
    this.stop = function () { run = false; };
    requestAnimationFrame(tick);
  }
  STEP.pumpsim = function (d, st, i) {
    return '<div class="simbox card pumpbox"><div class="pv"><canvas id="simc" width="640" height="320" role="img" aria-label="감압 용기와 손펌프의 입자 모형. 손잡이를 당기면 용기 속 입자 일부가 펌프 통으로 들어가고, 밀면 바깥으로 나간다."></canvas></div><div class="pc">' +
      '<div class="btns"><button class="btn pri" id="ppull" data-act="ppull">⬅️ 손잡이 당기기</button><button class="btn pri" id="ppush" data-act="ppush" disabled>손잡이 밀기 ➡️</button><button class="btn sm" data-act="pauto">5번 자동으로</button><button class="btn sm" data-act="preset">처음으로</button></div>' +
      '<p id="simst" class="simst" aria-live="polite"></p><div id="simg" class="gauges"></div><p class="tiny" style="margin:12px 0 4px"><b>펌프질 뒤 용기 속 입자 수</b></p><div id="phist" class="phist"></div></div></div>' +
      '<div class="qcol">' + ((S.lab.pump && S.lab.pump.n >= 3) || isT() ? itemsHTML(d, st, i, 'retry') : '<p class="hint" id="pumphint">펌프질을 3번 해 보면 질문이 나와요.</p>') + '</div>';
  };
  AFTER.pumpsim = function (d, st) { sim = new Pump($('#simc')); };
  DONE.pumpsim = function (d, st, i) { return !!(S.lab.pump && S.lab.pump.n >= 3 && allRight(pfx(d, i), st.items)); };
  TODO.pumpsim = '펌프질을 3번 해 보고 질문에 답해요';

  // 가상 실험: 물의 온도를 바꾸며 주사기 속 기체의 부피 재기 (5차시 조사하기)
  function tlabS() { var L = S.lab.tlab = S.lab.tlab || { rows: [], line: 0 }; return L; }
  function tlabV(t) { return 27.3 + 0.1 * t; } // 0 ℃에서 27.3 mL인 기체: 10 ℃마다 1.0 mL씩 변해요
  var TLAB_N = 5;
  function TLab(cv) {
    var ctx = cv.getContext('2d'), W = 640, H = 400, run = true, dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr; ctx.scale(dpr, dpr);
    var tgt = 20, Tw = 20, Tg = 20, frame = 0, eq = true, sl = $('#tlr'), out = $('#tlo'), INK = '#1B1F3B';
    var BX0 = 50, BX1 = 370, BY0 = 34, BY1 = 372, WY = 56, SX0 = 215, SX1 = 285, SY0 = 346, PX = 7; // 주사기 눈금: 1 mL = 7px
    function vy(v) { return SY0 - v * PX; }
    function mix(a, b, k) { return 'rgb(' + a.map(function (x, n) { return Math.round(x + (b[n] - x) * k); }).join(',') + ')'; }
    if (sl) sl.addEventListener('input', function () { tgt = +sl.value; if (out) out.textContent = tgt + ' ℃'; });
    this.temp = function () { return eq ? Math.round(Tg) : null; };
    this.vol = function () { return Math.round(tlabV(Tg) * 10) / 10; };
    function paint() {
      var b = $('#trec'), stt = $('#simst'), L = tlabS(), t = Math.round(Tg), had = L.rows.some(function (r) { return r[0] === t; });
      if (b) b.disabled = !eq || had;
      if (stt) stt.textContent = Math.abs(tgt - Tw) > 0.05 ? '물의 온도를 ' + tgt + ' ℃로 바꾸는 중이에요.' : !eq ? '피스톤이 아직 움직여요. 기체의 온도가 물의 온도와 같아질 때까지 기다려요.' : had ? '이 온도는 이미 기록했어요. 물의 온도를 바꿔 보세요.' : '피스톤이 멈췄어요. 기체의 온도가 물의 온도(' + t + ' ℃)와 같아졌어요. 이제 기록해요.';
    }
    this.paint = paint;
    function tick() {
      if (!run || !document.body.contains(cv)) return;
      frame++;
      if (Math.abs(tgt - Tw) > 0.05) Tw += (tgt - Tw) * 0.06; else Tw = tgt;
      if (Math.abs(Tw - Tg) > 0.04) Tg += (Tw - Tg) * 0.028; else Tg = Tw;
      var e2 = Tw === tgt && Tg === Tw; if (e2 !== eq || frame % 12 === 0) { eq = e2; paint(); }
      var V = tlabV(Tg), py = vy(V), k = Math.max(0, Math.min(1, Tw / 80));
      ctx.clearRect(0, 0, W, H);
      // 물과 비커
      ctx.fillStyle = mix([190, 226, 255], [255, 196, 170], k); ctx.fillRect(BX0, WY, BX1 - BX0, BY1 - WY);
      if (Tw < 12) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.strokeStyle = '#8FB8E8'; ctx.lineWidth = 2; [[80, 50], [128, 46], [312, 48], [338, 52]].forEach(function (p, n) { var y = p[1] + Math.sin(frame / 30 + n) * 2; ctx.fillRect(p[0], y, 24, 20); ctx.strokeRect(p[0], y, 24, 20); }); }
      if (Tw > 55) { ctx.strokeStyle = 'rgba(120,130,160,' + Math.min(.6, (Tw - 55) / 40) + ')'; ctx.lineWidth = 3; [90, 150, 320, 345].forEach(function (x, n) { ctx.beginPath(); for (var y = 0; y <= 30; y += 3) { var yy = WY - 6 - y - (frame / 2 + n * 9) % 14; ctx.lineTo(x + Math.sin((y + frame / 6 + n) / 5) * 5, yy); } ctx.stroke(); }); }
      ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(BX0, BY0); ctx.lineTo(BX0, BY1); ctx.lineTo(BX1, BY1); ctx.lineTo(BX1, BY0); ctx.stroke();
      // 온도계
      var tx = 112, ty0 = 20, ty1 = 322; ctx.lineWidth = 3; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.rect(tx - 6, ty0, 12, ty1 - ty0); ctx.fill(); ctx.stroke();
      var th = 40 + Tw * 2.6; ctx.fillStyle = '#E03131'; ctx.fillRect(tx - 3, ty1 - th, 6, th); ctx.beginPath(); ctx.arc(tx, ty1 + 8, 12, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK; ctx.font = '700 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('온도계', tx, BY1 + 20);
      // 주사기: 끝(아래)을 막고, 기체가 든 부분이 물에 잠겨 있다
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(SX0, 14, SX1 - SX0, SY0 - 14);
      ctx.fillStyle = '#FFF3BF'; ctx.fillRect(SX0, py, SX1 - SX0, SY0 - py);
      ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(SX0, 14); ctx.lineTo(SX0, SY0); ctx.lineTo(SX1, SY0); ctx.lineTo(SX1, 14); ctx.stroke();
      ctx.fillStyle = INK; ctx.fillRect((SX0 + SX1) / 2 - 8, SY0, 16, 12); ctx.fillStyle = '#D6336C'; ctx.fillRect((SX0 + SX1) / 2 - 12, SY0 + 10, 24, 9);
      ctx.fillStyle = INK; ctx.fillRect(SX0 + 2, py - 12, SX1 - SX0 - 4, 12); ctx.fillRect((SX0 + SX1) / 2 - 5, py - 12 - 150, 10, 150); ctx.fillRect(SX0 - 6, py - 12 - 158, SX1 - SX0 + 12, 9);
      ctx.lineWidth = 1.5; ctx.font = '700 12px sans-serif'; ctx.textAlign = 'left';
      for (var m = 0; m <= 40; m++) { var y = vy(m), big = m % 5 === 0; ctx.beginPath(); ctx.moveTo(SX1 - (big ? 16 : 8), y); ctx.lineTo(SX1, y); ctx.stroke(); if (m % 10 === 0) ctx.fillText(m, SX1 + 6, y + 4); }
      ctx.font = '700 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('기체', (SX0 + SX1) / 2 - 12, Math.min(SY0 - 12, py + 60)); ctx.fillText('끝을 막은 주사기', (SX0 + SX1) / 2, BY1 + 20);
      // 눈금 확대
      var cx = 510, cy = 150, cr = 104, Z = 24; ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, cr, 0, 6.283); ctx.clip();
      ctx.fillStyle = '#fff'; ctx.fillRect(cx - cr, cy - cr, 2 * cr, 2 * cr); ctx.fillStyle = '#FFF3BF'; ctx.fillRect(cx - cr, cy, 2 * cr, cr);
      ctx.fillStyle = INK; ctx.fillRect(cx - cr, cy - 26, 2 * cr - 62, 26);
      ctx.textAlign = 'left'; ctx.lineWidth = 2;
      for (var q = Math.floor(V - 5) * 2; q <= Math.ceil(V + 5) * 2; q++) { var mv = q / 2, yy = cy + (V - mv) * Z, whole = q % 2 === 0; ctx.beginPath(); ctx.moveTo(cx + cr - (whole ? 60 : 44), yy); ctx.lineTo(cx + cr - 26, yy); ctx.strokeStyle = INK; ctx.stroke(); if (whole) { ctx.fillStyle = yy < cy && yy > cy - 26 ? '#fff' : INK; ctx.font = '700 15px sans-serif'; ctx.fillText(mv, cx - 20, yy + 5); } }
      ctx.strokeStyle = '#E03131'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(cx - cr, cy); ctx.lineTo(cx + cr, cy); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(cx, cy, cr, 0, 6.283); ctx.stroke();
      ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.moveTo(SX1 + 22, py); ctx.lineTo(cx - cr, cy); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.font = '700 13px sans-serif'; ctx.fillText('눈금 확대 · 피스톤 끝(기체 쪽)을 읽어요', cx, cy + cr + 22);
      ctx.font = '700 17px sans-serif'; ctx.fillText('물의 온도  ' + Tw.toFixed(0) + ' ℃', cx, 312); ctx.fillText('기체의 부피  ' + V.toFixed(1) + ' mL', cx, 340);
      ctx.font = '700 13px sans-serif'; ctx.fillStyle = eq ? '#0B7A4B' : '#C2410C'; ctx.fillText(eq ? '● 피스톤이 멈췄어요' : '● 피스톤이 움직이는 중', cx, 366);
      requestAnimationFrame(tick);
    }
    this.stop = function () { run = false; };
    paint(); requestAnimationFrame(tick);
  }
  function tlabFit(rows) { var n = rows.length, sx = 0, sy = 0, sxx = 0, sxy = 0; rows.forEach(function (r) { sx += r[0]; sy += r[1]; sxx += r[0] * r[0]; sxy += r[0] * r[1]; }); var b = (n * sxy - sx * sy) / (n * sxx - sx * sx); return [(sy - b * sx) / n, b]; }
  function tlabOut() {
    var L = tlabS(), rows = L.rows, n = rows.length, h = '';
    h += '<div class="vsplit"><div><div class="scroll"><table class="tbl"><caption>가상 실험 기록 (' + n + '개' + (n < TLAB_N ? ' · ' + TLAB_N + '개 이상 기록해요' : '') + ')</caption><thead><tr><th>온도 (℃)</th><th>부피 (mL)</th><th>앞 기록보다<br>늘어난 부피</th></tr></thead><tbody>' +
      (n ? rows.map(function (r, k) { var p = rows[k - 1]; return '<tr><td>' + r[0] + '</td><td>' + r[1].toFixed(1) + '</td><td>' + (p ? '+' + (r[1] - p[1]).toFixed(1) + ' mL <small>(' + (r[0] - p[0]) + ' ℃ 높을 때)</small>' : '–') + '</td></tr>'; }).join('') : '<tr><td colspan="3">아직 기록이 없어요.</td></tr>') + '</tbody></table></div>' +
      '<div class="btns">' + (n >= TLAB_N && !L.line ? '<button class="btn sm pri" data-act="tline">📏 경향선 긋기</button>' : '') + (n ? '<button class="btn sm" data-act="tundo">방금 기록 지우기</button><button class="btn sm" data-act="tclear">처음부터 다시</button>' : '') + '</div></div><div>';
    var GL = 56, GT = 16, pw = 520, ph = 300, X = function (t) { return GL + t / 80 * pw; }, Y = function (v) { return GT + ph - v / 40 * ph; }, v;
    h += '<svg viewBox="0 0 600 372" class="graph vacg" role="img" aria-label="가상 실험의 온도와 부피 그래프">';
    for (v = 0; v <= 80; v += 2) h += '<line x1="' + X(v) + '" x2="' + X(v) + '" y1="' + GT + '" y2="' + (GT + ph) + '" class="gm"/>';
    for (v = 0; v <= 40; v += 1) h += '<line x1="' + GL + '" x2="' + (GL + pw) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" class="gm"/>';
    for (v = 0; v <= 80; v += 10) h += '<line x1="' + X(v) + '" x2="' + X(v) + '" y1="' + GT + '" y2="' + (GT + ph) + '" class="gl"/><text x="' + X(v) + '" y="' + (GT + ph + 20) + '" text-anchor="middle" class="gt">' + v + '</text>';
    for (v = 0; v <= 40; v += 5) h += '<line x1="' + GL + '" x2="' + (GL + pw) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" class="gl"/><text x="' + (GL - 8) + '" y="' + (Y(v) + 5) + '" text-anchor="end" class="gt">' + v + '</text>';
    h += '<rect x="' + GL + '" y="' + GT + '" width="' + pw + '" height="' + ph + '" fill="none" stroke="#1B1F3B" stroke-width="2"/><text x="' + (GL + pw / 2) + '" y="366" text-anchor="middle" class="gt" font-weight="700">온도 (℃)</text><text x="16" y="' + (GT + ph / 2) + '" text-anchor="middle" class="gt" font-weight="700" transform="rotate(-90 16 ' + (GT + ph / 2) + ')">부피 (mL)</text>';
    if (L.line && n >= 2) { var f = tlabFit(rows); h += '<line x1="' + X(0) + '" y1="' + Y(f[0]) + '" x2="' + X(80) + '" y2="' + Y(f[0] + f[1] * 80) + '" stroke="#2F4BD8" stroke-width="3"/>'; }
    rows.forEach(function (r) { h += '<circle cx="' + X(r[0]) + '" cy="' + Y(r[1]) + '" r="7" fill="#FFD43B" stroke="#1B1F3B" stroke-width="2.5"/>'; });
    h += '</svg>' + (L.line ? '<p class="tiny">파란 선이 경향선이에요. 점들이 한 직선 위에 놓여요. 선이 세로축과 만나는 곳(0 ℃)의 부피도 읽어 보세요.</p>' : '<p class="tiny">기록할 때마다 그래프에 점이 찍혀요. ' + TLAB_N + '개를 기록하면 경향선을 그을 수 있어요.</p>') + '</div></div>';
    var o = $('#tlout'); if (o) o.innerHTML = h;
  }
  STEP.tlab = function (d, st, i) {
    var L = tlabS();
    return '<div class="simbox card pumpbox"><div class="pv"><canvas id="simc" width="640" height="400" role="img" aria-label="가상 실험. 끝을 막은 주사기가 비커의 물에 잠겨 있고, 물의 온도를 바꾸면 피스톤이 움직여 기체의 부피가 달라진다."></canvas></div><div class="pc">' +
      '<label class="sl">물의 온도 <output id="tlo">20 ℃</output><input type="range" id="tlr" min="0" max="80" step="10" value="20" aria-label="물의 온도. 0에서 80 ℃까지 10 ℃씩 바꿔요"></label>' +
      '<p class="tiny" style="margin:4px 0 0">◀ 얼음물 · 뜨거운 물 ▶ &nbsp; 10 ℃씩 바꿀 수 있어요</p><p id="simst" class="simst" aria-live="polite"></p>' +
      '<div class="btns"><button class="btn pri" id="trec" data-act="trec" disabled>📝 지금 온도와 부피 기록</button></div>' +
      '<p class="tiny">바꾸는 것: <b>물의 온도</b> · 재는 것: <b>기체의 부피</b> · 같게 하는 것: <b>바깥 압력, 기체의 양</b></p></div></div>' +
      '<div class="card" id="tlout"></div>' +
      '<div class="qcol">' + (L.rows.length >= TLAB_N || isT() ? itemsHTML(d, st, i, 'retry') : '<p class="hint" id="tlhint">서로 다른 온도에서 ' + TLAB_N + '번 기록하면 질문이 나와요.</p>') + '</div>';
  };
  AFTER.tlab = function (d, st) { sim = new TLab($('#simc')); tlabOut(); };
  DONE.tlab = function (d, st, i) { return !!(S.lab.tlab && S.lab.tlab.rows.length >= TLAB_N && allRight(pfx(d, i), st.items)); };
  TODO.tlab = '서로 다른 온도에서 ' + TLAB_N + '번 기록하고 질문에 답해요';
  function tlabAct(act, b, d, st, i) {
    var L = tlabS();
    if (act === 'trec') {
      if (!sim || !sim.temp) return; var t = sim.temp(); if (t == null) { chip('피스톤이 멈출 때까지 기다려요'); return; }
      if (L.rows.some(function (r) { return r[0] === t; })) { chip('이 온도는 이미 기록했어요'); return; }
      L.rows.push([t, sim.vol()]); L.rows.sort(function (a, c) { return a[0] - c[0]; }); L.last = t; save(); tlabOut(); sim.paint();
      var hh = $('#tlhint'); if (hh && L.rows.length >= TLAB_N) hh.parentNode.innerHTML = itemsHTML(d, st, i, 'retry');
    } else if (act === 'tline') { L.line = 1; save(); tlabOut(); }
    else if (act === 'tundo') { var k = -1; L.rows.forEach(function (r, n) { if (r[0] === L.last) k = n; }); L.rows.splice(k < 0 ? L.rows.length - 1 : k, 1); L.last = null; if (L.rows.length < TLAB_N) L.line = 0; save(); tlabOut(); if (sim && sim.paint) sim.paint(); }
    else if (act === 'tclear') { if (!confirmBox(b, '한 번 더 누르면 기록이 모두 지워져요')) return; L.rows = []; L.line = 0; L.last = null; save(); tlabOut(); if (sim && sim.paint) sim.paint(); }
    check();
  }

  // 자료 입력과 그래프
  var KIND = {
    boyle: { cols: ['부피', '압력'], unitA: 'mL', units: ['기압', 'kPa', 'hPa'], x: 1, y: 0, n: 7, sample: [[20, 1.0], [18, 1.12], [16, 1.26], [14, 1.44], [12, 1.66], [10, 1.98], [8, 2.45]], sampleUnit: '기압' },
    charles: { cols: ['온도', '부피'], unitA: '℃', units: null, x: 0, y: 1, n: 6, sample: [[60, 6.14], [50, 5.95], [40, 5.77], [30, 5.58], [20, 5.40], [10, 5.21]], sampleUnit: 'mL' }
  };
  function getData(kind) {
    var K = KIND[kind];
    S.data[kind] = S.data[kind] || { group: '', unit: K.units ? K.units[0] : (CFG.CHARLES_UNIT || 'mL'), rows: [], locked: false, placed: 0, fails: 0, sample: false };
    var D = S.data[kind]; while (D.rows.length < K.n) D.rows.push(['', '']); return D;
  }
  function validRows(D) { return D.rows.filter(function (r) { return r[0] !== '' && r[1] !== '' && isFinite(+r[0]) && isFinite(+r[1]); }).map(function (r) { return [+r[0], +r[1]]; }); }
  function units(kind, D) { return kind === 'boyle' ? ['mL', D.unit] : ['℃', D.unit]; }
  /* ---------- 무선 압력 센서 (사이언스큐브 SC:PRES, 투명 직렬 통신) ---------- */
  var SENS = { dev: null, rx: null, poll: null, recent: [], raws: [], zero: null, raw: null, buf: '', busy: false, state: 'off', kpa: null };
  var SVC = '49535343-fe7d-4ae5-8fa9-9fafd205e455', STX = '49535343-1e4d-4bd9-ba61-23c647249616', SRX = '49535343-8841-43f4-a8d4-ecbe34729bb3';
  function sFrame(ch) { var b = new Uint8Array(12); b[0] = ch.charCodeAt(0); b[11] = b[0]; var t = ''; for (var i = 0; i < 12; i++) t += String.fromCharCode(b[i]); return '{{' + btoa(t) + '}}'; }
  function sSend(ch) { if (!SENS.rx || SENS.busy) return Promise.resolve(); SENS.busy = true; return SENS.rx.writeValue(new TextEncoder().encode(sFrame(ch))).catch(function () { }).then(function () { SENS.busy = false; }); }
  function sToKpa(v) { return 101.325 + (v - SENS.zero) / 10; }
  function sZero() { SENS.raws = []; SENS.zero = null; SENS.kpa = null; SENS.recent = []; sPaint(); }
  function sNow() { var a = SENS.recent; if (!a.length) return null; return a.reduce(function (t, x) { return t + x[1]; }, 0) / a.length; }
  function sPaint() {
    var el = $('#slive'), stt = $('#sstat'); if (stt) stt.textContent = { off: '센서가 연결되지 않았어요.', wait: '센서를 고르는 중…', conn: '연결하는 중…', on: SENS.atm ? '연결됐어요. 대기압온도센서는 실제 기압을 그대로 보내요.' : SENS.zero == null ? '1기압을 맞추는 중이에요. 피스톤을 건드리지 마세요…' : '연결됐어요. 지금 압력을 1기압으로 맞췄어요.', err: SENS.err || '연결하지 못했어요.' }[SENS.state];
    if (el) el.textContent = SENS.kpa == null ? (SENS.state === 'on' ? '…' : '–') : (SENS.kpa / 101.325).toFixed(2);
    var rw = $('#sraw'); if (rw) rw.textContent = SENS.raw == null ? '' : '센서 원래 숫자 ' + SENS.raw.toFixed(1) + ' · 기준 ' + (SENS.zero == null ? '맞추는 중' : SENS.zero.toFixed(1));
    var sz = $('#szero'); if (sz) sz.disabled = SENS.state !== 'on' || SENS.atm;
    var tp = $('#stemp'); if (tp) tp.textContent = SENS.temp == null ? '' : '온도 ' + SENS.temp.toFixed(1) + ' ℃';
    document.querySelectorAll('[data-act=vrec]').forEach(function (b) { b.disabled = SENS.state !== 'on' || SENS.zero == null; });
    var sdb = $('#sdbox'); if (sdb) { sdb.hidden = SENS.state !== 'on'; var lk = document.querySelector('#databox [data-act=lock]'); if (lk) { lk.classList.toggle('dim', SENS.state === 'on'); lk.title = SENS.state === 'on' ? '센서 연결을 먼저 끊어요' : ''; } }
    var c = $('#sconn'); if (c) { c.textContent = SENS.state === 'on' ? '내 차례 끝 · 연결 끊기' : '📡 센서 연결'; c.dataset.act = SENS.state === 'on' ? 'sdisc' : 'sconn'; }
    document.querySelectorAll('[data-act=srec]').forEach(function (b) { b.disabled = SENS.state !== 'on'; });
  }
  function sDisconnect() { clearInterval(SENS.poll); SENS.poll = null; SENS.zero = null; SENS.raws = []; SENS.raw = null; try { if (SENS.dev && SENS.dev.gatt.connected) SENS.dev.gatt.disconnect(); } catch (e) { } SENS.dev = null; SENS.rx = null; SENS.state = 'off'; SENS.kpa = null; SENS.recent = []; SENS.mode = null; SENS.atm = false; SENS.temp = null; sPaint(); }
  function sConnect() {
    if (!navigator.bluetooth) { SENS.state = 'err'; SENS.err = '이 기기에서는 센서를 연결할 수 없어요. 갤럭시 태블릿의 크롬에서 열어 주세요.'; sPaint(); return; }
    SENS.state = 'wait'; sPaint();
    navigator.bluetooth.requestDevice({ filters: [{ namePrefix: 'SC:PRES' }, { namePrefix: 'SC:' }], optionalServices: [SVC] }).then(function (dev) {
      SENS.dev = dev; SENS.atm = /ATM/i.test(dev.name || ''); SENS.temp = null; SENS.state = 'conn'; sPaint();
      dev.addEventListener('gattserverdisconnected', function () { if (SENS.dev === dev) { clearInterval(SENS.poll); SENS.state = 'err'; SENS.err = '연결이 끊겼어요. 다시 연결해 주세요.'; SENS.dev = null; SENS.rx = null; sPaint(); } });
      return dev.gatt.connect();
    }).then(function (g) { return g.getPrimaryService(SVC); }).then(function (svc) {
      return Promise.all([svc.getCharacteristic(STX), svc.getCharacteristic(SRX)]);
    }).then(function (cs) {
      SENS.rx = cs[1];
      cs[0].addEventListener('characteristicvaluechanged', function (ev) {
        var dv = ev.target.value, t = ''; for (var i = 0; i < dv.byteLength; i++) t += String.fromCharCode(dv.getUint8(i));
        SENS.buf += t; var re = /\{\{([A-Za-z0-9+\/=]{16})\}\}/g, m, last = 0;
        while ((m = re.exec(SENS.buf))) {
          last = re.lastIndex; var raw = atob(m[1]); if (raw.charAt(0) !== 't') continue;
          var b = new Uint8Array(12); for (var k = 0; k < 12; k++) b[k] = raw.charCodeAt(k);
          var dvb = new DataView(b.buffer), now = performance.now();
          if (SENS.atm) { SENS.temp = dvb.getUint16(4, true) / 100; SENS.kpa = dvb.getUint16(6, true) / 100; SENS.zero = 0; SENS.recent.push([now, SENS.kpa]); while (SENS.recent.length && SENS.recent[0][0] < now - 1000) SENS.recent.shift(); SENS.state = 'on'; sPaint(); continue; }
          var v = dvb.getFloat32(4, true); SENS.raw = v;
          if (SENS.zero == null) { SENS.raws.push(v); if (SENS.state !== 'on') SENS.state = 'on'; if (SENS.raws.length >= 6) { var srt = SENS.raws.slice(1).sort(function (p1, p2) { return p1 - p2; }); SENS.zero = srt[Math.floor(srt.length / 2)]; } sPaint(); continue; }
          SENS.kpa = sToKpa(v); SENS.recent.push([now, SENS.kpa]); while (SENS.recent.length && SENS.recent[0][0] < now - 1000) SENS.recent.shift();
          if (SENS.state !== 'on') { SENS.state = 'on'; }
          sPaint();
        }
        SENS.buf = SENS.buf.slice(last); if (SENS.buf.length > 400) SENS.buf = SENS.buf.slice(-60);
      });
      return cs[0].startNotifications();
    }).then(function () { return sSend('N'); }).then(function () { return new Promise(function (r) { setTimeout(r, 300); }); }).then(function () { return sSend('V'); }).then(function () {
      SENS.poll = setInterval(function () { sSend('S'); }, 250);
      setTimeout(function () { if (SENS.state === 'conn') { SENS.state = 'err'; SENS.err = '센서가 대답하지 않아요. 센서를 껐다 켜고 다시 연결해 보세요.'; sPaint(); } }, 4000);
    }).catch(function (e) { if (e && e.name === 'NotFoundError') { SENS.state = 'off'; } else { SENS.state = 'err'; SENS.err = '연결하지 못했어요. (' + (e && e.message || e) + ')'; } sPaint(); });
  }
  function sensorCard(D) {
    if (!navigator.bluetooth && !isT()) return '';
    var vols = []; for (var v = 20; v >= 9; v -= 1) vols.push(v); // 9 mL까지만 민다(힘·공기 샘·센서 보호)
    return '<div class="card sens"><h3>📡 무선 압력 센서로 재기</h3><p class="tiny" style="margin:0 0 8px">사이언스샵 앱은 꺼 두세요. 센서를 켜고 연결한 뒤, 피스톤을 눈금에 맞추고 <b>숫자가 멈추면</b> 그 부피를 눌러요. 압력이 표에 들어가요.</p>' +
      '<div class="slive"><span id="slive">–</span><small>기압</small></div><p class="tiny" id="sstat" aria-live="polite"></p>' + (isT() ? '<p class="tiny" id="sraw"></p>' : '') +
      '<div class="btns"><button class="btn pri" id="sconn" data-act="sconn">📡 센서 연결</button><button class="btn sm" id="szero" data-act="szero" disabled>다시 1기압 맞추기</button></div><p class="tiny" style="margin:4px 0 0">연결할 때와 ‘다시 1기압 맞추기’를 누를 때는 주사기 피스톤을 건드리지 마세요.</p>' +
      '<p class="turn">👥 <b>한 사람씩 차례로</b> 재요. 센서는 한 번에 태블릿 한 대에만 연결돼요. 내 측정이 끝나면 <b>‘내 차례 끝 · 연결 끊기’</b>를 눌러야 다음 친구가 연결할 수 있어요.</p>' +
      '<p class="tiny" style="margin:10px 0 4px"><b>내가 맡은 부피 고르기</b> · 짝과 나눠 재요. <b>한 사람은 20, 18, 16 … 10 mL</b>, <b>짝은 20, 19, 17 … 9 mL</b>예요. 두 사람 모두 <b>20 mL(1기압)</b>에서 시작하고, <b>9 mL보다 더 밀지 않아요.</b></p><div class="seg spart">' + [['e', '나: 20, 18, 16 … 10 mL'], ['o', '짝: 20, 19, 17 … 9 mL']].map(function (p) { return '<button class="' + ((D.part || '') === p[0] ? 'on' : '') + '" data-act="spart" data-p="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div>' +
      (D.part === 'e' || D.part === 'o' ? '' : '<p class="hint" id="sparthint">먼저 위에서 내가 맡은 부피를 골라요.</p>') + '<p class="tiny svlab" style="margin:10px 0 4px"><b>지금 부피를 눌러 기록하기</b></p><div class="svols part-' + (D.part === 'e' || D.part === 'o' ? D.part : 'none') + '">' + vols.map(function (x) { return '<button class="btn sm p' + (x === 20 ? 'a' : x % 2 ? 'o' : 'e') + '" data-act="srec" data-v="' + x + '"' + (SENS.state === 'on' ? '' : ' disabled') + '>' + x + ' mL</button>'; }).join('') + '</div><div class="btns" style="margin-top:10px"><button class="btn sm" data-act="sclear">처음부터 다시</button></div></div>';
  }
  /* ---------- 모둠 자료 모으기 · 반/학년 그래프 ---------- */
  var GCOL = ['#E4572E', '#17BEBB', '#E0A800', '#4E9F3D', '#9B5DE5', '#F15BB5', '#2E86AB', '#8D6E63', '#00897B', '#5C6BC0'];
  function xKey(kind, x) { return kind === 'boyle' ? String(+x) : String(Math.round(+x)); }
  function avgRows(kind, list) { // list: [[x,y],...] from several people -> averaged by x
    var by = {}, K = KIND[kind]; list.forEach(function (r) { var k = xKey(kind, r[K.x === 1 ? 1 : 0]); });
    list.forEach(function (r) { var k = xKey(kind, r[0]); (by[k] = by[k] || []).push(+r[1]); });
    return Object.keys(by).map(function (k) { var a = by[k]; return [+k, a.reduce(function (t, v) { return t + v; }, 0) / a.length, a.length]; }).sort(function (a, b) { return a[0] - b[0]; });
  }
  var UF = { '기압': 1, 'kPa': 101.325, 'hPa': 1013.25 };
  function gkey(g) { return String(g == null ? '' : g).replace(/모둠|조|\s/g, '').replace(/^0+(?=\d)/, '').toLowerCase(); }
  function recOK(v, D) { return v && v.rows && v.rows.length && !v.sample && !v.avg && (!D || String(v.unit || '').toLowerCase() === String(D.unit || '').toLowerCase() || (UF[v.unit] && UF[D.unit])); }
  function normRows(kind, v, D) { // 다른 단위로 올린 압력은 내 단위로 바꿔 준다
    if (kind !== 'boyle' || !D || v.unit === D.unit || !UF[v.unit] || !UF[D.unit]) return v.rows;
    var f = UF[D.unit] / UF[v.unit]; return v.rows.map(function (r) { return [r[0], Math.round(r[1] * f * 100) / 100]; });
  }
  var GAUTO = {};
  function memberTable(kind, g) {
    var h = '';
      var K = KIND[kind], xs = {}; g.members.forEach(function (m) { m.rows.forEach(function (r) { xs[xKey(kind, r[0])] = 1; }); });
      var keys = Object.keys(xs).map(Number).sort(function (a, b) { return kind === 'boyle' ? b - a : a - b; }), av = avgRows(kind, [].concat.apply([], g.members.map(function (m) { return m.rows; })));
      var avMap = {}; av.forEach(function (r) { avMap[r[0]] = r[1]; });
      h += '<div class="scroll"><table class="tbl gtab"><thead><tr><th>' + K.cols[0] + '</th>' + g.members.map(function (m) { return '<th>' + esc(m.label) + '</th>'; }).join('') + '<th class="avg">평균</th></tr></thead><tbody>' +
        keys.map(function (k) { return '<tr><td>' + k + '</td>' + g.members.map(function (m) { var c = m.rows.filter(function (r) { return xKey(kind, r[0]) === String(k); })[0]; return '<td>' + (c ? c[1] : '–') + '</td>'; }).join('') + '<td class="avg">' + (+avMap[k].toFixed(kind === 'boyle' ? 2 : 2)) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    return h;
  }
  function gatherCard(kind, D) {
    var g = D.gather, h = '<div class="card gath"><h3>👥 모둠 자료 모으기</h3><p class="tiny" style="margin:0 0 8px">모둠원이 각자 자기 태블릿에서 측정했다면, <b>모두 같은 모둠 번호</b>를 쓰고 이 버튼을 눌러요. 내 값이 올라가고, 모둠원들의 값이 함께 모여요.</p><div class="btns"><button class="btn pri" data-act="gather">' + (g ? '다시 불러오기' : '모둠 자료 모으기') + '</button></div><p class="tiny" id="gmsg2b" aria-live="polite"></p>';
    if (g && g.members.length) {
      h += memberTable(kind, g) +
        '<div class="btns"><button class="btn yel" data-act="useavg">평균값으로 그래프 그리기</button></div>';
    }
    return h + '</div>';
  }
  function gather(d, st, i) {
    var kind = st.kind; if (!S.data[kind].locked) readRows(kind); var D = S.data[kind], m = $('#gmsg2b'), own = validRows(D), g2 = $('#dgroup2'); if (g2 && g2.value.trim()) D.group = g2.value.trim();
    if (!D.group) { m.innerHTML = '<b class="warn">먼저 ‘모둠’ 칸에 모둠 번호를 쓰세요.</b>'; var gi = g2 || $('#dgroup'); if (gi) gi.focus(); return; }
    m.textContent = '내 값을 올리고 모둠 자료를 모으는 중…';
    var up = own.length && !D.sample && !D.avg ? expUp(kind, { group: D.group, unit: D.unit, rows: own, sample: false }) : Promise.resolve();
    up.then(function () { return expGet(S.profile.cls, kind); }).then(function (res) {
      var okr = (res.rows || []).filter(function (r) { return recOK(r.val, D); }), mem = okr.filter(function (r) { return gkey(r.val.group) === gkey(D.group); }).map(function (r) { return { label: r.num + '번' + (String(r.num) === String(S.profile.num) ? '(나)' : ''), rows: normRows(kind, r.val, D), num: r.num }; }).sort(function (a, b) { return a.num - b.num; }), others = {}; okr.forEach(function (r) { var g = String(r.val.group || '(없음)'); if (gkey(g) !== gkey(D.group)) others[g] = (others[g] || 0) + 1; });
      D.gather = { members: mem, t: Date.now() }; save(); drawData(d, st, i);
      var oth = Object.keys(others).length ? ' (다른 모둠 번호로 올라온 자료: ' + Object.keys(others).map(function (g) { return g + '모둠 ' + others[g] + '명'; }).join(', ') + ' — 모둠 번호가 같은지 확인해요.)' : '';
      var m2 = $('#gmsg2b'); if (m2) m2.textContent = (mem.length ? D.group + '모둠 ' + mem.length + '명의 자료를 모았어요. 아직 안 보이는 모둠원이 있으면 그 친구가 ‘표 완성’을 누른 뒤 ‘표 다시 불러오기’를 눌러요.' : '아직 올라온 자료가 없어요. 표에 측정값을 넣고 다시 눌러 보세요.') + (mem.length < 2 ? oth : '');
    }).catch(function () { var m3 = $('#gmsg2b'); if (m3) m3.textContent = '자료를 모으지 못했어요. 잠시 뒤에 다시 눌러 보세요.'; });
  }
  function tPrevQ(items, head) { // 교사 화면: 실험을 하지 않아도 실험 뒤 학생에게 나오는 질문과 정답을 미리 본다
    if (!isT() || !items || !items.length) return '';
    return '<div class="tlq tlqx"><p class="tlqh">👩‍🏫 ' + (head || '실험 뒤 학생 화면에 나오는 질문') + ' (선생님 화면에만 보여요)</p>' + items.filter(function (it) { return !it.skip; }).map(function (it, k) {
      return '<p class="tlqq">' + (k + 1) + '. ' + it.q + '</p><ol>' + it.opts.map(function (o, x) { var tx = o && o.fig ? '(그림 보기)' : o; return '<li' + (x === it.a ? ' class="ok"' : '') + '>' + tx + (x === it.a ? ' ✓' : '') + '</li>'; }).join('') + '</ol>';
    }).join('') + '</div>';
  }
  STEP.data = function (d, st, i) { teamFix(d); return '<div id="databox"></div>'; };
  AFTER.data = function (d, st, i) { drawData(d, st, i); var D = S.data[st.kind], ds = $('.dsplit'); if (ds && D && D.locked && D.placed < validRows(D).length && ds.scrollIntoView) setTimeout(function () { ds.scrollIntoView({ block: 'start' }); }, 60); };
  function drawData(d, st, i) {
    var kind = st.kind, K = KIND[kind], D = getData(kind), u = units(kind, D), h = '';
    if (!D.locked) {
      if (kind === 'boyle') h += sensorCard(D);
      h += '<div class="card"><h3>① 측정값 입력</h3><div class="row3"><label>모둠<input id="dgroup" inputmode="numeric" maxlength="2" value="' + esc(D.group) + '" placeholder="예: 3"' + (teamOf(d) ? ' readonly' : '') + '></label>' +
        (K.units ? '<label>압력 단위<select id="dunit">' + K.units.map(function (x) { return '<option' + (x === D.unit ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' : '<label>부피 단위<input id="dunit" maxlength="8" value="' + esc(D.unit) + '"></label>') + '</div>' +
        '<table class="tbl in"><thead><tr><th>번호</th><th>' + K.cols[0] + ' (' + u[0] + ')</th><th>' + K.cols[1] + ' (' + u[1] + ')</th></tr></thead><tbody>' +
        D.rows.map(function (r, j) { return '<tr><td>' + (j + 1) + '</td><td><input inputmode="decimal" data-r="' + j + '" data-c="0" value="' + esc(r[0]) + '" aria-label="' + (j + 1) + '번 ' + K.cols[0] + '"></td><td><input inputmode="decimal" data-r="' + j + '" data-c="1" value="' + esc(r[1]) + '" aria-label="' + (j + 1) + '번 ' + K.cols[1] + '"></td></tr>'; }).join('') +
        '</tbody></table>' + (kind === 'boyle' ? '<div class="sdbox" id="sdbox" hidden><p>📡 센서가 아직 <b>연결되어 있어요.</b> 다 쟀으면 이 버튼으로 연결을 끊어요. <b>연결을 끊어야 ‘표 완성 → 그래프 그리기’를 누를 수 있어요.</b> 그래야 다음 친구도 연결할 수 있어요.</p><button class="btn sdbig" data-act="sdisc">🔌 내 차례 끝 · 센서 연결 끊기</button></div>' : '') + '<div class="btns"><button class="btn sm" data-act="addrow">줄 추가</button><button class="btn sm" data-act="sample">예시 자료로 연습</button><button class="btn pri" data-act="lock">표 완성 → 그래프 그리기</button></div><p class="tiny" id="dmsg">측정값을 4개 이상 입력해요.' + (kind === 'boyle' ? ' 센서로 재면 압력이 자동으로 들어가요.' : '') + ' 실험을 못 했다면 예시 자료로 연습할 수 있어요.</p></div>';
      h += tPrevQ([{ q: '점들이 모여서 보여 주는 모양(경향)은?', opts: ['오른쪽 위로 곧게 올라간다', '오른쪽 아래로 곧게 내려간다', '오른쪽 아래로 휘어지며 내려간다', '가로로 평평하다'], a: kind === 'boyle' ? 2 : 0 }].concat(st.items || []), '측정 뒤 학생 화면에 나오는 경향선·그래프 해석 질문');
      $('#databox').innerHTML = h; sPaint(); return;
    }
    var rows = validRows(D), xi = K.x, yi = K.y;
    h += '<div class="dsplit"><div class="card"><h3>① ' + (CFG.API_URL && !D.sample && !D.avg ? '내 측정값' : '우리 모둠 자료') + (D.sample ? ' <span class="tag">예시 자료</span>' : '') + (D.avg ? ' <span class="tag">모둠원 ' + (D.gather ? D.gather.members.length : '') + '명 평균</span>' : '') + ' <button class="linkbtn" data-act="unlock">다시 측정하기</button></h3><table class="tbl"><thead><tr><th>번호</th><th>' + K.cols[0] + ' (' + u[0] + ')</th><th>' + K.cols[1] + ' (' + u[1] + ')</th>' + (kind === 'boyle' ? '<th>압력 × 부피</th>' : '') + '</tr></thead><tbody>' +
      rows.map(function (r, j) { return '<tr class="' + (j === D.placed ? 'cur' : '') + '"><td>' + (j + 1) + (j < D.placed ? ' ✓' : '') + '</td><td>' + r[0] + '</td><td>' + r[1] + '</td>' + (kind === 'boyle' ? '<td>' + (+(r[0] * r[1]).toPrecision(3)) + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table></div>';
    var done = D.placed >= rows.length, tr = done && D.trendOK, cur0 = done ? null : rows[D.placed];
    var needG = !!CFG.API_URL && !D.sample, mem = (D.gather && D.gather.members) || [], others = mem.filter(function (m) { return String(m.num) !== String(S.profile.num); });
    var gs = done && needG && D.gshow && others.length > 0, ser = gs ? others.map(function (m, j) { return { rows: m.rows, color: GCOL[j % GCOL.length], label: m.label }; }) : null;
    var allp = gs ? rows.concat.apply(rows, others.map(function (m) { return m.rows; })) : rows, showT = done && (!needG || D.gshow || D.trendOK);
    var ax = axes(rows, xi, yi, kind), n3 = needG ? '④' : '③', n4 = needG ? '⑤' : '④';
    graphSVG.extra = { trend: tr && !gs, miss: !done && D.miss ? D.miss : null, guide: !done && D.fails >= 2 ? cur0[xi] : null, guideY: !done && D.fails >= 3 ? cur0[yi] : null };
    var gm = done ? (tr ? (gs ? '경향선은 아래 <b>모둠 그래프</b>에 그렸어요. 이론값과 비교해 보세요.' : '경향선을 그렸어요. 이론값과 비교해 보세요.') : !showT ? '내 점을 모두 찍었어요. 아래 <b>③</b>에서 모둠원 자료를 모으고, 그래프로 불러와요.' : gs ? '내 그래프를 완성했어요. 아래 <b>모둠 그래프</b>에서 모두의 점을 보고 <b>경향</b>을 찾아요.' : '점을 모두 찍었어요. 이제 점들이 보여 주는 <b>경향</b>을 찾아요.') :
      D.fails ? '<b class="warn">그 자리가 아니에요.</b> 점 찍을 위치를 다시 확인해 보세요. 가로축에서 <b>' + cur0[xi] + '</b>을(를) 먼저 찾고, 그 위로 올라가 세로축 <b>' + cur0[yi] + '</b> 높이를 눌러요.' + (D.fails >= 2 ? ' (분홍 점선이 가로축 ' + cur0[xi] + '의 자리예요.)' : '') :
      '<b>' + (D.placed + 1) + '번</b> 자료 (' + K.cols[xi] + ' ' + cur0[xi] + ', ' + K.cols[yi] + ' ' + cur0[yi] + ')의 자리를 그래프에서 눌러 보세요.';
    h += '<div class="card"><h3>② 그래프에 점 찍기</h3><p id="gmsg" class="gmsg" aria-live="polite">' + gm + '</p>' +
      '<div class="gwrap">' + graphSVG(ax, rows, xi, yi, D.placed, kind, K, u, done, null) + '</div>' +
      (!done && D.fails >= 3 ? '<button class="btn sm" data-act="autoplace">이 점은 도움 받기</button>' : '') + '</div></div>';
    if (done && needG) {
      h += '<div class="card gath"><h3>③ 모둠원 자료 모으기</h3><p class="tiny" style="margin:0 0 8px">모둠원이 각자 잰 값을 표로 모아요. 모둠원이 ‘표 완성’을 누르면 그 친구의 자료가 올라와요.</p>' +
        (D.group ? '' : '<div class="row3"><label>모둠<input id="dgroup2" inputmode="numeric" maxlength="2" placeholder="예: 3"></label></div>') +
        '<div class="btns"><button class="btn ' + (D.gather ? 'sm' : 'pri') + '" data-act="gather">' + (D.gather ? '표 다시 불러오기' : '모둠원 자료 모으기') + '</button></div><p class="tiny" id="gmsg2b" aria-live="polite"></p>' +
        (mem.length ? memberTable(kind, D.gather) : '') +
        (D.gather ? (D.gshow ? (gs ? (function () { graphSVG.extra = { trend: tr, trendRows: allp }; return '<h4 class="gh4">📈 우리 모둠 그래프 <small>내 점(파랑)과 모둠원 ' + others.length + '명의 점</small></h4><div class="gwrap gwrap2">' + graphSVG(axes(allp, xi, yi, kind), rows, xi, yi, rows.length, kind, K, u, true, ser).replace('id="gsvg"', 'id="gsvg2"') + '</div><div class="clegend"><span class="me"><i style="background:#2F4BD8"></i>나</span>' + ser.map(function (q) { return '<span><i style="background:' + q.color + '"></i>' + esc(q.label) + '</span>'; }).join('') + '</div><p class="tiny">' + (tr ? '경향선은 내 점과 모둠원 점 모두를 보고 그렸어요.' : '표를 다시 불러오면 이 그래프도 함께 바뀌어요. 아래 ④에서 경향선을 그려요.') + '</p>'; })() : '<p class="tiny">모둠원 자료 없이 내 자료로 계속해요. 모둠원 자료가 올라오면 ‘표 다시 불러오기’를 눌러요.</p>') :
          '<div class="btns"><button class="btn pri" data-act="gshow">' + (others.length ? '📈 그래프 불러오기 · 모둠 그래프 열기' : '모둠원 자료 없이 계속하기') + '</button></div>') : '') + '</div>';
      var gk = kind + '|' + D.group; if (D.group && !GAUTO[gk]) { GAUTO[gk] = 1; setTimeout(function () { if ($('#gmsg2b')) gather(d, st, i); }, 50); }
    }
    if (showT) {
      var right = kind === 'boyle' ? 'inv' : 'upi', topts = [['upi', '오른쪽 위로 곧게 올라간다'], ['down', '오른쪽 아래로 곧게 내려간다'], ['inv', '오른쪽 아래로 휘어지며 내려간다'], ['flat', '가로로 평평하다']];
      h += '<div class="card"><h3>' + n3 + ' 경향선 그리기</h3><p>' + (gs ? '위 <b>모둠 그래프</b>에서 내 점과 모둠원의 점을 모두 함께 보세요. 알맞은 모양을 고르면 모둠 그래프에 경향선이 그려져요. ' : '') + '그래프는 점을 찍는 것으로 끝나지 않아요. 점 하나하나보다 <b>점들이 모여서 보여 주는 모양(경향)</b>이 중요해요. 점들은 어떤 선을 따라 놓여 있나요?</p>' +
        '<div class="opts figs trendopts">' + topts.map(function (o) { var c = 'opt' + (D.trendPick === o[0] ? (o[0] === right ? ' ok' : ' no') : ''); return '<button class="' + c + '" data-act="trend" data-v="' + o[0] + '"' + (tr ? ' disabled' : '') + '>' + figSVG(o[0], K.cols[xi], K.cols[yi]) + '<span class="tl">' + o[1] + '</span></button>'; }).join('') + '</div>' +
        (D.trendPick && !tr ? '<p class="fb no">점들을 한 번 더 보세요. 점 몇 개만 보지 말고 처음부터 끝까지 어떻게 이어지는지 손가락으로 따라가 보세요.</p>' : '');
      if (tr) {
        var tc = trendCurves(rows, xi, yi, kind);
        h += '<p class="fb ok"><b>맞아요.</b> ' + (kind === 'boyle' ? '압력이 커질수록 부피가 작아지는데, 곧은 선이 아니라 휘어지는 곡선이에요. 압력이 2배가 되면 부피가 1/2배가 되는 <b>반비례</b> 관계예요.' : '온도가 높아질수록 부피가 일정하게 커지는 <b>곧은 선</b>이에요.') + '</p>' +
          '<h4>측정값과 이론값 비교</h4><p class="tiny" style="margin:0 0 6px">' + tc.note + '</p><div class="scroll"><table class="tbl"><thead><tr><th>번호</th><th>' + K.cols[xi] + ' (' + u[xi] + ')</th><th>측정한 ' + K.cols[yi] + '</th><th>이론값</th><th>차이</th></tr></thead><tbody>' +
          rows.map(function (r, j) { var th = tc.at(r[xi]), df = (r[yi] - th) / th * 100; return '<tr><td>' + (j + 1) + '</td><td>' + r[xi] + '</td><td>' + r[yi] + '</td><td>' + (+th.toFixed(2)) + '</td><td>' + (df >= 0 ? '+' : '') + df.toFixed(1) + '%</td></tr>'; }).join('') + '</tbody></table></div>' +
          '<p class="tiny">차이가 몇 % 정도는 생길 수 있어요. 눈금을 읽는 오차, 주사기 연결 부분의 공기, 손의 온도 같은 것 때문이에요. 차이가 큰 점이 있다면 그때 무슨 일이 있었는지 모둠에서 이야기해 보세요.</p>' +
          '<div class="btns"><button class="btn sm" data-act="classdata">우리 반 그래프 보기</button><button class="btn sm" data-act="gradedata">1학년 전체 그래프 보기</button></div><div class="cpair"><div id="cg-class"></div><div id="cg-grade"></div></div><p class="tiny" id="cmsg">' + (kind === 'charles' ? '세로축은 0부터 시작하지 않아요. 눈금의 숫자를 잘 보세요.' : '') + '</p>';
      }
      h += '</div>';
      if (tr) h += '<h3 class="sub3">' + n4 + ' 그래프 해석</h3>' + itemsHTML(d, st, i, 'retry');
    }
    if (!(showT && tr)) h += tPrevQ([{ q: '점들이 모여서 보여 주는 모양(경향)은?', opts: kind === 'boyle' ? ['오른쪽 위로 곧게 올라간다', '오른쪽 아래로 곧게 내려간다', '오른쪽 아래로 휘어지며 내려간다', '가로로 평평하다'] : ['오른쪽 위로 곧게 올라간다', '오른쪽 아래로 곧게 내려간다', '오른쪽 아래로 휘어지며 내려간다', '가로로 평평하다'], a: kind === 'boyle' ? 2 : 0 }].concat(st.items || []), '측정 뒤 학생 화면에 나오는 경향선·그래프 해석 질문');
    $('#databox').innerHTML = h;
    var svg = $('#gsvg');
    if (svg && !done) svg.addEventListener('click', function (e) {
      var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; var q = pt.matrixTransform(svg.getScreenCTM().inverse());
      var vx = ax.x0 + (q.x - ax.L) / ax.pw * (ax.x1 - ax.x0), vy = ax.y0 + (ax.T + ax.ph - q.y) / ax.ph * (ax.y1 - ax.y0), r = rows[D.placed];
      if (Math.abs(vx - r[xi]) <= (ax.x1 - ax.x0) * 0.045 && Math.abs(vy - r[yi]) <= (ax.y1 - ax.y0) * 0.06) { D.placed++; D.fails = 0; D.miss = null; if (D.placed >= rows.length && !D.missed && !D.sample) S.flags.sharp = 1; save(); if (D.placed >= rows.length && !D.avg) sync(kind, { group: D.group, unit: D.unit, rows: rows, sample: D.sample }); drawData(d, st, i); check(); }
      else { D.fails++; D.missed = 1; D.miss = [q.x, q.y]; save(); drawData(d, st, i); }
    });
  }
  function nice(lo, hi, n) { var raw = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p, s = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; return s; }
  function axes(rows, xi, yi, kind) {
    var xs = rows.map(function (r) { return r[xi]; }), ys = rows.map(function (r) { return r[yi]; });
    var xmax = Math.max.apply(null, xs), ymax = Math.max.apply(null, ys), ymin = Math.min.apply(null, ys);
    var a = { L: 62, T: 16, pw: 540, ph: 320 };
    a.xs = nice(0, xmax * 1.05, 8); a.x0 = 0; a.x1 = Math.ceil(xmax * 1.02 / a.xs) * a.xs;
    if (kind === 'boyle') { a.ys = nice(0, ymax * 1.05, 8); a.y0 = 0; a.y1 = Math.ceil(ymax * 1.02 / a.ys) * a.ys; }
    else { var pad = Math.max((ymax - ymin) * 0.6, ymax * 0.02); a.ys = nice(ymin - pad, ymax + pad * 0.4, 8); a.y0 = Math.max(0, Math.floor((ymin - pad) / a.ys) * a.ys); a.y1 = Math.ceil((ymax + pad * 0.3) / a.ys) * a.ys; }
    a.X = function (v) { return a.L + (v - a.x0) / (a.x1 - a.x0) * a.pw; }; a.Y = function (v) { return a.T + a.ph - (v - a.y0) / (a.y1 - a.y0) * a.ph; };
    return a;
  }
  function fmt(v) { return +v.toFixed(3); }
  function trendCurves(rows, xi, yi, kind) {
    if (kind === 'boyle') {
      var k = rows.reduce(function (t, r) { return t + r[0] * r[1]; }, 0) / rows.length, k0 = rows[0][0] * rows[0][1];
      return { trend: function (x) { return k / x; }, theory: function (x) { return k0 / x; }, at: function (x) { return k0 / x; }, note: '처음 상태(' + rows[0][xi] + ' 기압, ' + rows[0][yi] + ' mL)에서 압력×부피가 ' + (+k0.toFixed(2)) + '로 일정하다고 보고 계산했어요.' };
    }
    var n = rows.length, sx = 0, sy = 0, sxx = 0, sxy = 0; rows.forEach(function (r) { sx += r[xi]; sy += r[yi]; sxx += r[xi] * r[xi]; sxy += r[xi] * r[yi]; });
    var m = (n * sxy - sx * sy) / (n * sxx - sx * sx || 1), b0 = (sy - m * sx) / n, t0 = rows[0][xi], v0 = rows[0][yi];
    return { trend: function (x) { return b0 + m * x; }, theory: function (x) { return v0 * (273 + x) / (273 + t0); }, at: function (x) { return v0 * (273 + x) / (273 + t0); }, note: '처음 상태(' + t0 + ' ℃, ' + v0 + ')에서 샤를 법칙대로 온도가 1 ℃ 오를 때마다 일정하게 늘어난다고 보고 계산했어요.' };
  }
  function graphSVG(a, rows, xi, yi, placed, kind, K, u, done, cls) {
    var s = '<svg id="gsvg" viewBox="0 0 620 390" class="graph' + (done ? '' : ' live') + '" role="img" aria-label="' + K.cols[xi] + '과 ' + K.cols[yi] + '의 그래프">', v, mi;
    function sub(st) { var p10 = Math.pow(10, Math.floor(Math.log10(st) + 1e-9)), f = Math.round(st / p10 * 10) / 10; return st / (f === 2 ? 4 : 5); }
    var mx = sub(a.xs), my = sub(a.ys);
    for (mi = a.x0; mi <= a.x1 + 1e-9; mi += mx) s += '<line x1="' + a.X(mi) + '" x2="' + a.X(mi) + '" y1="' + a.T + '" y2="' + (a.T + a.ph) + '" class="gm"/>';
    for (mi = a.y0; mi <= a.y1 + 1e-9; mi += my) s += '<line x1="' + a.L + '" x2="' + (a.L + a.pw) + '" y1="' + a.Y(mi) + '" y2="' + a.Y(mi) + '" class="gm"/>';
    for (v = a.x0; v <= a.x1 + 1e-9; v += a.xs) s += '<line x1="' + a.X(v) + '" x2="' + a.X(v) + '" y1="' + a.T + '" y2="' + (a.T + a.ph) + '" class="gl"/><text x="' + a.X(v) + '" y="' + (a.T + a.ph + 20) + '" text-anchor="middle" class="gt">' + fmt(v) + '</text>';
    for (v = a.y0; v <= a.y1 + 1e-9; v += a.ys) s += '<line x1="' + a.L + '" x2="' + (a.L + a.pw) + '" y1="' + a.Y(v) + '" y2="' + a.Y(v) + '" class="gl"/><text x="' + (a.L - 8) + '" y="' + (a.Y(v) + 5) + '" text-anchor="end" class="gt">' + fmt(v) + '</text>';
    s += '<path d="M' + a.L + ' ' + a.T + 'V' + (a.T + a.ph) + 'H' + (a.L + a.pw) + '" class="gax"/><text x="' + (a.L + a.pw / 2) + '" y="384" text-anchor="middle" class="gn">' + K.cols[xi] + ' (' + u[xi] + ')</text><text x="16" y="' + (a.T + a.ph / 2) + '" text-anchor="middle" class="gn" transform="rotate(-90 16 ' + (a.T + a.ph / 2) + ')">' + K.cols[yi] + ' (' + u[yi] + ')</text>';
    if (cls) cls.forEach(function (g) { g.rows.forEach(function (r) { var px = kind === 'boyle' ? r[1] : r[0], py = kind === 'boyle' ? r[0] : r[1]; if (g.color) { px = r[xi]; py = r[yi]; } if (px >= a.x0 && px <= a.x1 && py >= a.y0 && py <= a.y1) s += '<circle cx="' + a.X(px) + '" cy="' + a.Y(py) + '" r="' + (g.me ? 6.5 : 5.5) + '" class="gc"' + (g.color ? ' style="fill:' + g.color + ';opacity:.85"' : '') + '/>'; }); });
    var ex = graphSVG.extra || {};
    if (ex.guide != null) s += '<line x1="' + a.X(ex.guide) + '" x2="' + a.X(ex.guide) + '" y1="' + a.T + '" y2="' + (a.T + a.ph) + '" class="gguide"/>';
    if (ex.guideY != null) s += '<line x1="' + a.L + '" x2="' + (a.L + a.pw) + '" y1="' + a.Y(ex.guideY) + '" y2="' + a.Y(ex.guideY) + '" class="gguide"/>';
    if (ex.miss) s += '<g class="gmiss" transform="translate(' + ex.miss[0].toFixed(1) + ' ' + ex.miss[1].toFixed(1) + ')"><path d="M-8-8L8 8M8-8L-8 8"/></g>';
    if (ex.trend) {
      var tc = trendCurves(rows, xi, yi, kind), tcA = ex.trendRows ? trendCurves(ex.trendRows, xi, yi, kind) : tc, path = function (fn) { var d = '', j, x, y; for (j = 0; j <= 80; j++) { x = a.x0 + (a.x1 - a.x0) * j / 80; if (kind === 'boyle' && x < (a.x1 - a.x0) * 0.08) continue; y = fn(x); if (y < a.y0 || y > a.y1) continue; d += (d ? 'L' : 'M') + a.X(x).toFixed(1) + ' ' + a.Y(y).toFixed(1); } return d; };
      s += '<path d="' + path(tc.theory) + '" class="gtheo"/><path d="' + path(tcA.trend) + '" class="gtrend"/>' +
        '<g class="glegend" transform="translate(' + (a.L + a.pw - 196) + ' ' + (a.T + 8) + ')"><rect width="190" height="54" rx="8"/><path d="M10 18h30" class="gtrend"/><text x="48" y="23">우리 모둠 경향선</text><path d="M10 40h30" class="gtheo"/><text x="48" y="45">이론값</text></g>';
    }
    rows.forEach(function (r, j) { if (j < placed) s += '<circle cx="' + a.X(r[xi]) + '" cy="' + a.Y(r[yi]) + '" r="7" class="gp"/>'; });
    return s + '</svg>';
  }
  DONE.data = function (d, st, i) { var D = S.data[st.kind]; return !!(D && D.locked && D.placed >= validRows(D).length && D.trendOK && allRight(pfx(d, i), st.items)); };
  TODO.data = '표를 채우고, 점을 찍고, 경향선을 그리고, 질문에 답해요';

  // 입자로 설명하기 (변화 사슬)
  /* ---------- 다음 여행 준비: 태블릿·센서 점검 (2차시 끝) ---------- */
  function prepS() { S.flags.prep = S.flags.prep || { c: {} }; return S.flags.prep; }
  STEP.prep = function (d, st, i) {
    var P = prepS();
    return '<p class="tiny" style="margin:0 0 10px">다음 시간(센서 연구소)에는 무선 센서를 태블릿에 연결해요. 오늘 미리 설정해 두면 다음 시간에 바로 실험할 수 있어요.</p>' +
      '<div class="card"><h3>🔎 태블릿이 스스로 점검한 결과</h3><ul class="plain prepauto" id="prepauto"><li>확인하는 중…</li></ul><button class="btn sm" data-act="precheck">🔄 다시 점검하기</button></div>' +
      '<div class="card"><h3>✅ 설정 확인하기</h3><p class="tiny" style="margin:0 0 8px">하나씩 해 보고 체크해요.</p>' + st.checks.map(function (c, k) { return '<label class="pchk"><input type="checkbox" data-act="pchk" data-k="' + k + '"' + (P.c[k] ? ' checked' : '') + '><span><b>' + esc(c.t) + '</b><small>' + esc(c.how) + '</small></span></label>' + (c.fix ? '<details class="pfix"><summary>안 되면?</summary><p>' + esc(c.fix) + '</p></details>' : ''); }).join('') + '</div>' +
      '<div class="card sens"><h3>📡 센서 연결 시험</h3><p class="tiny" style="margin:0 0 8px">모둠 센서를 켜고 <b>한 사람씩</b> 눌러 봐요. 목록에 <b>SC:</b>로 시작하는 이름이 보이면 고르고 ‘페어링’을 눌러요. 연결되면 숫자를 확인하고 <b>‘내 차례 끝 · 연결 끊기’</b>를 직접 눌러 센서를 넘겨요. 다음 시간 실험에서도 똑같이 해요.</p>' +
      '<div class="slive"><span id="slive">–</span><small>기압</small></div><p class="tiny" id="sstat" aria-live="polite"></p>' +
      '<div class="btns"><button class="btn pri" id="sconn" data-act="sconn">📡 센서 연결</button></div><p class="prepok" id="prepok" aria-live="polite">' + (P.ok ? '✓ 이 태블릿은 센서 연결에 성공했어요. 다음 시간 준비 완료!' : '') + '</p>' +
      '<details class="ptrb"><summary>센서가 목록에 안 보이거나 연결이 안 될 때</summary><ul><li>센서 전원이 켜져 있고 화면에 숫자가 보이는지 확인해요.</li><li>다른 친구의 태블릿이 그 센서에 연결돼 있으면 안 보여요. 친구가 끊을 때까지 기다려요.</li><li>블루투스와 위치를 껐다 켜고, 크롬을 완전히 닫았다가 다시 열어요.</li><li>태블릿 블루투스 설정에서 센서를 직접 ‘등록(페어링)’했다면 그 등록을 지우고, 이 화면에서만 연결해요.</li><li>그래도 안 되면 대표님께 알려요. 다음 시간 전에 고쳐 둘게요.</li></ul></details></div>';
  };
  var PREP_T = null;
  AFTER.prep = function (d, st, i) {
    var P = prepS(), box = $('#prepauto'), items = [];
    var FIX = {
      br: '크롬 앱을 열고 주소창에 <b>syjh0412.github.io/gas-trip</b> 을 입력해 다시 들어와요. 크롬이 없으면 Play 스토어에서 ‘Chrome’을 설치해요.',
      bt: '① 화면 위에서 아래로 쓸어내려 빠른 설정 → 블루투스를 눌러 파란색으로 켜요. ② 켰는데도 ✗이면 크롬을 완전히 닫았다가 다시 열어요. ③ 그래도 ✗이면 설정 → 애플리케이션 → Chrome → 권한 → 근처 기기(주변 기기)를 ‘허용’으로 바꿔요. 다 하고 ‘다시 점검하기’를 눌러요.',
      net: '① 설정 → 연결 → Wi-Fi에서 학교 와이파이를 골라요. ② 연결돼 있는데도 ✗이면 와이파이를 껐다 켜거나 다른 학교 와이파이로 바꿔요. ③ 새 탭에서 다른 사이트(예: 네이버)가 열리는지 봐요. 다른 사이트도 안 열리면 와이파이 문제, 다른 사이트는 열리면 대표님께 알려요.',
      bat: '충전기에 꽂아 두고, 다음 시간 전까지 40% 이상 충전해 와요. 센서 연결은 배터리를 많이 써요.'
    };
    function draw() { if (box) box.innerHTML = items.map(function (x) { return '<li class="' + (x[0] === true ? 'ok' : x[0] === false ? 'no' : 'wait') + '"><b>' + (x[0] === true ? '✓' : x[0] === false ? '✗' : '…') + '</b> ' + x[1] + (x[0] !== true && x[2] && FIX[x[2]] ? '<div class="pfixa">🛠 <b>이렇게 해 봐요</b> ' + FIX[x[2]] + '</div>' : '') + '</li>'; }).join(''); }
    var isChrome = /Chrome\//.test(navigator.userAgent) && !/SamsungBrowser|Edg\/|OPR\//.test(navigator.userAgent);
    items.push([!!navigator.bluetooth && isChrome, navigator.bluetooth && isChrome ? '크롬에서 열려 있어요. 센서를 연결할 수 있는 브라우저예요.' : '센서를 연결할 수 없는 브라우저예요. <b>크롬</b>으로 열어 주세요.', 'br']);
    var bi = items.push([null, '블루투스 확인 중…', 'bt']) - 1;
    if (navigator.bluetooth && navigator.bluetooth.getAvailability) navigator.bluetooth.getAvailability().then(function (ok) { items[bi] = [ok, ok ? '블루투스를 쓸 수 있어요.' : '블루투스가 꺼져 있거나 쓸 수 없어요.', 'bt']; draw(); }).catch(function () { items[bi] = [null, '블루투스 상태를 알 수 없어요. 아래 센서 연결 시험으로 확인해요.', 'bt']; draw(); });
    else items[bi] = [null, '블루투스 상태를 알 수 없어요. 아래 센서 연결 시험으로 확인해요.', 'bt'];
    var ni = items.push([null, '기록 서버 연결 확인 중…', 'net']) - 1;
    if (!CFG.API_URL) items[ni] = [null, '기록 서버가 설정되지 않았어요.'];
    else if (!navigator.onLine) items[ni] = [false, '인터넷에 연결돼 있지 않아요.', 'net'];
    else { var done = false; setTimeout(function () { if (!done) { done = true; items[ni] = [false, '기록 서버가 대답하지 않아요.', 'net']; draw(); } }, 8000);
      fetch(CFG.API_URL + '?roster=1').then(function (r) { return r.json(); }).then(function () { if (done) return; done = true; items[ni] = [true, '인터넷과 기록 서버에 연결돼 있어요.', 'net']; draw(); }).catch(function () { if (done) return; done = true; items[ni] = [false, '기록 서버에 연결하지 못했어요.', 'net']; draw(); }); }
    if (navigator.getBattery) { var ba = items.push([null, '배터리 확인 중…', 'bat']) - 1; navigator.getBattery().then(function (b) { var pc = Math.round(b.level * 100); items[ba] = [pc >= 40 || b.charging, '배터리 ' + pc + '%' + (b.charging ? ' (충전 중)' : '') + (pc >= 40 || b.charging ? '' : ' · 배터리가 부족해요.'), 'bat']; draw(); }).catch(function () { }); }
    draw();
    clearInterval(PREP_T);
    PREP_T = setInterval(function () {
      if (!$('#prepok')) { clearInterval(PREP_T); return; }
      if (SENS.state === 'on' && SENS.kpa != null && !SENS.prepHit) {
        SENS.prepHit = true; var first = !P.ok; P.ok = Date.now(); P.dev = SENS.dev && SENS.dev.name || ''; save();
        sync('prep', { ok: P.ok, dev: P.dev, c: Object.keys(P.c).filter(function (k) { return P.c[k]; }).length });
        $('#prepok').textContent = '✓ 연결 성공! 지금 ' + (SENS.kpa / 101.325).toFixed(2) + ' 기압이에요. 이제 아래 ‘내 차례 끝 · 연결 끊기’를 눌러요.';
        if (first) mile('prep.ok', 5);
      } else if (SENS.prepHit && SENS.state !== 'on') {
        SENS.prepHit = false; $('#prepok').textContent = '✓ 연결도 끊기도 잘했어요. 다음 시간 준비 완료! 센서를 다음 친구에게 넘겨요.';
      }
    }, 300);
  };
  DONE.prep = function (d, st) { var P = S.flags.prep; return !!P && st.checks.every(function (c, k) { return P.c && P.c[k]; }); };
  STEP.chain = function (d, st, i) {
    var C = S.chain[ckey(d, st)] = S.chain[ckey(d, st)] || { sel: [], ok: false };
    var h = '<div class="card chain"><p class="scene"><b>상황</b> ' + st.scene + '</p><ol class="links">';
    st.slots.forEach(function (sl, j) {
      h += '<li><span class="ll">' + sl.label + '</span><div class="copts">' + sl.opts.map(function (o, k) {
        var cls = 'copt' + (C.sel[j] === k ? ' on' : '') + (C.checked && C.sel[j] === k ? (k === sl.a ? ' ok' : ' no') : '');
        return '<button class="' + cls + '" data-act="chain" data-j="' + j + '" data-k="' + k + '"' + (C.ok ? ' disabled' : '') + '>' + esc(o) + '</button>';
      }).join('') + '</div></li>';
    });
    h += '</ol>' + (C.ok ? '<p class="fb ok"><b>설명이 완성됐어요.</b> 위에서부터 이어서 짝과 함께 소리 내어 읽어주세요.</p>' : '<button class="btn pri" data-act="chaincheck">설명 확인하기</button>' + (C.checked ? '<p class="fb no">빨간 칸을 다시 골라 보세요. 입자의 수와 크기는 변하지 않는다는 점을 떠올려요.</p>' : '')) + '</div>';
    return h;
  };
  DONE.chain = function (d, st) { var C = S.chain[ckey(d, st)]; return !!(C && C.ok); };
  TODO.chain = '네 칸을 모두 골라 설명을 완성해요';

  // 여행 안내 한 줄
  /* 먼저 할 실험 고르기: 두 팀이 서로 다른 실험부터 시작한다 */
  function expSwitch(d, st) { // 3차시 '실험하기': 주사기·감압 용기 측정을 두 버튼으로 오간다
    if ((st.type !== 'data' && st.type !== 'vac') || !d.steps.some(function (x) { return x.type === 'pick'; })) return '';
    return '<div class="seg expsw">' + [['data', '💉 주사기 실험'], ['vac', '🎈 감압 용기 실험']].map(function (o) { var si = pickTarget(d, o[0]), ok = si >= 0 && DONE[o[0]](d, d.steps[si], si);
      return '<button type="button" data-act="goexp" data-t="' + o[0] + '" class="' + (st.type === o[0] ? 'on' : '') + '">' + o[1] + (ok ? ' ✓' : '') + '</button>'; }).join('') + '</div>';
  }
  function pickTarget(d, t) { var si = -1; d.steps.forEach(function (x, k) { if (si < 0 && x.type === t) si = k; }); return si; }
  STEP.pick = function (d, st, i) {
    var tm = teamOf(d), nums = []; for (var n = 1; n <= (st.teams || 8); n++) nums.push(n);
    return (st.top ? '<div class="card"><p class="h4">🔍 두 실험 한눈에 보기</p>' + st.top.replace(/<b>/g, '<b class="blank" data-act="pblank" role="button" tabindex="0">') + '</div>' : '') + '<div class="card"><p class="h4">① 우리 모둠 번호 <small class="tiny">(내 번호가 아니라 모둠 번호예요)</small></p><div class="teamnums">' + nums.map(function (n) { return '<button class="btn' + (String(n) === tm ? ' on' : '') + '" data-act="team" data-n="' + n + '" aria-pressed="' + (String(n) === tm) + '">' + n + '모둠</button>'; }).join('') + '</div>' +
      '<p class="h4" style="margin-top:18px">' + (st.h2 || '② 먼저 할 실험') + '</p><p class="prompt">' + st.prompt + '</p>' + (tm ? '' : '<p class="hint">먼저 위에서 모둠 번호를 골라요.</p>') + '<div class="pickgo">' + st.opts.map(function (o) {
      var si = pickTarget(d, o[1]), done = si >= 0 && DONE[o[1]] && DONE[o[1]](d, d.steps[si], si);
      return '<button class="btn pickbtn' + (done ? ' ok' : '') + '" data-act="gostep" data-t="' + o[1] + '"' + (tm ? '' : ' disabled') + '>' + (done ? '✓ ' : '') + esc(o[0]) + '<small>' + esc(o[2] || '') + '</small></button>';
    }).join('') + '</div>' + (st.note ? '<p class="hint">' + st.note + '</p>' : '') + '</div>';
  };
  DONE.pick = function (d, st, i) { return !!S.seen[pfx(d, i) + 'pick']; };
  STEP.line = function (d, st) {
    var v = S.lines[d.id] || '', sn = CFG.SNORKL && CFG.SNORKL[d.id];
    return (st.video ? '<div class="card lvid"><p class="h4">🎬 입자로 들여다보기 · 높은 산의 과자 봉지</p><video src="' + st.video + '" controls playsinline preload="metadata" aria-label="높은 산에서 과자 봉지가 부푸는 까닭을 입자로 보여 주는 영상"></video></div>' : '') + '<div class="card"><p class="prompt">' + st.prompt + '</p><p class="words">꼭 넣을 말: ' + st.words.map(function (w) { return '<span class="w" data-w="' + w + '">' + w + '</span>'; }).join(' ') + '</p><textarea id="line" rows="4" maxlength="300" placeholder="여기에 써 보세요" aria-label="여행 안내 한 줄">' + esc(v) + '</textarea><div class="btns"><button class="btn pri" data-act="saveline">저장</button>' + (sn ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(sn) + '">스노클에서 말로 설명하기</a>' : '') + '</div><p class="tiny" id="linemsg">' + (v ? '저장되어 있어요. 고쳐서 다시 저장할 수 있어요.' : '15자 이상 써서 저장하면 완료돼요.') + '</p></div>' + (isT() && st.model ? '<div class="card gmodel tmodel"><p class="tiny">🎓 모범답안 (선생님 화면에서만 보여요)</p>' + modelHTML(st) + '</div>' : '');
  };
  AFTER.line = function (d, st) { var ta = $('#line'); function mk() { document.querySelectorAll('.words .w').forEach(function (w) { w.classList.toggle('in', ta.value.indexOf(w.dataset.w) >= 0); }); } ta.addEventListener('input', mk); mk(); };
  DONE.line = function (d) { return (S.lines[d.id] || '').trim().length >= 15; };
  TODO.line = '안내 문장을 써서 저장해요';

  // 개념기반 탐구: 일반화하기 · 생각 나누기 · 돌아보기 · 큰 생각 잇기
  function rerender() { var d = cur.dest, si = cur.sl.si, st = d.steps[si], sb = $('#stepbody'); if (!sb) return; sb.innerHTML = STEP[st.type](d, st, si); if (AFTER[st.type]) AFTER[st.type](d, st, si); }
  function syncThink() { sync('think', { gen: S.gen, deb: S.deb, refl: S.refl, big: S.bigtxt }); }
  function genCompose(st, v) { return st.parts.map(function (p, j) { var x = (v[j] || '').trim(); if (!x) return ''; var y = (p.pre || '') + x + (p.post || ''); return p.end && !/[.!?]$/.test(y) ? y + '.' : y; }).filter(Boolean).reduce(function (a, x) { if (a && /^왜냐하면/.test(x) && !/[.,]$/.test(a)) a += '.'; return a ? a + ' ' + x : x; }, '').replace(/\s+/g, ' ').replace(/([^.])$/, '$1.').trim(); }
  function modelHTML(st) { if (st.models) return st.models.map(function (m) { return '<p><b>' + esc(m[0]) + '</b> “' + esc(m[1]) + '”</p>'; }).join(''); return st.model2 ? '<p><b>' + (st.pair ? '문장 ① (' + st.pair[0].split(' · ')[0] + ')' : '문장 1') + '</b> “' + esc(st.model) + '”</p><p><b>' + (st.pair ? '문장 ② (' + st.pair[1].split(' · ')[0] + ')' : '문장 2 (다른 조건)') + '</b> “' + esc(st.model2) + '”</p>' : '<p>“' + esc(st.model) + '”</p>'; }
  function genText(g) { return g ? (g.text || (g.parts ? g.parts.join(' ') : '')) : ''; }
  function ownPairs(kind) {
    var D = S.data && S.data[kind]; if (!D) return ''; var r = validRows(D); if (r.length < 2) return '';
    var K = KIND[kind], u = units(kind, D), a = r[0], b = r[r.length - 1];
    var f = function (x) { return kind === 'boyle' ? x[0] + ' mL일 때 ' + x[1] + ' ' + u[1] : x[0] + ' ℃일 때 ' + x[1] + ' ' + u[1]; };
    return '<li class="own">📊 우리가 잰 값: ' + esc(f(a)) + ', ' + esc(f(b)) + '</li>';
  }
  function genBoxes(st, one) { // 공통 규칙 상자 → (주사기 | 감압 용기) 나란히. box가 없으면 예전처럼 차례로
    if (!st.parts.some(function (p) { return p.box; })) return st.parts.map(one).join('');
    var by = {}; st.parts.forEach(function (p, j) { (by[p.box] = by[p.box] || []).push(one(p, j)); });
    return '<div class="gbox gball">' + (by.all || []).join('') + '</div><p class="garrow">⬇ 이 공통 규칙으로 두 실험을 각각 설명해요</p><div class="gpair"><div class="gbox gbsyr">' + (by.syr || []).join('') + '</div><div class="gbox gbvac">' + (by.vac || []).join('') + '</div></div>';
  }
  STEP.gen = function (d, st, i) {
    var g = S.gen[d.id] || {}, prev = st.from && S.gen[st.from], tmp = st.mode === 'tmp', n = st.parts.length;
    var pst = st.from && (T.dests.filter(function (x) { return x.id === st.from; })[0] || { steps: [] }).steps.filter(function (x) { return x.type === 'gen'; })[0], old = !!(st.ver && g.parts && g.ver !== st.ver), vals = old ? [] : (g.parts || []).slice(), pre = false; if (!g.parts && prev && prev.parts && pst) prev.parts.forEach(function (x, j) { if (j < n && (pst.parts[j].pre || '') === (st.parts[j].pre || '')) { vals[j] = x; pre = true; } });
    var h = '<div class="card genq"><p class="cqlab">🧭 탐구 질문</p><p class="cqtx">' + st.q + '</p></div>';
    if (old && genText(g)) h += '<div class="card genprev"><p class="tiny">📒 전에 쓴 내 문장 · 쓰는 칸이 바뀌었어요. 아래 새 칸에 맞춰 다시 써 봐요.</p><p>“' + esc(genText(g)) + '”</p></div>';
    if (prev && genText(prev)) h += '<div class="card genprev"><p class="tiny">📒 ' + (T.dests.filter(function (x) { return x.id === st.from; })[0] || {}).period + '에 쓴 내 문장' + (pre ? ' · 아래 칸에 미리 넣어 두었어요. 오늘 사례에도 맞는지 보고 고치고, 입자로 까닭을 붙여요.' : ' · 오늘 사례까지 넣어 더 넓게 들어맞는 문장으로 다듬어요.') + '</p><p>“' + esc(genText(prev)) + '”</p></div>';
    h += '<div class="card"><p class="h4">🔎 증거로 쓸 사례</p><ul class="gcases">' + st.cases.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + (st.own ? ownPairs(st.own) : '') + '</ul></div>';
    h += '<div class="card"><p class="h4">✍️ ' + (tmp ? '사례들에 공통으로 들어맞는 규칙을 한 문장으로 써요' : st.head ? esc(st.head) : st.pair ? '사례에 들어맞는 일반화 문장을 두 개 써요' : '모든 사례에 들어맞는 일반화 문장을 써요') + '</p>' + (st.note ? '<p class="tiny">' + st.note + '</p>' : '') + (st.pair ? '<p class="tiny">주사기는 <b>부피</b>를, 감압 용기는 <b>입자 수</b>를 바꿨어요. 바꾼 조건이 달라서 한 문장으로는 두 실험을 다 설명할 수 없어요. 그래서 실험마다 한 문장씩 써요.</p><p class="gsub">문장 ① · ' + esc(st.pair[0]) + '</p>' : '') + '<div class="gparts">' + genBoxes(st, function (pt, j) { return (pt.head ? '<p class="gsub">' + esc(pt.head) + '</p>' : '') + (pt.sub ? '<p class="gbsub">' + pt.sub + '</p>' : '') + '<label class="gpart"><span class="glab">' + (j + 1) + '. ' + esc(pt.lab) + '</span><span class="grow">' + (pt.pre ? '<em>' + (pt.hl ? esc(pt.pre).replace(esc(pt.hl), '<mark class="ghl">' + esc(pt.hl) + '</mark>') : esc(pt.pre)) + '</em>' : '') + '<input class="gin" data-j="' + j + '" maxlength="120" placeholder="' + esc(pt.ph) + '" value="' + esc(vals[j] || '') + '">' + (pt.post ? '<em>' + esc(pt.post) + '</em>' : '') + '</span></label>'; }) + (st.extra ? '<label class="gpart gextra">' + (st.pair ? '<span class="gsub">문장 ② · ' + esc(st.pair[1]) + '</span>' : '<span class="glab">➕ ' + esc(st.extra.lab) + '</span>') + '<textarea class="ginx" id="ginx" rows="2" maxlength="240" placeholder="' + esc(st.extra.ph) + '">' + esc(g.extra || '') + '</textarea></label>' : '') + '</div>' +
      '<p class="words">꼭 넣을 말: ' + st.words.map(function (w) { return '<span class="w" data-w="' + w + '">' + w + '</span>'; }).join(' ') + '</p><p class="gprev" id="gprev"></p><div class="btns"><button class="btn pri" data-act="gensave">저장</button>' + ((CFG.SNORKL && CFG.SNORKL[d.id]) ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(CFG.SNORKL[d.id]) + '">스노클에서 말로 설명하기</a>' : '') + '</div><p class="tiny" id="genmsg" aria-live="polite"></p></div>';
    if (isT() && !g.cmp) h += '<div class="card gmodel"><p class="tiny">🎓 선배 가이드의 문장 · 내 문장과 무엇이 같고 무엇이 다른가요?</p>' + modelHTML(st) + '</div>' + (st.law ? '<div class="glaw"><p class="h4">🏷️ 과학자들은 이렇게 불러요 · ' + esc(st.law.h) + '</p><p>' + st.law.b + '</p></div>' : ''); // 교사 화면(TV)에도 학생이 비교한 뒤 보는 것과 같은 모습으로 띄운다
    if (g.parts) {
      var ck = g.ck || {}, items = st.checks ? st.checks.slice() : ['개념 두 가지 이상을 이어서 썼다', st.pair ? '두 문장이 각각 자기 실험 사례에 들어맞는다' : '증거로 쓴 사례 모두에 들어맞는다'].concat(tmp || st.checks ? [] : ['입자로 까닭을 설명했다']);
      h += '<div class="card gcheck"><p class="h4">✅ 스스로 점검하고 짝과 비교해요</p>' + items.map(function (t, j) { return '<label class="gck"><input type="checkbox" data-act="genck" data-j="' + j + '"' + (ck[j] ? ' checked' : '') + '> ' + t + '</label>'; }).join('') +
        '<p class="tiny">짝의 문장과 비교해서 빠진 말이 있으면 위 칸을 고쳐 다시 저장해요.</p>' +
        (g.cmp ? '<div class="gmodel"><p class="tiny">🎓 선배 가이드의 문장 · 내 문장과 무엇이 같고 무엇이 다른가요?</p>' + modelHTML(st) + '</div>' + (st.law ? '<div class="glaw"><p class="h4">🏷️ 과학자들은 이렇게 불러요 · ' + esc(st.law.h) + '</p><p>' + st.law.b + '</p></div>' : '') : '<button class="btn" data-act="gencmp"' + (Object.keys(ck).filter(function (k) { return ck[k]; }).length < items.length ? ' disabled' : '') + '>선배 가이드의 문장과 비교하기</button>') + '</div>';
    }
    return h;
  };
  AFTER.gen = function (d, st) {
    function mk() { var t = [].map.call(document.querySelectorAll('.gin'), function (x) { return x.value.trim(); }); var gx = $('#ginx'), ex = gx ? gx.value.trim() : '', all = t.join(' ') + ' ' + ex; $('#gprev').textContent = all.trim() ? '→ ' + genCompose(st, t) + (ex ? ' ➕ ' + ex : '') : ''; var full = genCompose(st, t) + ' ' + ex; document.querySelectorAll('.words .w').forEach(function (w) { w.classList.toggle('in', full.indexOf(w.dataset.w) >= 0); }); } // 문장 앞에 이미 쓰여 있는 말(부피 등)도 넣은 것으로 친다
    document.querySelectorAll('.gin, .ginx').forEach(function (x) { x.addEventListener('input', mk); }); mk();
  };
  DONE.gen = function (d, st) { var g = S.gen[d.id]; return !!(g && g.parts && g.parts.every(function (x) { return x && x.trim().length >= 2; }) && g.cmp); };
  TODO.gen = '문장을 저장하고, 점검한 뒤 선배 가이드의 문장과 비교해요';

  function debOK(d, st) { var v = S.deb[d.id]; if (!v || v.pick == null) return false; if (st && st.evidence) return (v.ev || []).length > 0 && (v.why || '').trim().length >= 5; return (v.why || '').trim().length >= 10; }
  function debDraft(st, v) { // 고른 입장과 근거로 문장 뼈대를 만든다. 학생은 조금만 다듬으면 된다
    if (!st.evf || !st.concl || !v || v.pick == null || !(v.ev || []).length) return '';
    var ev = v.ev.slice().sort(), c = st.concl[v.pick];
    return c[0] + ev.map(function (j, k) { return st.evf[j][k === ev.length - 1 ? 1 : 0]; }).join(', ') + ' ' + c[1];
  }
  function debAuto(d, st) { var v = S.deb[d.id], ta = $('#debtx'); if (!v || !st.evf) return; var cur0 = ta ? ta.value.trim() : (v.why || '');
    if (cur0 && cur0 !== (v.auto || '')) return; // 학생이 고쳐 쓴 문장은 건드리지 않는다
    v.auto = debDraft(st, v); v.why = v.auto; if (ta) ta.value = v.auto; save(); }
  STEP.debate = function (d, st) {
    var v = S.deb[d.id] || {}, ev = v.ok ? v.ev || [] : v.ev || [], EV = st.evidence;
    var ph = EV ? (v.pick === 1 ? '어떤 조건을 붙이면 되나요? 고른 근거와 이어서 한 줄로 써요.' : '고른 근거를 이어서 한 줄로 써요. 예: 값은 조금씩 달랐지만 …') : '왜냐하면 …';
    return (st.graph ? '<div class="card"><div id="cg-class"><p class="tiny cnote">우리 반 그래프를 불러오는 중…</p></div></div>' : '') +
      '<div class="card genq deb"><p class="cqlab">💬 생각 나누기 · 정답이 하나로 정해진 질문이 아니에요' + (st.graph ? ' · 위 그래프를 근거로 생각해 봐요' : '') + '</p><p class="cqtx">' + st.q + '</p></div>' +
      '<div class="card"><p class="h4">① 내 생각은?</p><div class="seg dseg">' + st.opts.map(function (o, j) { return '<button data-act="debpick" data-j="' + j + '" class="' + (v.pick === j ? 'on' : '') + '" aria-pressed="' + (v.pick === j) + '">' + esc(o) + '</button>'; }).join('') + '</div>' +
      (EV ? '<p class="h4">② 근거 고르기 <small class="tiny">(여러 개 골라도 돼요)</small></p><div class="evlist">' + EV.map(function (o, j) { var on = ev.indexOf(j) >= 0; return '<button data-act="debev" data-j="' + j + '" class="evbtn' + (on ? ' on' : '') + '" aria-pressed="' + on + '">' + (on ? '☑ ' : '☐ ') + esc(o) + '</button>'; }).join('') + '</div><p class="h4">③ 문장 다듬기 <small class="tiny">(고른 근거로 문장을 만들어 두었어요. 내 말로 조금 고쳐요)</small></p><textarea id="debtx" rows="3" maxlength="400" placeholder="' + esc(st.evf ? '①에서 내 생각, ②에서 근거를 고르면 문장이 만들어져요.' : ph) + '">' + esc(v.why || '') + '</textarea>' + (st.evf ? '<div class="btns" style="margin-top:6px"><button class="btn sm" data-act="debredo">↺ 고른 근거로 다시 만들기</button></div>' : '')
        : '<p class="h4">그렇게 생각한 까닭 (근거가 된 실험이나 사례를 넣어요)</p><textarea id="debtx" rows="3" maxlength="300" placeholder="왜냐하면 …">' + esc(v.why || '') + '</textarea>') +
      '<div class="btns"><button class="btn pri" data-act="debsave">저장</button></div><p class="tiny" id="debmsg" aria-live="polite"></p></div>' +
      (debOK(d, st) ? '<div class="card gmodel"><p class="h4">🤔 생각할 거리</p><p>' + esc(st.think) + '</p><p class="tiny">짝이나 모둠 친구와 서로 다른 생각을 나눠 보세요. 생각이 바뀌었다면 위 칸을 고쳐 다시 저장해도 돼요.</p></div>' : '') +
      (isT() && st.discuss ? '<div class="card tdisc"><p class="tiny">🗣️ 함께 따져 볼 답 · 다른 반 친구들이 쓴 답이에요 (이름은 가렸어요, 선생님 화면에서만 보여요)</p><ol>' + st.discuss.map(function (x) { return '<li><p class="dq">“' + esc(x[0]) + '”</p><p class="tiny">' + esc(x[1]) + '</p></li>'; }).join('') + '</ol></div>' : '') +
      (isT() && st.model ? '<div class="card gmodel tmodel"><p class="tiny">🎓 모범답안 (선생님 화면에서만 보여요)</p><p><b>예시 입장</b> ' + esc(st.modelPick || '') + '</p><p><b>까닭</b> “' + esc(st.model) + '”</p><p class="tiny">정답이 하나로 정해진 질문이 아니에요. 다른 입장이라도 실험 결과나 사례를 근거로 들고, 조건을 따져 말하면 잘한 답이에요.</p></div>' : '');
  };
  AFTER.debate = function (d, st) { if (st.graph && $('#cg-class') && CFG.API_URL && S.profile) { getData(st.graph); classData(st.graph, 'class', true, isT() ? (isGO() ? GCLS : String(TS.cls || TS.lcls || '1')) : null); } };
  DONE.debate = function (d, st) { return debOK(d, st); };
  TODO.debate = '내 생각을 고르고 까닭을 10자 이상 써서 저장해요';

  var REFL = ['생각이 바뀌었어요', '더 확실해졌어요', '아직 궁금한 게 있어요'];
  var SC = ['😀 자신 있어요', '🤔 조금 헷갈려요', '😥 아직 모르겠어요'], SCI = ['😀', '🤔', '😥'];
  function reflText(st, v) { return (v.fa || '').trim(); }
  function reflNew(d, st, v) { // 성취기준으로 스스로 점검 + 핵심 낱말이 들어간 한 문장
    var sc = v.sc || [];
    var h = '<div class="card"><p class="h4">🎯 오늘 핵심, 스스로 확인해요</p>' + st.self.map(function (t, k) { return '<div class="rsc"><p>' + (k + 1) + '. ' + t + '</p><div class="seg dseg">' + SC.map(function (o, j) { return '<button data-act="reflsc" data-k="' + k + '" data-j="' + j + '" class="' + (sc[k] === j ? 'on' : '') + '" aria-pressed="' + (sc[k] === j) + '">' + o + '</button>'; }).join('') + '</div></div>'; }).join('') + '</div>';
    h += '<div class="card"><p class="h4">✍️ 오늘 알게 된 것을 내 말로 써요</p><p class="tiny" style="margin:0 0 6px">어떻게 시작할지 모르겠으면 아래 말을 눌러 이어 써도 돼요. 한 번 더 누르면 빠져요.</p><div class="rstarts">' + st.starts.map(function (x) { return '<button type="button" class="btn sm ghost" data-act="rstart" data-t="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div>' +
      '<textarea id="rfa" rows="3" maxlength="300" placeholder="오늘 알게 된 것, 처음 생각과 달라진 것을 자유롭게 써요.">' + esc(v.fa || '') + '</textarea><div class="btns" style="margin-top:4px"><button type="button" class="btn sm ghost" data-act="rclear">↺ 모두 지우고 다시 쓰기</button></div>' +
      '<p class="words">써 보면 좋은 말: ' + st.words.map(function (w) { return '<span class="w" data-w="' + w + '">' + w + '</span>'; }).join(' ') + '</p>' +
      '<p class="h4" style="margin-top:14px">❓ 아직 궁금한 것 <small class="tiny">(있으면 써요)</small></p><textarea id="rfq" rows="2" maxlength="200" placeholder="예: 온도가 바뀌면 어떻게 될까?">' + esc(v.q || '') + '</textarea>' +
      '<div class="btns"><button class="btn pri" data-act="reflsave2">저장</button></div><p class="tiny" id="reflmsg" aria-live="polite"></p></div>';
    return h;
  }
  AFTER.reflect = function (d, st) { if (!st || !st.self) return; function mk() { var t = $('#rfa').value || ''; document.querySelectorAll('.words .w').forEach(function (w) { w.classList.toggle('in', t.indexOf(w.dataset.w) >= 0); }); document.querySelectorAll('.rstarts [data-act=rstart]').forEach(function (x) { var on = t.indexOf(x.dataset.t) >= 0; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); } $('#rfa').addEventListener('input', mk); mk(); };
  STEP.reflect = function (d, st) {
    var v = S.refl[d.id] || {}, h = '<div class="card"><p class="h4">🔮 출발 질문, 이제 확인해요</p><p class="tiny" style="margin:0 0 6px">처음에 고른 예측과 오늘 알게 된 것을 비교해 봐요.</p><ul class="rpred">';
    d.steps.forEach(function (st, si) { if (st.type !== 'predict') return; st.items.forEach(function (it, j) { var a = S.ans[pfx(d, si) + j], f = a ? a.first : null; h += '<li><span>' + esc(it.q) + '</span><b class="' + (f === it.a ? 'ok' : f == null ? '' : 'no') + '">' + (f == null ? '답하지 않음' : esc(it.opts[f])) + (f === it.a ? ' ✓ 예측이 맞았어요' : f == null ? '' : ' → 알고 보니 ' + esc(it.opts[it.a])) + '</b><small class="rex">' + esc(it.ex) + '</small></li>'; }); });
    h += '</ul></div>';
    var g = S.gen[d.id]; if (g && genText(g)) h += '<div class="card"><p class="h4">📒 오늘 내가 만든 문장</p><p>“' + esc(genText(g)) + '”</p></div>';
    if (st && st.self) return h + reflNew(d, st, v);
    h += '<div class="card"><p class="h4">오늘 내 생각은</p><div class="seg dseg">' + REFL.map(function (o, j) { return '<button data-act="reflpick" data-j="' + j + '" class="' + (v.pick === j ? 'on' : '') + '" aria-pressed="' + (v.pick === j) + '">' + o + '</button>'; }).join('') + '</div>' +
      '<textarea id="refltx" rows="2" maxlength="200" placeholder="' + (v.pick === 2 ? '아직 궁금한 것: …' : v.pick === 0 ? '처음에는 … 라고 생각했는데, 지금은 …' : '… 덕분에 더 확실해졌어요') + '">' + esc(v.tx || '') + '</textarea><div class="btns"><button class="btn pri" data-act="reflsave">저장</button></div><p class="tiny" id="reflmsg" aria-live="polite"></p></div>';
    return h;
  };
  DONE.reflect = function (d, st) { var v = S.refl[d.id]; if (st && st.self) return !!(v && v.sc && st.self.every(function (x, k) { return v.sc[k] != null; }) && (v.fa || '').replace(/…/g, '').trim().length >= 15); return !!(v && v.pick != null && (v.tx || '').trim().length >= 5); };
  TODO.reflect = '하나를 고르고 한 줄을 써서 저장해요';

  STEP.bigidea = function () {
    var ids = [['T2', 'T1'], ['T4', 'T3'], ['T6', 'T5']].map(function (x) { return genText(S.gen[x[0]]) ? x[0] : genText(S.gen[x[1]]) ? x[1] : x[0]; }), h = '<div class="card genq"><p class="cqlab">🧭 이번 여행의 큰 질문</p><p class="cqtx">' + T.big.q + '</p></div><div class="card"><p class="h4">📒 내가 만든 일반화 세 문장</p><ol class="gnote">';
    ids.forEach(function (id) { var dd = T.dests.filter(function (x) { return x.id === id; })[0]; h += '<li><small>' + dd.period + ' · ' + T.stds[dd.std].short + '</small>' + (genText(S.gen[id]) ? esc(genText(S.gen[id])) : '<em>아직 쓰지 않았어요</em>') + '</li>'; });
    h += '</ol></div><div class="card"><p class="h4">✍️ 세 문장에 공통으로 들어 있는 생각을 이어서, 큰 질문에 한두 문장으로 답해요</p><p class="words">꼭 넣을 말: <span class="w" data-w="입자">입자</span> <span class="w" data-w="충돌">충돌</span></p><textarea id="bigtx" rows="3" maxlength="300" placeholder="보이지 않는 기체의 행동은 …">' + esc(S.bigtxt || '') + '</textarea><div class="btns"><button class="btn pri" data-act="bigsave">저장</button></div><p class="tiny" id="bigmsg" aria-live="polite"></p></div>';
    if ((S.bigtxt || '').trim().length >= 15) h += '<div class="card gmodel"><p class="h4">🎓 이 단원의 핵심 아이디어</p><p>“' + esc(T.big.idea) + '”</p><p class="tiny">내 문장과 비교해 보세요. 개념 렌즈: ' + esc(T.big.lens) + '</p></div>';
    return h;
  };
  AFTER.bigidea = function () { var ta = $('#bigtx'); function mk() { document.querySelectorAll('.words .w').forEach(function (w) { w.classList.toggle('in', ta.value.indexOf(w.dataset.w) >= 0); }); } ta.addEventListener('input', mk); mk(); };
  DONE.bigidea = function () { return (S.bigtxt || '').trim().length >= 15; };
  TODO.bigidea = '큰 질문에 답하는 문장을 15자 이상 써서 저장해요';


  // 연습 문제
  STEP.quiz = function (d, st, i) {
    var h = st.ids.map(function (id, j) { return mcq('p.' + id, T.pool[id], 'quiz', j + 1); }).join('');
    if (st.review) { // 다 함께 퀴즈 전에는 문제 대신 오늘 배운 것을 복습한다. 퀴즈를 한 번 한 뒤에는 혼자 다시 풀 수 있다
      var played = S.qz && Object.keys(S.qz).some(function (r) { return Object.keys(S.qz[r] || {}).length; });
      var rv = '<div class="card qzrev"><p class="h4">🔁 퀴즈 전에 오늘 배운 것 복습</p><div class="qzrvg">' + st.review.map(function (x) {
        return '<div class="qzrvc rc-' + x.c + '"><p class="rvh">' + x.h + '</p>' + (x.fig ? '<div class="rvfig">' + figSVG(x.fig) + '</div>' : '') +
          (x.lines ? '<ul class="rvl">' + x.lines.map(function (q) { return '<li>' + q + '</li>'; }).join('') + '</ul>' : '') +
          (x.vars ? '<div class="rvv">' + x.vars.map(function (r) { return '<span class="rvk">' + r[0] + '</span><span>' + r[1] + '</span>'; }).join('') + '</div>' : '') +
          (x.flow ? '<div class="rvf">' + x.flow.map(function (f) { return '<span>' + f + '</span>'; }).join('<i>→</i>') + '</div>' : '') +
          (x.ox ? x.ox.map(function (o) { return '<p class="rvox"><b class="oxm">' + o[0] + '</b> ' + o[1] + '</p>'; }).join('') : '') +
          (x.note ? '<p class="rvn">' + x.note + '</p>' : '') + '</div>';
      }).join('') + '</div></div>';
      h = rv + (played && !isTP() ? '<p class="h4" style="margin-top:18px">✏️ 퀴즈 문제 다시 풀어 보기</p>' + h + '<div id="qsum"></div>' : '');
      return (st.live && CFG.API_URL ? '<div id="qzbox"></div>' : '') + '<div id="qzsolo">' + h + '</div>';
    }
    return (st.live && CFG.API_URL ? '<div id="qzbox"></div>' : '') + '<div id="qzsolo">' + h + '<div id="qsum"></div></div>';
  };
  AFTER.quiz = function (d, st) { quizSum(st); if (st.live && CFG.API_URL) qzStart(d, st); };

  /* ---------- 다 함께 퀴즈 (카훗처럼): 선생님이 문제를 내보내고, 학생이 답하고, 빠르고 정확할수록 점수가 쌓인다 ---------- */
  var QZ = { t: null, st: null, d: null, q: null, seen: {}, res: [], busy: 0, auto: '' };
  var QZC = ['#E21B3C', '#1368CE', '#D89E00', '#26890C'], QZS = ['▲', '◆', '●', '■'], QZ_SEC = 20;
  /* 다 함께 퀴즈 소리 (선생님 화면에서만): 문제 시작 · 배경 박자 · 마지막 5초 째깍 · 응답 톡 · 정답 공개 · 최종 순위 팡파르 */
  var QZA = { on: sessionStorage.getItem('gastrip.qzsnd') !== '0', key: '', n: -1, beat: null, step: 0, last5: -1 };
  function qzTone(f, dur, type, vol, delay) { var a = ac(); if (!a || !QZA.on) return; var t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05); }
  function qzHat(vol) { var a = ac(); if (!a || !QZA.on) return; var t = a.currentTime, src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); src.buffer = noiseBuf(a, 0.05, true); f.type = 'highpass'; f.frequency.value = 6000; g.gain.value = vol || 0.05; src.connect(f).connect(g).connect(a.destination); src.start(t); }
  function qzSndStart() { [523, 659, 784, 1047].forEach(function (f, k) { qzTone(f, 0.18, 'triangle', 0.22, k * 0.09); }); }
  function qzSndReveal() { qzTone(392, 0.12, 'square', 0.08, 0); qzTone(523, 0.12, 'square', 0.08, 0.1); [523, 659, 784].forEach(function (f) { qzTone(f, 0.6, 'triangle', 0.16, 0.22); }); }
  function qzSndEnd() { [[523, 0], [523, 0.15], [523, 0.3], [659, 0.45], [784, 0.75], [659, 1.0], [784, 1.15], [1047, 1.3]].forEach(function (x) { qzTone(x[0], x[1] >= 1.3 ? 1.2 : 0.2, 'triangle', 0.22, x[1]); qzTone(x[0] / 2, x[1] >= 1.3 ? 1.2 : 0.2, 'sine', 0.12, x[1]); }); }
  function qzSndPop() { qzTone(880 + Math.random() * 300, 0.07, 'sine', 0.12); }
  function qzBeat() { // 문제가 떠 있는 동안 가벼운 박자 · 마지막 5초는 째깍 소리
    var st = QZ.st; if (!st || st.ph !== 'q' || !$('#qzbox') || !qzHost()) { clearInterval(QZA.beat); QZA.beat = null; return; }
    var left = QZ_SEC - (Date.now() - (st.t || st.at)) / 1000, k = QZA.step++ % 8;
    if (left <= 5 && left > 0) { var s5 = Math.ceil(left); if (s5 !== QZA.last5) { QZA.last5 = s5; qzTone(880, 0.12, 'sine', 0.09); } } // 배경 음악은 없이, 마지막 5초만 부드럽게 똑딱
  }
  function qzSndWatch(st, cnt) { // 단계가 바뀌거나 응답이 늘면 한 번씩 소리를 낸다
    if (!qzHost() || !st) return; var key = st.run + '.' + st.qi + '.' + st.ph;
    if (key !== QZA.key) { var first = !QZA.key; QZA.key = key; QZA.n = cnt; QZA.last5 = -1;
      if (!first) { if (st.ph === 'q') qzSndStart(); else if (st.ph === 'rev') qzSndReveal(); else if (st.ph === 'end') qzSndEnd(); }
      if (st.ph === 'q' && !QZA.beat) { QZA.step = 0; QZA.beat = setInterval(qzBeat, 250); } }
    else if (st.ph === 'q' && cnt > QZA.n) { QZA.n = cnt; qzSndPop(); }
  }
  function qzLive() { return !qzHost() && !!$('#qzbox') && !!(QZ.st && QZ.st.ph && QZ.st.ph !== 'off'); }
  function qzStop() { clearInterval(QZ.t); QZ.t = null; }
  // 화면을 떠나면 qzPoll이 #qzbox가 없는 것을 보고 스스로 멈춘다
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'qzcls') TS.qcls = e.target.value.trim(); });
  function qzHost() { return isTP(); }
  function qzCls() { return qzHost() ? String(TS.qcls || TS.cls || '1') : String((S.profile && S.profile.cls) || ''); }
  function qzPts(item, a) { if (!a || a.c !== item.a) return 0; return Math.round(1000 - 500 * Math.min(a.ms, QZ_SEC * 1000) / (QZ_SEC * 1000)); }
  function qzItem(qi) { return T.pool[QZ.q.ids[qi]]; }
  function qzOpt(item, o, i, extra) { return '<button class="qzopt" style="--qc:' + QZC[i % 4] + '"' + (extra || '') + '><span class="qzsh">' + QZS[i % 4] + '</span><span class="qzot">' + (o.fig ? figSVG(o.fig, item.fx, item.fy) : esc(o)) + '</span></button>'; }
  function qzStart(d, st) {
    qzStop(); QZ.d = d; QZ.q = st; QZ.auto = '';
    if (!qzHost() && (!S.profile || S.profile.cls === '0')) return; // 참관·교사 미리보기 학생 화면은 혼자 풀기
    QZ.sig = ''; var tick = function () { qzPoll(); }; tick(); QZ.t = setInterval(tick, qzHost() ? 1500 : 2000);
  }
  function qzPoll() {
    if (QZ.busy) return; QZ.busy = 1; var cls = qzCls();
    var jobs = [tpost({ action: 'qzget', cls: cls })];
    if (qzHost() && QZ.st && QZ.st.run) jobs.push(tpost({ action: 'qzres', pin: sessionStorage.getItem('gastrip.tpin'), cls: cls, run: QZ.st.run }));
    Promise.all(jobs).then(function (r) {
      QZ.busy = 0; if (!$('#qzbox')) return qzStop();
      var ns = r[0] && r[0].st || null; if (!qzHost() || !QZ.st || (ns && ns.at >= (QZ.st.at || 0))) QZ.st = ns;
      if (r[1] && r[1].rows) QZ.res = r[1].rows;
      qzDraw();
    }).catch(function () { QZ.busy = 0; });
  }
  function qzSet(st) { st.at = Date.now(); QZ.st = st; qzDraw(); return tpost({ action: 'qzset', pin: sessionStorage.getItem('gastrip.tpin'), cls: qzCls(), st: st }).then(function (r) { if (r && r.error) chip(r.error); }).catch(function () { chip('퀴즈를 보내지 못했어요. 다시 눌러 보세요.'); }); }
  function qzScores() { // 교사 화면: 학생마다 총점
    var n = QZ.q.ids.length; return QZ.res.map(function (r) { var t = 0, a = r.a || {}; for (var k = 0; k < n; k++) t += qzPts(qzItem(k), a[k]); return { num: r.num, name: r.name, score: t }; })
      .sort(function (x, y) { return y.score - x.score || x.num - y.num; });
  }
  function qzBoard(list, n) { return '<ol class="qzrank">' + list.slice(0, n).map(function (x, k) { return '<li class="r' + (k + 1) + '"><span class="qzrk">' + (k < 3 ? ['🥇', '🥈', '🥉'][k] : (k + 1)) + '</span><b>' + esc(x.name || (x.num + '번')) + '</b><span class="qzsc">' + x.score + '점</span></li>'; }).join('') + '</ol>'; }
  function qzDraw() {
    var box = $('#qzbox'), solo = $('#qzsolo'); if (!box || !QZ.q) return;
    var st = QZ.st, on = st && st.ph && st.ph !== 'off', n = QZ.q.ids.length; if (on && st.ph !== 'end' && !(st.qi >= 0 && st.qi < n)) on = false; // 문제 수가 바뀌기 전에 시작한 퀴즈 상태는 꺼진 것으로 본다
    if (solo) solo.hidden = !!on;
    ['#next', '.stg-nav .prev'].forEach(function (q) { var nb = $(q); if (nb && !qzHost()) { nb.classList.toggle('lock', !!on); nb.setAttribute('aria-disabled', String(!!on)); } });
    if (!on && QZ.wasOn && !qzHost()) { QZ.wasOn = false; var y0 = window.scrollY; rerender(); window.scrollTo(0, y0); return; } QZ.wasOn = !!on; // 퀴즈가 닫히면 '다시 풀어 보기'를 보이게 다시 그린다
    if (qzHost()) return qzDrawHost(box, st, on, n);
    var sig = JSON.stringify([st, st && S.qz && S.qz[st.run]]); if (sig === QZ.sig && box.innerHTML) return; QZ.sig = sig; // 같은 화면을 다시 그리지 않는다(누르는 중에 버튼이 바뀌지 않게)
    if (!on) { box.innerHTML = '<div class="card qzwait"><p>🎮 선생님이 <b>다 함께 퀴즈</b>를 시작하면 여기에 문제가 나와요. 그동안 아래에서 <b>오늘 배운 것을 복습</b>해요.</p></div>'; return; }
    var my = (S.qz = S.qz || {})[st.run] = S.qz[st.run] || {}, tot = 0; for (var k = 0; k < n; k++) tot += qzPts(qzItem(k), my[k]);
    var head = '<div class="qzhead"><span>🎮 다 함께 퀴즈</span><span>' + (st.ph === 'end' ? '끝' : (st.qi + 1) + ' / ' + n) + '</span><span class="qzme">내 점수 <b>' + tot + '</b></span></div>';
    if (st.ph === 'end') {
      var bd = st.board || [], me = -1; bd.forEach(function (x, k) { if (String(x.num) === String(S.profile.num)) me = k; });
      box.innerHTML = '<div class="card qzcard">' + head + '<p class="qzbig">🏁 퀴즈 끝!</p><p class="qzbig2">내 점수 <b>' + tot + '점</b>' + (me >= 0 ? ' · 우리 반 <b>' + (me + 1) + '등</b>' : '') + '</p>' + qzBoard(bd, 3) + '<p class="tiny">선생님이 퀴즈를 닫으면 아래에서 문제를 다시 풀어 볼 수 있어요.</p></div>'; return;
    }
    var item = qzItem(st.qi), a = my[st.qi], sk = st.run + '.' + st.qi;
    if (st.ph === 'q' && !QZ.seen[sk]) QZ.seen[sk] = Date.now(); // 보기가 열린 때부터 시간을 잰다
    if (st.ph === 'read') { box.innerHTML = '<div class="card qzcard">' + head + '<p class="qzq">' + esc(item.q) + '</p><p class="qzbig">👂 선생님이 문제를 읽어 줘요</p><p class="tiny">천천히 생각해 봐요. 보기는 선생님이 열면 나와요.</p></div>'; return; }
    if (st.ph === 'q') {
      if (a) { box.innerHTML = '<div class="card qzcard">' + head + '<p class="qzq">' + esc(item.q) + '</p><p class="qzbig">✅ 답을 냈어요!</p><p class="tiny">선생님이 정답을 공개할 때까지 기다려요.</p></div>'; return; }
      box.innerHTML = '<div class="card qzcard">' + head + '<p class="qzq">' + esc(item.q) + '</p><div class="qzopts">' + item.opts.map(function (o, i) { return qzOpt(item, o, i, ' data-act="qzpick" data-i="' + i + '"'); }).join('') + '</div></div>'; return;
    }
    var ok = a && a.c === item.a, pts = qzPts(item, a);
    box.innerHTML = '<div class="card qzcard">' + head + '<p class="qzq">' + esc(item.q) + '</p><p class="qzbig ' + (ok ? 'ok' : 'no') + '">' + (!a ? '⏰ 답을 내지 못했어요' : ok ? '🎉 정답! +' + pts + '점' : '😢 아쉬워요') + '</p><p class="qzans">정답 ' + '①②③④'[item.a] + (item.opts[item.a].fig ? '' : ' ' + esc(item.opts[item.a])) + '</p><div class="qzex">💡 ' + esc(item.ex) + '</div></div>';
  }
  function qzDrawHost(box, st, on, n) {
    var cls = qzCls(), bar = '<div class="qzbar"><label class="tgcls">반 <input id="qzcls" inputmode="numeric" maxlength="2" value="' + esc(cls) + '"' + (on ? ' disabled' : '') + '></label>';
    if (!on && box.dataset.idle === '1' && $('#qzcls')) return; box.dataset.idle = on ? '0' : '1'; // 시작 전 화면은 다시 그리지 않는다(반 칸 입력 중)
    if (!on) { box.innerHTML = '<div class="card qzhost">' + bar + '<button class="btn pri" data-act="qzgo">▶ 다 함께 퀴즈 시작</button></div><p class="tiny">시작하면 이 반 학생들 화면에 1번 문제가 나와요. 문제마다 ' + QZ_SEC + '초, 빨리 맞힐수록 점수가 커요(최고 1000점).</p></div>'; return; }
    var item = st.ph === 'end' ? null : qzItem(st.qi), ans = QZ.res.filter(function (r) { return r.a && r.a[st.qi]; }), cnt = [0, 0, 0, 0];
    ans.forEach(function (r) { var c = r.a[st.qi].c; if (c >= 0 && c < 4) cnt[c]++; });
    var ctl = st.ph === 'read' ? '<button class="btn pri" data-act="qzopen">보기 열기 ▶</button>' : st.ph === 'q' ? '<button class="btn pri" data-act="qzrev">정답 공개</button>' : st.ph === 'rev' ? (st.qi + 1 < n ? '<button class="btn pri" data-act="qznext">다음 문제 ▶</button>' : '<button class="btn pri" data-act="qzend">🏁 최종 순위</button>') : '';
    qzSndWatch(st, ans.length);
    bar += '<button class="btn sm ghost" data-act="qzsnd" title="퀴즈 소리">' + (QZA.on ? '🔊' : '🔇') + '</button><span class="qzprog">' + (st.ph === 'end' ? '최종 순위' : (st.qi + 1) + ' / ' + n + ' 문제') + '</span><span class="qzcnt">응답 <b>' + (st.ph === 'end' ? QZ.res.length : ans.length) + '</b>명</span>' + ctl + '<button class="btn sm" data-act="qzoff">' + (QZ.offAsk && Date.now() - QZ.offAsk < 5000 ? '한 번 더 누르면 퀴즈를 닫아요' : '퀴즈 닫기') + '</button></div>';
    if (st.ph === 'end') { var sc = qzScores(); box.innerHTML = '<div class="card qzhost">' + bar + '<p class="qzbig">🏆 최종 순위</p>' + (sc.length ? qzBoard(sc, 10) : '<p class="tiny">아직 답한 학생이 없어요.</p>') + '</div>'; return; }
    var left = Math.max(0, QZ_SEC - Math.floor((Date.now() - (st.t || st.at)) / 1000));
    if (st.ph === 'q' && left === 0 && QZ.auto !== st.run + '.' + st.qi) { QZ.auto = st.run + '.' + st.qi; setTimeout(function () { if (QZ.st && QZ.st.ph === 'q') qzSet({ run: st.run, qi: st.qi, ph: 'rev', t: st.t }); }, 50); }
    if (st.ph === 'read') { box.innerHTML = '<div class="card qzhost">' + bar + '<div class="qzstage"><p class="qzq big">' + esc(item.q) + '</p></div><p class="qzbig">👂 문제를 읽어 주세요. 다 읽으면 ‘보기 열기’를 눌러요.</p></div>'; return; }
    var rev = st.ph === 'rev', mx = Math.max(1, Math.max.apply(null, cnt));
    box.innerHTML = '<div class="card qzhost">' + bar + '<div class="qzstage"><p class="qzq big">' + esc(item.q) + '</p>' + (st.ph === 'q' ? '<div class="qztime"><b>' + left + '</b>초</div>' : '') + '</div><div class="qzopts host">' + item.opts.map(function (o, i) {
      return qzOpt(item, o, i, ' disabled' + (rev ? ' data-rev="' + (i === item.a ? 'ok' : 'no') + '"' : '')).replace('</button>', rev ? '<span class="qzn"><i style="width:' + (cnt[i] / mx * 100) + '%"></i>' + cnt[i] + '명</span></button>' : '</button>');
    }).join('') + '</div>' + (rev ? '<div class="qzex big">💡 <b>풀이</b> ' + esc(item.ex) + '</div><p class="h4" style="margin-top:14px">지금 순위</p>' + qzBoard(qzScores(), 5) : '') + '</div>';
  }
  function quizSum(st) { var n = 0, ok = 0; st.ids.forEach(function (id) { var a = S.ans['p.' + id]; if (a) { n++; if (a.c === T.pool[id].a) ok++; } }); var el = $('#qsum'); if (el) el.innerHTML = n === st.ids.length ? '<p class="sum">' + st.ids.length + '문제 중 <b>' + ok + '문제</b>를 맞혔어요.' + (ok < st.ids.length ? ' 틀린 문제의 풀이를 읽어 보세요.' : '') + ' <button class="linkbtn" data-act="requiz">다시 풀기</button></p>' : ''; }
  DONE.quiz = function (d, st) { return st.ids.every(function (id) { return S.ans['p.' + id]; }); };
  TODO.quiz = '문제를 모두 풀어요';

  // 부스
  STEP.booth = function () {
    var h = '<div class="card"><p>부스 웹앱에서 실험 방법과 입자 모형을 볼 수 있어요.</p><a class="btn yel wide" target="_blank" rel="noopener" href="' + esc(CFG.BOOTH_URL || boothURL('')) + '">🎪 부스 웹앱 열기</a></div><div class="card"><h3>체험한 부스에 표시해요</h3><div class="bl">';
    T.booths.forEach(function (b) { var on = S.booths.indexOf(b[0]) >= 0; h += '<button class="bchip' + (on ? ' on' : '') + '" data-act="booth" data-c="' + b[0] + '" aria-pressed="' + on + '">' + (on ? '✓ ' : '') + b[1] + '</button>'; });
    return h + '</div><p class="tiny">세 곳 이상 체험하면 완료돼요. 우리 반에서 운영하지 않는 부스도 목록에 있을 수 있어요.</p></div>';
  };
  DONE.booth = function () { return S.booths.length >= 3; };
  TODO.booth = '부스를 세 곳 이상 체험해요';

  // 자격시험
  var EX = null;
  STEP.exam = function () { return '<div id="exam"></div>'; };
  AFTER.exam = function () { drawExam(); };
  function examAll() {
    return '<div class="card"><h3>🧑‍🏫 전체 문항 보기 · 정답과 풀이</h3><p class="tiny">대표님 사무실에서만 보여요. 학생은 한 문제씩 풀어요.</p></div>' + T.exam.map(function (id, n) {
      var it = T.pool[id];
      return '<div class="mcq"><p class="q"><span class="qn">' + (n + 1) + '</span>' + esc(it.q).replace(/\n/g, '<br>') + ' <span class="tag">' + T.stds[it.std].short + '</span></p><div class="opts' + (it.opts[0].fig ? ' figs' : '') + '">' +
        it.opts.map(function (o, i) { return '<button class="opt' + (i === it.a ? ' ok' : '') + '" disabled>' + (o.fig ? figSVG(o.fig, it.fx, it.fy) : '<span class="on">' + '①②③④⑤'[i] + '</span>' + esc(o)) + '</button>'; }).join('') +
        '</div><p class="fb ok"><b>정답 ' + '①②③④⑤'[it.a] + '. </b>' + esc(it.ex) + '</p></div>';
    }).join('');
  }
  function drawExam() {
    var el = $('#exam'); if (!el) return; var h = '';
    if (!EX && isT() && sessionStorage.getItem('gastrip.tpin')) { el.innerHTML = examAll(); return; }
    if (!EX) {
      h = '<div class="card"><h3>시험 안내</h3><ul class="plain"><li>모두 20문항이에요. 한 문제씩 풀고 바로 풀이를 확인해요.</li><li>14문항 이상 맞히면 입자 가이드 자격을 얻어요.</li><li>끝나면 틀린 문제만 다시 풀 수 있어요.</li></ul>' + (S.exam ? '<p>지난 기록: <b>' + S.exam.last + ' / ' + S.exam.total + '</b> (최고 ' + S.exam.best + ')</p>' : '') + '<div class="btns"><button class="btn pri" data-act="exstart">시험 시작</button>' + (S.exam && S.exam.wrong.length ? '<button class="btn" data-act="exwrong">틀린 ' + S.exam.wrong.length + '문제 다시 풀기</button>' : '') + '</div></div>';
    } else if (EX.i < EX.ids.length) {
      var id = EX.ids[EX.i], key = 'x.' + EX.run + '.' + id;
      h = '<p class="exprog"><b>' + (EX.i + 1) + '</b> / ' + EX.ids.length + ' <span class="pb"><i style="width:' + (EX.i / EX.ids.length * 100) + '%"></i></span></p>' + mcq(key, T.pool[id], 'quiz', 0) + (S.ans[key] ? '<div class="btns"><button class="btn pri" data-act="exnext">' + (EX.i + 1 < EX.ids.length ? '다음 문제' : '결과 보기') + '</button></div>' : '');
    } else {
      var ok = EX.ids.length - EX.wrong.length, pass = !EX.retry && ok >= 14;
      h = '<div class="card result"><h3>' + (EX.retry ? '다시 풀기 결과' : '시험 결과') + '</h3><p class="score"><b>' + ok + '</b> / ' + EX.ids.length + '</p>' + (EX.retry ? '' : pass ? '<div class="cert"><p class="c1">입자 가이드 자격증</p><p class="c2">' + esc(S.profile.name) + '</p><p class="c3">위 사람은 보이지 않는 입자로 기체의 변화를 설명할 수 있으므로 이 자격증을 드립니다.</p><p class="c4">기체 안전 여행사</p></div>' : '<p>14문항 이상 맞히면 자격을 얻어요. 틀린 문제를 다시 풀고 재도전해요.</p>') +
        (EX.wrong.length ? '<h4>틀린 문제</h4><ul class="plain">' + EX.wrong.map(function (id) { return '<li>' + esc(T.pool[id].q.split('\n')[0]) + ' <span class="tag">' + T.stds[T.pool[id].std].short + '</span></li>'; }).join('') + '</ul>' : '<p>모두 맞혔어요!</p>') +
        '<div class="btns">' + (EX.wrong.length ? '<button class="btn pri" data-act="exwrong">틀린 문제 다시 풀기</button>' : '') + '<button class="btn" data-act="exstart">처음부터 다시</button></div></div>';
    }
    el.innerHTML = h;
  }
  function examStart(ids, retry) { EX = { ids: ids.slice(), i: 0, wrong: [], retry: retry, run: Date.now() % 100000 }; drawExam(); var sb = $('#stgbody'); if (sb) sb.scrollTop = 0; }
  function examFinish() {
    if (!EX.retry) { var ok = EX.ids.length - EX.wrong.length; S.exam = { last: ok, total: EX.ids.length, best: Math.max(ok, S.exam ? S.exam.best : 0), wrong: EX.wrong.slice(), ts: Date.now() }; }
    else if (S.exam) { S.exam.wrong = EX.wrong.slice(); S.flags.retry = 1; }
    if (S.exam) mile('exam', S.exam.best * 2);
    Object.keys(S.ans).forEach(function (k) { if (k.indexOf('x.') === 0) delete S.ans[k]; });
    save(); syncProgress(); check();
  }
  DONE.exam = function () { return !!S.exam; };
  TODO.exam = '시험을 끝까지 풀어요';

  /* ---------- 클릭 처리 ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var act = b.dataset.act, d = cur.dest, i = cur.step, st = d && d.steps[i];
    if (act === 'mcq') {
      var key = b.dataset.key, m = MCQ[key], c = +b.dataset.i; if (!m) return;
      var firstTry = !S.ans[key], right = c === m.item.a;
      S.ans[key] = { c: c, first: m.mode === 'free' || firstTry ? c : S.ans[key].first }; save();
      if (m.mode === 'free') mile('a.' + key, 2); // 예측은 맞고 틀림을 알려 주지 않는다 (돌아보기에서 확인)
      else {
        if (firstTry) { S.combo = right ? (S.combo || 0) + 1 : 0; if (S.combo >= 3) S.flags.c3 = 1; if (S.combo >= 5) S.flags.c5 = 1; save(); if (S.combo === 3 || S.combo === 5) mile('combo' + S.combo, S.combo); }
        if (key.indexOf('x.') !== 0 && (right || m.mode === 'quiz')) mile('a.' + key, right ? (S.ans[key].first === m.item.a ? 3 : 1) : 1);
      }
      if (EX && key.indexOf('x.') === 0) { if (c !== m.item.a) EX.wrong.push(EX.ids[EX.i]); drawExam(); return; }
      var el = document.getElementById('q-' + key); el.outerHTML = mcq(key, m.item, m.mode, m.no);
      if (st && st.type === 'quiz') { quizSum(st); sync('quiz', quizScores()); }
      check();
    }
    else if (act === 'go') go(+b.dataset.d);
    else if (act === 'sconn') sConnect();
    else if (act === 'sdisc') sDisconnect();
    else if (act === 'precheck') { var pd = cur.dest, ps = pd.steps[cur.sl.si]; if (ps && ps.type === 'prep') AFTER.prep(pd, ps, cur.sl.si); }
    else if (act === 'pchk') { var PP = prepS(); PP.c[b.dataset.k] = b.checked ? 1 : 0; save(); check(); }
    else if (act === 'szero') sZero();
    else if (act === 'srec') {
      var pk = sNow(); if (pk == null) return; pk = pk / 101.325; readRows('boyle'); var SD = S.data.boyle, vv = b.dataset.v, put = false;
      SD.unit = '기압'; SD.sample = false;
      for (var ri = 0; ri < SD.rows.length; ri++) if (SD.rows[ri][0] === vv) { SD.rows[ri][1] = pk.toFixed(2); put = true; break; }
      if (!put) { for (ri = 0; ri < SD.rows.length; ri++) if (SD.rows[ri][0] === '' && SD.rows[ri][1] === '') { SD.rows[ri] = [vv, pk.toFixed(2)]; put = true; break; } }
      if (!put) SD.rows.push([vv, pk.toFixed(2)]);
      save(); sync('boyle', { group: SD.group || '', unit: SD.unit, rows: validRows(SD), sample: false }); drawData(d, st, i); chip(vv + ' mL → ' + pk.toFixed(2) + ' 기압'); var D7 = S.data[st.kind] || {}; if (vv === (D7.part === 'e' ? '8' : '7')) setTimeout(function () { chip('다 쟀어요! 피스톤을 20 mL로 돌리고 ‘내 차례 끝 · 연결 끊기’를 눌러 다음 친구에게 넘겨요'); }, 1600);
    }
    else if (act === 'vrec') { var vk = sNow(); if (vk == null) return; vacPush(vk / 101.325); drawVac(d, st, i); check(); }
    else if (act === 'vadd') { var vi = $('#vacin'), vv2 = parseFloat(vi.value); if (!(vv2 > 0 && vv2 < 1.3)) { chip('0에서 1.3 사이의 기압을 써요'); return; } vacPush(vv2); vi.value = ''; drawVac(d, st, i); check(); }
    else if (act === 'vgather') vGather(d, st, i);
    else if (act === 'vmine') { vacS().gather = null; vacS().gshow = 0; save(); drawVac(d, st, i); }
    else if (act === 'vgshow') { vacS().gshow = 1; save(); drawVac(d, st, i); var vg = $('#vgg'); if (vg && vg.scrollIntoView) vg.scrollIntoView({ block: 'start' }); }
    else if (act === 'vundo') { vacS().rows.pop(); save(); drawVac(d, st, i); check(); }
    else if (act === 'vclear') { if (!confirmBox(b, '한 번 더 누르면 기록이 모두 지워져요')) return; var VV = vacS(); VV.rows = []; VV.sample = false; save(); b.removeAttribute('data-sure'); b.textContent = '처음부터 다시'; drawVac(d, st, i); check(); }
    else if (act === 'vsample') { var VS = vacS(); VS.rows = VACS.map(function (r) { return r.slice(); }); VS.sample = true; save(); drawVac(d, st, i); check(); }
    else if (act === 'trec' || act === 'tline' || act === 'tundo' || act === 'tclear') tlabAct(act, b, d, st, i);
    else if (act === 'ppull' && sim && sim.pull) sim.pull();
    else if (act === 'ppush' && sim && sim.push) sim.push();
    else if (act === 'pauto' && sim && sim.auto) sim.auto();
    else if (act === 'preset' && sim && sim.reset) sim.reset();
    else if (act === 'celebok') { var ce = $('.celeb'); if (ce) ce.remove(); if (cur && !cur.dest && b.tagName !== 'A') viewHome(); }
    else if (act === 'eye') { var pi = b.previousElementSibling, sh = pi.classList.toggle('show'); b.textContent = sh ? '숨김' : '보기'; }
    else if (act === 'gteach') { $('#gtbox').hidden = !$('#gtbox').hidden; if (!$('#gtbox').hidden) $('#gpin').focus(); }
    else if (act === 'gtgo') { var gv = $('#gpin').value.trim(); $('#gmsg2').textContent = '확인 중…'; checkPin(gv, function () { teacherFresh(); sessionStorage.setItem('gastrip.tpin', gv); location.hash = '#teacher'; route(); }, function (why) { $('#gmsg2').innerHTML = '<b class="warn">' + (why || '교사 비밀번호가 달라요.') + '</b>'; }); }
    else if (act === 'gguest') { $('#ggbox').hidden = !$('#ggbox').hidden; }
    else if (act === 'ggo') {
      if (!guestOpen()) { route(); return; }
      var gEnter = function () { sessionStorage.setItem('gastrip.guest', '1'); sessionStorage.setItem('gastrip.gpin', gv || ''); wipeProgress(); S.profile = { cls: '0', num: '0', name: '참관 선생님' }; location.hash = '#home'; route(); };
      if (!CFG.GUEST_HASH) { gEnter(); return; }
      var gp = $('#ggpin'), gm = $('#ggmsg'), gv = gp ? gp.value.trim() : '';
      if (!gv) { gm.innerHTML = '<b class="warn">참관 비밀번호를 넣어 주세요.</b>'; gp.focus(); return; }
      if (!(window.crypto && crypto.subtle)) { gm.innerHTML = '<b class="warn">이 브라우저에서는 확인할 수 없어요. 크롬에서 열어 주세요.</b>'; return; }
      crypto.subtle.digest('SHA-256', new TextEncoder().encode('gastrip-guest:' + gv)).then(function (buf) {
        var hx = Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
        if (hx === CFG.GUEST_HASH) gEnter(); else { gm.innerHTML = '<b class="warn">참관 비밀번호가 다릅니다.</b>'; gp.select(); }
      });
    }
    else if (act === 'bdg') { $('#bdgmsg').innerHTML = '<b>' + b.dataset.n + '</b> — ' + b.dataset.d; }
    else if (act === 'look') { S.look = S.look || {}; S.look[b.dataset.k] = b.dataset.v; save(); var y1 = window.scrollY; viewHome(); window.scrollTo(0, y1); }
    else if (act === 'lookrand') { S.look = {}; for (var lk in LOOK) { var arr = LOOK[lk]; S.look[lk] = arr[Math.floor(Math.random() * arr.length)][0]; } if (S.look.move === 'off') S.look.move = 'right'; save(); var y2 = window.scrollY; viewHome(); window.scrollTo(0, y2); }
    else if (act === 'lookreset') { S.look = {}; save(); var y3 = window.scrollY; viewHome(); window.scrollTo(0, y3); }
    else if (act === 'wear') { if (b.dataset.lock) PREV = PREV === b.dataset.id ? null : b.dataset.id; else { PREV = null; S.wear[b.dataset.id] = !S.wear[b.dataset.id]; save(); } var y = window.scrollY; viewHome(); window.scrollTo(0, y); }
    else if (act === 'pblank') { b.classList.add('on'); b.removeAttribute('data-act'); sySend(); }
    else if (act === 'blank') { b.classList.add('on'); b.removeAttribute('data-act'); sySend(); if (!document.querySelector('.blank:not(.on)')) { S.seen[pfx(d, i) + cur.sl.j] = 1; save(); mile('c.' + pfx(d, i) + cur.sl.j, 2); } check(); }
    else if (act === 'lab') { S.lab.press[b.dataset.k] = b.dataset.v; drawLab(d, st, i); check(); }
    else if (act === 'labreplay') drawLab(d, st, i);
    else if (act === 'spart') { var DP = S.data[st.kind] = S.data[st.kind] || {}; DP.part = b.dataset.p; save(); document.querySelectorAll('.spart button').forEach(function (x3) { x3.classList.toggle('on', x3 === b); }); var sv = $('.svols'); if (sv) sv.className = 'svols part-' + DP.part; var sh = $('#sparthint'); if (sh) sh.remove(); chip(DP.part === 'e' ? '20, 18, 16 … 8 mL를 재요' : '20, 19, 17 … 7 mL를 재요'); }
    else if (act === 'team') { var td = cur.dest; S.team = S.team || {}; S.team[td.id] = b.dataset.n; teamFix(td); chip(b.dataset.n + '모둠으로 정했어요'); $('#stepbody').innerHTML = STEP.pick(td, td.steps[cur.step], cur.step); }
    else if (act === 'goexp') { var ed = cur.dest, esi = pickTarget(ed, b.dataset.t), ex = -1; (cur.slides || []).forEach(function (q, x) { if (ex < 0 && q.si === esi) ex = x; }); if (ex >= 0) location.hash = '#d/' + ed.id + '/' + ex; }
    else if (act === 'gostep') { var gd = cur.dest, gsi = pickTarget(gd, b.dataset.t), gx = -1; (cur.slides || []).forEach(function (q, x) { if (gx < 0 && q.si === gsi) gx = x; }); if (cur.step != null) S.seen[pfx(gd, cur.step) + 'pick'] = 1; save(); if (gx >= 0) location.hash = '#d/' + gd.id + '/' + gx; }
    else if (act === 'road') roadGo(+b.dataset.r);
    else if (act === 'roadg') slideGo(+b.dataset.t);
    else if (act === 'sblank') { b.classList.add('on'); b.removeAttribute('data-act'); if (!document.querySelector('.blank[data-act=sblank]')) { S.seen['sum.' + d.id] = 1; save(); mile('sum.' + d.id, 2); } }
    else if (act === 'motab') { S.seen[pfx(d, i) + 'mi'] = +b.dataset.j; save(); if (sim) { sim.stop(); sim = null; } rerender(); }
    else if (act === 'extab') { S.seen[pfx(d, i) + 'xi'] = +b.dataset.j; save(); if (sim) { sim.stop(); sim = null; } document.querySelectorAll('.extabs button').forEach(function (x2) { x2.classList.toggle('on', x2 === b); }); exSimInit(d, st, i); }
    else if (act === 'expdone') { S.seen[pfx(d, i) + 'ea'] = 1; save(); b.outerHTML = '<span class="tag okt">✓ 실험 완료</span>'; check(); }
    else if (act === 'whynext') { var wk = pfx(d, i) + 'wy'; S.seen[wk] = (S.seen[wk] || 0) + 1; save(); var sb = $('#stgbody'), y = sb ? sb.scrollTop : 0; route(); var sb2 = $('#stgbody'); if (sb2) sb2.scrollTop = y; }
    else if (act === 'eblank') { b.classList.add('on'); b.removeAttribute('data-act'); if (!document.querySelector('.blank[data-act=eblank]')) { S.seen[pfx(d, i) + 'ef'] = 1; save(); mile('f.' + pfx(d, i), 2); } check(); }
    else if (act === 'addrow') { readRows(st.kind); S.data[st.kind].rows.push(['', '']); save(); drawData(d, st, i); }
    else if (act === 'sample') { var K = KIND[st.kind], D = getData(st.kind); D.rows = K.sample.map(function (r) { return [String(r[0]), String(r[1])]; }); D.unit = K.sampleUnit; D.sample = true; save(); drawData(d, st, i); }
    else if (act === 'lock') {
      if (SENS.state === 'on' && st.kind === 'boyle') { $('#dmsg').innerHTML = '<b class="warn">먼저 위의 ‘🔌 내 차례 끝 · 센서 연결 끊기’를 눌러요.</b> 연결을 끊어야 그래프를 그릴 수 있어요.'; var sb0 = $('#sdbox'); if (sb0 && sb0.scrollIntoView) sb0.scrollIntoView({ block: 'center' }); return; }
      readRows(st.kind); var D2 = S.data[st.kind], rows = validRows(D2);
      if (rows.length < 4) { $('#dmsg').innerHTML = '<b class="warn">숫자로 된 측정값이 4개 이상 필요해요.</b> 지금은 ' + rows.length + '개예요.'; return; }
      D2.locked = true; D2.gshow = 0; D2.placed = 0; D2.fails = 0; D2.missed = 0; D2.miss = null; D2.trendOK = 0; D2.trendPick = null; save(); if (!D2.sample && !D2.avg) sync(st.kind, { group: D2.group, unit: D2.unit, rows: rows, sample: false }); drawData(d, st, i); check(); var gmv = $('.dsplit') || $('#gmsg'); if (gmv && gmv.scrollIntoView) gmv.scrollIntoView({ block: 'start' });
    }
    else if (act === 'sclear') { if (!confirmBox(b, '한 번 더 누르면 내 측정값이 모두 지워져요')) return; var DC = S.data[st.kind]; DC.locked = false; DC.gshow = 0; DC.placed = 0; DC.sample = false; DC.avg = 0; DC.rows = []; DC.gather = null; DC.trendOK = 0; DC.trendPick = null; DC.miss = null; save(); sync(st.kind, { group: DC.group || '', unit: DC.unit, rows: [], sample: false }); drawData(d, st, i); check(); chip('지웠어요. 20 mL(1기압)부터 다시 재요'); }
    else if (act === 'unlock') { if (!confirmBox(b, '한 번 더 누르면 표가 비워지고 처음부터 다시 측정해요')) return; var D3 = S.data[st.kind]; D3.locked = false; D3.gshow = 0; D3.placed = 0; D3.sample = false; D3.avg = 0; D3.rows = []; D3.gather = null; D3.trendOK = 0; D3.trendPick = null; D3.miss = null; save(); drawData(d, st, i); check(); }
    else if (act === 'trend') { var D5 = S.data[st.kind], rt = st.kind === 'boyle' ? 'inv' : 'upi'; D5.trendPick = b.dataset.v; if (b.dataset.v === rt) { D5.trendOK = 1; mile('trend.' + st.kind, 4); } save(); drawData(d, st, i); check(); var tb = $('.gh4') || (document.querySelector('.trendopts') && document.querySelector('.trendopts').closest('.card')); if (tb && D5.trendOK) tb.scrollIntoView({ block: 'start' }); }
    else if (act === 'autoplace') { var D4 = S.data[st.kind]; D4.placed++; D4.fails = 0; D4.missed = 1; D4.miss = null; save(); drawData(d, st, i); check(); }
    else if (act === 'classdata') { classData(st.kind, 'class'); }
    else if (act === 'gradedata') { classData(st.kind, 'grade'); }
    else if (act === 'vreplay') { var hv2 = document.querySelector('.hvid'); if (hv2) { hv2.currentTime = 0; hv2.play(); } b.hidden = true; }
    else if (act === 'vsound') { var hv = document.querySelector('.hvid'); if (hv) { var on = hv.muted; hv.muted = !on; if (on) { hv.currentTime = 0; hv.play(); var rr = document.querySelector('.hvre'); if (rr) rr.hidden = true; } b.textContent = on ? '🔇 소리 끄기' : '🔊 소리 켜기'; } }
    else if (act === 'gather') { gather(d, st, i); }
    else if (act === 'gshow') { var DG = S.data[st.kind]; DG.gshow = 1; save(); drawData(d, st, i); check(); var gw = $('.gh4') || $('#gmsg'); if (gw && gw.scrollIntoView) gw.scrollIntoView({ block: 'start' }); }
    else if (act === 'useavg') {
      var DA = S.data[st.kind], av = avgRows(st.kind, [].concat.apply([], DA.gather.members.map(function (m) { return m.rows; })));
      if (av.length < 4) { toast('<p>평균을 낼 자료가 4개 이상 필요해요.</p>'); return; }
      DA.rows = av.map(function (r) { return [String(r[0]), String(+r[1].toFixed(2))]; }); DA.avg = 1; DA.sample = false;
      DA.locked = true; DA.placed = 0; DA.fails = 0; DA.missed = 0; DA.miss = null; DA.trendOK = 0; DA.trendPick = null; save(); drawData(d, st, i); check(); window.scrollTo(0, 0); var sb2 = $('#stgbody'); if (sb2) sb2.scrollTop = 0;
    }
    else if (act === 'chain') { var C = S.chain[ckey(d, st)]; C.sel[+b.dataset.j] = +b.dataset.k; C.checked = false; save(); $('#stepbody').innerHTML = STEP.chain(d, st, i); }
    else if (act === 'chaincheck') {
      var C2 = S.chain[ckey(d, st)];
      if (st.slots.some(function (s, j) { return C2.sel[j] == null; })) { toast('<p>네 칸을 모두 골라요.</p>'); return; }
      C2.checked = true; C2.ok = st.slots.every(function (s, j) { return C2.sel[j] === s.a; }); save();
      $('#stepbody').innerHTML = STEP.chain(d, st, i); if (C2.ok) sync('chain', S.chain); check();
    }
    else if (act === 'gensave') { var gst = d.steps[cur.sl.si], gv = [].map.call(document.querySelectorAll('.gin'), function (x) { return x.value.trim(); }), g0 = S.gen[d.id] || {}; if (gv.some(function (x) { return x.length < 2; })) { $('#genmsg').textContent = '모든 칸을 채워 주세요.'; return; } var gxe = $('#ginx'), gex = gxe ? gxe.value.trim() : ''; if (gst.pair && gex.length < 4) { $('#genmsg').textContent = '문장 ②(' + gst.pair[1].split(' · ')[0] + ')도 써 주세요.'; return; } var miss = gst.words.filter(function (w) { return (genCompose(gst, gv) + ' ' + gex).indexOf(w) < 0; }); S.gen[d.id] = { ver: gst.ver || 0, parts: gv, extra: gex, text: genCompose(gst, gv) + (gex ? (gst.pair ? ' / ' : ' ➕ ') + gex : ''), ck: g0.ck || {}, cmp: g0.cmp || false, at: Date.now() }; save(); syncThink(); rerender(); var gm = $('#genmsg'); if (gm) gm.textContent = miss.length ? '저장했어요. ‘' + miss.join('’, ‘') + '’도 넣으면 더 좋아요.' : '저장했어요. 아래에서 스스로 점검해요.'; check(); }
    else if (act === 'genck') { var gg = S.gen[d.id]; if (!gg) return; gg.ck = gg.ck || {}; gg.ck[b.dataset.j] = b.checked; save(); var y5 = window.scrollY; rerender(); window.scrollTo(0, y5); }
    else if (act === 'gencmp') { S.gen[d.id].cmp = true; save(); syncThink(); var y6 = window.scrollY; rerender(); window.scrollTo(0, y6); check(); }
    else if (act === 'debev') { S.deb[d.id] = S.deb[d.id] || {}; var E9 = S.deb[d.id].ev = S.deb[d.id].ev || [], j9 = +b.dataset.j, k9 = E9.indexOf(j9); if (k9 >= 0) E9.splice(k9, 1); else E9.push(j9); E9.sort(); var dt9 = $('#debtx'); if (dt9) S.deb[d.id].why = dt9.value; save(); b.classList.toggle('on', k9 < 0); b.setAttribute('aria-pressed', String(k9 < 0)); b.textContent = (k9 < 0 ? '☑ ' : '☐ ') + st.evidence[j9]; debAuto(d, st); }
    else if (act === 'debpick') { S.deb[d.id] = S.deb[d.id] || {}; S.deb[d.id].pick = +b.dataset.j; var dt = $('#debtx'); if (dt) S.deb[d.id].why = dt.value; save(); debAuto(d, d.steps[cur.sl.si]); var y7 = window.scrollY; rerender(); window.scrollTo(0, y7); }
    else if (act === 'qzpick') { var qs = QZ.st; if (!qs || qs.ph !== 'q') return; var my2 = (S.qz = S.qz || {})[qs.run] = S.qz[qs.run] || {}; if (my2[qs.qi]) return;
      var ci = +b.dataset.i, sk2 = qs.run + '.' + qs.qi; my2[qs.qi] = { c: ci, ms: Date.now() - (QZ.seen[sk2] || Date.now()) }; var pid = QZ.q.ids[qs.qi]; if (!S.ans['p.' + pid]) S.ans['p.' + pid] = { c: ci, first: ci }; save(); qzDraw();
      var send = function (n2) { post({ action: 'qzans', run: qs.run, a: my2 }).catch(function () { if (n2 < 3) setTimeout(function () { send(n2 + 1); }, 1500); }); }; send(0); }
    else if (act === 'qzsnd') { QZA.on = !QZA.on; sessionStorage.setItem('gastrip.qzsnd', QZA.on ? '1' : '0'); b.textContent = QZA.on ? '🔊' : '🔇'; if (QZA.on) qzTone(880, 0.1, 'sine', 0.15); }
    else if (act === 'qzgo') { QZA.key = 'start'; ac(); var qc = $('#qzcls'); TS.qcls = qc ? qc.value.trim() || '1' : '1'; QZ.res = []; var now = Date.now(); qzSet({ run: String(now), qi: 0, ph: 'read', t: now }); }
    else if (act === 'qzopen') { qzSet({ run: QZ.st.run, qi: QZ.st.qi, ph: 'q', t: Date.now() }); }
    else if (act === 'qzrev') { qzSet({ run: QZ.st.run, qi: QZ.st.qi, ph: 'rev', t: QZ.st.t }); }
    else if (act === 'qznext') { var now2 = Date.now(); qzSet({ run: QZ.st.run, qi: QZ.st.qi + 1, ph: 'read', t: now2 }); }
    else if (act === 'qzend') { qzSet({ run: QZ.st.run, qi: QZ.st.qi, ph: 'end', board: qzScores().map(function (x) { return { num: x.num, name: x.name, score: x.score }; }) }); }
    else if (act === 'qzoff') { if (!(QZ.offAsk && Date.now() - QZ.offAsk < 5000)) { QZ.offAsk = Date.now(); b.textContent = '한 번 더 누르면 퀴즈를 닫아요'; return; } QZ.offAsk = 0; qzSet({ run: QZ.st ? QZ.st.run : '', ph: 'off' }); }
    else if (act === 'debredo') { var rst = d.steps[cur.sl.si], rv = S.deb[d.id]; if (!rv || rv.pick == null || !(rv.ev || []).length) { $('#debmsg').textContent = '먼저 내 생각과 근거를 골라요.'; return; } rv.auto = debDraft(rst, rv); rv.why = rv.auto; $('#debtx').value = rv.auto; save(); }
    else if (act === 'debsave') { S.deb[d.id] = S.deb[d.id] || {}; S.deb[d.id].why = $('#debtx').value.trim(); if (S.deb[d.id].pick == null) { $('#debmsg').textContent = '먼저 내 생각을 골라요.'; return; } save(); syncThink(); var y8 = window.scrollY; rerender(); window.scrollTo(0, y8); $('#debmsg').textContent = debOK(d, st) ? '저장했어요.' : st.evidence ? ((S.deb[d.id].ev || []).length ? '한 줄을 조금 더 써 보세요.' : '근거를 하나 이상 골라요.') : '까닭을 조금 더 자세히 써 보세요. (10자 이상)'; check(); }
    else if (act === 'reflpick') { S.refl[d.id] = S.refl[d.id] || {}; S.refl[d.id].pick = +b.dataset.j; var rt = $('#refltx'); if (rt) S.refl[d.id].tx = rt.value; save(); rerender(); }
    else if (act === 'reflsc') { var rv0 = S.refl[d.id] = S.refl[d.id] || {}; rv0.sc = rv0.sc || []; rv0.sc[+b.dataset.k] = +b.dataset.j; save(); b.parentNode.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); }
    else if (act === 'reflsave2') { var rst2 = d.steps[cur.sl.si], rv2 = S.refl[d.id] = S.refl[d.id] || {}; rv2.fa = $('#rfa').value.trim(); rv2.q = $('#rfq').value.trim(); rv2.tx = reflText(rst2, rv2) + (rv2.q ? ' / 궁금한 것: ' + rv2.q : ''); save();
      var miss = (rv2.sc || []).filter(function (x) { return x != null; }).length < rst2.self.length ? '위의 세 가지를 모두 골라요.' : rv2.fa.replace(/…/g, '').length < 15 ? '오늘 알게 된 것을 조금 더 써 줘요(15자 이상).' : '';
      syncThink(); $('#reflmsg').textContent = miss || '저장했어요.'; check(); }
    else if (act === 'rstart') { var ta3 = $('#rfa'); if (ta3) { var t3 = b.dataset.t, at3 = ta3.value.indexOf(t3);
      if (at3 >= 0) { ta3.value = (ta3.value.slice(0, at3) + ta3.value.slice(at3 + t3.length)).replace(/\s{2,}/g, ' ').trim(); ta3.focus(); ta3.dispatchEvent(new Event('input')); return; } // 한 번 더 누르면 넣었던 말을 뺀다
      ta3.value = (ta3.value.trim() ? ta3.value.trim() + ' ' : '') + t3; ta3.focus(); var p3 = ta3.value.indexOf('…', ta3.value.length - t3.length); if (p3 >= 0) ta3.setSelectionRange(p3, p3 + 1); ta3.dispatchEvent(new Event('input')); } }
    else if (act === 'rclear') { var ta4 = $('#rfa'); if (ta4) { ta4.value = ''; ta4.focus(); ta4.dispatchEvent(new Event('input')); } }
    else if (act === 'reflsave') { S.refl[d.id] = S.refl[d.id] || {}; S.refl[d.id].tx = $('#refltx').value.trim(); save(); syncThink(); $('#reflmsg').textContent = S.refl[d.id].pick == null ? '위에서 하나를 골라요.' : S.refl[d.id].tx.length >= 5 ? '저장했어요.' : '한 줄을 써 주세요.'; check(); }
    else if (act === 'bigsave') { S.bigtxt = $('#bigtx').value.trim(); save(); syncThink(); var y9 = window.scrollY; rerender(); window.scrollTo(0, y9); var bm = $('#bigmsg'); if (bm) bm.textContent = S.bigtxt.length >= 15 ? '저장했어요. 아래 핵심 아이디어와 비교해 보세요.' : '조금 더 자세히 써 보세요. (15자 이상)'; check(); }
    else if (act === 'saveline') { var v = $('#line').value.trim(); S.lines[d.id] = v; save(); sync('lines', S.lines); $('#linemsg').textContent = v.length >= 15 ? '저장했어요.' : '조금 더 자세히 써 보세요. (15자 이상)'; check(); }
    else if (act === 'booth') { var c2 = b.dataset.c, ix = S.booths.indexOf(c2); if (ix >= 0) S.booths.splice(ix, 1); else S.booths.push(c2); save(); $('#stepbody').innerHTML = STEP.booth(); syncProgress(); check(); }
    else if (act === 'xprac') { if (window.XPRAC) window.XPRAC.open(); else toast('연습실을 불러오는 중이에요. 잠시 뒤 다시 눌러 주세요.'); }
    else if (act === 'exstart') examStart(T.exam, false);
    else if (act === 'exwrong') examStart((EX && EX.i >= EX.ids.length ? EX.wrong : S.exam.wrong), true);
    else if (act === 'exnext') { EX.i++; if (EX.i >= EX.ids.length) examFinish(); drawExam(); window.scrollTo(0, 0); }
    else if (act === 'reset') { if (confirmBox(b, b.classList.contains('outbtn') ? '한 번 더 누르면 나가요' : CFG.API_URL ? '이 기기에서 나가요. 같은 암호로 다시 들어오면 이어서 할 수 있어요. 한 번 더 누르면 나가요.' : '지금까지의 기록이 이 기기에서 모두 지워져요. 한 번 더 누르면 지워요.')) { sessionStorage.removeItem('gastrip.in'); sessionStorage.removeItem('gastrip.tpin'); sessionStorage.removeItem('gastrip.guest'); if (CFG.API_URL || b.dataset.wipe) localStorage.removeItem(KEY); location.hash = ''; location.reload(); } }
    else if (TEACH[act]) TEACH[act](b);
  });
  function confirmBox(b, msg) { if (b.dataset.sure) return true; b.dataset.sure = '1'; b.textContent = msg; return false; }
  function readRows(kind) { var D = S.data[kind]; document.querySelectorAll('.tbl.in input').forEach(function (inp) { D.rows[+inp.dataset.r][+inp.dataset.c] = inp.value.trim().replace(',', '.'); }); var g = $('#dgroup'), u = $('#dunit'); if (g) D.group = g.value.trim(); if (u) D.unit = u.value.trim() || D.unit; D.sample = false; save(); }
  function quizScores() { var o = {}; Object.keys(S.ans).forEach(function (k) { if (k.indexOf('p.') === 0) o[k.slice(2)] = S.ans[k].first === T.pool[k.slice(2)].a ? 1 : 0; }); return o; }
  var PRACTICE = (CFG.PRACTICE_CLS || ['5']).map(String); // 연습용 반: 1학년 전체 그래프에서 뺀다(자기 반으로 볼 때는 보임)
  function classData(kind, scope, noScroll, clsOver) {
    var box = $('#cg-' + scope), msg = $('#cmsg'), say = function (t) { var m = box && box.querySelector('.cnote'); if (m) m.textContent = t; else if (box) box.innerHTML = '<p class="tiny cnote">' + t + '</p>'; else if (msg) msg.textContent = t; };
    if (!CFG.API_URL) { say('대표님이 ‘반 자료 모으기’를 켜면 다른 모둠의 점도 함께 볼 수 있어요.'); return; }
    say((scope === 'grade' ? '1학년 전체' : '우리 반') + ' 자료를 불러오는 중…');
    var myCls = clsOver || S.profile.cls;
    expGet(scope === 'grade' ? 'all' : myCls, kind).then(function (res) {
      var D = S.data[kind], K = KIND[kind], rows = clsOver ? [] : validRows(D), grp = {};
      (res.rows || []).forEach(function (r) { var v = r.val; if (!recOK(v, D)) return; if (scope === 'grade' && PRACTICE.indexOf(String(r.cls)) >= 0 && String(r.cls) !== String(S.profile.cls)) return; var c = scope === 'grade' ? String(r.cls) : String(myCls), g = v.group ? (gkey(v.group) || String(v.group)) : r.num + '번', id = c + '|' + g; (grp[id] = grp[id] || { cls: c, group: g, list: [], n: 0 }); grp[id].list = grp[id].list.concat(normRows(kind, v, D)); grp[id].n++; });
      var ids = Object.keys(grp).sort(function (a, b) { var A = grp[a], B = grp[b]; return (A.cls - B.cls) || (parseFloat(A.group) - parseFloat(B.group)) || (A.group < B.group ? -1 : 1); });
      if (!ids.length) { say('아직 올라온 자료가 없어요.'); return; }
      var classes = []; ids.forEach(function (id) { if (classes.indexOf(grp[id].cls) < 0) classes.push(grp[id].cls); });
      var series = ids.map(function (id, j) { var G = grp[id], col = scope === 'grade' ? GCOL[classes.indexOf(G.cls) % GCOL.length] : GCOL[j % GCOL.length], me = !clsOver && G.cls === String(S.profile.cls) && G.group === gkey(D.group);
        return { rows: scope === 'grade' ? avgRows(kind, G.list).map(function (r) { return [r[0], r[1]]; }) : G.list.map(function (r) { return [+r[0], +r[1]]; }), color: col, label: scope === 'grade' ? G.cls + '반 ' + G.group + '모둠' : G.group + '모둠' + (me ? '(우리)' : ''), n: G.n, me: me }; });
      var all = rows.concat.apply(rows, series.map(function (sr) { return sr.rows; }));
      graphSVG.extra = { trend: !!D.trendOK }; var cg = box; cg.innerHTML = '<h4 class="gh4">' + (scope === 'grade' ? '🏫 1학년 전체 그래프 <small>모둠 평균 · 반마다 다른 색</small>' : '👫 우리 반 그래프 <small>학생 한 명 한 명의 점 · 모둠마다 다른 색</small>') + '</h4><div class="gwrap gwrap3">' + graphSVG(axes(all, K.x, K.y, kind), rows, K.x, K.y, rows.length, kind, K, units(kind, D), true, series).replace('id="gsvg"', 'id="gsvg-' + scope + '"') + '</div><div class="clegend"></div><p class="tiny cnote"></p>'; var leg = cg.querySelector('.clegend'), pair = cg.parentNode; if (!noScroll && pair && pair.scrollIntoView) pair.scrollIntoView({ block: 'start' });
      leg.innerHTML = scope === 'grade' ? classes.map(function (c, j) { return '<span><i style="background:' + GCOL[j % GCOL.length] + '"></i>' + c + '반 (' + series.filter(function (sr) { return sr.label.indexOf(c + '반') === 0; }).length + '모둠)</span>'; }).join('') :
        series.map(function (sr) { return '<span' + (sr.me ? ' class="me"' : '') + '><i style="background:' + sr.color + '"></i>' + esc(sr.label) + ' · ' + sr.n + '명</span>'; }).join('');
      cg.querySelector('.cnote').textContent = scope === 'grade' ? classes.length + '개 반, ' + series.length + '개 모둠의 평균을 반마다 다른 색으로 그렸어요. 반이 달라도 같은 경향이 나타나는지 보세요.' : '우리 반 ' + series.reduce(function (t, sr) { return t + sr.n; }, 0) + '명(' + series.length + '개 모둠)의 점을 모두 찍었어요. 모둠마다 색이 달라요. 내 점(파란색)과 비교하고, 반 전체에서도 같은 경향이 보이는지 살펴보세요.';
    }).catch(function () { say('자료를 불러오지 못했어요. 잠시 뒤에 다시 눌러 보세요.'); });
  }

  /* ---------- 선생님 화면 (대표님 사무실) ---------- */
  function isGO() { return isG() && !sessionStorage.getItem('gastrip.tpin'); } // 참관 선생님(교사 비밀번호 없음)
  var GCLS = '1';
  function rowsReq(c) { return isGO() ? tpost({ action: 'grows', gpin: sessionStorage.getItem('gastrip.gpin') }) : tpost({ action: 'rows', cls: c, pin: sessionStorage.getItem('gastrip.tpin') }); }
  function tpost(o) { return fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(o) }).then(function (r) { return r.json(); }); }
  function checkPin(v, ok, bad) {
    if (!CFG.API_URL) return (v === String(CFG.TEACHER_PIN || '0000') ? ok : bad)();
    tpost({ action: 'rows', pin: v }).then(function (r) { if (r && !r.error) ok(); else if (r && /lock|Exception|시간/i.test(String(r.error))) bad('서버가 잠시 바빠요. 몇 초 뒤 다시 눌러 주세요.'); else bad(); }).catch(function () { bad('서버에 연결하지 못했어요.'); });
  }
  var TEACH = {}, TS = { tab: 'guide', rows: null, cls: '', msg: '', lr: {}, lBusy: '', lErr: '', lcls: '', lk: '' };
  function viewTeacher() {
    cur = { dest: null, step: 0 };
    var okPin = sessionStorage.getItem('gastrip.tpin') || isG(), GO = isGO();
    var h = '<header class="dtop" style="--c:#1B1F3B"><a class="back" href="#home">← 학생 화면</a><div class="dhead"><span class="dic">' + (GO ? '🎩' : '🧑‍🏫') + '</span><div><h1>' + (GO ? '참관 · 1학년 ' + GCLS + '반 기록' : '대표님 사무실') + '</h1><p>' + (GO ? '학생 이름은 가운데를 가려서 보여 드려요' : '통통 입자 여행 · 기체 안전 여행사') + '</p></div></div></header><main class="dmain teacher' + (TS.tab === 'graph' ? ' wide' : '') + '">';
    if (GO) { TS.cls = GCLS; TS.lcls = GCLS; if (!TS.gInit || ['guide', 'graph', 'class', 'data', 'lines'].indexOf(TS.tab) < 0) { TS.gInit = 1; TS.tab = 'graph'; } }
    if (!okPin) { app.innerHTML = h + '<div class="card"><h3>비밀번호</h3><div class="row3"><label>교사 비밀번호<input id="tpin" type="text" class="secret" inputmode="numeric" autocomplete="off" data-lpignore="true" data-1p-ignore></label></div><button class="btn pri" data-act="tlogin">들어가기</button><p class="tiny" id="tmsg">' + (CFG.API_URL ? '구글 스크립트(Code.gs)에 정해 둔 교사 비밀번호예요.' : 'config.js의 TEACHER_PIN 값이에요. 처음 값은 0000입니다.') + '</p></div></main>'; return; }
    var tabs = GO ? [['graph', '실험 그래프'], ['class', '반 현황'], ['data', '실험 자료'], ['lines', '학생 글'], ['guide', '수업 안내']] : [['guide', '수업 안내'], ['graph', '실험 그래프'], ['live', '실시간'], ['class', '반 현황'], ['data', '실험 자료'], ['lines', '학생 글'], ['xprac', '시험 연습'], ['snorkl', '스노클 과제'], ['setup', '설정 방법']];
    h += '<nav class="ttabs">' + tabs.map(function (t) { return '<button data-act="ttab" data-t="' + t[0] + '" class="' + (TS.tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</nav>';
    if (['live', 'class', 'data', 'xprac'].indexOf(TS.tab) >= 0) {
      h += '<div class="card"><div class="row3"><label>반<input id="tcls" inputmode="numeric" maxlength="2" value="' + esc(TS.cls) + '"' + (GO ? ' readonly' : '') + '></label></div><button class="btn pri" data-act="tload"' + (CFG.API_URL ? '' : ' disabled') + '>불러오기</button><p class="tiny">' + (CFG.API_URL ? esc(TS.msg) : '반 자료를 모으려면 ‘설정 방법’ 탭의 구글 시트 연결이 필요해요. 연결 전에는 학생 기기에만 저장됩니다.') + '</p></div>';
      if (TS.rows) h += TVIEW[TS.tab]();
    } else h += TVIEW[TS.tab]();
    app.innerHTML = h + '</main>';
    if (TS.tab === 'lines' && CFG.API_URL && TS.lcls && !TS.lr[TS.lcls] && TS.lBusy !== TS.lcls && !TS.lErr) loadLines(TS.lcls);
    if (GO && (TS.tab === 'class' || TS.tab === 'data') && !TS.rows && !TS.gBusy) { TS.gBusy = 1; TEACH.tload(); }
    clearInterval(LIVE_T); if (TS.tab === 'live' && TS.cls && TS.rows && CFG.API_URL) { LIVE_R.full = Date.now(); if (liveFast()) liveRefresh(); LIVE_T = setInterval(liveRefresh, liveFast() ? 1000 : 4000); }
    var FBT = ['live', 'graph', 'setup']; if (FBT.indexOf(TS.tab) >= 0 && liveFB() && !TS.fbBoot) { TS.fbBoot = 1; window.LiveFB.boot().then(function () { if (FBT.indexOf(TS.tab) >= 0 && /^#teacher/.test(location.hash)) viewTeacher(); }, function () { if (FBT.indexOf(TS.tab) >= 0) viewTeacher(); }); }
    if (TS.tab === 'graph' && CFG.API_URL) {
      var tci = $('#tgcls'); if (tci) tci.addEventListener('change', function () { TS.cls = tci.value.trim(); TG.prev = {}; var b = $('#tgbox'); if (b) b.innerHTML = tgHTML(); });
      if (!TG.rows || TG.k !== TG.exp) tgFetch(); LIVE_T = setInterval(tgFetch, liveFast() ? 1000 : 3000);
    }
  }
  function loadLines(c) { // 고른 반의 글만 불러온다 (모든 반을 한꺼번에 부르면 느리다)
    TS.lBusy = c; TS.lErr = '';
    rowsReq(c).then(function (res) { if (res.error) throw new Error(res.error); TS.lr[c] = { rows: res.rows || [], at: Date.now() }; }).catch(function (e) { TS.lErr = '불러오지 못했어요. (' + e.message + ')'; }).then(function () { TS.lBusy = ''; if (TS.tab === 'lines') viewTeacher(); });
  }
  TEACH.lreload = function () { if (TS.lcls) delete TS.lr[TS.lcls]; TS.lErr = ''; viewTeacher(); };
  TEACH.lcls = function (b) { TS.lcls = b.dataset.c; TS.lErr = ''; viewTeacher(); };
  TEACH.lkind = function (b) { TS.lk = b.dataset.k; viewTeacher(); };
  TEACH.lper = function (b) { TS.lp = b.dataset.p; viewTeacher(); };
  /* ---------- 구글 시트에 '보기' 탭 만들기: data 탭(앱 저장용)은 그대로 두고, 사람이 읽기 좋은 표를 따로 쓴다 ---------- */
  function plainOf(html) { return String(html || '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); }
  function sheetTabs(rows) {
    var all = students(rows).filter(function (x) { return /^[1-9]\d?$/.test(String(x.cls)) && x.num > 0; }), PS = linePeriods(), tabs = {}, base = function (x) { return [x.cls, x.num, x.name]; };
    [['gen', '📝 일반화 문장'], ['deb', '💬 생각 나누기'], ['refl', '🔁 돌아보기'], ['line', '✏️ 여행 안내 한 줄']].forEach(function (kk) {
      var cols = PS.map(function (p) { return { p: p, it: p.items.filter(function (x) { return x.k === kk[0]; })[0] }; }).filter(function (c) { return c.it; });
      if (!cols.length) return;
      tabs[kk[1]] = [['반', '번호', '이름'].concat(cols.map(function (c) { return c.p.label.replace(/\s*[^\s가-힣0-9~·]+\s*/, ' ').trim(); }))].concat(all.map(function (x) { return base(x).concat(cols.map(function (c) { return plainOf(lineText(x, c.p.id, kk[0], c.it)); })); }));
    });
    var big = [['반', '번호', '이름', '큰 생각 잇기']]; all.forEach(function (x) { if (x.think && x.think.big) big.push(base(x).concat([x.think.big])); }); tabs['🎓 큰 생각 잇기'] = big;
    var ex = [['반', '번호', '이름', '모둠', '실험', '단위', '자료 (' + '값1, 값2)', '점 수']];
    EXPS.forEach(function (E) { all.forEach(function (x) { var v = x[E.k]; if (!v || v.sample || !(v.rows || []).length) return; ex.push(base(x).concat([v.group || '', E.title + ' · ' + E.cols.join(', '), v.unit || E.unit, v.rows.map(function (r) { return '(' + r[0] + ', ' + r[1] + ')'; }).join(' '), v.rows.length])); }); });
    tabs['🧪 실험 자료'] = ex;
    var dd = T.dests.filter(function (d) { return d.steps && d.steps.length; });
    tabs['📊 진행 현황'] = [['반', '번호', '이름', '마일리지', '도장 수'].concat(dd.map(function (d) { return d.period + ' (마친 단계/전체)'; }))].concat(all.map(function (x) {
      var g = x.progress || {}, st = 0; Object.keys(g.stamps || {}).forEach(function (k) { st += Object.keys(g.stamps[k] || {}).filter(function (z) { return g.stamps[k][z]; }).length; });
      return base(x).concat([g.miles || 0, st]).concat(dd.map(function (d) { var n = Object.keys((g.done || {})[d.id] || {}).length; return n ? n + '/' + d.steps.length : ''; }));
    }));
    var qd = dd.map(function (d) { var q = d.steps.filter(function (s2) { return s2.type === 'quiz'; })[0]; return q ? { d: d, ids: q.ids } : null; }).filter(Boolean);
    tabs['❓ 자격시험 연습'] = [['반', '번호', '이름', '맞힌 수 (첫 시도)', '푼 문제 수'].concat(qd.map(function (q) { return q.d.period + ' (맞힘/푼)'; }))].concat(all.map(function (x) {
      var z = x.quiz || {}, ok = 0, n = 0; Object.keys(z).forEach(function (k) { n++; ok += z[k] ? 1 : 0; });
      return base(x).concat([ok, n]).concat(qd.map(function (q) { var a = 0, b = 0; q.ids.forEach(function (id) { if (z[id] != null) { b++; a += z[id] ? 1 : 0; } }); return b ? a + '/' + b : ''; }));
    }));
    return tabs;
  }
  TEACH.sheetviews = function (b) {
    var m = $('#svmsg'); if (b) b.disabled = true; if (m) m.textContent = '1~4반 자료를 모으는 중… (10초쯤 걸려요)';
    Promise.all(['1', '2', '3', '4'].map(function (c) { return rowsReq(c).then(function (r) { if (r.error) throw new Error(r.error); return r.rows || []; }); })).then(function (rs) {
      var tabs = sheetTabs([].concat.apply([], rs)); if (m) m.textContent = '구글 시트에 쓰는 중…';
      return tpost({ action: 'views', pin: sessionStorage.getItem('gastrip.tpin'), tabs: tabs });
    }).then(function (r) { if (r.error) throw new Error(r.error); if (m) m.innerHTML = '구글 시트에 정리했어요 (' + new Date().toLocaleTimeString('ko-KR') + '). 시트 아래쪽 탭에서 📝 💬 🧪 📊 ❓ 로 시작하는 탭을 보세요.'; })
      .catch(function (e) { if (m) m.textContent = '정리하지 못했어요: ' + e.message; }).then(function () { if (b) b.disabled = false; });
  };
  function linePeriods() {
    var out = [];
    T.dests.forEach(function (d) {
      if (gLocked(d)) return;
      var gst = d.steps.filter(function (x) { return x.type === 'gen'; })[0], dst = d.steps.filter(function (x) { return x.type === 'debate'; })[0], ln = d.steps.filter(function (x) { return x.type === 'line'; })[0], it = [];
      if (gst) it.push({ k: 'gen', label: gst.mode === 'tmp' ? '규칙 찾기' : '일반화 문장', q: gst.q });
      if (dst) it.push({ k: 'deb', label: '생각 나누기', q: dst.q, opts: dst.opts, evidence: dst.evidence });
      if (d.steps.some(function (x) { return x.type === 'reflect'; })) it.push({ k: 'refl', label: '돌아보기', q: '처음 예측과 지금 생각을 비교해 보세요.' });
      if (ln) it.push({ k: 'line', label: '여행 안내 한 줄', q: ln.prompt });
      if (it.length) out.push({ id: d.id, label: d.period + ' ' + d.icon + ' ' + d.place, items: it });
    });
    out.push({ id: 'big', label: '🎓 큰 생각 잇기', items: [{ k: 'big', label: '큰 생각 잇기', q: T.big.q }] });
    return out;
  }
  function lineText(s, pid, k, it) {
    var th = s.think || {}, v;
    if (k === 'gen') { var g = th.gen && th.gen[pid]; return genText(g) ? esc(genText(g)) + (g.cmp ? '' : ' <small>(비교 전)</small>') : ''; }
    if (k === 'deb') { v = th.deb && th.deb[pid]; return v && v.pick != null ? '<em>' + esc(it.opts[v.pick]) + '</em> ' + (v.ev && v.ev.length && it.evidence ? '<small>[근거: ' + v.ev.map(function (j) { return esc(it.evidence[j] || ''); }).join(' · ') + ']</small> ' : '') + esc(v.why || '') : ''; }
    if (k === 'refl') { v = th.refl && th.refl[pid]; return v && v.sc ? '<em>' + v.sc.map(function (x) { return x == null ? '·' : SCI[x]; }).join('') + '</em> ' + esc(v.tx || '') : v && v.pick != null ? '<em>' + REFL[v.pick] + '</em> ' + esc(v.tx || '') : ''; }
    if (k === 'line') return s.lines && s.lines[pid] ? esc(s.lines[pid]) : '';
    if (k === 'big') return th.big ? esc(th.big) : '';
    return '';
  }
  var LKINDS = [['gen', '일반화·규칙 문장'], ['deb', '생각 나누기'], ['refl', '돌아보기'], ['line', '여행 안내 한 줄'], ['big', '큰 생각 잇기']];
  function linesView() {
    if (!CFG.API_URL) return '<div class="card"><p class="tiny">학생 글을 모으려면 ‘설정 방법’ 탭의 구글 시트 연결이 필요해요.</p></div>';
    var cls = isGO() ? [GCLS] : ['1', '2', '3', '4', '5'], cc = TS.lcls, L = cc && TS.lr[cc];
    var h = '<div class="card"><p class="tiny" style="margin:0 0 8px">① 반을 고르고, ② 차시를 고르면 그 차시의 글이 종류별로 칸에 나와요.</p><nav class="ttabs" style="margin:0">' + cls.map(function (c) { return '<button data-act="lcls" data-c="' + c + '" class="' + (c === cc ? 'on' : '') + '">' + c + '반</button>'; }).join('') + '</nav>';
    if (cc) h += '<p style="margin:10px 0 0"><button class="btn sm" data-act="lreload"' + (TS.lBusy ? ' disabled' : '') + '>' + cc + '반 다시 불러오기</button> <span class="tiny">' + (TS.lBusy === cc ? cc + '반 글을 불러오는 중…' : esc(TS.lErr || (L ? cc + '반 ' + students(L.rows).length + '명 기록 · ' + new Date(L.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) + '에 불러옴' : ''))) + '</span></p>';
    h += (isGO() ? '' : '<p style="margin:10px 0 0"><button class="btn sm" data-act="sheetviews">📋 구글 시트에 보기 좋게 정리하기 (1~4반)</button> <span class="tiny" id="svmsg" aria-live="polite">학생 글, 실험 자료, 진행 현황, 문제 풀이를 시트의 탭별 표로 만들어요.</span></p>') + '</div>';
    if (!L) return h;
    var all = students(L.rows), mine = all.filter(function (s) { return s.cls === cc; }), PS = linePeriods();
    var P = PS.filter(function (p) { return p.id === TS.lp; })[0] || PS[0];
    h += '<nav class="ttabs sub">' + PS.map(function (p) { return '<button data-act="lper" data-p="' + p.id + '" class="' + (p.id === P.id ? 'on' : '') + '">' + p.label + '</button>'; }).join('') + '</nav>';
    var cols = P.items.map(function (it) {
      var k = it.k, li = '', n = 0, cnt = it.opts ? it.opts.map(function () { return 0; }) : null;
      mine.forEach(function (s) { var t = lineText(s, P.id, k, it); if (!t) return; n++; if (cnt) { var v = s.think && s.think.deb && s.think.deb[P.id]; if (v && v.pick != null) cnt[v.pick]++; } li += '<li><b>' + esc(s.num) + ' ' + esc(s.name) + '</b> ' + t + '</li>'; });
      return '<section class="lcol"><h4>' + esc(it.label) + ' <small>' + n + '명</small></h4><p class="tiny lq">🧭 ' + esc(it.q) + '</p>' + (cnt ? '<p class="tiny">' + it.opts.map(function (o, j) { return esc(o) + ' ' + cnt[j] + '명'; }).join(' · ') + '</p>' : '') + '<ul class="plain">' + (li || '<li class="none">아직 없어요.</li>') + '</ul></section>';
    });
    return h + '<div class="lcols" style="--n:' + cols.length + '">' + cols.join('') + '</div>';
  }
  function fresh(rows) { return (rows || []).filter(function (r) { return !(r.key === 'live' && r.t); }); } // 예전에 시트에 남은 접속 신호는 버린다 (지금은 캐시에서만 온다)
  function liveRefresh() { // 4초마다 접속 신호만 빠르게(캐시), 1분마다 전체 자료
    if (!$('#livegrid')) { clearInterval(LIVE_T); return; }
    if (LIVE_R.busy) return; LIVE_R.busy = 1;
    var full = Date.now() - LIVE_R.full > 60000, c = TS.cls;
    var fast = liveFast(), req = full ? (fast ? Promise.all([rowsReq(c), liveReq(c)]).then(function (a) { if (a[0].error) return a[0]; return { rows: liveMerge(fresh(a[0].rows), a[1].rows || []) }; }) : rowsReq(c)) : liveReq(c);
    req.then(function (res) {
      if (res.error) throw new Error(res.error); if (c !== TS.cls) return;
      if (full) { TS.rows = full && fast ? res.rows : fresh(res.rows); LIVE_R.full = Date.now(); }
      else TS.rows = fast ? liveMerge(TS.rows || [], res.rows || []) : (TS.rows || []).filter(function (r) { return r.key !== 'live'; }).concat(res.rows || []);
      if (!$('#livegrid')) return; $('#livegrid').innerHTML = liveHTML(); $('#livemsg').textContent = '마지막 갱신 ' + new Date().toLocaleTimeString('ko-KR') + (fast ? ' · ⚡ Firebase로 바로바로 바뀌어요' : ' · 4초마다 자동으로 바뀌어요');
      var fc = $('#fbcard'), fh = fbCard(); if (fc && fh && fc.outerHTML !== fh) fc.outerHTML = fh;
    }).catch(function () { var m = $('#livemsg'); if (m) m.textContent = '갱신하지 못했어요. 곧 다시 시도해요.'; })
      .then(function () { LIVE_R.busy = 0; });
  }
  var LIVE_R = { busy: 0, full: Date.now() };
  function fbCard() { // 실시간 탭 맨 위: Firebase(빠른 실시간) 상태와 구글 로그인 버튼
    if (!window.LiveFB || !window.LiveFB.on) return '';
    var L = window.LiveFB, h;
    if (!L.ready()) h = '⚠️ Firebase에 연결하지 못했어요' + (L.error() ? ' (' + esc(L.error()) + ')' : '') + '. 예전처럼 구글 스크립트로 4초마다 보여 드려요.';
    else if (!TS.fbBoot) h = 'Firebase 연결 준비 중…';
    else if (L.teacher()) h = '⚡ <b>빠른 실시간 켜짐</b> · ' + esc(L.email()) + ' <button class="btn sm" data-act="fblogout">로그아웃</button>' + (TS.fbErr ? '<br><b class="warn">' + esc(TS.fbErr) + '</b>' : '');
    else h = '⚡ 학생 위치와 실험 그래프 자료는 Firebase로도 모여요. 선생님 구글 계정으로 한 번 로그인하면 바로바로 보여요. <button class="btn sm pri" data-act="fblogin">구글로 로그인</button>' + (TS.fbErr ? '<br><b class="warn">' + esc(TS.fbErr) + '</b>' : '');
    return '<div class="card" id="fbcard"><p class="tiny" style="margin:0">' + h + '</p></div>';
  }
  TEACH.fblogin = function () { TS.fbErr = ''; window.LiveFB.login().then(function () { TS.fbBoot = 1; viewTeacher(); }).catch(function (e) { TS.fbErr = '로그인하지 못했어요. (' + (e && e.code === 'auth/unauthorized-domain' ? 'Firebase 승인된 도메인에 이 사이트 주소를 넣어 주세요' : (e && e.message) || e) + ')'; viewTeacher(); }); };
  TEACH.fbcopy = function (b) { // 시트에 있던 실험 자료를 Firebase에 한 번 복사 (Firebase에 이미 있는 학생 칸은 건드리지 않는다)
    var m = $('#fbcopymsg'), L = window.LiveFB, n = 0; b.disabled = true; m.textContent = '복사하는 중… (시트를 읽느라 조금 걸려요)';
    ['boyle', 'charles', 'vac'].reduce(function (p, k) {
      return p.then(function () { return Promise.all([apiGet({ cls: 'all', key: k }), L.expRows(k, 'all')]); }).then(function (a) {
        if (a[0].error) throw new Error(a[0].error); var have = {}; a[1].rows.forEach(function (r) { have[r.cls + '|' + r.num] = 1; });
        return Promise.all((a[0].rows || []).filter(function (r) { return r.val && !have[r.cls + '|' + r.num] && /^[0-9]{1,2}$/.test(String(r.cls)) && /^[0-9]{1,3}$/.test(String(r.num)); }).map(function (r) { n++; return L.putExp(k, String(r.cls), String(r.num), r.val); }));
      });
    }, Promise.resolve()).then(function () { m.textContent = '끝! 학생 ' + n + '명분 자료를 Firebase에 복사했어요.'; }, function (e) { b.disabled = false; m.textContent = '복사하지 못했어요. (' + e.message + ')'; });
  };
  TEACH.fblogout = function () { window.LiveFB.logout().then(function () { viewTeacher(); }); };
  function liveMerge(rows, fbRows) { // Firebase 신호를 넣되, Firebase로 못 보낸 학생(예전 길로 보낸 신호)은 그대로 둔다
    var got = {}; fbRows.forEach(function (r) { got[r.num] = 1; });
    return rows.filter(function (r) { return r.key !== 'live' || !got[r.num]; }).concat(fbRows);
  }
  function liveHTML() {
    var now = Date.now(), L = students().filter(function (x) { return x.live && x.live.t; }), cnt = { on: 0, idle: 0, off: 0, away: 0 }, place = {};
    var cards = L.map(function (x) {
      var v = x.live, age = now - v.t, st = age > 360000 ? 'off' : (v.v === 0 ? 'away' : age > 120000 ? 'idle' : 'on'), dwell = Math.floor((now - (v.since || v.t)) / 60000), long = st === 'on' && dwell >= 5;
      cnt[st]++; if (st === 'on') { var pl = String(v.w).split(' · ')[0]; place[pl] = (place[pl] || 0) + 1; }
      var lab = { on: long ? '⏳ ' + dwell + '분째 이 화면' : '🟢 진행 중' + (dwell >= 1 ? ' · ' + dwell + '분째' : ''), idle: '🟡 ' + Math.floor(age / 60000) + '분 전부터 조용', away: '🌙 화면이 꺼짐·다른 앱', off: '⚪ 연결 끊김 (' + Math.floor(age / 60000) + '분 전)' }[st];
      return '<div class="lc ' + st + (long ? ' long' : '') + '"><b>' + esc(x.num) + ' ' + esc(x.name) + '</b><span>' + esc(v.w) + '</span><small>' + lab + ' · ' + (v.m || 0) + '마일</small></div>';
    });
    if (!L.length) return '<p class="tiny">아직 접속한 학생이 없어요. 학생이 들어오면 1분 안에 나타나요.</p>';
    var chips = Object.keys(place).map(function (k) { return '<span class="lchip">' + esc(k) + ' ' + place[k] + '명</span>'; }).join('');
    return '<p class="lsum"><b>🟢 ' + cnt.on + '</b> 진행 · 🟡 ' + cnt.idle + ' 조용 · 🌙 ' + cnt.away + ' 꺼짐 · ⚪ ' + cnt.off + ' 끊김</p><div class="lchips">' + chips + '</div><div class="lcards">' + cards.join('') + '</div>';
  }
  TEACH.tlogin = function () { var v = $('#tpin').value.trim(); $('#tmsg').textContent = '확인 중…'; checkPin(v, function () { if (!sessionStorage.getItem('gastrip.tpin')) teacherFresh(); sessionStorage.setItem('gastrip.tpin', v); viewTeacher(); }, function (why) { $('#tmsg').innerHTML = '<b class="warn">' + (why || '비밀번호가 달라요.') + '</b>'; }); };
  TEACH.tlogout = function () { var g = isG(); sessionStorage.removeItem('gastrip.tpin'); sessionStorage.removeItem('gastrip.guest'); sessionStorage.removeItem('gastrip.gpin'); if (S.profile && S.profile.cls === '0') { S.profile = null; wipeProgress(); if (!g) save(); } location.hash = ''; location.reload(); };
  TEACH.ttab = function (b) { TS.tab = b.dataset.t; viewTeacher(); };
  TEACH.tload = function () {
    TS.cls = $('#tcls').value.trim(); if (!TS.cls) return; TS.msg = '불러오는 중…'; viewTeacher();
    rowsReq(TS.cls).then(function (res) { if (res.error) throw new Error(res.error); TS.rows = fresh(res.rows); TS.msg = TS.cls + '반 학생 ' + students(TS.rows).filter(function (x) { return x.num > 0; }).length + '명의 기록을 불러왔어요.'; viewTeacher(); }).catch(function (e) { TS.msg = '불러오지 못했어요. (' + e.message + ')'; viewTeacher(); });
  };
  TEACH.tcopy = function (b) { var t = b.previousElementSibling.textContent; if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { b.textContent = '복사했어요'; }); };
  var EXPS = [{ k: 'boyle', title: '압력과 부피 (주사기)', cols: ['부피(mL)', '압력'], unit: '기압' }, { k: 'vac', title: '감압 용기', cols: ['펌프질 횟수', '기압'], unit: '기압' }, { k: 'charles', title: '온도와 부피', cols: ['온도(℃)', '부피'], unit: 'mL' }];
  function expList(k) { // 한 학생에 한 줄, 번호 순
    var m = {}; byKey([k]).forEach(function (r) { var v = r.val; if (!v || v.sample || !(v.rows || []).length) return; m[r.cls + '|' + r.num] = r; });
    return Object.keys(m).map(function (id) { var r = m[id]; return { cls: r.cls, num: +r.num, val: r.val, nm: /[*○]/.test(String(r.name || '')) ? String(r.name) : (isGO() ? maskName(r.name) : String(r.name || '')) }; }).sort(function (a, b) { return (a.cls - b.cls) || (a.num - b.num); });
  }
  TEACH.tcsv = function () {
    var out = [['반', '번호', '이름', '모둠', '실험', '단위', '값1', '값2', '값1 이름', '값2 이름']];
    EXPS.forEach(function (E) { expList(E.k).forEach(function (r) { (r.val.rows || []).forEach(function (x) { out.push([r.cls, r.num, r.nm, r.val.group || '', E.title, r.val.unit || E.unit, x[0], x[1], E.cols[0], E.cols[1]]); }); }); });
    var q = function (c) { c = String(c == null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; };
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + out.map(function (l) { return l.map(q).join(','); }).join('\n')], { type: 'text/csv' })); a.download = TS.cls + '반_실험자료.csv'; a.click();
  };
  function byKey(keys) { return TS.rows.filter(function (r) { return keys.indexOf(r.key) >= 0; }); }
  function students(rows) { var m = {}; (rows || TS.rows || []).forEach(function (r) { var id = r.cls + '|' + r.num; m[id] = m[id] || { cls: String(r.cls), num: r.num, name: /[*○]/.test(String(r.name || '')) ? String(r.name) : (isGO() ? maskName(r.name) : String(r.name)), t: 0 }; m[id][r.key] = r.val; if (r.t && r.t > m[id].t && r.key !== 'live') m[id].t = r.t; }); return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return (a.cls - b.cls) || (a.num - b.num); }); }
  /* ---------- 실험 그래프 (선생님 화면): 학생이 측정하면 몇 초 안에 늘어난다 ---------- */
  var TG = { exp: 'boyle', rows: null, k: '', at: 0, full: 0, busy: 0, err: '', prev: {} };
  function tgFetch() { // 처음과 1분마다는 시트 전체, 그 사이에는 3초마다 캐시에서 방금 들어온 자료만
    if (!CFG.API_URL || TG.busy) return; var k = TG.exp; TG.busy = 1;
    var full = !TG.rows || TG.k !== k || Date.now() - TG.full > 60000;
    if (window.LiveFB && window.LiveFB.ready() && window.LiveFB.teacher()) { // Firebase에 구글 로그인돼 있으면: 1분마다 시트 전체 + 그 사이엔 Firebase(바로 반영)
      var sheetAll = full ? apiGet({ cls: 'all', key: k }) : Promise.resolve(null);
      var req = Promise.all([sheetAll, window.LiveFB.expRows(k, 'all').catch(function () { return { rows: [] }; })]).then(function (a) { if (a[0] && a[0].error) return a[0]; return { rows: (a[0] ? a[0].rows || [] : []).concat(a[1].rows), fb: 1 }; });
    } else req = full ? apiGet({ cls: 'all', key: k }) : tpost({ action: 'expc', key: k });
    req.then(function (res) {
      if (res.error) throw new Error(res.error); if (k !== TG.exp) return;
      if (full && !res.fb) { TG.rows = res.rows || []; TG.full = Date.now(); }
      else { if (full) TG.full = Date.now(); var by = {}; (TG.rows || []).forEach(function (r) { by[r.cls + '|' + r.num] = r; }); (res.rows || []).forEach(function (r) { by[r.cls + '|' + r.num] = r; }); TG.rows = Object.keys(by).map(function (id) { return by[id]; }); }
      TG.k = k; TG.at = Date.now(); TG.err = '';
    }).catch(function (e) { TG.err = '갱신하지 못했어요. 곧 다시 시도해요. (' + e.message + ')'; })
      .then(function () { TG.busy = 0; var b = $('#tgbox'); if (b && TS.tab === 'graph') b.innerHTML = tgHTML(); govPaint(); });
  }
  function tgRows(kind, v) { // 주사기는 모두 '기압'으로 맞춰 [부피, 압력], 감압 용기는 [펌프질 횟수, 기압]
    return (v.rows || []).map(function (r) { var a = +r[0], b = +r[1]; if (kind === 'boyle' && v.unit && v.unit !== '기압' && UF[v.unit]) b = Math.round(b / UF[v.unit] * 100) / 100; return [a, b]; }).filter(function (r) { return isFinite(r[0]) && isFinite(r[1]) && r[1] > 0; });
  }
  function tgAvg(list) { var by = {}; list.forEach(function (r) { (by[r[0]] = by[r[0]] || []).push(r[1]); }); return Object.keys(by).map(function (x) { var a = by[x]; return [+x, Math.round(a.reduce(function (t, y) { return t + y; }, 0) / a.length * 1000) / 1000]; }).sort(function (p, q) { return p[0] - q[0]; }); }
  // 주사기: 압력×부피가 반 전체 중앙값에서 크게 벗어난 점(단위·자릿수를 잘못 쓴 값 등)은 축을 정할 때 빼고 그리지 않는다
  function tgMed(list) { var pv = list.map(function (r) { return r[0] * r[1]; }).sort(function (p, q) { return p - q; }); return pv.length >= 4 ? pv[Math.floor(pv.length / 2)] : 0; }
  function tgOk(r, med) { if (!med) return true; var k = r[0] * r[1] / med; return k >= 0.5 && k <= 2; }
  function tgSVG(kind, ser, a, id) {
    if (kind === 'vac') return vacGraph([], ser);
    graphSVG.extra = {}; return graphSVG(a, [], 1, 0, 0, 'boyle', KIND.boyle, ['mL', '기압'], true, ser).replace('id="gsvg"', 'id="' + id + '"');
  }
  function tgHTML() {
    var kind = TG.exp, c = String(TS.cls || '');
    if (TG.err && !TG.rows) return '<p class="tiny warn">' + esc(TG.err) + '</p>';
    if (!TG.rows || TG.k !== kind) return '<p class="tiny">불러오는 중…</p>';
    var recs = TG.rows.filter(function (r) { var v = r.val; return v && v.rows && v.rows.length && !v.sample && !v.avg; }).map(function (r) { return { cls: String(r.cls), num: +r.num, g: gkey(r.val.group), rows: tgRows(kind, r.val) }; }).filter(function (r) { return r.rows.length; });
    var mine = recs.filter(function (r) { return r.cls === c; }), groups = {};
    mine.forEach(function (r) { (groups[r.g] = groups[r.g] || []).push(r); });
    var gids = Object.keys(groups).sort(function (p, q) { return (p === '') - (q === '') || (parseFloat(p) - parseFloat(q)) || (p < q ? -1 : 1); });
    var head = '<p class="tgstat"><b>1학년 ' + esc(c) + '반</b> · ' + gids.filter(function (g) { return g; }).length + '개 모둠 · ' + mine.length + '명 측정 · 점 ' + mine.reduce(function (t, r) { return t + r.rows.length; }, 0) + '개<span class="tiny"> · 마지막 갱신 ' + new Date(TG.at).toLocaleTimeString('ko-KR') + (liveFast() ? ' · ⚡ Firebase로 바로바로' : ' · 3초마다 자동') + (TG.err ? ' · <b class="warn">방금 갱신 실패</b>' : '') + '</span></p>';
    if (!c) return '<p class="tiny">위에 반 번호를 쓰세요.</p>';
    if (!mine.length) return head + '<div class="card"><p class="tiny">아직 이 반에서 올라온 ' + (kind === 'vac' ? '감압 용기' : '주사기') + ' 자료가 없어요. 학생이 ' + (kind === 'vac' ? '기압을 기록하면' : '센서로 부피 버튼을 누르면') + ' 몇 초 안에 나타나요.</p></div>';
    // 축은 반 전체 점으로 한 번 정해서 모든 모둠 그래프를 같은 눈금으로 비교한다
    var allc = [].concat.apply([], mine.map(function (r) { return r.rows; })), med = kind === 'boyle' ? tgMed(allc) : 0, okc = allc.filter(function (r) { return tgOk(r, med); }), ax = kind === 'boyle' ? axes(okc.concat([[20, 1]]), 1, 0, 'boyle') : null;
    var h = head + '<h3 class="tgh">👥 모둠별 그래프 <small>모둠원마다 다른 색' + (kind === 'vac' ? ' · 파란 선은 모둠 평균' : '') + '</small></h3><div class="tggrid">';
    gids.forEach(function (g, gi) {
      var mem = groups[g].sort(function (p, q) { return p.num - q.num; }), ser = mem.map(function (m, j) { return { rows: m.rows, color: GCOL[j % GCOL.length], label: m.num + '번' }; });
      var npt = mem.reduce(function (t, m) { return t + m.rows.length; }, 0), key = c + '|' + g, grew = TG.prev[key] != null && npt > TG.prev[key]; TG.prev[key] = npt;
      var svg = kind === 'vac' ? vacGraph(tgAvg([].concat.apply([], mem.map(function (m) { return m.rows; }))), ser) : tgSVG(kind, ser, ax, 'tg-' + gi);
      h += '<div class="tgcard' + (grew ? ' tgnew' : '') + '"><h4><span>' + (g ? esc(g) + '모둠' : '모둠 번호 안 씀') + '</span><small>' + mem.length + '명 · 점 ' + npt + '개</small></h4>' + svg + '<div class="clegend">' + ser.map(function (q, j) { return '<span><i style="background:' + q.color + '"></i>' + q.label + ' (' + mem[j].rows.length + ')</span>'; }).join('') + (kind === 'vac' ? '<span><i style="background:#2F4BD8"></i>평균</span>' : '') + '</div></div>';
    });
    h += '</div>';
    // 우리 반 · 1학년 전체
    var clsSer = gids.map(function (g, j) { var list = [].concat.apply([], groups[g].map(function (m) { return m.rows; })); return { rows: kind === 'vac' ? tgAvg(list) : list, color: GCOL[j % GCOL.length], label: (g ? g + '모둠' : '번호 없음') + ' · ' + groups[g].length + '명' }; });
    var medG = kind === 'boyle' ? tgMed([].concat.apply([], recs.filter(function (r) { return /^([1-9]|1[0-5])$/.test(r.cls); }).map(function (r) { return r.rows; }))) : 0;
    var gg = {}; recs.forEach(function (r) { if (!/^([1-9]|1[0-5])$/.test(r.cls) || (PRACTICE.indexOf(r.cls) >= 0 && r.cls !== c)) return; // 시험용 반(0, 99 등)은 학년 그래프에서 뺀다
      var id = r.cls + '|' + (r.g || ('#' + r.num)); (gg[id] = gg[id] || { cls: r.cls, list: [] }).list = gg[id].list.concat(kind === 'boyle' ? r.rows.filter(function (x) { return tgOk(x, medG); }) : r.rows); });
    var classes = []; Object.keys(gg).forEach(function (id) { if (classes.indexOf(gg[id].cls) < 0) classes.push(gg[id].cls); }); classes.sort(function (p, q) { return p - q; });
    var grSer = Object.keys(gg).filter(function (id) { return gg[id].list.length; }).map(function (id) { return { rows: tgAvg(gg[id].list), color: GCOL[classes.indexOf(gg[id].cls) % GCOL.length], label: gg[id].cls + '반' }; });
    var axG = kind === 'boyle' ? axes([].concat.apply([[20, 1]], grSer.map(function (q) { return q.rows; })), 1, 0, 'boyle') : null;
    h += '<div class="tgpair"><div class="tgcard big"><h4><span>🏫 우리 반 그래프</span><small>' + (kind === 'vac' ? '모둠 평균 선' : '모든 학생의 점') + ' · 모둠마다 다른 색</small></h4>' + tgSVG(kind, clsSer, ax, 'tg-cls') + '<div class="clegend">' + clsSer.map(function (q) { return '<span><i style="background:' + q.color + '"></i>' + esc(q.label) + '</span>'; }).join('') + '</div></div>' +
      '<div class="tgcard big"><h4><span>🎓 1학년 전체 그래프</span><small>모둠 평균 · 반마다 다른 색</small></h4>' + tgSVG(kind, grSer, axG, 'tg-grade') + '<div class="clegend">' + classes.map(function (k2, j) { return '<span><i style="background:' + GCOL[j % GCOL.length] + '"></i>' + esc(k2) + '반 (' + grSer.filter(function (q) { return q.label === k2 + '반'; }).length + '모둠)</span>'; }).join('') + '</div></div></div>';
    return h;
  }
  TEACH.tgexp = function (b) { TG.exp = b.dataset.k; TG.rows = null; TG.prev = {}; viewTeacher(); };
  TEACH.tgnow = function () { tgFetch(); };
  var TVIEW = {
    xprac: function () { return window.XPRAC ? window.XPRAC.teacherHTML(TS.rows || []) : '<div class="card"><p class="tiny">연습실 파일(exam.js)을 불러오지 못했어요. 새로고침해 주세요.</p></div>'; },
    graph: function () {
      if (!CFG.API_URL) return '<div class="card"><p class="tiny">구글 시트가 연결되어 있어야 학생 자료를 모을 수 있어요.</p></div>';
      if (!TS.cls) TS.cls = isGO() ? GCLS : '1';
      return (isGO() ? '' : fbCard()) + '<div class="card tgbar"><div class="seg tgseg"><button class="' + (TG.exp === 'boyle' ? 'on' : '') + '" data-act="tgexp" data-k="boyle">💉 주사기 실험</button><button class="' + (TG.exp === 'vac' ? 'on' : '') + '" data-act="tgexp" data-k="vac">🎈 감압 용기 실험</button></div><label class="tgcls">반 <input id="tgcls" inputmode="numeric" maxlength="2" value="' + esc(TS.cls) + '"' + (isGO() ? ' readonly' : '') + '></label><button class="btn sm" data-act="tgnow">지금 갱신</button></div><div id="tgbox">' + tgHTML() + '</div>';
    },
    live: function () { return fbCard() + '<div class="card"><p class="tiny" id="livemsg">' + (CFG.LIVE_MONITOR ? '' : '(현재 꺼져 있어요: config.js의 LIVE_MONITOR를 true로 바꿔야 켜져요.) ') + '반을 쓰고 ‘불러오기’를 누르면 4초마다 자동으로 갱신돼요. 학생 화면 그림이 아니라 ‘지금 어느 여행지·단계에 있는지’를 보여 줘요.</p><div id="livegrid">' + liveHTML() + '</div></div>'; },
    guide: function () {
      var h = '<div class="card"><h3>9차시 흐름</h3><table class="tbl"><thead><tr><th>차시</th><th>여행지</th><th>성취기준</th><th>받는 도장</th></tr></thead><tbody>';
      T.dests.forEach(function (d) { var st = d.steps.filter(function (s) { return s.stamp; }).map(function (s) { return T.kinds[s.stamp].name; }).join(', '); h += '<tr><td>' + d.period + '</td><td>' + d.icon + ' ' + d.place + '<br><small>' + d.title + '</small></td><td>' + (d.std ? T.stds[d.std].code : '전체') + '</td><td>' + (st || '–') + '</td></tr>'; });
      h += '</tbody></table></div><div class="card"><h3>도장과 성취수준</h3><table class="tbl"><thead><tr><th>도장</th><th>학생이 한 일</th><th>참고할 성취수준</th></tr></thead><tbody><tr><td>실험</td><td>직접 실험·관찰하여 변화를 확인함 (실험 활동을 마치면)</td><td>E·D</td></tr><tr><td>규칙</td><td>실험 결과(표·그래프)에서 관계를 찾아 문장으로 나타냄 (규칙 찾기·일반화하기를 마치면)</td><td>C·B</td></tr><tr><td>입자</td><td>입자 모형으로 변화의 까닭을 설명함 (입자로 설명하기를 마치면)</td><td>A (06-01은 C·A)</td></tr></tbody></table><p class="tiny">도장은 학생의 활동 완료를 뜻해요. 성취수준 판단은 ‘안내 한 줄’의 서술과 수업 관찰을 함께 보고 선생님이 확정해 주세요. 출발 질문(예측)에는 도장이 없어요. 한 성취기준에 같은 도장을 주는 활동이 여럿이면(3차시 주사기·감압 용기 등) 먼저 마친 활동에서 한 번만 찍혀요. ‘실험’ 도장은 예시 자료로 연습해도 찍히며, 그 경우 ‘실험 자료’ 탭에는 나타나지 않습니다.</p></div>';
      h += '<div class="card"><h3>개념기반 탐구 설계</h3><p><b>단원의 큰 질문</b> ' + esc(T.big.q) + '<br><b>핵심 아이디어</b> ' + esc(T.big.idea) + '<br><b>개념 렌즈</b> ' + esc(T.big.lens) + '</p><table class="tbl"><thead><tr><th>차시</th><th>개념적 질문</th><th>학생이 쓰는 문장</th><th>논쟁적 질문</th></tr></thead><tbody>';
      T.dests.forEach(function (d) { if (!d.cq) return; var g = d.steps.filter(function (x) { return x.type === 'gen'; })[0], db = d.steps.filter(function (x) { return x.type === 'debate'; })[0]; h += '<tr><td>' + d.period + '</td><td>' + esc(d.cq) + '</td><td>' + (g ? (g.mode === 'tmp' ? '규칙 찾기 (임시 일반화)' : g.from ? '일반화 다듬기' : '일반화하기') + '<br><small>예시: ' + esc(g.models ? g.models.map(function (m) { return m[1]; }).join(' / ') : g.model) + '</small>' : '') + '</td><td>' + (db ? esc(db.q.replace(/<[^>]+>/g, '')) : '') + '</td></tr>'; });
      h += '</tbody></table><p class="tiny">모든 차시는 탐구 질문으로 시작해 ‘돌아보기’(처음 예측과 지금 생각 비교)로 끝나요. 9차시 자격시험 앞에서 세 일반화를 이어 큰 질문에 답해요. 학생 글은 ‘학생 글’ 탭에서 볼 수 있어요.</p></div>';
      return h;
    },
    class: function () {
      var L = students(), DS = T.dests.filter(function (d) { return d.std; }), now = Date.now();
      if (!L.length) return '<div class="card"><p class="tiny">아직 기록이 없어요.</p></div>';
      function prog(s, d) { var dn = (s.progress && s.progress.done && s.progress.done[d.id]) || {}, n = 0, left = []; d.steps.forEach(function (st, i) { if (dn[i]) n++; else left.push(st.title); }); return { n: n, tot: d.steps.length, left: left }; }
      function ago(t) { if (!t) return ''; var m = Math.floor((now - t) / 60000); if (m < 1) return '방금'; if (m < 60) return m + '분 전'; if (m < 1440) return Math.floor(m / 60) + '시간 전'; var dt = new Date(t); return (dt.getMonth() + 1) + '/' + dt.getDate(); }
      // 차시별 요약: 다 마침 / 하는 중 / 시작 전
      var h = '<div class="card"><h3>차시별 진행</h3><div class="psum">';
      DS.forEach(function (d) {
        var c = [0, 0, 0]; L.forEach(function (s) { var p = prog(s, d); c[p.n >= p.tot ? 0 : p.n ? 1 : 2]++; });
        var w = function (x) { return (x / L.length * 100).toFixed(1) + '%'; };
        h += '<div class="prow2"><span class="plab">' + d.period + ' ' + d.icon + ' ' + d.place + '</span><span class="pbar"><i class="a" style="width:' + w(c[0]) + '"></i><i class="b" style="width:' + w(c[1]) + '"></i></span><span class="pnum"><b>' + c[0] + '</b> 마침 · ' + c[1] + ' 하는 중 · ' + c[2] + ' 시작 전</span></div>';
      });
      var st = [0, 0, 0]; L.forEach(function (s) { var sp = (s.progress || {}).stamps || {}; ['see', 'meas', 'part'].forEach(function (k, j) { ['01', '02', '03'].forEach(function (x) { if (sp[x] && sp[x][k]) st[j]++; }); }); });
      h += '</div><p class="tiny" style="margin:8px 0 0">도장 합계: 실험 ' + st[0] + ' · 규칙 ' + st[1] + ' · 입자 ' + st[2] + ' · 센서 연결 성공 ' + L.filter(function (s) { return s.prep && s.prep.ok; }).length + '명 / ' + L.length + '명</p></div>';
      h += '<div class="card scroll"><p class="tiny" style="margin:0 0 6px">차시 칸의 숫자는 지금 하고 있는 페이지 / 전체 페이지예요. 아직 시작 전이면 ‘시작 전’, 다 마쳤으면 ✓로 나와요. 칸에 손가락(마우스)을 올리면 아직 안 한 장이 보여요.</p><table class="tbl ctbl"><thead><tr><th>번호</th><th>이름</th>' + DS.map(function (d) { return '<th>' + d.period.replace('차시', '') + '<br><small>' + d.icon + '</small></th>'; }).join('') + ['01', '02', '03'].map(function (x) { return '<th>' + T.stds[x].short + '<br><small>실험·규칙·입자</small></th>'; }).join('') + '<th>센서</th><th>마일<br><small>등급</small></th><th>부스</th><th>시험</th><th>마지막<br>기록</th></tr></thead><tbody>';
      L.forEach(function (s) {
        var p = s.progress || {}, sp = p.stamps || {};
        h += '<tr><td>' + esc(s.num) + '</td><td>' + esc(s.name) + '</td>' + DS.map(function (d) { var q = prog(s, d), pc = q.n / q.tot * 100, cls = q.n >= q.tot ? 'full' : q.n ? 'part' : 'none'; return '<td class="pc ' + cls + '" title="' + esc(q.left.length ? '남은 장: ' + q.left.join(', ') : '다 마쳤어요') + '"><span class="pcb"><i style="width:' + pc.toFixed(0) + '%"></i></span><small>' + (q.n >= q.tot ? '✓' : q.n ? (q.n + 1) + '/' + q.tot : '시작 전') + '</small></td>'; }).join('') +
          ['01', '02', '03'].map(function (x) { return '<td class="dots">' + ['see', 'meas', 'part'].map(function (k) { return '<i class="' + (sp[x] && sp[x][k] ? 'on' : '') + '" style="--c:' + T.kinds[k].color + '" title="' + T.kinds[k].name + '"></i>'; }).join('') + '</td>'; }).join('') +
          '<td>' + (s.prep && s.prep.ok ? '✓' : s.prep ? '설정만' : '') + '</td><td>' + (p.miles || 0) + '<br><small>' + esc(p.rank || '') + '</small></td><td>' + ((p.booths || []).length || '') + '</td><td>' + (p.exam ? p.exam.best + '/' + p.exam.total : '') + '</td><td class="ago">' + ago(s.t) + '</td></tr>';
      });
      return h + '</tbody></table></div>';
    },
    data: function () { // 학생 한 명씩 번호 순으로 (모둠 평균 아님)
      var h = '<div class="card scroll">' + (isGO() ? '' : '<button class="btn sm" data-act="tcsv">CSV로 내려받기</button>');
      EXPS.forEach(function (E) {
        var list = expList(E.k);
        h += '<h3>' + E.title + ' <small class="tiny">' + list.length + '명</small></h3>';
        if (!list.length) { h += '<p class="tiny">아직 올라온 자료가 없어요.</p>'; return; }
        h += '<table class="tbl"><thead><tr><th>번호</th><th>이름</th><th>모둠</th><th>단위</th><th>자료 (' + E.cols.join(', ') + ')</th></tr></thead><tbody>' + list.map(function (r) {
          var v = r.val; return '<tr><td>' + r.num + '</td><td>' + esc(r.nm) + '</td><td>' + esc(v.group || '') + '</td><td>' + esc(v.unit || E.unit) + '</td><td>' + (v.rows || []).map(function (x) { return '(' + x[0] + ', ' + x[1] + ')'; }).join(' ') + '</td></tr>';
        }).join('') + '</tbody></table>';
      });
      return h + '<p class="tiny">학생마다 한 줄씩, 번호 순으로 보여 줘요. 예시 자료로 연습한 학생의 값은 빠져 있어요.</p></div>';
    },
    lines: function () { return linesView(); },
    snorkl: function () {
      var h = '<div class="card"><p>스노클에 과제를 만들 때 아래 내용을 붙여 넣어 쓰세요. 과제 주소를 config.js의 SNORKL에 넣으면 학생 화면에 버튼이 생겨요.</p></div>';
      T.snorkl.forEach(function (s) {
        var txt = '[과제] ' + s.task + '\n\n[잘한 설명에 들어 있어야 할 것]\n' + s.must.map(function (m) { return '- ' + m; }).join('\n') + '\n\n[자주 나오는 잘못된 설명]\n' + s.miss.map(function (m) { return '- ' + m; }).join('\n') + '\n\n[피드백 방향] 정답을 알려 주지 말고, 빠진 요소를 스스로 찾도록 질문으로 안내한다. 입자의 수와 크기는 변하지 않는다는 점을 확인한다.';
        h += '<div class="card"><h3>' + DEST[s.dest].icon + ' ' + DEST[s.dest].period + ' · ' + s.title + '</h3><pre class="pre">' + esc(txt) + '</pre><button class="btn sm" data-act="tcopy">복사</button></div>';
      }); return h;
    },
    setup: function () {
      return fbCard() + (liveFB() && window.LiveFB.teacher() ? '<div class="card"><h3>예전 실험 자료를 Firebase로 옮기기</h3><p class="tiny">Firebase를 켜기 전에 시트에 쌓인 주사기·감압 용기·온도 실험 자료를 Firebase에도 한 번 복사해요. 그래야 1학년 전체 그래프에 예전 반 자료도 함께 나와요. 시트 자료는 그대로 남아요. 처음 한 번만 누르면 돼요.</p><button class="btn pri" data-act="fbcopy">시트 → Firebase 복사</button> <span class="tiny" id="fbcopymsg" aria-live="polite"></span></div>' : '') + '<div class="card"><h3>지금 상태</h3><ul class="plain"><li>반 자료 모으기(구글 시트): <b>' + (CFG.API_URL ? '연결됨' : '연결 안 됨') + '</b></li><li>빠른 실시간(Firebase): <b>' + (CFG.FIREBASE && CFG.FIREBASE.apiKey ? '설정됨' : '설정 안 됨 (구글 스크립트로 4초마다)') + '</b></li><li>부스 웹앱 주소: ' + esc(CFG.BOOTH_URL || '') + '</li></ul></div>' +
        '<div class="card"><h3>구글 시트 연결하기</h3><ol class="plain num"><li>새 구글 스프레드시트를 만들고 <b>확장 프로그램 → Apps Script</b>를 엽니다.</li><li>저장소의 <b>Code.gs</b> 내용을 붙여 넣고, 맨 위 TEACHER_PIN을 원하는 숫자로 바꿉니다.</li><li><b>배포 → 새 배포 → 웹 앱</b>을 고르고, 실행 계정은 ‘나’, 액세스 권한은 ‘모든 사용자’로 배포합니다.</li><li>나온 웹 앱 주소를 <b>config.js</b>의 API_URL에 넣고, TEACHER_PIN도 같은 숫자로 맞춥니다.</li></ol><p class="tiny">연결하면 학생의 도장, 실험 자료, 안내 한 줄이 시트에 모이고, ‘반 현황’과 ‘우리 반 그래프’를 쓸 수 있어요. 학생의 반, 번호, 이름이 선생님의 구글 시트에 저장됩니다.</p></div>' +
        '<div class="card"><h3>⚡ 실시간 현황판 빠르게 (Firebase, 선택)</h3><p class="tiny">구글 시트는 기록 보관실, Firebase는 교실 앞 자석 출석판이에요. ‘지금 어느 단계에 있는지’만 Firebase로 보내고, 기록은 지금처럼 시트에 남아요.</p><ol class="plain num"><li>Firebase 콘솔에서 프로젝트를 만들고 <b>Realtime Database</b>(싱가포르, 잠금 모드)를 만듭니다.</li><li>규칙 탭에 저장소의 <b>firebase-rules.json</b>을 붙여 넣고, 선생님 구글 이메일로 바꿔 게시합니다.</li><li><b>Authentication</b>에서 익명과 Google 로그인을 켜고, 승인된 도메인에 이 사이트 주소를 넣습니다.</li><li>프로젝트 설정 → 웹 앱 등록 → 나온 firebaseConfig를 <b>config.js</b>의 FIREBASE에 붙여 넣습니다.</li><li>‘실시간’ 탭에서 <b>구글로 로그인</b>을 한 번 누릅니다.</li></ol><p class="tiny">자세한 순서는 저장소의 FIREBASE.md에 있어요.</p></div>';
    }
  };


  /* ---------- 실물화상기: 선생님 화면 어디서나 왼쪽 아래 버튼으로 카메라 화면을 크게 띄운다 ---------- */
  var CAM = { on: false, stream: null, rot: 0, flip: false, zoom: 1, tx: 0, ty: 0, frozen: false };
  function camEl() {
    var ov = document.getElementById('camov'); if (ov) return ov;
    var btn = document.createElement('button'); btn.id = 'cambtn'; btn.className = 'cambtn'; btn.type = 'button'; btn.textContent = '📷 실물화상기'; btn.hidden = true;
    btn.addEventListener('click', function () { camOpen(); }); document.body.appendChild(btn);
    ov = document.createElement('div'); ov.id = 'camov'; ov.className = 'camov'; ov.hidden = true; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '실물화상기 화면');
    ov.innerHTML = '<div class="camstage"><video id="camvid" autoplay playsinline muted></video><p class="cammsg" id="cammsg"></p></div>' +
      '<div class="cambar"><select id="camsel" aria-label="카메라 고르기"></select>' +
      '<button type="button" data-cam="freeze">⏸ 멈추기</button><button type="button" data-cam="zin">＋ 확대</button><button type="button" data-cam="zout">－ 축소</button><button type="button" data-cam="reset">↺ 원래대로</button>' +
      '<button type="button" data-cam="rot">↻ 돌리기</button><button type="button" data-cam="flip">⇋ 좌우 뒤집기</button><button type="button" data-cam="full">⛶ 전체 화면</button><button type="button" class="camclose" data-cam="close">✕ 닫기</button></div>';
    document.body.appendChild(ov); camPanInit(ov);
    ov.addEventListener('click', function (e) { var b = e.target.closest('[data-cam]'); if (!b) return; var a = b.dataset.cam, v = document.getElementById('camvid');
      if (a === 'close') camClose();
      else if (a === 'freeze') { CAM.frozen = !CAM.frozen; if (CAM.frozen) v.pause(); else v.play(); b.textContent = CAM.frozen ? '▶ 다시 보기' : '⏸ 멈추기'; }
      else if (a === 'zin') camZoom(CAM.zoom + 0.5); else if (a === 'zout') camZoom(CAM.zoom - 0.5); else if (a === 'reset') { CAM.zoom = 1; CAM.tx = CAM.ty = 0; CAM.rot = 0; CAM.flip = false; camXf(); }
      else if (a === 'rot') { CAM.rot = (CAM.rot + 90) % 360; camXf(); } else if (a === 'flip') { CAM.flip = !CAM.flip; camXf(); }
      else if (a === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else if (ov.requestFullscreen) ov.requestFullscreen(); } });
    var csel = ov.querySelector('#camsel'); if (csel) csel.addEventListener('change', function (e) { try { localStorage.setItem('gastrip.cam', e.target.value); } catch (x) {} camStart(e.target.value); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && CAM.on && !document.fullscreenElement) camClose(); });
    return ov;
  }
  function camBox() { var st = document.querySelector('#camov .camstage'); return st ? st.getBoundingClientRect() : { left: 0, top: 0, width: 1, height: 1 }; }
  function camClamp() { var b = camBox(), mx = (CAM.zoom - 1) * b.width / 2, my = (CAM.zoom - 1) * b.height / 2; CAM.tx = Math.max(-mx, Math.min(mx, CAM.tx)); CAM.ty = Math.max(-my, Math.min(my, CAM.ty)); }
  function camXf() { camClamp(); var v = document.getElementById('camvid'); if (v) v.style.transform = 'translate(' + CAM.tx + 'px,' + CAM.ty + 'px) rotate(' + CAM.rot + 'deg) scale(' + (CAM.flip ? -CAM.zoom : CAM.zoom) + ',' + CAM.zoom + ')'; var st = document.querySelector('#camov .camstage'); if (st) st.classList.toggle('zoomed', CAM.zoom > 1); }
  function camZoom(z, px, py) { // (px, py): 화면에서 확대 중심. 없으면 지금 보이는 가운데를 기준으로
    var b = camBox(), z0 = CAM.zoom; z = Math.max(1, Math.min(6, z)); if (z === z0) return;
    var cx = px == null ? 0 : px - (b.left + b.width / 2), cy = py == null ? 0 : py - (b.top + b.height / 2);
    CAM.tx = cx - (cx - CAM.tx) * z / z0; CAM.ty = cy - (cy - CAM.ty) * z / z0; CAM.zoom = z; if (z === 1) CAM.tx = CAM.ty = 0; camXf();
  }
  function camPanInit(ov) { // 확대한 뒤 끌어서 보고 싶은 곳으로 옮긴다 · 휠로 그 자리 확대 · 두 번 누르면 그 자리 2배/원래대로
    var st = ov.querySelector('.camstage'); if (!st || !st.addEventListener) return; var drag = null;
    st.addEventListener('pointerdown', function (e) { if (CAM.zoom <= 1) return; drag = { x: e.clientX, y: e.clientY, tx: CAM.tx, ty: CAM.ty }; st.classList.add('drag'); try { st.setPointerCapture(e.pointerId); } catch (x) {} });
    st.addEventListener('pointermove', function (e) { if (!drag) return; CAM.tx = drag.tx + e.clientX - drag.x; CAM.ty = drag.ty + e.clientY - drag.y; camXf(); });
    var end = function () { drag = null; st.classList.remove('drag'); }; st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
    st.addEventListener('wheel', function (e) { e.preventDefault(); camZoom(CAM.zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY); }, { passive: false });
    st.addEventListener('dblclick', function (e) { if (CAM.zoom > 1) { CAM.zoom = 1; CAM.tx = CAM.ty = 0; camXf(); } else camZoom(2.5, e.clientX, e.clientY); });
  }
  function camSay(t) { var m = document.getElementById('cammsg'); if (m) { m.textContent = t || ''; m.hidden = !t; } }
  function camStop() { if (CAM.stream) CAM.stream.getTracks().forEach(function (t) { t.stop(); }); CAM.stream = null; }
  function camStart(id) {
    camStop(); camSay('카메라를 켜는 중…');
    var want = { video: id ? { deviceId: { exact: id }, width: { ideal: 1920 }, height: { ideal: 1080 } } : { width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false };
    return navigator.mediaDevices.getUserMedia(want).then(function (st) {
      CAM.stream = st; var v = document.getElementById('camvid'); v.srcObject = st; CAM.frozen = false; camSay('');
      var fb = document.querySelector('[data-cam="freeze"]'); if (fb) fb.textContent = '⏸ 멈추기';
      return navigator.mediaDevices.enumerateDevices().then(function (ds) {
        var cams = ds.filter(function (d) { return d.kind === 'videoinput'; }), cur = st.getVideoTracks()[0].getSettings().deviceId, sel = document.getElementById('camsel');
        sel.innerHTML = cams.map(function (d, j) { return '<option value="' + esc(d.deviceId) + '"' + (d.deviceId === cur ? ' selected' : '') + '>' + esc(d.label || ('카메라 ' + (j + 1))) + '</option>'; }).join('');
        // 처음이고 카메라가 여럿이면 내장 카메라가 아닌 것(실물화상기)을 고른다
        var saved = null; try { saved = localStorage.getItem('gastrip.cam'); } catch (x) {}
        if (!id && !saved && cams.length > 1) { var ext = cams.filter(function (d) { return !/integrated|built-in|내장|facetime|front|user/i.test(d.label); }).pop(); if (ext && ext.deviceId !== cur) return camStart(ext.deviceId); }
      });
    }).catch(function (e) {
      if (id) { try { localStorage.removeItem('gastrip.cam'); } catch (x) {} return camStart(null); }
      camSay(e && e.name === 'NotAllowedError' ? '카메라 사용이 막혀 있어요. 주소창 왼쪽 자물쇠를 눌러 카메라를 ‘허용’으로 바꾼 뒤 다시 열어 주세요.' : e && e.name === 'NotReadableError' ? '다른 프로그램(실물화상기 앱, 줌 등)이 카메라를 쓰고 있어요. 그 프로그램을 닫고 다시 열어 주세요.' : e && e.name === 'NotFoundError' ? '카메라를 찾지 못했어요. 실물화상기 USB 연결을 확인해 주세요.' : '카메라를 켜지 못했어요. (' + (e && e.message || e) + ')');
    });
  }
  function camOpen() {
    var ov = camEl(); ov.hidden = false; CAM.on = true; document.body.classList.add('camopen');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { camSay('이 브라우저에서는 카메라를 쓸 수 없어요. 크롬에서 열어 주세요.'); return; }
    var saved = null; try { saved = localStorage.getItem('gastrip.cam'); } catch (x) {}
    camStart(saved);
  }
  function camClose() { var ov = document.getElementById('camov'); if (ov) ov.hidden = true; CAM.on = false; camStop(); document.body.classList.remove('camopen'); if (document.fullscreenElement) document.exitFullscreen(); }
  function camBtnSync() { camEl(); var b = document.getElementById('cambtn'); if (b) b.hidden = !(isT() && !isG()); if (!isT() && CAM.on) camClose(); qrSync(); }
  /* ---------- 앱 접속 QR: 선생님 화면 어느 페이지에서나 오른쪽 위에 띄워 둔다 (누르면 크게, – 로 접기) ---------- */
  function qrSync() {
    var f = document.getElementById('qrfab');
    if (!f) {
      f = document.createElement('div'); f.id = 'qrfab'; f.className = 'qrfab';
      f.innerHTML = '<button type="button" class="qrimg" aria-label="앱 접속 QR 크게 보기"><img src="media/qr-app.svg" alt="통통 입자 여행 접속 QR"><span>앱 접속</span></button><button type="button" class="qrmin" aria-label="QR 접기">–</button>';
      document.body.appendChild(f);
      var ov = document.createElement('div'); ov.id = 'qrov'; ov.className = 'qrov'; ov.hidden = true; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '앱 접속 QR');
      ov.innerHTML = '<div class="qrbig"><img src="media/qr-app.svg" alt="통통 입자 여행 접속 QR"><p>통통 입자 여행</p><p class="qru">syjh0412.github.io/gas-trip</p><p class="tiny">아무 곳이나 누르면 닫혀요</p></div>';
      document.body.appendChild(ov);
      ov.addEventListener('click', function () { ov.hidden = true; });
      f.querySelector('.qrimg').addEventListener('click', function () { if (f.classList.contains('min')) { f.classList.remove('min'); try { sessionStorage.removeItem('gastrip.qrmin'); } catch (e) { } return; } ov.hidden = false; });
      f.querySelector('.qrmin').addEventListener('click', function () { f.classList.add('min'); try { sessionStorage.setItem('gastrip.qrmin', '1'); } catch (e) { } });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') ov.hidden = true; });
      if (sessionStorage.getItem('gastrip.qrmin')) f.classList.add('min');
    }
    f.hidden = !(isT() && !isG());
  }
  /* ---------- 학생 화면 따라오기: 선생님이 넘기는 장과 여는 빈칸을 학생 태블릿이 그대로 따라온다 ---------- */
  var SY = { on: sessionStorage.getItem('gastrip.sync') ? true : false, cls: sessionStorage.getItem('gastrip.sync') || '', st: null, t: null, sent: '', busy: 0 };
  function syKey(c) { return String(c) + '#sync'; }
  function syHere() { return cur && cur.dest && /^#d\//.test(location.hash) ? '#d/' + cur.dest.id + '/' + cur.slide : ''; }
  function syBlanks() { return [].map.call(document.querySelectorAll('.bigcard .blank, .vtab .blank'), function (x) { return x.classList.contains('on') ? 1 : 0; }); }
  function sySend(force) { // 선생님: 지금 장과 열린 빈칸을 보낸다
    if (!SY.on || !isTP()) return; setTimeout(function () { var h = syHere(); if (!h) return; var st = { on: true, h: h, bl: syBlanks(), at: Date.now() }, sig = h + JSON.stringify(st.bl);
      if (!force && sig === SY.sent) return; SY.sent = sig; tpost({ action: 'qzset', pin: sessionStorage.getItem('gastrip.tpin'), cls: syKey(SY.cls), st: st }).catch(function () { SY.sent = ''; }); }, 60); }
  function syLock() { return !isT() && !!(SY.st && SY.st.on && SY.st.h && Date.now() - SY.st.at < 3 * 3600 * 1000); }
  function syApply() { // 학생: 선생님 장으로 옮기고 빈칸을 똑같이 연다
    if (!syLock()) return; var st = SY.st;
    if (location.hash !== st.h) { location.replace(st.h); return; }
    var bs = document.querySelectorAll('.bigcard .blank, .vtab .blank'); (st.bl || []).forEach(function (v, k) { var x = bs[k]; if (v && x && !x.classList.contains('on')) { x.classList.add('on'); x.removeAttribute('data-act'); } });
  }
  function syPoll() {
    if (SY.busy || !CFG.API_URL || isT() || !/^#d\//.test(location.hash) || !S.profile || S.profile.cls === '0' || !sessionStorage.getItem('gastrip.in')) return; SY.busy = 1;
    tpost({ action: 'qzget', cls: syKey(S.profile.cls) }).then(function (r) { SY.busy = 0; var was = syLock(); SY.st = r && r.st || null; if (syLock()) syApply(); else if (was) toast('<p>🔓 이제 자유롭게 넘겨 봐요.</p>'); syBar(); }).catch(function () { SY.busy = 0; });
  }
  function syBar() { var el = document.getElementById('sybar'); if (!el) { el = document.createElement('div'); el.id = 'sybar'; el.className = 'sybar'; document.body.appendChild(el); } var on = syLock(); el.hidden = !on; if (on) el.textContent = '🔗 선생님 화면을 따라가는 중이에요'; }
  setInterval(syPoll, 3000); setTimeout(syPoll, 800);
  window.addEventListener('hashchange', function () { if (SY.on) sySend(); if (syLock()) setTimeout(syApply, 80); syBtn(); });
  function syBtn() { // 선생님 화면 왼쪽 아래 스위치
    var b = document.getElementById('sybtn');
    if (!b) { b = document.createElement('button'); b.id = 'sybtn'; b.type = 'button'; b.className = 'cambtn sybtn'; document.body.appendChild(b);
      b.addEventListener('click', function () {
        if (SY.on) { SY.on = false; sessionStorage.removeItem('gastrip.sync'); tpost({ action: 'qzset', pin: sessionStorage.getItem('gastrip.tpin'), cls: syKey(SY.cls), st: { on: false, at: Date.now() } }); chip('학생 화면 따라오기를 껐어요'); syBtn(); return; }
        var p = document.getElementById('sypop'); if (p) { p.remove(); return; }
        p = document.createElement('div'); p.id = 'sypop'; p.className = 'sypop'; p.innerHTML = '<p><b>🔗 학생 화면 따라오기</b><br><span class="tiny">켜면 이 반 학생들 태블릿이 선생님이 보는 장으로 따라오고, 여는 빈칸도 같이 열려요. 학생은 마음대로 넘기지 못해요.</span></p><label class="tgcls">반 <input id="sycls" inputmode="numeric" maxlength="2" value="' + esc(SY.cls || TS.qcls || TS.cls || '1') + '"></label> <button type="button" class="btn pri sm" id="syok">켜기</button> <button type="button" class="btn sm" id="syno">닫기</button>';
        document.body.appendChild(p);
        p.querySelector('#syno').onclick = function () { p.remove(); };
        p.querySelector('#syok').onclick = function () { SY.cls = p.querySelector('#sycls').value.trim() || '1'; SY.on = true; sessionStorage.setItem('gastrip.sync', SY.cls); SY.sent = ''; p.remove(); sySend(true); chip(SY.cls + '반 학생 화면이 따라와요'); syBtn(); };
      }); }
    var show = isTP() && /^#d\//.test(location.hash); b.hidden = !show; b.classList.toggle('on', SY.on);
    b.textContent = SY.on ? '🔗 따라오는 중 · ' + SY.cls + '반 (끄기)' : '🔗 학생 화면 따라오기';
    if (!show) { var pp = document.getElementById('sypop'); if (pp && pp.remove) pp.remove(); }
  }
  setTimeout(syBtn, 300);

  /* ---------- 실험 그래프 바로 보기: 학생 화면에서 수업하다가 사무실로 가지 않고 그 자리에서 실시간 그래프를 크게 띄운다 ---------- */
  var GOV = { on: false, t: null };
  function govDest() { var h = location.hash.replace(/^#/, '').split('/'), d = h[0] === 'd' && DEST[h[1]]; if (!d) return null;
    return d.steps.some(function (x) { return x.kind === 'boyle' || x.kind === 'vac' || x.graph === 'boyle' || x.graph === 'vac'; }) ? { d: d, si: parseInt(h[2], 10) } : null; }
  function govEl() {
    var ov = document.getElementById('govov'); if (ov) return ov;
    var btn = document.createElement('button'); btn.id = 'govbtn'; btn.className = 'cambtn govbtn'; btn.type = 'button'; btn.textContent = '📊 실험 그래프'; btn.hidden = true;
    btn.addEventListener('click', function () { govOpen(); }); document.body.appendChild(btn);
    ov = document.createElement('div'); ov.id = 'govov'; ov.className = 'govov'; ov.hidden = true; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '실시간 실험 그래프');
    ov.innerHTML = '<div class="govbar"><div class="seg tgseg"><button type="button" data-gov="boyle">💉 주사기 실험</button><button type="button" data-gov="vac">🎈 감압 용기 실험</button></div>' +
      '<label class="tgcls">반 <input id="govcls" inputmode="numeric" maxlength="2"></label><button type="button" class="btn sm" data-gov="now">지금 갱신</button><button type="button" class="btn sm yel govclose" data-gov="close">✕ 닫고 수업 화면으로</button></div><div class="govbody"><div id="govbox"></div></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { var b = e.target.closest('[data-gov]'); if (!b) return; var a = b.dataset.gov;
      if (a === 'close') govClose(); else if (a === 'now') tgFetch(); else if (a !== TG.exp) { TG.exp = a; TG.rows = null; TG.prev = {}; govPaint(); tgFetch(); } });
    ov.querySelector('#govcls').addEventListener('change', function (e) { TS.cls = e.target.value.trim(); TG.prev = {}; govPaint(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && GOV.on) govClose(); });
    return ov;
  }
  function govPaint() { if (!GOV.on) return; var b = document.getElementById('govbox'); if (b) b.innerHTML = CFG.API_URL ? tgHTML() : '<p class="tiny">구글 시트가 연결되어 있어야 학생 자료를 모을 수 있어요.</p>';
    [].forEach.call(document.querySelectorAll('#govov [data-gov="boyle"], #govov [data-gov="vac"]'), function (x) { x.classList.toggle('on', x.dataset.gov === TG.exp); }); }
  function govOpen() {
    var ov = govEl(), g = govDest(); if (!TS.cls) TS.cls = (S.profile && /^[1-9]\d?$/.test(String(S.profile.cls)) && S.profile.cls !== '0') ? String(S.profile.cls) : '1';
    var sl = g && cur.slides && cur.slides[g.si], st = sl && sl.si != null ? g.d.steps[sl.si] : null, k = st && (st.type === 'vac' || st.kind === 'vac' || st.graph === 'vac' || /감압/.test(st.grp || '')) ? 'vac' : st && (st.kind === 'boyle' || st.graph === 'boyle' || /주사기/.test(st.grp || '')) ? 'boyle' : TG.exp; // 지금 보고 있는 실험 쪽을 먼저 연다
    if (k !== TG.exp) { TG.exp = k; TG.rows = null; TG.prev = {}; }
    ov.querySelector('#govcls').value = TS.cls; ov.hidden = false; GOV.on = true; document.body.classList.add('govopen');
    govPaint(); tgFetch(); clearInterval(GOV.t); GOV.t = setInterval(tgFetch, 3000);
  }
  function govClose() { var ov = document.getElementById('govov'); if (ov) ov.hidden = true; GOV.on = false; clearInterval(GOV.t); document.body.classList.remove('govopen'); }
  function govSync() { govEl(); var b = document.getElementById('govbtn'), show = isT() && !isG() && !!govDest(); if (b) b.hidden = !show; if (!show && GOV.on) govClose(); }
  document.addEventListener('ended', function (e) { if (!e.target.classList || !e.target.classList.contains('hvid')) return; var r = document.querySelector('.hvre'); if (r) r.hidden = false; }, true); // 도입 영상은 한 번만 재생하고 마지막 장면에 멈춘다
  window.addEventListener('hashchange', camBtnSync);
  window.addEventListener('hashchange', govSync); govSync();
  route();
  /* ── 여러 기기의 연습 기록 합치기: 문항마다 더 나은 기록을 남긴다 (맞힘 > 처음에 맞힘 > 적은 시도) ── */
function xMergeRecG(a,b){
 if(!a||typeof a!=="object")return b||null; if(!b||typeof b!=="object")return a;
 var better=function(x,y){if(!x)return y;if(!y)return x;if(!!x.ok!==!!y.ok)return x.ok?x:y;
  if(x.ok){var fx=x.t===1&&!x.gv,fy=y.t===1&&!y.gv;if(fx!==fy)return fx?x:y;return (x.t||0)<=(y.t||0)?x:y;}return (x.t||0)>=(y.t||0)?x:y;};
 var mex=function(p,q){p=p||{};q=q||{};var o={};Object.keys(p).concat(Object.keys(q)).forEach(function(k){o[k]=better(p[k],q[k]);});return o;};
 var o=Object.assign({},b,a);
 o.exam=mex(a.exam,b.exam); o.essay=mex(a.essay,b.essay);
 var fa=a.xfull||{},fb=b.xfull||{},big=(fa.n||0)>=(fb.n||0)?fa:fb;
 o.xfull=Object.assign({},big); if(fa.best!=null||fb.best!=null)o.xfull.best=Math.max(fa.best||0,fb.best||0); if(fa.first!=null||fb.first!=null)o.xfull.first=fa.first!=null?fa.first:fb.first;
 var ra=a.rd||[],rb=b.rd||[];o.rd=[];
 for(var k=0;k<Math.max(ra.length,rb.length);k++){var x=ra[k],y=rb[k];if(!x||!y){o.rd.push(x||y);continue;}
  o.rd.push({st:x.st||y.st,exam:mex(x.exam,y.exam),end:x.end||y.end});}
 o.pts=Math.max(a.pts||0,b.pts||0);
 if(Array.isArray(a.log)||Array.isArray(b.log))o.log=((a.log||[]).length>=(b.log||[]).length?a.log:b.log)||[];
 return o;}

  /* 새로고침해도 다른 기기에서 한 기록이 보이게: 이 탭에서 로그인했던 학생이면 조용히 서버 기록을 다시 받아 합친다 */
  function silentSync() {
    var code = ''; try { code = sessionStorage.getItem('gastrip.code') || ''; } catch (e) { }
    if (!CFG.API_URL || !S.profile || !code || isT() || !sessionStorage.getItem('gastrip.in')) return;
    var p = S.profile;
    tpost({ action: 'login', cls: p.cls, num: p.num, name: p.name, code: code }).then(function (r) {
      if (!r || r.error || !r.state || !S.profile || S.profile.cls !== p.cls || S.profile.num !== p.num) return;
      var st = r.state, before = JSON.stringify(S), locXm = S.xm;
      if ((st.miles || 0) > (S.miles || 0)) { for (var k in st) if (k !== 'profile') S[k] = st[k]; }
      S.xm = xMergeRecG(locXm, st.xm) || null;
      if (JSON.stringify(S) === before) return;
      save(); try { window.dispatchEvent(new Event('xprac:sync')); } catch (e) { }
      var ae = document.activeElement; if (!(ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)) && !(document.getElementById('exm') && document.getElementById('exm').classList.contains('on'))) route();
    }).catch(function () { });
  }
  setTimeout(silentSync, 400);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') silentSync(); });
})();
