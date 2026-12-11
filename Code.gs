/**
 * 통통 입자 여행 · 기체 안전 여행사 — 구글 시트 연동 (Apps Script)
 * 1) 새 구글 스프레드시트 → 확장 프로그램 → Apps Script → 이 코드를 붙여 넣기
 * 2) 아래 TEACHER_PIN을 바꾸기 (config.js의 TEACHER_PIN과 같게)
 * 3) 배포 → 새 배포 → 웹 앱 → 실행: 나 / 액세스: 모든 사용자
 * 4) 웹 앱 주소를 config.js의 API_URL에 넣기
 * 학생이 여권 암호를 잊으면 users 시트에서 그 학생의 암호 칸을 고치거나 줄을 지우면 됩니다.
 */
var TEACHER_PIN = '0000';
var SHEET = 'data';
var OPEN_KEYS = ['boyle', 'charles', 'vac']; // 학생도 반 전체를 볼 수 있는 자료

/** 참관 모드: 참관 비밀번호를 아는 선생님께 한 반의 기록을 이름을 가려서 보여 줍니다. */
var GUEST_HASH = 'a30f20f75b2136455cf46af20eb1d12bf5389e072195c5a3b700fefcb0247a53'; // sha256('gastrip-guest:' + 참관 비밀번호), config.js와 같게
var GUEST_CLS = '1';                              // 참관 선생님께 보여 줄 반
var GUEST_UNTIL = '2026-12-01T00:00:00+09:00';    // 이 시각부터는 참관 자료를 내주지 않음
function sha256_(t) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t, Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
function mask_(n) { n = String(n || ''); if (n.length <= 1) return n; if (n.length === 2) return n.charAt(0) + '○'; return n.charAt(0) + new Array(n.length - 1).join('○') + n.charAt(n.length - 1); }

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET);
  if (!sh) {
    sh = ss.insertSheet(SHEET);
    sh.appendRow(['id', '시간', '반', '번호', '이름', '종류', '내용']);
    sh.setFrozenRows(1);
  }
  return sh;
}

/** 수업 공개 참관 신청: 학생 자료(data)와 섞이지 않게 '참관신청' 탭에 따로 모읍니다. */
var APPLY_CLS = '참관';
function applySheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('참관신청');
  if (!sh) { sh = ss.insertSheet('참관신청'); sh.appendRow(['신청 시각', '소속 학교', '성명', '담당 교과', '연락처', '7교시 수업 나눔', '관심 과학 교구', '보고 싶은 점', 'id']); sh.setFrozenRows(1); }
  return sh;
}
function applySave_(d) {
  var sh = applySheet_(), v = d.val || {}, id = String(d.num), vals = sh.getDataRange().getValues();
  var row = [new Date(), String(v.school || ''), String(d.name || ''), String(v.subject || ''), String(v.contact || ''), v.share === 'Y' ? '참석' : v.share === 'N' ? '참관만' : '', String(v.tool || ''), String(v.memo || ''), id];
  row = row.map(function (x) { return typeof x === 'string' && /^[=+\-@]|^[\d\s().+-]+$/.test(x) ? "'" + x : x; }); // 수식으로 읽히거나 전화번호 앞의 0이 지워지지 않게
  for (var i = 1; i < vals.length; i++) if (String(vals[i][8]) === id) { sh.getRange(i + 1, 1, 1, row.length).setValues([row]); return; }
  sh.appendRow(row);
}
function applyRows_() {
  var vals = applySheet_().getDataRange().getValues(), rows = [];
  for (var i = 1; i < vals.length; i++) { var r = vals[i]; if (r[1] === '' && r[2] === '') continue; rows.push({ cls: APPLY_CLS, num: r[8], name: r[2], key: 'apply', val: { school: r[1], subject: r[3], contact: r[4], share: r[5] === '참석' ? 'Y' : r[5] === '참관만' ? 'N' : '', tool: r[6], memo: r[7], at: r[0] instanceof Date ? r[0].toISOString() : String(r[0]) } }); }
  return rows;
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function users_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('users');
  if (!sh) { sh = ss.insertSheet('users'); sh.appendRow(['id', '반', '번호', '이름', '여권 암호', '처음 입장']); sh.setFrozenRows(1); }
  return sh;
}

/** 명단: 'roster' 탭에 반, 번호, 이름을 적어 두면 입장 화면에서 반과 번호를 고를 때 이름이 나옵니다. 비워 두면 학생이 이름을 직접 씁니다. */
function rosterSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('roster');
  if (!sh) { sh = ss.insertSheet('roster'); sh.appendRow(['반', '번호', '이름']); sh.setFrozenRows(1); }
  return sh;
}

