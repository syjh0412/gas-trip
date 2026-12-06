/* 실시간 현황판(학생이 지금 어느 여행지·단계에 있는지)을 Firebase Realtime Database로 주고받는다.
 * 기록·답안은 지금처럼 구글 시트(Code.gs)에 저장하고, 몇 초마다 바뀌는 '지금 위치' 신호만 여기로 보낸다.
 * config.js의 FIREBASE를 비워 두면 이 파일은 아무 일도 하지 않고, 예전처럼 구글 스크립트 캐시를 쓴다.
 * 학생: 익명 로그인 후 live/반/번호 한 칸에 자기 위치를 덮어쓴다 (읽기는 못 한다).
 * 선생님: 구글 계정으로 로그인해야 읽을 수 있다 (firebase-rules.json에 적은 선생님 이메일만). */
(function () {
  'use strict';
  var FB = (window.TRIP_CONFIG || {}).FIREBASE;
  var ON = !!(FB && FB.apiKey && FB.databaseURL);
  var S = { boot: null, auth: null, db: null, user: null, failed: false, subs: {}, err: '' };

  function load(src) {
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error('Firebase 파일을 불러오지 못했어요')); }; document.head.appendChild(s); });
  }
  function boot() {
    if (!ON) return Promise.reject(new Error('Firebase가 설정되지 않았어요'));
    if (S.boot) return S.boot;
    var v = 'vendor/firebase/', q = '?v=13.4.0';
    S.boot = load(v + 'firebase-app-compat.js' + q)
      .then(function () { return Promise.all([load(v + 'firebase-auth-compat.js' + q), load(v + 'firebase-database-compat.js' + q)]); })
      .then(function () {
        var app = window.firebase.apps.length ? window.firebase.app() : window.firebase.initializeApp(FB);
        S.auth = app.auth(); S.db = app.database();
        return new Promise(function (ok) { var stop = S.auth.onAuthStateChanged(function (u) { S.user = u; stop(); ok(); }); });
      })
      .then(function () { S.auth.onAuthStateChanged(function (u) { S.user = u; }); });
    S.boot.catch(function (e) { S.failed = true; S.err = e.message; });
    return S.boot;
  }
  function within(p, ms) { // 학교망이 Firebase 연결을 막으면 기다리지 않고 예전 길(구글 시트)로 넘어가게
    return new Promise(function (ok, no) { var t = setTimeout(function () { no(new Error('Firebase 응답이 없어요')); }, ms); p.then(function (v) { clearTimeout(t); ok(v); }, function (e) { clearTimeout(t); no(e); }); });
  }
  function isTeacher() { return !!(S.user && !S.user.isAnonymous && S.user.email); }

  /* 학생: 내 위치 보내기. p = { cls, num, name }, val = 현황판에 보일 내용 */
  function send(p, val) {
    if (!p || !p.cls || !p.num) return Promise.reject(new Error('반·번호가 없어요'));
    return within(anon().then(function () {
      return S.db.ref('live/' + p.cls + '/' + p.num).set({ n: String(p.name || '').slice(0, 20), t: Number(val.t) || Date.now(), j: JSON.stringify(val).slice(0, 3900) });
    }), 8000);
  }

  /* 선생님: 한 반을 계속 지켜보고(바뀌면 Firebase가 바로 밀어 줌), 가장 최근 모습을 돌려준다.
   * 돌려주는 모양은 Code.gs의 livec와 같다: { rows: [{ cls, num, name, key: 'live', val, t: null }] } */
  function toRows(cls, o) {
    var out = [], old = Date.now() - 12 * 3600000; // 반나절 지난 신호는 버린다
    Object.keys(o || {}).forEach(function (num) {
      var x = o[num], val = null; if (!x || x.t < old) return;
      try { val = JSON.parse(x.j); } catch (e) { return; }
      out.push({ cls: String(cls), num: Number(num), name: x.n || '', key: 'live', val: val, t: null });
    });
    return out;
  }
  function rows(cls) {
    cls = String(cls);
    return boot().then(function () {
      if (!isTeacher()) throw new Error('구글 로그인이 필요해요');
      var s = S.subs[cls];
      if (!s) {
        s = S.subs[cls] = { rows: null, wait: [] };
        S.db.ref('live/' + cls).on('value', function (snap) {
          s.rows = toRows(cls, snap.val()); s.at = Date.now();
          s.wait.splice(0).forEach(function (w) { w[0](); });
          if (S.onChange) try { S.onChange(cls); } catch (e) { }
        }, function (e) {
          delete S.subs[cls]; S.err = e.message;
          s.wait.splice(0).forEach(function (w) { w[1](e); });
        });
      }
      if (s.rows) return { rows: s.rows };
      return within(new Promise(function (ok, no) { s.wait.push([function () { ok({ rows: s.rows }); }, no]); }), 8000);
    });
  }
  /* 실험 그래프 자료(boyle·charles·vac): 시트에도 그대로 저장하고, 모둠·학급·학년 '모아 보기'만 여기서 빠르게 읽는다.
   * 이름은 올리지 않는다 (반·번호·측정값만). 학생도 읽을 수 있다 (지금 시트의 학생용 그래프 자료와 같은 범위). */
  var EXP = { boyle: 1, charles: 1, vac: 1 };
  function anon() { return boot().then(function () { if (!S.user) return S.auth.signInAnonymously().then(function (c) { S.user = c.user; }); }); }
  function putExp(kind, cls, num, val) {
    if (!EXP[kind] || !cls || !num) return Promise.reject(new Error('bad'));
    return within(anon().then(function () { return S.db.ref('exp/' + kind + '/' + cls + '/' + num).set({ t: Date.now(), j: JSON.stringify(val).slice(0, 7900) }); }), 8000);
  }
  function expRows(kind, cls) { // cls = 반 번호 또는 'all'(1학년 전체). 돌려주는 모양은 Code.gs doGet과 같다: { rows: [{ cls, num, key, val }] }
    if (!EXP[kind]) return Promise.reject(new Error('bad'));
    var path = 'exp/' + kind + (cls === 'all' ? '' : '/' + cls), id = 'e:' + path;
    return anon().then(function () {
      var s = S.subs[id];
      if (!s) {
        s = S.subs[id] = { rows: null, wait: [] };
        S.db.ref(path).on('value', function (snap) {
          var o = snap.val() || {}, all = cls === 'all' ? o : {}, out = [];
          if (cls !== 'all') all[cls] = o;
          Object.keys(all).forEach(function (c) { Object.keys(all[c] || {}).forEach(function (n) { var x = all[c][n]; try { out.push({ cls: String(c), num: Number(n), key: kind, val: JSON.parse(x.j) }); } catch (e) { } }); });
          s.rows = out; s.wait.splice(0).forEach(function (w) { w[0](); });
        }, function (e) { delete S.subs[id]; S.err = e.message; s.wait.splice(0).forEach(function (w) { w[1](e); }); });
      }
      if (s.rows) return { rows: s.rows };
      return within(new Promise(function (ok, no) { s.wait.push([function () { ok({ rows: s.rows }); }, no]); }), 8000);
    });
  }
  function login() { // 선생님 버튼에서만 부른다 (팝업은 버튼을 누를 때만 열린다)
    return boot().then(function () { return S.auth.signInWithPopup(new window.firebase.auth.GoogleAuthProvider()); }).then(function (c) { S.user = c.user; S.subs = {}; return c.user; });
  }
  function logout() { return boot().then(function () { S.subs = {}; return S.auth.signOut(); }); }

  window.LiveFB = {
    on: ON,
    boot: boot, send: send, rows: rows, putExp: putExp, expRows: expRows, login: login, logout: logout,
    ready: function () { return ON && !S.failed; },
    teacher: isTeacher,
    email: function () { return isTeacher() ? S.user.email : ''; },
    error: function () { return S.err; },
    onChange: function (f) { S.onChange = f; }
  };
})();