function rosterRows_() {
  var v = rosterSheet_().getDataRange().getValues(), out = [];
  for (var i = 1; i < v.length; i++) if (v[i][0] !== '' && v[i][1] !== '' && v[i][2] !== '') out.push({ cls: String(v[i][0]).trim(), num: String(v[i][1]).trim(), name: String(v[i][2]).trim() });
  return out;
}

function find_(sh, id) {
  return sh.getRange('A:A').createTextFinder(id).matchEntireCell(true).findNext();
}

/** 입장: 처음이면 여권 암호를 등록하고, 다음부터는 암호가 맞아야 들어온다. 저장된 진행 상황을 돌려준다. */
function login_(d) {
  var uid = [d.cls, d.num].join('|');
  var rr = rosterRows_();
  if (rr.length) {
    var hit = null;
    for (var i = 0; i < rr.length; i++) if (rr[i].cls === String(d.cls) && rr[i].num === String(d.num)) hit = rr[i];
    if (!hit) return { error: '명단에 없는 반·번호예요. 선생님께 말씀드리세요.' };
    d.name = hit.name;
  }
  var us = users_();
  var u = find_(us, uid);
  if (!u) {
    us.appendRow([uid, String(d.cls), String(d.num), String(d.name || ''), String(d.code), new Date()]);
    return { ok: true, first: true, name: String(d.name || '') };
  }
  var row = us.getRange(u.getRow(), 1, 1, 5).getValues()[0];
  if (String(row[4]) !== String(d.code)) return { error: '여권 암호가 달라요. 잊었다면 선생님께 말씀드리세요.' };
  var st = find_(sheet_(), [d.cls, d.num, 'state'].join('|'));
  var state = null;
  if (st) { try { state = JSON.parse(sheet_().getRange(st.getRow(), 7).getValue()); } catch (x) {} }
  // 정기시험 연습실(test) 기록도 함께 돌려준다 — 다른 기기에서 입장해도 이어서 풀 수 있게
  var fz = find_(sheet_(), [d.cls, d.num, 'final'].join('|'));
  var fin = null;
  if (fz) { try { fin = JSON.parse(sheet_().getRange(fz.getRow(), 7).getValue()); } catch (x) {} }
  var fz2 = find_(sheet_(), [d.cls, d.num, 'final2'].join('|'));
  var fin2 = null;
  if (fz2) { try { fin2 = JSON.parse(sheet_().getRange(fz2.getRow(), 7).getValue()); } catch (x) {} }
  var fz3 = find_(sheet_(), [d.cls, d.num, 'final2n'].join('|'));
  var fin3 = null;
  if (fz3) { try { fin3 = JSON.parse(sheet_().getRange(fz3.getRow(), 7).getValue()); } catch (x) {} }
  return { ok: true, state: state, final: fin, final2: fin2, final2n: fin3, name: String(d.name || row[3] || '') };
}

/** 실시간 현황판: 무거운 시트 쓰기·잠금을 쓰지 않고 가벼운 캐시에만 접속 신호를 잠깐(10분) 저장한다.
 * data 시트(실험·글 등 무거운 기록)와 완전히 분리돼 있어, 학생 수가 많아 시트 쓰기가 밀려도 접속 신호는 영향을 받지 않는다.
 * 캐시는 자리를 다투지 않는 저장소라 잠금이 필요 없다(아주 드물게 동시에 처음 접속한 두 학생 중 한 명이 목록에 한 번 늦게 들어갈 수 있지만, 다음 신호 때 바로 채워진다). */
function liveSave_(d) {
  var cache = CacheService.getScriptCache();
  var cls = String(d.cls), num = String(d.num);
  cache.put('live:' + cls + '|' + num, JSON.stringify({ name: String(d.name || ''), val: d.val }), 600);
  var idxKey = 'live:ids:' + cls, ids = (cache.get(idxKey) || '').split(',').filter(function (x) { return x; });
  if (ids.indexOf(num) < 0) { ids.push(num); cache.put(idxKey, ids.join(','), 600); }
  return { ok: true };
}
/** 실험 자료(주사기·감압 용기)도 캐시에 먼저 올려 둔다: 선생님 '실험 그래프'가 시트 잠금을 기다리지 않고 몇 초 안에 본다. 시트에도 그대로 저장한다. */
var EXP_KEYS = ['boyle', 'vac'];
function expSave_(d) {
  var cache = CacheService.getScriptCache(), k = String(d.key), id = String(d.cls) + '|' + String(d.num);
  cache.put('exp:' + k + ':' + id, JSON.stringify({ name: String(d.name || ''), val: d.val }), 21600);
  var idxKey = 'exp:ids:' + k, ids = (cache.get(idxKey) || '').split(',').filter(function (x) { return x; });
  if (ids.indexOf(id) < 0) { ids.push(id); cache.put(idxKey, ids.join(','), 21600); }
}
function expRows_(k) {
  var cache = CacheService.getScriptCache(), ids = (cache.get('exp:ids:' + k) || '').split(',').filter(function (x) { return x; });
  if (!ids.length) return [];
  var got = cache.getAll(ids.map(function (id) { return 'exp:' + k + ':' + id; })), out = [];
  ids.forEach(function (id) {
    var raw = got['exp:' + k + ':' + id]; if (!raw) return;
    try { var o = JSON.parse(raw), c = id.split('|'); out.push({ cls: c[0], num: Number(c[1]), name: o.name, key: k, val: o.val }); } catch (x) {}
  });
  return out;
}
/** 보기 탭: 사람이 읽기 좋은 표. 매번 지우고 새로 쓴다. */
function writeViews_(tabs) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), names = Object.keys(tabs), at = Utilities.formatDate(new Date(), 'Asia/Seoul', 'M/d HH:mm');
  names.forEach(function (name, idx) {
    var rows = tabs[name]; if (!rows || !rows.length) return;
    var w = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
    rows = rows.map(function (r) { r = r.map(function (c) { return c == null ? '' : c; }); while (r.length < w) r.push(''); return r; });
    var sh = ss.getSheetByName(name) || ss.insertSheet(name, idx);
    sh.clear();
    var rg = sh.getRange(1, 1, rows.length, w);
    rg.setNumberFormat('@').setValues(rows).setVerticalAlignment('top').setWrap(true);
    sh.getRange(1, 1, 1, w).setFontWeight('bold').setBackground('#E8ECFB');
    sh.setFrozenRows(1); sh.setFrozenColumns(Math.min(3, w));
    sh.setColumnWidths(1, 2, 44); if (w >= 3) sh.setColumnWidth(3, 70);
    if (w > 3) sh.setColumnWidths(4, w - 3, w > 8 ? 260 : 320);
    sh.getRange(1, 1).setNote('앱에서 ' + at + '에 정리한 표예요. 고쳐도 앱에는 반영되지 않아요. 새로 정리하려면 대표님 사무실 › 학생 글 › ‘구글 시트에 보기 좋게 정리하기’를 누르세요.');
  });
  return { ok: true, tabs: names.length };
}
function qzSave_(d) {
  var cache = CacheService.getScriptCache(), base = 'qza:' + String(d.cls) + ':' + String(d.run), num = String(d.num);
  cache.put(base + '|' + num, JSON.stringify({ name: String(d.name || ''), a: d.a || {} }), 21600);
  var lock = LockService.getScriptLock(); try { lock.waitLock(3000); } catch (x) {}
  try { var ids = (cache.get(base + ':ids') || '').split(',').filter(function (x) { return x; }); if (ids.indexOf(num) < 0) { ids.push(num); cache.put(base + ':ids', ids.join(','), 21600); } }
  finally { try { lock.releaseLock(); } catch (x) {} }
  return { ok: true };
}
function qzRows_(cls, run) {
  var cache = CacheService.getScriptCache(), base = 'qza:' + cls + ':' + run, ids = (cache.get(base + ':ids') || '').split(',').filter(function (x) { return x; });
  if (!ids.length) return [];
  var got = cache.getAll(ids.map(function (n) { return base + '|' + n; })), out = [];
  ids.forEach(function (n) { var raw = got[base + '|' + n]; if (!raw) return; try { var o = JSON.parse(raw); out.push({ num: Number(n), name: o.name, a: o.a }); } catch (x) {} });
  return out;
}
function liveRows_(cls) {
  var cache = CacheService.getScriptCache(), idxKey = 'live:ids:' + String(cls);
  var ids = (cache.get(idxKey) || '').split(',').filter(function (x) { return x; });
  if (!ids.length) return [];
  var got = cache.getAll(ids.map(function (n) { return 'live:' + cls + '|' + n; })), out = [];
  ids.forEach(function (n) {
    var raw = got['live:' + cls + '|' + n]; if (!raw) return;
    try { var o = JSON.parse(raw); out.push({ cls: String(cls), num: Number(n), name: o.name, key: 'live', val: o.val, t: null }); } catch (x) {}
  });
  return out;
}

function xliveRows_(cls) {
  var cache = CacheService.getScriptCache(), ids = (cache.get('xlive:ids:' + String(cls)) || '').split(',').filter(function (x) { return x; });
  if (!ids.length) return [];
  var got = cache.getAll(ids.map(function (n) { return 'xlive:' + cls + '|' + n; })), out = [];
  ids.forEach(function (n) { var raw = got['xlive:' + cls + '|' + n]; if (!raw) return; try { var o = JSON.parse(raw); out.push({ cls: String(cls), num: Number(n), name: o.name, key: 'xlive', val: o.val, t: null }); } catch (x) {} });
  return out;
}

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    // 교사·참관 현황판 읽기와 '접속 신호' 쓰기는 시트 잠금과 자리를 다투지 않도록 잠금 밖에서 처리한다 (학생 수가 많을 때 서로 밀리지 않게)
    if (d.action === 'rows') { // 교사용: 비밀번호가 맞아야 반 전체 기록을 돌려준다
      if (String(d.pin) !== String(TEACHER_PIN)) return out_({ error: '비밀번호가 다릅니다' });
      if (String(d.cls) === APPLY_CLS) return out_({ rows: applyRows_().concat(rows_(APPLY_CLS, null, true)) }); // 예전 방식으로 data 탭에 들어온 신청도 함께
      return out_({ rows: d.cls ? rows_(d.cls, null, true).concat(liveRows_(d.cls)).concat(xliveRows_(d.cls)) : [] });
    }
    if (d.action === 'grows') { // 참관용: 정해진 반만, 이름은 가려서
      if (!GUEST_HASH || sha256_('gastrip-guest:' + String(d.gpin || '')) !== GUEST_HASH) return out_({ error: '참관 비밀번호가 다릅니다' });
      if (GUEST_UNTIL && new Date() >= new Date(GUEST_UNTIL)) return out_({ error: '참관 기간이 끝났습니다' });
      return out_({ cls: GUEST_CLS, rows: rows_(GUEST_CLS, null, true).filter(function (r) { return r.key !== 'live'; }).map(function (r) { r.name = mask_(r.name); return r; }) });
    }
    if (d.action === 'expc') { // 실험 그래프 빠른 갱신: 캐시만 읽는다 (학생 화면에서도 반 자료를 볼 수 있는 자료라 비밀번호 없음)
      if (EXP_KEYS.indexOf(String(d.key)) < 0) return out_({ error: 'not allowed' });
      return out_({ rows: expRows_(String(d.key)) });
    }
    if (d.action === 'views') { // 선생님 화면에서 만든 '보기' 표를 탭마다 새로 쓴다 (data 탭은 그대로)
      if (String(d.pin) !== String(TEACHER_PIN)) return out_({ error: '비밀번호가 다릅니다' });
      return out_(writeViews_(d.tabs || {}));
    }
    if (d.action === 'livec') { // 실시간 현황판 빠른 갱신: 접속 신호만
      if (String(d.pin) !== String(TEACHER_PIN)) return out_({ error: '비밀번호가 다릅니다' });
      return out_({ rows: liveRows_(d.cls) });
    }
    if (d.action === 'qzset') { // 다 함께 퀴즈: 선생님이 지금 문제/단계를 보낸다
      if (String(d.pin) !== String(TEACHER_PIN)) return out_({ error: '비밀번호가 다릅니다' });
      CacheService.getScriptCache().put('qz:' + String(d.cls), JSON.stringify(d.st || null), 21600); return out_({ ok: true });
    }
    if (d.action === 'gateget') { // 연습실 열림 여부(반별) — 학생 화면이 읽는다
      var g = PropertiesService.getScriptProperties().getProperty('gate:' + String(d.k || ''));
      return out_({ ok: true, gate: g ? JSON.parse(g) : {} });
    }
    if (d.action === 'gateset') { // 선생님이 반별로 연습실을 열고 닫는다
      if (String(d.pin) !== String(TEACHER_PIN)) return out_({ error: '비밀번호가 다릅니다' });
      var pr = PropertiesService.getScriptProperties(), gk = 'gate:' + String(d.k || ''), gv = pr.getProperty(gk), go = gv ? JSON.parse(gv) : {};
      go[String(d.cls)] = !!d.open; pr.setProperty(gk, JSON.stringify(go));
      return out_({ ok: true, gate: go });
    }
    if (d.action === 'qzget') { var qs = CacheService.getScriptCache().get('qz:' + String(d.cls)); return out_({ st: qs ? JSON.parse(qs) : null }); }
    if (d.action === 'qzans') { // 학생 답: 이번 퀴즈(run)에서 낸 답 전체를 덮어쓴다
      if (!d.cls || !d.num || !d.run) return out_({ error: 'bad request' });
      return out_(qzSave_(d));
    }
    if (d.action === 'qzres') {
      if (String(d.pin) !== String(TEACHER_PIN)) return out_({ error: '비밀번호가 다릅니다' });
      return out_({ rows: qzRows_(String(d.cls), String(d.run)) });
    }
    if (d.key && EXP_KEYS.indexOf(String(d.key)) >= 0 && d.cls && d.num) { try { expSave_(d); } catch (x) {} }
    if (d.key === 'xlive') { // 정기시험 연습실 실전 진행 신호: 시트에 쓰지 않는다
      if (!d.cls || !d.num) return out_({ error: 'bad request' });
      var xc = CacheService.getScriptCache(), xn = String(d.num), xi = 'xlive:ids:' + String(d.cls);
      xc.put('xlive:' + String(d.cls) + '|' + xn, JSON.stringify({ name: String(d.name || ''), val: d.val }), 1200);
      var xids = (xc.get(xi) || '').split(',').filter(function (x) { return x; }); if (xids.indexOf(xn) < 0) { xids.push(xn); xc.put(xi, xids.join(','), 1200); }
      return out_({ ok: true });
    }
    if (d.key === 'live') { // 접속 신호: 시트에 쓰지 않는다
      if (!d.cls || !d.num) return out_({ error: 'bad request' });
      return out_(liveSave_(d));
    }
    var lock = LockService.getScriptLock();
    try {
      lock.waitLock(10000);
      if (d.action === 'login') {
        if (!d.cls || !d.num || !d.code) return out_({ error: 'bad request' });
        return out_(login_(d));
      }
      if (!d.cls || !d.num || !d.key) return out_({ error: 'bad request' });
      if (String(d.cls) === APPLY_CLS && d.key === 'apply') { applySave_(d); return out_({ ok: true }); }
      var id = [d.cls, d.num, d.key].join('|');
      var row = [id, new Date(), String(d.cls), String(d.num), String(d.name || ''), String(d.key), JSON.stringify(d.val)];
      var sh = sheet_();
      var found = find_(sh, id);
      if (found) sh.getRange(found.getRow(), 1, 1, row.length).setValues([row]);
      else sh.appendRow(row);
      return out_({ ok: true });
    } finally {
      try { lock.releaseLock(); } catch (x) {}
    }
  } catch (err) {
    return out_({ error: String(err) });
  }
}

function rows_(cls, key, all) {
  var values = sheet_().getDataRange().getValues();
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var r = values[i];
    if (cls !== 'all' && String(r[2]) !== String(cls)) continue;
    if (!all && r[5] !== key) continue;
    if (r[5] === 'state') continue; // 이어 하기용 전체 기록은 목록에서 뺀다
    var val = null;
    try { val = JSON.parse(r[6]); } catch (x) {}
    rows.push(all ? { cls: r[2], num: Number(r[3]), name: r[4], key: r[5], val: val, t: r[1] instanceof Date ? r[1].getTime() : null } : { cls: r[2], num: Number(r[3]), key: r[5], val: val });
  }
  return rows;
}

/** 학생용: 반 전체(cls=반 번호) 또는 1학년 전체(cls=all) 실험 자료를 이름 없이 돌려준다. */
function doGet(e) {
  var p = e.parameter || {};
  if (p.roster === '1') { // 입장 화면용 명단: 이름은 가운데를 가려서 보낸다
    var rr = rosterRows_(), set = {}, uv = users_().getDataRange().getValues(), ro = {};
    for (var u = 1; u < uv.length; u++) set[uv[u][0]] = true;
    for (var i = 0; i < rr.length; i++) {
      var n = rr[i].name, m = n.length <= 1 ? n : n.length === 2 ? n.charAt(0) + '*' : n.charAt(0) + new Array(n.length - 1).join('*') + n.charAt(n.length - 1);
      (ro[rr[i].cls] = ro[rr[i].cls] || []).push({ num: rr[i].num, name: m, set: !!set[rr[i].cls + '|' + rr[i].num] });
    }
    return out_({ roster: ro });
  }
  if (!p.cls) return out_({ error: 'cls required' });
  if (OPEN_KEYS.indexOf(p.key) < 0) return out_({ error: 'not allowed' });
  return out_({ rows: rows_(p.cls, p.key, false) });
}
