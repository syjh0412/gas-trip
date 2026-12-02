/* 4차시 '3D 모션 슬라이드' — 교과서 201쪽 그림 7과 202~203쪽 생활 속 보일 법칙
   + 6차시 '생활 속 샤를 법칙' 여섯 장면 (온도에 따라 입자의 운동 빠르기가 달라져요)
   - app.js가 이 단계를 열 때만 불러옵니다 (vendor/three.module.min.js 사용).
   - 장면마다 '다음 설명 ▶'을 누르면 설명이 한 줄씩 나오면서 3D 장면이 함께 움직입니다.
   - 입자의 수와 운동 빠르기(온도)는 늘 같게 두었습니다. 생활 속 예는 눈에 잘 보이도록 변화를 크게 그린 곳이 있습니다. */
import * as THREE from './vendor/three.module.min.js';

var INK = 0x1B1F3B, YEL = 0xFFD43B, ARW = 0xFF9F1C;
var REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
var _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q0 = new THREE.Quaternion(), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3(), _w = new THREE.Vector3();

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
function mat(c, o) { return new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.5 }, o || {})); }
function glass(c, op) { return new THREE.MeshStandardMaterial({ color: c || 0xCFE0FF, transparent: true, opacity: op == null ? 0.18 : op, roughness: 0.08, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }); }
function mesh(g, m, x, y, z) { var o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); return o; }

function canvasTex(w, h, draw) { var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
var FLASH = null, BLOB = null, RAY = null;
function flashTex() { return FLASH || (FLASH = canvasTex(64, 64, function (g, s) { var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,212,59,0.85)'); gr.addColorStop(1, 'rgba(255,212,59,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); })); }
function blobTex() { return BLOB || (BLOB = canvasTex(128, 128, function (g) { var gr = g.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(27,31,59,0.28)'); gr.addColorStop(0.6, 'rgba(27,31,59,0.09)'); gr.addColorStop(1, 'rgba(27,31,59,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); })); }
function rayTex() { return RAY || (RAY = canvasTex(32, 256, function (g) { var gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(190,240,255,0.55)'); gr.addColorStop(1, 'rgba(190,240,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 256); var h = g.createLinearGradient(0, 0, 32, 0); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = h; g.fillRect(0, 0, 32, 256); })); }

/* ---------- 소리: 입자가 벽에 부딪힐 때 '팡' ---------- */
var AU = { ctx: null, on: true, last: 0 };
function audio() { if (!AU.ctx) { try { AU.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AU.on = false; } } if (AU.ctx && AU.ctx.state === 'suspended') AU.ctx.resume(); }
function pop(rate) {
  if (!AU.on || !AU.ctx || AU.ctx.state !== 'running') return;
  var now = performance.now(), r = clamp(rate / 12, 0.3, 3), gap = Math.max(22, 95 - r * 24);
  if (now - AU.last < gap) return; AU.last = now;
  var t0 = AU.ctx.currentTime, o = AU.ctx.createOscillator(), g = AU.ctx.createGain(), f0 = 330 + r * 150;
  o.type = 'sine'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f0 * 0.35, t0 + 0.05);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.05 + r * 0.025, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
  o.connect(g).connect(AU.ctx.destination); o.start(t0); o.stop(t0 + 0.1);
}

/* ---------- 기체 입자: 원기둥(cyl) · 타원체(ell) · 상자(box) 안에서 튕겨 다닌다 ---------- */
var SPH = new THREE.SphereGeometry(1, 16, 12), SPHO = new THREE.SphereGeometry(1.22, 12, 10);
function Gas(parent, o) {
  this.shape = o.shape; this.b = o.b; this.n = o.n; this.count = o.n; this.pr = o.pr || 0.085; this.sp = o.speed || 3; this.wall = o.wall || 'any';
  this.g = new THREE.Group(); parent.add(this.g);
  this.p = new Float32Array(this.n * 3); this.v = new Float32Array(this.n * 3); this.ht = []; this.sound = false;
  this.fill = new THREE.InstancedMesh(SPH, mat(YEL, { emissive: YEL, emissiveIntensity: 0.28, roughness: 0.45 }), this.n);
  this.edge = new THREE.InstancedMesh(SPHO, new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }), this.n);
  var len = this.pr * 4.2, cg = new THREE.ConeGeometry(this.pr * 0.8, len, 10, 1, true); cg.translate(0, len / 2, 0);
  this.tail = new THREE.InstancedMesh(cg, new THREE.MeshBasicMaterial({ color: 0xFF8A1F, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }), this.n);
  [this.fill, this.edge, this.tail].forEach(function (m) { m.frustumCulled = false; this.g.add(m); }, this);
  this.fl = []; this.fi = 0;
  for (var k = 0; k < 16; k++) { var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; s.renderOrder = 3; this.g.add(s); this.fl.push({ s: s, t: 9 }); }
  for (var i = 0; i < this.n; i++) this.spawn(i);
}
Gas.prototype.inside = function (x, y, z) {
  var b = this.b, r = this.pr;
  if (this.shape === 'cyl') return x * x + z * z < (b.R - r) * (b.R - r) && y > b.y0 + r && y < b.y1 - r;
  if (this.shape === 'ell') return (x * x) / ((b.a - r) * (b.a - r)) + (y * y) / ((b.b - r) * (b.b - r)) + (z * z) / ((b.c - r) * (b.c - r)) < 1;
  return x > b.x0 + r && x < b.x1 - r && y > b.y0 + r && y < b.y1 - r && z > b.z0 + r && z < b.z1 - r;
};
Gas.prototype.spawn = function (i) {
  var b = this.b, bx = this.shape === 'cyl' ? [-b.R, b.R, b.y0, b.y1, -b.R, b.R] : this.shape === 'ell' ? [-b.a, b.a, -b.b, b.b, -b.c, b.c] : [b.x0, b.x1, b.y0, b.y1, b.z0, b.z1];
  var x = 0, y = (bx[2] + bx[3]) / 2, z = 0;
  for (var k = 0; k < 300; k++) { var tx = bx[0] + Math.random() * (bx[1] - bx[0]), ty = bx[2] + Math.random() * (bx[3] - bx[2]), tz = bx[4] + Math.random() * (bx[5] - bx[4]); if (this.inside(tx, ty, tz)) { x = tx; y = ty; z = tz; break; } }
  var u = 2 * Math.random() - 1, a = Math.random() * 6.2832, s = Math.sqrt(1 - u * u), j = i * 3;
  this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z;
  this.v[j] = s * Math.cos(a) * this.sp; this.v[j + 1] = u * this.sp; this.v[j + 2] = s * Math.sin(a) * this.sp;
};
Gas.prototype.hit = function (w, x, y, z, now) {
  var m = this.wall === 'any' || w === this.wall;
  if (m) { this.ht.push(now); if (this.sound) pop(this.rate()); }
  if (REDUCE) return;
  var f = this.fl[this.fi++ % this.fl.length]; f.t = 0; f.s.position.set(x, y, z); f.s.visible = true;
};
Gas.prototype.rate = function () { return this.ht.length / 2; };
Gas.prototype.track = function (on) {
  if (on && !this.tr) {
    this.tr = new THREE.Mesh(SPH, mat(0xE5484D, { emissive: 0x550000, emissiveIntensity: 0.4, roughness: 0.3 }));
    this.trN = 60; this.trP = new Float32Array(this.trN * 3);
    for (var k = 0; k < this.trN; k++) { this.trP[k * 3] = this.p[0]; this.trP[k * 3 + 1] = this.p[1]; this.trP[k * 3 + 2] = this.p[2]; }
    var tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(this.trP, 3));
    this.trL = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: 0xE5484D, transparent: true, opacity: 0.8 })); this.trL.frustumCulled = false;
    this.g.add(this.tr); this.g.add(this.trL);
  }
  if (this.tr) { this.tr.visible = !!on; this.trL.visible = !!on; }
};
Gas.prototype.step = function (dt, now) {
  var p = this.p, v = this.v, b = this.b, r = this.pr, n = this.count, sh = this.shape;
  for (var i = 0; i < n; i++) {
    var j = i * 3, x = p[j] + v[j] * dt, y = p[j + 1] + v[j + 1] * dt, z = p[j + 2] + v[j + 2] * dt, d;
    if (sh === 'cyl') {
      var R = b.R - r, rr = x * x + z * z;
      if (rr > R * R) { var q = Math.sqrt(rr), nx = x / q, nz = z / q; d = v[j] * nx + v[j + 2] * nz; if (d > 0) { v[j] -= 2 * d * nx; v[j + 2] -= 2 * d * nz; this.hit('side', nx * b.R, y, nz * b.R, now); } x = nx * R; z = nz * R; }
      var lo = b.y0 + r, hi = Math.max(lo, b.y1 - r);
      if (y < lo) { y = lo; if (v[j + 1] < 0) { v[j + 1] = -v[j + 1]; this.hit('bottom', x, b.y0, z, now); } }
      if (y > hi) { y = hi; if (v[j + 1] > 0) { v[j + 1] = -v[j + 1]; this.hit('top', x, b.y1, z, now); } }
    } else if (sh === 'ell') {
      var A = Math.max(0.02, b.a - r), B = Math.max(0.02, b.b - r), C = Math.max(0.02, b.c - r), qq = x * x / (A * A) + y * y / (B * B) + z * z / (C * C);
      if (qq > 1) {
        var ex = x / (A * A), ey = y / (B * B), ez = z / (C * C), l = Math.hypot(ex, ey, ez); ex /= l; ey /= l; ez /= l;
        d = v[j] * ex + v[j + 1] * ey + v[j + 2] * ez; var sc = 1 / Math.sqrt(qq); x *= sc; y *= sc; z *= sc;
        if (d > 0) { v[j] -= 2 * d * ex; v[j + 1] -= 2 * d * ey; v[j + 2] -= 2 * d * ez; this.hit('shell', x + ex * r, y + ey * r, z + ez * r, now); }
      }
    } else {
      var P = [x, y, z], L = [b.x0 + r, b.y0 + r, b.z0 + r], H = [Math.max(b.x0 + r, b.x1 - r), b.y1 - r, b.z1 - r], N = ['x', 'y', 'z'];
      for (var k = 0; k < 3; k++) {
        if (P[k] < L[k]) { P[k] = L[k]; if (v[j + k] < 0) { v[j + k] = -v[j + k]; this.hit(N[k] + '0', P[0], P[1], P[2], now); } }
        if (P[k] > H[k]) { P[k] = H[k]; if (v[j + k] > 0) { v[j + k] = -v[j + k]; this.hit(N[k] + '1', P[0], P[1], P[2], now); } }
      }
      x = P[0]; y = P[1]; z = P[2];
    }
    p[j] = x; p[j + 1] = y; p[j + 2] = z;
    _p.set(x, y, z); _s.set(r, r, r); _m.compose(_p, _q0, _s); this.fill.setMatrixAt(i, _m); this.edge.setMatrixAt(i, _m);
    _d.set(-v[j], -v[j + 1], -v[j + 2]).normalize(); _q.setFromUnitVectors(UP, _d); _m.compose(_p, _q, ONE); this.tail.setMatrixAt(i, _m);
  }
  this.fill.count = this.edge.count = this.tail.count = n;
  this.fill.instanceMatrix.needsUpdate = this.edge.instanceMatrix.needsUpdate = this.tail.instanceMatrix.needsUpdate = true;
  while (this.ht.length && this.ht[0] < now - 2) this.ht.shift();
  for (var f = 0; f < this.fl.length; f++) { var F = this.fl[f]; if (F.t < 0.28) { F.t += dt; var kk = F.t / 0.28; F.s.material.opacity = Math.max(0, 1 - kk); F.s.scale.setScalar(r * (2.4 + 6 * kk)); if (kk >= 1) F.s.visible = false; } }
  if (this.tr && this.tr.visible) {
    this.tr.position.set(p[0], p[1], p[2]); this.tr.scale.setScalar(r * 1.3);
    this.trP.copyWithin(3, 0, (this.trN - 1) * 3); this.trP[0] = p[0]; this.trP[1] = p[1]; this.trP[2] = p[2];
    this.trL.geometry.attributes.position.needsUpdate = true;
  }
};

/* ---------- 공통 부품 ---------- */
function arrowMesh(len) {
  var g = new THREE.Group(), m = mat(ARW, { emissive: 0x7a3a00, emissiveIntensity: 0.25, roughness: 0.4 });
  var cone = mesh(new THREE.ConeGeometry(0.17, 0.32, 20), m, 0, 0.16, 0); cone.rotation.x = Math.PI;
  var sh = mesh(new THREE.CylinderGeometry(0.065, 0.065, len, 14), m, 0, 0.32 + len / 2, 0);
  g.add(cone, sh); return g;
}
function makeCyl(R, H, o) {
  o = o || {};
  var g = new THREE.Group();
  var tube = mesh(new THREE.CylinderGeometry(R, R, H, 56, 1, true), glass(0xCFE0FF, 0.17), 0, H / 2, 0); tube.renderOrder = 2; g.add(tube);
  var shine = mesh(new THREE.PlaneGeometry(0.09, H * 0.92), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }), -R * 0.55, H / 2, R * 0.84); shine.rotation.y = -0.6; g.add(shine);
  var rimM = mat(0x8E9BC4, { roughness: 0.3, metalness: 0.4 });
  [0, H].forEach(function (y) { var t = mesh(new THREE.TorusGeometry(R, 0.035, 10, 56), rimM, 0, y, 0); t.rotation.x = Math.PI / 2; g.add(t); });
  g.add(mesh(new THREE.CylinderGeometry(R * 1.12, R * 1.16, 0.16, 56), mat(o.base || 0x9ED9DF), 0, -0.08, 0));
  var piston = new THREE.Group(); g.add(piston);
  piston.add(mesh(new THREE.CylinderGeometry(R * 0.985, R * 0.985, 0.18, 56), mat(0x4A5270, { roughness: 0.35, metalness: 0.55 }), 0, 0.09, 0));
  piston.add(mesh(new THREE.CylinderGeometry(R * 0.9, R * 0.985, 0.05, 56), mat(0x7C86A8, { roughness: 0.3, metalness: 0.5 }), 0, 0.205, 0));
  var arrows = new THREE.Group(); arrows.position.y = 0.23; piston.add(arrows);
  return {
    g: g, piston: piston, set: function (y) { piston.position.y = y; },
    arrows: function (k) {
      if (arrows.userData.k === k) return; arrows.userData.k = k;
      while (arrows.children.length) arrows.remove(arrows.children[0]);
      ({ 0: [], 1: [0], 2: [-0.38, 0.38], 3: [-0.55, 0, 0.55], 4: [-0.66, -0.22, 0.22, 0.66] })[k].forEach(function (x) { var a = arrowMesh(0.75); a.position.x = x * R; arrows.add(a); });
    }
  };
}

/* ---------- 장면들 ---------- */
var SCENES = {};

// 201쪽 그림 7 — 1기압 · 2기압 · 4기압
SCENES.fig7 = {
  name: '그림 7 · 입자로 본 압력과 부피', page: '201쪽',
  caps: [
    '<b>처음</b>: 바깥에서 <b>2기압</b>으로 피스톤을 눌러요. 기체의 압력이 바깥 압력과 같아지는 곳에서 피스톤이 멈춰 있어요. 노란 입자가 피스톤에 부딪힐 때마다 반짝여요.',
    '<b>외부 압력이 작아질 때 (1기압)</b>: 피스톤이 올라가요. 입자가 움직일 공간이 <b>넓어져</b> 벽에 충돌하는 횟수가 <b>줄어들고</b>, 기체의 압력이 <b>작아져요</b>.',
    '<b>외부 압력이 커질 때 (4기압)</b>: 피스톤이 내려가요. 입자가 움직일 공간이 <b>좁아져</b> 벽에 충돌하는 횟수가 <b>늘어나고</b>, 기체의 압력이 <b>커져요</b>.',
    '빨간 입자 하나씩을 따라가 봐요. 세 용기 모두 입자의 <b>수 · 크기 · 운동 빠르기</b>(꼬리 길이)는 같아요. 달라진 것은 <b>움직일 공간</b>과 <b>충돌 횟수</b>뿐이에요.',
    '<table class="mo-tb"><tr><th></th><th>외부 압력이 작아질 때</th><th>외부 압력이 커질 때</th></tr><tr><th>기체의 부피</th><td>증가</td><td>감소</td></tr><tr><th>충돌 횟수</th><td>감소</td><td>증가</td></tr><tr><th>기체의 압력</th><td>감소</td><td>증가</td></tr></table>압력이 <b>2배</b>가 되면 부피는 <b>1/2배</b>: 기체의 압력과 부피는 <b>반비례</b>해요 (<b>보일 법칙</b>).'
  ],
  build: function (c) {
    var R = 1.0, H = 3.7, ref = 1.6, names = ['외부 압력이 작아질 때', '처음', '외부 압력이 커질 때'];
    c.blob(13, 3.2, 0, 0);
    var cols = [-3.7, 0, 3.7].map(function (x, i) {
      var cy = makeCyl(R, H); cy.g.position.x = x; c.root.add(cy.g); cy.arrows(2); cy.set(ref);
      var gas = c.gas(cy.g, { n: 30, shape: 'cyl', b: { R: R, y0: 0, y1: ref }, wall: 'top' });
      var top = c.label('<b class="mo-h' + (i === 1 ? '' : i === 0 ? ' lo' : ' hi') + '">' + names[i] + '</b>', cy.g, [0, H + 0.9, 0]);
      var gg = c.gauge(5, 1), info = c.label('', cy.g, [0, -0.3, 0], '0%'); info.className += ' mo-info'; info.appendChild(gg.el);
      var cnt = document.createElement('span'); cnt.className = 'mo-cnt'; info.appendChild(cnt);
      return { cy: cy, gas: gas, h: ref, ht: ref, vis: i === 1 ? 1 : 0, vt: i === 1 ? 1 : 0, top: top, info: info, gg: gg, cnt: cnt, pend: null };
    });
    c.sound(cols[1].gas);
    return {
      view: { look: [0, 1.75, 0], w: 6.0, h: 3.5, dir: [0, 0.2, 1] },
      step: function (k) {
        if (k === 1) { cols[0].vt = 1; cols[0].pend = { d: 0.8, ht: 3.2, k: 1 }; c.sound(cols[0].gas); }
        if (k === 2) { cols[2].vt = 1; cols[2].pend = { d: 0.8, ht: 0.8, k: 4 }; c.sound(cols[2].gas); }
        if (k === 3) cols.forEach(function (o) { o.gas.track(true); });
      },
      upd: function (dt) {
        cols.forEach(function (o) {
          o.vis += (o.vt - o.vis) * Math.min(1, dt * 4); o.cy.g.scale.setScalar(Math.max(0.001, o.vis)); o.cy.g.visible = o.vis > 0.01;
          o.top.style.opacity = o.info.style.opacity = o.vis > 0.5 ? 1 : 0;
          if (o.pend) { o.pend.d -= dt; if (o.pend.d <= 0) { o.ht = o.pend.ht; o.cy.arrows(o.pend.k); o.pend = null; } }
          o.h += (o.ht - o.h) * Math.min(1, dt * 1.6); o.gas.b.y1 = o.h; o.cy.set(o.h);
          o.gg.set(2 * ref / o.h); o.cnt.innerHTML = '피스톤 충돌<br><b>' + Math.round(o.gas.rate()) + '회/초</b>';
        });
      }
    };
  }
};

// 3차시 끝 — 다음 여행지(4차시) 예고: 그림 7의 세 실린더가 열리자마자 움직인다
SCENES.preview = {
  name: '다음 여행지 예고', page: '다음 시간 · 4차시',
  caps: [
    '<b>다음 여행지 예고 ✈️ 하늘과 바다</b> — 오늘은 우리가 직접 피스톤을 밀어 부피를 바꿨어요. 다음 시간에는 <b>바깥 압력</b>을 바꿔 볼 거예요.',
    '바깥 압력을 <b>1기압</b>으로 줄였더니 피스톤이 올라가고, <b>4기압</b>으로 키웠더니 내려가서 <b>저기서 멈췄어요</b>. 왜 하필 저 자리에서 멈췄을까요?',
    '그리고 점핑 볼, 잠수부의 공기 방울, 비행기에서 먹먹해지는 귀… <b>보일 법칙</b>이 우리 생활 어디에 숨어 있는지도 찾아봐요!'
  ],
  build: function (c) {
    var D = SCENES.fig7.build(c);
    D.step(1); D.step(2);
    D.step = function () { };
    return D;
  }
};

// 201쪽 스스로 확인 2 — 추를 매단 농구공
SCENES.ball = {
  name: '깊은 바다 속 농구공', page: '201쪽 스스로 확인',
  caps: [
    '농구공에 추를 매달아 깊은 바닷물 속에 넣어요. 공 속 기체의 <b>부피</b>와 <b>압력</b>은 어떻게 달라질까요?',
    '깊이 내려갈수록 <b>수압</b>(물의 압력)이 커져서 공을 누르는 <b>바깥 압력이 커져요</b>. 10 m 내려갈 때마다 약 1기압씩 커져요.',
    '그래서 공의 <b>부피가 작아지고</b>, 공 속 입자가 벽에 <b>더 자주 충돌</b>해 공 속 기체의 <b>압력이 커져요</b>.',
    '공 속 기체의 압력이 바깥(물)의 압력과 <b>같아질 때까지</b> 부피가 줄어들어요. 공 속 입자의 수 · 크기 · 운동 빠르기는 그대로! <small>실제 농구공은 고무가 단단해 이보다 덜 줄어들어요. 변화를 크게 그렸어요.</small>'
  ],
  build: function (c) {
    var W = c.water(4.3, -4.4);
    var g = new THREE.Group(); c.root.add(g);
    var skin = new THREE.Group(); g.add(skin);
    skin.add(mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ color: 0xE8743B, transparent: true, opacity: 0.4, roughness: 0.6, depthWrite: false, side: THREE.DoubleSide })));
    var sm = mat(0x2A1A10);
    [[Math.PI / 2, 0], [0, 0], [0, Math.PI / 2]].forEach(function (r) { var t = mesh(new THREE.TorusGeometry(1.002, 0.018, 8, 64), sm); t.rotation.set(r[0], r[1], 0); skin.add(t); });
    var gas = c.gas(g, { n: 30, shape: 'ell', b: { a: 0.9, b: 0.9, c: 0.9 }, pr: 0.075, wall: 'any' }); c.sound(gas);
    var hang = new THREE.Group(); g.add(hang); var metal = mat(0x6B7280, { metalness: 0.7, roughness: 0.35 });
    for (var k = 0; k < 6; k++) { var lk = mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 16), metal, 0, -0.12 - k * 0.2, 0); lk.rotation.y = k % 2 ? Math.PI / 2 : 0; lk.scale.y = 1.4; hang.add(lk); }
    hang.add(mesh(new THREE.BoxGeometry(0.8, 0.62, 0.8), metal, 0, -1.6, 0));
    var lab = c.label('', g, [1.6, 0.35, 0], '-50%', 'l'); lab.className += ' mo-info';
    var gg = c.gauge(5, 1); lab.appendChild(gg.el); var tx = document.createElement('span'); tx.className = 'mo-cnt'; lab.appendChild(tx);
    var dep = 0, dT = 0;
    return {
      view: { look: [0, 0.4, 0], w: 4.2, h: 4.4, dir: [0, 0.06, 1] },
      step: function (k) { if (k >= 1) dT = 30; },
      upd: function (dt) {
        dep = Math.min(dT, dep + dt * 5.5); if (dT < dep) dep = dT;
        var P = 1 + dep / 10, r = 1.15 * Math.pow(P, -1 / 3);
        g.position.y = 3.0 - dep / 30 * 4.6; skin.scale.setScalar(r); gas.b.a = gas.b.b = gas.b.c = r - 0.03; hang.position.y = -r;
        gg.set(P); tx.innerHTML = '깊이 <b>' + dep.toFixed(0) + ' m</b><br>공의 부피 <b>' + (100 / P).toFixed(0) + '%</b>';
        W.sway(dt);
      }
    };
  }
};

// 202쪽 — 운동화 공기 주머니와 구두
SCENES.shoe = {
  name: '운동화 공기 주머니', page: '202쪽',
  caps: [
    '농구를 하다가 점프한 뒤 바닥에 내려와요. 운동화와 구두 중 어떤 신발이 좋을까요?',
    '<b>운동화</b>로 착지: 발이 공기 주머니를 누르면 <b>부피가 작아지고</b>, 입자가 더 자주 충돌해 <b>압력이 커져요</b>. 커진 압력이 발을 받쳐 주며 <b>충격을 줄여요</b>.',
    '<b>구두</b>로 착지: 공기 주머니가 없어서 충격이 <b>그대로</b> 발에 전해져요. “충격이 세게 오네!”',
    '발을 떼면 누르던 압력이 없어져, 공기 주머니 속 기체가 다시 <b>원래 부피</b>로 돌아가요. 그래서 여러 번 뛰어도 계속 충격을 받아 줘요.'
  ],
  ctl: [['👟 운동화 착지', 'sn'], ['👞 구두 착지', 'dr']],
  build: function (c) {
    c.ground(0x7FB6E0, 16, 9); c.blob(10, 3.5, 0, 0);
    var leg = mat(0xF1C6A6, { roughness: 0.7 }), sock = mat(0xffffff);
    function legs(p, y) { p.add(mesh(new THREE.CylinderGeometry(0.34, 0.3, 2.0, 24), leg, -0.55, y + 1.15, 0)); p.add(mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.32, 24), sock, -0.55, y + 0.22, 0)); }
    // 운동화
    var sn = new THREE.Group(); sn.position.x = -2.4; c.root.add(sn);
    var snUp = new THREE.Group(); sn.add(snUp);
    var heel = mesh(new THREE.BoxGeometry(1.3, 0.55, 1.08), glass(0xffffff, 0.3), -0.65, 0.275, 0); sn.add(heel);
    sn.add(mesh(new THREE.BoxGeometry(1.5, 0.42, 1.08), mat(0xF4F4F4), 0.75, 0.21, 0));
    sn.add(mesh(new THREE.BoxGeometry(2.86, 0.06, 1.12), mat(0x333344), 0.05, 0.03, 0));
    var pocket = mesh(new THREE.SphereGeometry(1, 32, 16), glass(0x8FD3FF, 0.35), -0.65, 0.3, 0); pocket.scale.set(0.6, 0.22, 0.46); sn.add(pocket);
    var pg = new THREE.Group(); pg.position.set(-0.65, 0.3, 0); sn.add(pg);
    var gas = c.gas(pg, { n: 24, shape: 'ell', b: { a: 0.6, b: 0.22, c: 0.46 }, pr: 0.05, speed: 2.2, wall: 'any' }); c.sound(gas);
    var red = mat(0xE5484D, { roughness: 0.45 });
    snUp.add(mesh(new THREE.BoxGeometry(2.0, 0.85, 1.05), red, -0.2, 0.98, 0));
    var toe = mesh(new THREE.SphereGeometry(1, 24, 16), red, 0.85, 0.85, 0); toe.scale.set(0.62, 0.42, 0.52); snUp.add(toe);
    for (var i = 0; i < 4; i++) snUp.add(mesh(new THREE.BoxGeometry(0.05, 0.04, 0.6), sock, 0.05 + i * 0.22, 1.42 - i * 0.05, 0));
    legs(snUp, 1.2);
    // 구두
    var dr = new THREE.Group(); dr.position.x = 2.4; c.root.add(dr);
    var brown = mat(0x5A2E14, { roughness: 0.25, metalness: 0.1 }), dsole = mat(0x2B1609);
    dr.add(mesh(new THREE.BoxGeometry(0.5, 0.42, 0.9), dsole, -1.05, 0.21, 0)); dr.add(mesh(new THREE.BoxGeometry(1.9, 0.12, 1.0), dsole, 0.35, 0.06, 0));
    dr.add(mesh(new THREE.BoxGeometry(2.6, 0.08, 1.02), dsole, 0.05, 0.46, 0));
    dr.add(mesh(new THREE.BoxGeometry(2.0, 0.75, 1.0), brown, -0.25, 0.86, 0));
    var dtoe = mesh(new THREE.SphereGeometry(1, 24, 16), brown, 0.75, 0.62, 0); dtoe.scale.set(0.7, 0.32, 0.5); dr.add(dtoe);
    legs(dr, 1.0);
    var ring = mesh(new THREE.RingGeometry(0.9, 1.05, 48), new THREE.MeshBasicMaterial({ color: 0xE5484D, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }), 2.4, 0.02, 0); ring.rotation.x = -Math.PI / 2; c.root.add(ring);
    var lab1 = c.label('', sn, [0, 3.6, 0]), lab2 = c.label('', dr, [0, 3.4, 0]); lab1.className += ' mo-pop'; lab2.className += ' mo-pop bad';
    var info = c.label('', sn, [-0.65, -0.35, 0], '0%'); info.className += ' mo-info'; var gg = c.gauge(3, 1); info.appendChild(gg.el);
    var A = { t: 9 }, Bd = { t: 9 }, shake = 0;
    function drop(o) { o.t = 0; }
    function yOf(t) { return t < 0.55 ? 2.4 * (1 - (t / 0.55) * (t / 0.55)) : 0; }
    return {
      view: { look: [0, 1.25, 0], w: 4.8, h: 2.5, dir: [0.12, 0.32, 1] },
      act: function (a) { if (a === 'sn') drop(A); if (a === 'dr') drop(Bd); },
      step: function (k) { if (k === 1) drop(A); if (k === 2) drop(Bd); if (k === 3) drop(A); },
      upd: function (dt) {
        A.t += dt; Bd.t += dt;
        var tA = A.t - 0.55, cm = tA < 0 ? 0 : tA < 0.16 ? ease(tA / 0.16) : tA < 0.5 ? 1 : tA < 0.9 ? 1 - ease((tA - 0.5) / 0.4) : 0;
        if (A.t > 6) cm = 0;
        sn.position.y = A.t < 6 ? yOf(A.t) : 0;
        var b = 0.22 * (1 - 0.5 * cm); pocket.scale.y = b; gas.b.b = b; heel.scale.y = 1 - 0.45 * cm; heel.position.y = 0.275 * (1 - 0.45 * cm); pocket.position.y = pg.position.y = 0.3 - 0.12 * cm;
        snUp.position.y = -0.25 * cm; gg.set(0.22 / b);
        lab1.innerHTML = tA > 0 && tA < 1.2 ? '푹신! 공기 주머니가 충격을 받아 줘요' : ''; lab1.style.opacity = lab1.innerHTML ? 1 : 0;
        dr.position.y = Bd.t < 6 ? yOf(Bd.t) : 0;
        var tB = Bd.t - 0.55;
        if (tB > 0 && tB < dt + 0.001) shake = 0.35;
        shake = Math.max(0, shake - dt);
        c.cam.position.x += (Math.random() - 0.5) * shake * 0.5; c.cam.position.y += (Math.random() - 0.5) * shake * 0.5;
        ring.material.opacity = tB > 0 && tB < 0.6 ? 0.9 * (1 - tB / 0.6) : 0; ring.scale.setScalar(1 + Math.max(0, tB) * 3);
        lab2.innerHTML = tB > 0 && tB < 1.2 ? '쿵! 충격이 그대로 와요' : ''; lab2.style.opacity = lab2.innerHTML ? 1 : 0;
      }
    };
  }
};

// 203쪽 — 점핑 볼 (호핑 볼)
SCENES.pogo = {
  name: '점핑 볼 · 호핑 볼', page: '203쪽',
  caps: [
    '점핑 볼에 올라타 뛰어 볼까요? 공 속에는 기체가 들어 있어요.',
    '올라타서 내려오면 공이 눌려 <b>부피가 작아지고</b>, 공 속 입자가 벽에 <b>더 자주 충돌</b>해 공 속 기체의 <b>압력이 커져요</b>.',
    '커진 압력 때문에 공이 <b>밖으로 팽창하려는 힘</b>이 작용해, 다시 <b>위로 튀어 올라요</b>. ‘🐢 느리게’를 눌러 천천히 보세요.',
    '<b>스스로 확인 (203쪽)</b>: 아이가 <b>호핑 볼</b>에 올라타서 공을 눌렀을 때, 호핑 볼 속 기체의 압력은? → <b>커진다</b>. 점핑 볼과 같은 까닭이에요.'
  ],
  ctl: [['🐢 느리게', 'slow']],
  build: function (c) {
    c.ground(0xBFD7EA, 16, 9); var sh = c.blob(3.2, 3.2, 0, 0);
    var R0 = 1.1, bg = new THREE.Group(); c.root.add(bg);
    var ball = mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ color: 0xFF4FA3, transparent: true, opacity: 0.42, roughness: 0.3, depthWrite: false, side: THREE.DoubleSide })); bg.add(ball);
    var gas = c.gas(bg, { n: 34, shape: 'ell', b: { a: 1, b: 1, c: 1 }, pr: 0.075, wall: 'any' }); c.sound(gas);
    var rider = new THREE.Group(); c.root.add(rider);
    var ringM = mat(0x2B2F45, { roughness: 0.4 }), tor = mesh(new THREE.TorusGeometry(R0 + 0.12, 0.09, 12, 64), ringM); tor.rotation.x = Math.PI / 2; rider.add(tor);
    var shoe = mat(0x2F4BD8), skin = mat(0xF1C6A6, { roughness: 0.7 }), pad = mat(0xF2F2F2), pants = mat(0x3B82C4);
    [-1, 1].forEach(function (s) {
      rider.add(mesh(new THREE.BoxGeometry(0.42, 0.06, 0.55), ringM, s * (R0 + 0.2), 0.08, 0));
      rider.add(mesh(new THREE.BoxGeometry(0.4, 0.22, 0.7), shoe, s * (R0 + 0.2), 0.22, 0.05));
      rider.add(mesh(new THREE.CylinderGeometry(0.15, 0.14, 1.1, 16), skin, s * (R0 + 0.15), 0.88, 0));
      rider.add(mesh(new THREE.SphereGeometry(0.2, 16, 12), pad, s * (R0 + 0.15), 1.25, 0.1));
      rider.add(mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.9, 16), pants, s * (R0 + 0.05), 1.85, 0));
    });
    var info = c.label('', bg, [R0 + 1.7, 0, 0], '-50%', 'l'); info.className += ' mo-info'; var gg = c.gauge(2, 2); info.appendChild(gg.el); var tx = document.createElement('span'); tx.className = 'mo-cnt'; info.appendChild(tx);
    var pop1 = c.label('', bg, [0, -1.4, 0]); pop1.className += ' mo-pop';
    var run = false, ts = 1, T = 0;
    return {
      view: { look: [0, 1.9, 0], w: 3.4, h: 2.7, dir: [0, 0.22, 1] },
      act: function (a, b) { if (a === 'slow') { ts = ts === 1 ? 0.3 : 1; b.classList.toggle('on', ts < 1); run = true; } },
      step: function (k) { if (k >= 1) run = true; },
      speed: function () { return ts; },
      upd: function (dt) {
        if (run) T += dt;
        var t = T % 1.45, s = 1, y;
        if (!run) { y = R0; }
        else if (t < 0.45) { s = 1 - 0.36 * Math.sin(Math.PI * t / 0.45); y = R0 * s; }
        else { y = R0 + 1.5 * Math.sin(Math.PI * (t - 0.45) / 1.0); }
        var rx = R0 * (1 + 0.27 * (1 - s)), ry = R0 * s;
        bg.position.y = y; ball.scale.set(rx, ry, rx); gas.b.a = gas.b.c = rx - 0.03; gas.b.b = ry - 0.03;
        rider.position.y = y; sh.scale.setScalar(1 - Math.min(0.5, (y - R0) / 3));
        var P = (R0 * R0 * R0) / (rx * rx * ry); gg.set(P);
        tx.innerHTML = '공의 부피 <b>' + (100 / P).toFixed(0) + '%</b>';
        pop1.innerHTML = run && t < 0.45 ? '부피 ↓ 압력 ↑ → 튕겨 올라요!' : ''; pop1.style.opacity = pop1.innerHTML ? 1 : 0;
      }
    };
  }
};

// 203쪽 — 잠수부의 날숨 기포
SCENES.diver = {
  name: '잠수부의 날숨 기포', page: '203쪽',
  caps: [
    '바닷속 깊은 곳에서 잠수부가 숨을 내쉬어요. 기포가 수면으로 올라가며 어떻게 변할까요?',
    '수면 가까이 올라갈수록 위에 있는 물이 적어져 <b>수압</b>(물의 압력)이 <b>낮아져요</b>.',
    '기포를 누르는 압력이 작아지니, 기포 속 기체의 <b>부피가 점점 커져요</b>.',
    '빨간 입자를 따라가 봐요. 기포 속 입자의 <b>수 · 크기 · 운동 빠르기</b>는 그대로이고, 부피가 커져 벽에 충돌하는 횟수가 <b>줄어들어요</b>. (205쪽 궁금증 해결: 기포의 크기가 <b>커진다</b>)'
  ],
  build: function (c) {
    var yS = 4.3, yB = -3.4, W = c.water(yS, -4.4);
    var dv = new THREE.Group(); dv.position.set(-2.9, -3.0, 0); dv.rotation.z = 0.35; c.root.add(dv);
    var suit = mat(0x1E2230, { roughness: 0.55 });
    var body = mesh(new THREE.CylinderGeometry(0.33, 0.28, 1.5, 20), suit); body.rotation.z = Math.PI / 2; dv.add(body);
    var tank = mesh(new THREE.CylinderGeometry(0.17, 0.17, 1.0, 20), mat(0xFFD43B, { metalness: 0.3, roughness: 0.35 }), -0.05, 0.38, 0); tank.rotation.z = Math.PI / 2; dv.add(tank);
    dv.add(mesh(new THREE.SphereGeometry(0.27, 20, 16), suit, 0.95, 0.08, 0));
    dv.add(mesh(new THREE.BoxGeometry(0.12, 0.2, 0.32), glass(0x7FDBFF, 0.75), 1.18, 0.12, 0));
    [-0.15, 0.15].forEach(function (z) { var fin = mesh(new THREE.BoxGeometry(0.6, 0.04, 0.26), mat(0x2F4BD8), -1.05, -0.05, z); fin.rotation.z = -0.3; dv.add(fin); });
    var mouth = new THREE.Vector3(1.25, 0.0, 0);
    var bm = new THREE.MeshStandardMaterial({ color: 0xE8FAFF, transparent: true, opacity: 0.5, roughness: 0.05, metalness: 0.2, depthWrite: false });
    var small = []; for (var i = 0; i < 16; i++) { var s = mesh(new THREE.SphereGeometry(1, 16, 12), bm); s.visible = false; c.root.add(s); small.push({ m: s, y: 0, x: 0, z: 0, ph: Math.random() * 6, on: false }); }
    var bb = new THREE.Group(); c.root.add(bb);
    var shell = mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.MeshStandardMaterial({ color: 0xDDF6FF, transparent: true, opacity: 0.22, roughness: 0.02, metalness: 0.3, depthWrite: false, side: THREE.DoubleSide })); bb.add(shell);
    var gas = c.gas(bb, { n: 30, shape: 'ell', b: { a: 0.6, b: 0.6, c: 0.6 }, pr: 0.06, speed: 2.6, wall: 'any' }); c.sound(gas);
    var info = c.label('', bb, [1.35, 0, 0], '-50%', 'l'); info.className += ' mo-info'; var gg = c.gauge(4, 1); info.appendChild(gg.el); var tx = document.createElement('span'); tx.className = 'mo-cnt'; info.appendChild(tx);
    var run = false, T = 0, emit = 0, w0 = new THREE.Vector3();
    function depth(y) { return clamp((yS - y) / (yS - yB) * 20, 0, 20); }
    return {
      view: { look: [0, 0.35, 0], w: 4.6, h: 4.5, dir: [0, 0.05, 1] },
      step: function (k) { if (k >= 1) run = true; if (k === 3) gas.track(true); },
      upd: function (dt) {
        W.sway(dt); dv.position.y = -3.0 + Math.sin(T * 0.8) * 0.06; T += dt;
        dv.updateMatrixWorld(); w0.copy(mouth).applyMatrix4(dv.matrixWorld);
        if (run) { emit += dt; if (emit > 0.22) { emit = 0; var b = small.filter(function (q) { return !q.on; })[0]; if (b) { b.on = true; b.x = w0.x; b.y = w0.y; b.z = (Math.random() - 0.5) * 0.3; b.m.visible = true; } } }
        small.forEach(function (q) { if (!q.on) return; q.y += dt * 1.3; q.ph += dt * 3; var P = 1 + depth(q.y) / 10, r = 0.07 * Math.pow(3 / P, 1 / 3); q.m.position.set(q.x + Math.sin(q.ph) * 0.12 + (q.y - w0.y) * 0.08, q.y, q.z); q.m.scale.setScalar(r); if (q.y > yS - 0.1) { q.on = false; q.m.visible = false; } });
        var cyc = run ? (T * 0.11) % 1 : 0, f = Math.min(1, cyc / 0.9), by = w0.y + 0.7 + f * (yS - 1.0 - w0.y - 0.7);
        bb.position.set(-1.4 + f * 2.2, by, 0); bb.visible = !run || cyc < 0.97;
        var P = 1 + depth(by) / 10, r = 0.58 * Math.pow(3 / P, 1 / 3);
        shell.scale.setScalar(r); gas.b.a = gas.b.b = gas.b.c = r - 0.02;
        gg.set(P); tx.innerHTML = '깊이 <b>' + depth(by).toFixed(0) + ' m</b><br>기포의 부피 <b>×' + (3 / P).toFixed(1) + '</b>';
      }
    };
  }
};

// 203쪽 — 비행기 이륙 · 고속 승강기에서 귀가 먹먹
SCENES.ear = {
  name: '비행기 이륙 · 고속 승강기', page: '203쪽',
  caps: [
    '귀 속을 크게 확대했어요. 왼쪽은 바깥과 이어진 <b>귀 통로</b>, 가운데 분홍 막이 <b>고막</b>, 오른쪽은 고막 안쪽에 갇힌 <b>공기</b>예요. 지금은 안팎의 압력이 같아요.',
    '비행기가 이륙해 높이 올라갈수록 <b>대기압</b>(바깥 압력)이 <b>낮아져요</b>. 귀 통로 쪽 입자가 줄어 고막에 부딪히는 횟수가 줄어들어요.',
    '고막 안쪽 공기의 압력이 바깥보다 커서 고막을 <b>밖으로 밀어내요</b>. 고막 안쪽 공기의 <b>부피가 늘어나면서</b> 고막이 부풀어 <b>귀가 먹먹</b>해져요.',
    '<b>스스로 확인 (203쪽)</b>: <b>고속 승강기</b>를 타고 높이 올라갈 때도 똑같아요. 위의 ‘🛗 고속 승강기’를 눌러 보세요. 높이 변화가 작아 비행기보다 덜하지만, 빠르게 올라가 귀가 먹먹해져요.',
    '침을 삼키거나 하품을 하면 고막 안쪽과 목을 잇는 통로가 열려 안쪽 공기 일부가 빠져나가요. 안팎의 압력이 같아지면 고막이 제자리로 돌아와 괜찮아져요. <small>고막이 부푼 정도는 눈에 잘 보이도록 크게 그렸어요.</small>'
  ],
  ctl: [['✈️ 비행기', 'plane'], ['🛗 고속 승강기', 'lift']],
  build: function (c) {
    var skinM = glass(0xF5C6B0, 0.2);
    var canal = mesh(new THREE.CylinderGeometry(1.25, 1.25, 4.4, 48, 1, true), skinM, -2.2, 0, 0); canal.rotation.z = Math.PI / 2; canal.renderOrder = 2; c.root.add(canal);
    var cham = mesh(new THREE.BoxGeometry(3.0, 2.5, 2.5), glass(0xF3E1C4, 0.16), 1.5, 0, 0); cham.renderOrder = 2; c.root.add(cham);
    var edges = new THREE.LineSegments(new THREE.EdgesGeometry(cham.geometry), new THREE.LineBasicMaterial({ color: 0xC9A97A })); edges.position.copy(cham.position); c.root.add(edges);
    var rim = mesh(new THREE.TorusGeometry(1.18, 0.07, 12, 56), mat(0xD98C8C)); rim.rotation.y = Math.PI / 2; c.root.add(rim);
    var capG = new THREE.SphereGeometry(1.15, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2); capG.rotateZ(Math.PI / 2);
    var drum = mesh(capG, new THREE.MeshStandardMaterial({ color: 0xF29C9C, transparent: true, opacity: 0.8, roughness: 0.4, side: THREE.DoubleSide })); c.root.add(drum);
    c.blob(9, 3, 0, -1.6);
    var out = c.gas(c.root, { n: 36, shape: 'box', b: { x0: -4.4, x1: -0.05, y0: -0.86, y1: 0.86, z0: -0.86, z1: 0.86 }, pr: 0.075, wall: 'x1' });
    var inn = c.gas(c.root, { n: 30, shape: 'box', b: { x0: 0, x1: 2.9, y0: -1.12, y1: 1.12, z0: -1.12, z1: 1.12 }, pr: 0.075, wall: 'x0' }); c.sound(inn);
    // 작은 비행기와 승강기
    var plane = new THREE.Group(), wm = mat(0xffffff, { roughness: 0.35 }), bl = mat(0x2F4BD8);
    var fu = mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.6, 16), wm); fu.rotation.z = Math.PI / 2; plane.add(fu);
    var nose = mesh(new THREE.ConeGeometry(0.16, 0.35, 16), wm, 0.97, 0, 0); nose.rotation.z = -Math.PI / 2; plane.add(nose);
    plane.add(mesh(new THREE.BoxGeometry(0.42, 0.04, 1.5), bl, 0.05, -0.02, 0)); plane.add(mesh(new THREE.BoxGeometry(0.3, 0.42, 0.04), bl, -0.72, 0.2, 0)); plane.add(mesh(new THREE.BoxGeometry(0.22, 0.03, 0.6), bl, -0.72, 0.02, 0));
    plane.position.set(-3.3, 1.9, -1.8); plane.scale.setScalar(0.7); c.root.add(plane);
    var lift = new THREE.Group(); lift.add(mesh(new THREE.BoxGeometry(0.7, 0.95, 0.7), glass(0x9AD0FF, 0.5))); lift.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.7, 0.95, 0.7)), new THREE.LineBasicMaterial({ color: INK })));
    lift.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 3, 6), mat(0x555555), 0, 1.95, 0)); lift.position.set(-3.3, 1.9, -1.8); lift.visible = false; c.root.add(lift);
    c.label('<b class="mo-h">바깥 공기 (귀 통로)</b>', null, [-2.4, 1.55, 0]); c.label('<b class="mo-h hi">고막</b>', null, [0, 1.6, 0]); c.label('<b class="mo-h">고막 안쪽 공기</b>', null, [1.5, 1.55, 0]);
    var i1 = c.label('', null, [-2.3, -1.35, 0], '0%'), i2 = c.label('', null, [1.5, -1.5, 0], '0%'); i1.className += ' mo-info'; i2.className += ' mo-info';
    var g1 = c.gauge(1, 2), g2 = c.gauge(1, 2); i1.appendChild(g1.el); i2.appendChild(g2.el); var t1 = document.createElement('span'); t1.className = 'mo-cnt'; i1.appendChild(t1);
    var mode = 'plane', f = 0, fT = 0, eq = 0, eqT = 0, bul = 0.03;
    return {
      view: { look: [-0.7, 0.15, 0], w: 4.6, h: 2.95, dir: [0.18, 0.32, 1] },
      act: function (a, b) { mode = a; f = 0; eq = 0; eqT = 0; inn.count = 30; plane.visible = a === 'plane'; lift.visible = a === 'lift'; fT = 1; b.parentNode.querySelectorAll('[data-mo="plane"],[data-mo="lift"]').forEach(function (x) { x.classList.toggle('on', x === b); }); },
      step: function (k) { if (k >= 1) fT = 1; if (k === 3) { mode = 'lift'; f = 0; eq = 0; eqT = 0; inn.count = 30; plane.visible = false; lift.visible = true; } if (k === 4) eqT = 1; },
      upd: function (dt) {
        f = Math.min(fT, f + dt / 5); eq += (eqT - eq) * Math.min(1, dt * 1.2);
        var Pout = mode === 'plane' ? 1 - 0.25 * ease(f) : 1 - 0.06 * ease(f), hgt = mode === 'plane' ? 2400 * ease(f) : 500 * ease(f);
        var Pin0 = Pout + (1 - Pout) * 0.55, Pin = Pin0 + (Pout - Pin0) * eq;
        var target = Math.min(0.9, (1 - Pout) * (mode === 'plane' ? 3.4 : 11)) * (1 - eq);
        bul += (Math.max(0.03, target) - bul) * Math.min(1, dt * 3);
        drum.scale.set(bul / 1.15, 1, 1); drum.position.x = 0;
        out.count = Math.round(36 * Pout); out.b.x1 = -0.05 - bul * 0.55; inn.b.x0 = -bul * 0.55;
        inn.count = Math.round(30 - (30 - 30 * Pout) * eq);
        plane.position.y = lift.position.y = 1.9 + 0.9 * ease(f); plane.rotation.z = mode === 'plane' && f > 0 && f < 1 ? 0.25 : 0;
        g1.set(Pout); g2.set(Pin); t1.innerHTML = (mode === 'plane' ? '✈️ 높이 ' : '🛗 높이 ') + '<b>' + Math.round(hgt).toLocaleString() + ' m</b>';
      }
    };
  }
};

// 203쪽 — 압축 천연가스(CNG) 버스
SCENES.cng = {
  name: '압축 천연가스(CNG) 버스', page: '203쪽',
  caps: [
    '천연가스 버스는 지붕 위 가스통에 연료를 싣고 다녀요. 아래는 가스통 속을 크게 본 모습이에요. 많은 연료를 작은 통에 실으려면 어떻게 할까요?',
    '피스톤으로 <b>큰 압력</b>을 가하면 기체의 <b>부피가 작아져요</b>. 입자 수는 그대로예요.',
    '같은 수의 입자가 좁은 공간에 모여 벽에 <b>아주 자주 충돌</b>해요. 그래서 가스통 속 기체의 <b>압력이 매우 커요</b>.',
    '실제 CNG 가스통은 약 <b>200기압</b>으로 압축해서 저장해요. 그 큰 압력을 견디도록 아주 튼튼하게 만들어요.'
  ],
  ctl: [['⬅️ 압축하기', 'go'], ['↔️ 원래대로', 'back']],
  build: function (c) {
    var L0 = 7.6, R = 0.95;
    var cy = makeCyl(R, 8.0, { base: 0xA7B4CC }); cy.g.rotation.z = -Math.PI / 2; cy.g.position.set(-4.0, 0.2, 0); c.root.add(cy.g); cy.arrows(3); cy.set(L0);
    var gas = c.gas(cy.g, { n: 48, shape: 'cyl', b: { R: R, y0: 0, y1: L0 }, wall: 'top' }); c.sound(gas);
    c.blob(10, 2.6, 0, 0, -0.85);
    var bus = new THREE.Group(); bus.position.set(0.4, 2.55, -2.6); bus.scale.setScalar(0.62); c.root.add(bus);
    bus.add(mesh(new THREE.BoxGeometry(5.0, 1.5, 1.5), mat(0x2FA36B, { roughness: 0.45 }), 0, 0.95, 0));
    bus.add(mesh(new THREE.BoxGeometry(4.7, 0.55, 1.52), mat(0x1B2A3A, { roughness: 0.15, metalness: 0.3 }), 0.05, 1.25, 0));
    bus.add(mesh(new THREE.BoxGeometry(5.0, 0.14, 1.5), mat(0xFFD43B), 0, 0.55, 0));
    [[-1.6, 0.76], [1.6, 0.76], [-1.6, -0.76], [1.6, -0.76]].forEach(function (p) { var w = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 20), mat(0x222222), p[0], 0.32, p[1]); w.rotation.x = Math.PI / 2; bus.add(w); });
    for (var i = 0; i < 3; i++) { var tk = mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.6, 18), mat(0xC9D2E3, { metalness: 0.6, roughness: 0.3 }), -0.6, 1.92, -0.45 + i * 0.45); tk.rotation.z = Math.PI / 2; bus.add(tk); }
    var cngT = canvasTex(256, 96, function (g) { g.fillStyle = '#ffffff'; g.font = '900 64px "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CNG', 128, 52); });
    bus.add(mesh(new THREE.PlaneGeometry(1.4, 0.52), new THREE.MeshBasicMaterial({ map: cngT, transparent: true }), 1.2, 0.85, 0.76));
    c.label('<b class="mo-h">지붕 위 가스통</b>', bus, [0, 3.2, 0]);
    var info = c.label('', null, [3.6, 1.8, 0], '0%'); info.className += ' mo-info'; var gg = c.gauge(10, 1); info.appendChild(gg.el); var tx = document.createElement('span'); tx.className = 'mo-cnt'; info.appendChild(tx);
    c.label('<b class="mo-h">가스통 속을 크게 본 모습</b>', null, [-1.6, -1.35, 0]);
    var L = L0, LT = L0;
    return {
      view: { look: [0, 0.9, -0.6], w: 4.7, h: 2.9, dir: [0, 0.25, 1] },
      act: function (a) { LT = a === 'go' ? 0.95 : L0; },
      step: function (k) { if (k >= 1) LT = 0.95; },
      upd: function (dt) {
        L += (LT - L) * Math.min(1, dt * 0.9); gas.b.y1 = L; cy.set(L);
        var P = L0 / L; gg.set(P); tx.innerHTML = '부피 <b>' + (100 / P).toFixed(0) + '%</b> · 충돌 <b>' + Math.round(gas.rate()) + '회/초</b>';
      }
    };
  }
};

// 203쪽 — 스프레이
SCENES.spray = {
  name: '스프레이', page: '203쪽',
  caps: [
    '스프레이 캔을 반으로 잘라 속을 보았어요. 아래는 <b>액체</b>(분홍), 위에는 <b>압축된 기체</b>가 들어 있어요. 기체 입자가 액체 면을 세게 누르고 있어요.',
    '버튼을 누르면 기체가 액체를 눌러 관을 따라 <b>밖으로 밀어내요</b>. ‘칙—’ 하고 뿜어져요.',
    '액체가 빠져나간 만큼 기체가 차지하는 공간이 넓어져요. 기체의 <b>부피가 커지면</b> 입자의 충돌 횟수가 줄어 <b>압력이 작아져요</b>.',
    '압력이 작아질수록 액체가 <b>점점 약하게</b> 뿜어져요. 압력이 바깥과 비슷해지면 더 나오지 않아요. 스프레이도 <b>보일 법칙</b>을 이용한 거예요!'
  ],
  ctl: [['💨 누르고 있으면 칙—', 'hold'], ['🆕 새 캔', 'new']],
  build: function (c) {
    var H = 3.0, R = 0.82, x0 = -1.5, P0 = 3, hl0 = 1.9, hl = hl0;
    c.ground(0xD9DEE8, 16, 9); c.blob(2.6, 2.6, x0, 0);
    var can = new THREE.Group(); can.position.x = x0; c.root.add(can);
    var back = mesh(new THREE.CylinderGeometry(R, R, H, 48, 1, true, Math.PI / 2, Math.PI), mat(0xB8C0D0, { metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide }), 0, H / 2, 0); can.add(back);
    var front = mesh(new THREE.CylinderGeometry(R, R, H, 48, 1, true), glass(0xDDE6F5, 0.14), 0, H / 2, 0); front.renderOrder = 2; can.add(front);
    var label = mesh(new THREE.CylinderGeometry(R + 0.005, R + 0.005, 1.2, 48, 1, true, Math.PI / 2, Math.PI), mat(0x2F4BD8, { side: THREE.DoubleSide }), 0, 1.0, 0); can.add(label);
    var dome = mesh(new THREE.SphereGeometry(R, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), glass(0xDDE6F5, 0.2), 0, H, 0); dome.scale.y = 0.35; can.add(dome);
    can.add(mesh(new THREE.CylinderGeometry(R, R * 0.96, 0.08, 48), mat(0x9AA4B8, { metalness: 0.6 }), 0, 0.04, 0));
    var cap = new THREE.Group(); cap.position.y = H + 0.28; can.add(cap);
    cap.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.32, 24), mat(0xFFFFFF)));
    var noz = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 12), mat(0x333333), 0.42, 0.04, 0); noz.rotation.z = Math.PI / 2; cap.add(noz);
    can.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, H + 0.1, 8), glass(0x888888, 0.6), 0.0, (H + 0.1) / 2 + 0.06, 0.2));
    var liq = mesh(new THREE.CylinderGeometry(R * 0.97, R * 0.97, 1, 40), new THREE.MeshStandardMaterial({ color: 0xFF5FA2, transparent: true, opacity: 0.8, roughness: 0.25 }), 0, 0, 0); can.add(liq);
    var gas = c.gas(can, { n: 40, shape: 'cyl', b: { R: R * 0.96, y0: hl0, y1: H - 0.02 }, wall: 'bottom' }); c.sound(gas);
    var wall = mesh(new THREE.PlaneGeometry(6, 5), mat(0xC4C8D0, { roughness: 0.95 }), 3.4, 2.0, 0); wall.rotation.y = -Math.PI / 2; c.root.add(wall);
    var ND = 220, dm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), mat(0xFF4FA3), ND); dm.frustumCulled = false; c.root.add(dm);
    var NS = 600, sm = new THREE.InstancedMesh(new THREE.CircleGeometry(0.07, 10), new THREE.MeshBasicMaterial({ color: 0xFF3D9A, side: THREE.DoubleSide }), NS); sm.frustumCulled = false; sm.count = 0; c.root.add(sm);
    var D = []; for (var i = 0; i < ND; i++) D.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
    var info = c.label('', can, [0, -0.3, 0], '0%'); info.className += ' mo-info'; var gg = c.gauge(3, 2); info.appendChild(gg.el); var tx = document.createElement('span'); tx.className = 'mo-cnt'; info.appendChild(tx);
    var hold = false, auto = 0, acc = 0, ns = 0, hid = new THREE.Matrix4().makeScale(0, 0, 0), sq = new THREE.Quaternion().setFromAxisAngle(UP, -Math.PI / 2);
    return {
      view: { look: [0.8, 1.45, 0], w: 4.2, h: 2.6, dir: [0.12, 0.2, 1] },
      act: function (a, b, ev) { if (a === 'new') { hl = hl0; gas.b.y0 = hl; for (var i = 0; i < gas.n; i++) gas.spawn(i); sm.count = 0; ns = 0; } if (a === 'hold') hold = ev !== 'up'; },
      step: function (k) { if (k >= 1) auto = 3.2; },
      upd: function (dt) {
        var P = P0 * (H - hl0) / (H - hl), on = (hold || auto > 0) && P > 1.12; auto = Math.max(0, auto - dt);
        cap.position.y = H + 0.28 - (on ? 0.06 : 0);
        if (on) { hl = Math.max(0.12, hl - 0.33 * (P - 1) * dt); acc += dt * 70 * (P - 1); }
        liq.scale.y = hl; liq.position.y = hl / 2; gas.b.y0 = hl;
        while (acc > 1) { acc--; var d = D.filter(function (q) { return !q.on; })[0]; if (!d) break; var sp = 2.0 + 2.6 * (P - 1); d.on = true; d.x = x0 + 0.6; d.y = H + 0.32; d.z = 0; d.vx = sp * (0.9 + Math.random() * 0.2); d.vy = (Math.random() - 0.3) * 0.6; d.vz = (Math.random() - 0.5) * 0.6; }
        for (var i = 0; i < ND; i++) {
          var q = D[i];
          if (q.on) { q.vy -= 3.2 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
            if (q.x >= 3.38) { q.on = false; if (ns < NS) { _p.set(3.38, q.y, q.z); _s.set(0.7 + Math.random() * 0.8, 0.7 + Math.random() * 0.8, 1); _m.compose(_p, sq, _s); sm.setMatrixAt(ns++, _m); sm.count = ns; sm.instanceMatrix.needsUpdate = true; } }
            else if (q.y < 0) q.on = false; }
          if (q.on) { _p.set(q.x, q.y, q.z); _m.compose(_p, _q0, ONE); dm.setMatrixAt(i, _m); } else dm.setMatrixAt(i, hid);
        }
        dm.instanceMatrix.needsUpdate = true;
        gg.set(P); tx.innerHTML = '기체의 부피 <b>' + (100 * (H - hl) / (H - hl0)).toFixed(0) + '%</b><br>' + (on ? '<b>칙—</b> 뿜어지는 중' : P <= 1.13 ? '더 나오지 않아요' : '버튼을 누르면 뿜어져요');
      }
    };
  }
};

/* ---------- 장면 올리기 ---------- */
/* ---------- 6차시: 생활 속 샤를 법칙 (온도와 부피) ----------
   압력은 일정하고 온도만 달라지는 장면들. 온도에 따라 입자의 운동 빠르기가 달라진다.
   '🔁' 버튼으로 두 온도를 오갈 수 있다. 눈에 잘 보이도록 변화를 실제보다 크게 그렸다. */
Gas.prototype.setSpeed = function (sp) {
  if (Math.abs(sp - this.sp) < 0.01) return;
  var k = sp / this.sp, v = this.v; for (var i = 0; i < v.length; i++) v[i] *= k; this.sp = sp;
};
function tSpeed(T) { return clamp(3 * (1 + (T - 20) / 55), 1.3, 6.5); }
function lerp(a, b, k) { return a + (b - a) * k; }
var PUFF = null;
function puffTex() { return PUFF || (PUFF = canvasTex(64, 64, function (g) { var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); })); }
var EXAG = ' <small>눈에 잘 보이도록 변화를 실제보다 크게 그렸어요.</small>';
function tScene(o) {
  return {
    name: o.name, page: '생활 속 샤를 법칙', caps: o.caps, ctl: [[o.flip, 'flip']],
    build: function (c) {
      var P = o.make(c), T = o.T0, tgt = o.T0, rate = Math.abs(o.T1 - o.T0) / (o.sec || 3.2);
      var lab = c.label('', P.at[0], P.at[1], '-50%', 'l'); lab.className += ' mo-info'; lab.style.padding = '6px 12px';
      var tx = document.createElement('span'); tx.className = 'mo-cnt'; lab.appendChild(tx); var last = '';
      return {
        view: P.view,
        step: function (k) { if (k === 1) tgt = o.T1; },
        act: function () { tgt = tgt === o.T1 ? o.T0 : o.T1; },
        upd: function (dt, tt) {
          var d = tgt - T, m = rate * dt; T = Math.abs(d) <= m ? tgt : T + (d > 0 ? m : -m);
          var k = (T - o.T0) / (o.T1 - o.T0), sp = tSpeed(T);
          P.gases.forEach(function (g) { g.setSpeed(sp); });
          var extra = P.apply(ease(k), dt, tt, T) || '';
          var same = Math.abs(T - o.T0) < 0.5, mv = same ? '보통' : T > o.T0 ? '활발해짐 ↑' : '둔해짐 ↓';
          var vol = o.vol === false ? '' : '<br>기체의 부피 <b>' + (same ? '처음 그대로' : o.volTo) + '</b>';
          var h = (o.tname || '기체의 온도') + ' <b>' + T.toFixed(0) + ' ℃</b><br>입자의 운동 <b>' + mv + '</b>' + vol + extra;
          if (h !== last) { tx.innerHTML = h; last = h; }
        }
      };
    }
  };
}

// 냉장고 속 페트병
SCENES.bottle = tScene({
  name: '냉장고 속 페트병', T0: 25, T1: 4, flip: '🔁 꺼내기 ↔ 넣기', volTo: '작아짐 ↓',
  caps: [
    '물이 조금 남은 페트병의 뚜껑을 닫아 <b>냉장고</b>에 넣었어요. 병 속 기체는 어떻게 될까요?',
    '병 속 기체의 <b>온도가 낮아지면</b> 입자의 <b>운동이 둔해져요</b>. 입자가 병 안쪽 벽에 충돌하는 <b>횟수와 세기가 줄어들어요</b>.',
    '그래서 병 속 기체의 <b>부피가 작아지고</b> 병이 <b>찌그러져요</b>. 병 속 기체의 압력이 바깥 압력과 <b>같아질 때까지</b> 줄어들어요.',
    '입자의 <b>수와 크기는 그대로</b>예요. 달라진 것은 입자의 운동이에요. ‘🔁’ 버튼으로 병을 꺼냈다 넣었다 해 보세요.' + EXAG
  ],
  make: function (c) {
    c.ground(0xDDE5F2, 40, 24);
    var fr = new THREE.Group(); c.root.add(fr); var wm = mat(0xFFFFFF, { roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.25 }), inM = mat(0xD6ECFF, { roughness: 0.8, emissive: 0xD6ECFF, emissiveIntensity: 0.25 });
    fr.add(mesh(new THREE.BoxGeometry(3.6, 4.4, 0.12), inM, 0, 2.2, -1.2));
    [-1, 1].forEach(function (s) { fr.add(mesh(new THREE.BoxGeometry(0.14, 4.4, 2.4), wm, s * 1.8, 2.2, 0)); });
    fr.add(mesh(new THREE.BoxGeometry(3.74, 0.14, 2.4), wm, 0, 4.4, 0)); fr.add(mesh(new THREE.BoxGeometry(3.74, 0.3, 2.4), wm, 0, 0.15, 0));
    var shelf = mesh(new THREE.BoxGeometry(3.46, 0.07, 2.2), glass(0xBFE3FF, 0.45), 0, 0.9, 0); fr.add(shelf);
    var door = new THREE.Group(); door.position.set(-1.8, 0, 1.2); fr.add(door); door.add(mesh(new THREE.BoxGeometry(3.6, 4.4, 0.14), wm, 1.8, 2.2, 0)); door.rotation.y = -1.75;
    var glow = new THREE.PointLight(0x9FD4FF, 0, 8); glow.position.set(0, 3.6, 0); fr.add(glow);
    var bt = new THREE.Group(); bt.position.set(0, 0.94, 0.1); c.root.add(bt);
    var body = new THREE.Group(); bt.add(body);
    var pet = new THREE.MeshStandardMaterial({ color: 0xBFE8FF, transparent: true, opacity: 0.3, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide });
    body.add(mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.0, 40, 1, true), pet, 0, 1.0, 0));
    body.add(mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.02, 40), pet, 0, 0.01, 0));
    var rib = mat(0x8FBBDD, { roughness: 0.3 }); [0.5, 0.95, 1.4].forEach(function (y) { var t = mesh(new THREE.TorusGeometry(0.62, 0.02, 8, 40), rib, 0, y, 0); t.rotation.x = Math.PI / 2; body.add(t); });
    var water = mesh(new THREE.CylinderGeometry(0.59, 0.59, 0.34, 40), new THREE.MeshStandardMaterial({ color: 0x4DA3FF, transparent: true, opacity: 0.6, roughness: 0.1 }), 0, 0.18, 0); body.add(water);
    var neck = new THREE.Group(); bt.add(neck);
    neck.add(mesh(new THREE.CylinderGeometry(0.2, 0.62, 0.5, 40, 1, true), pet, 0, 2.25, 0)); neck.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.24, 24), mat(0x2F4BD8), 0, 2.6, 0));
    var gas = c.gas(bt, { n: 30, shape: 'cyl', b: { R: 0.6, y0: 0.36, y1: 2.0 }, pr: 0.07, wall: 'any' }); c.sound(gas);
    return {
      view: { look: [0.45, 2.3, 0], w: 2.7, h: 2.4, dir: [0.25, 0.12, 1] }, gases: [gas], at: [bt, [1.0, 1.5, 0]],
      apply: function (k) { var s = 1 - 0.34 * k; body.scale.set(s, 1, 1 - 0.12 * k); neck.scale.set(1 - 0.1 * k, 1, 1 - 0.05 * k); gas.b.R = 0.6 * s; glow.intensity = 1.2 * k; door.rotation.y = -1.75 + 0.5 * k; }
    };
  }
});

// 찌그러진 탁구공
SCENES.pong = tScene({
  name: '찌그러진 탁구공', T0: 20, T1: 80, flip: '🔁 뜨거운 물 ↔ 식히기', volTo: '커짐 ↑', tname: '공 속 기체의 온도',
  caps: [
    '찌그러진 탁구공을 <b>뜨거운 물</b>에 넣어 볼까요? 공에 구멍은 없어서 속의 기체는 빠져나가지 못해요.',
    '공 속 기체의 <b>온도가 높아지면</b> 입자의 <b>운동이 활발해져요</b>. 입자가 공 안쪽 벽에 <b>더 자주, 더 세게</b> 충돌해요.',
    '그래서 공 속 기체의 <b>부피가 커지면서</b> 찌그러진 곳을 안에서 밀어내 공이 <b>원래 모양으로 펴져요</b>.',
    '입자 하나하나가 커진 것이 아니에요. 입자의 <b>수와 크기는 그대로</b>이고, 입자의 <b>운동</b>이 달라졌어요.' + EXAG
  ],
  make: function (c) {
    c.ground(0xE6ECF5, 40, 24);
    var pot = new THREE.Group(); c.root.add(pot);
    pot.add(mesh(new THREE.CylinderGeometry(2.0, 2.0, 2.0, 56, 1, true), glass(0xCFE0FF, 0.2), 0, 1.0, 0));
    pot.add(mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.1, 56), mat(0x8E9BC4, { metalness: 0.4, roughness: 0.3 }), 0, 0, 0));
    var rim = mesh(new THREE.TorusGeometry(2.0, 0.04, 10, 56), mat(0x8E9BC4, { metalness: 0.4, roughness: 0.3 }), 0, 2.0, 0); rim.rotation.x = Math.PI / 2; pot.add(rim);
    var wM = new THREE.MeshStandardMaterial({ color: 0x8EC5FF, transparent: true, opacity: 0.45, roughness: 0.1, depthWrite: false });
    pot.add(mesh(new THREE.CylinderGeometry(1.96, 1.96, 1.3, 56), wM, 0, 0.7, 0));
    var steam = []; for (var i = 0; i < 6; i++) { var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), transparent: true, opacity: 0, depthWrite: false })); sp.scale.setScalar(0.9); pot.add(sp); steam.push(sp); }
    var bg = new THREE.Group(); bg.position.set(0, 1.55, 0); c.root.add(bg);
    var R = 0.85, geo = new THREE.SphereGeometry(R, 48, 32), base = geo.attributes.position.array.slice(), ax = new THREE.Vector3(0.5, 0.45, 0.74).normalize(), c0 = 0.6;
    var ball = mesh(geo, new THREE.MeshStandardMaterial({ color: 0xFFA94D, transparent: true, opacity: 0.5, roughness: 0.35, depthWrite: false, side: THREE.DoubleSide })); bg.add(ball);
    var crease = mesh(new THREE.TorusGeometry(R * Math.sqrt(1 - c0 * c0), 0.022, 8, 48), new THREE.MeshBasicMaterial({ color: 0x8A4B12, transparent: true })); crease.position.copy(ax).multiplyScalar(R * c0); crease.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), ax); bg.add(crease);
    var gg = new THREE.Group(); bg.add(gg);
    var gas = c.gas(gg, { n: 28, shape: 'ell', b: { a: 0.5, b: 0.5, c: 0.5 }, pr: 0.065, wall: 'any' }); c.sound(gas);
    var cool = new THREE.Color(0x8EC5FF), hot = new THREE.Color(0xFF9B6B), lastD = -1;
    function dent(dp) {
      if (Math.abs(dp - lastD) < 0.004) return; lastD = dp; var a = geo.attributes.position.array;
      for (var i = 0; i < a.length; i += 3) { var x = base[i], y = base[i + 1], z = base[i + 2], d = (x * ax.x + y * ax.y + z * ax.z) / R - c0; if (d > 0) { var m = 2 * d * R * dp; x -= ax.x * m; y -= ax.y * m; z -= ax.z * m; } a[i] = x; a[i + 1] = y; a[i + 2] = z; }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    }
    return {
      view: { look: [0.5, 1.5, 0], w: 3.0, h: 1.8, dir: [0.1, 0.34, 1] }, gases: [gas], at: [bg, [1.15, 0.5, 0]],
      apply: function (k, dt, tt) {
        var dp = 1 - k; dent(dp);
        crease.material.opacity = Math.min(1, dp * 3); crease.visible = dp > 0.02;
        var r = lerp(0.82, 0.5, dp), off = lerp(0, 0.34, dp); gas.b.a = gas.b.b = gas.b.c = r; gg.position.set(-ax.x * off, -ax.y * off, -ax.z * off);
        wM.color.copy(cool).lerp(hot, k); bg.position.y = 1.55 + Math.sin(tt * 1.4) * 0.03; bg.rotation.z = Math.sin(tt * 0.9) * 0.05;
        steam.forEach(function (s, n) { var p = (tt * 0.35 + n / 6) % 1; s.position.set(Math.sin(n * 2.4) * 1.3, 1.5 + p * 1.6, Math.cos(n * 1.7) * 1.0 - 0.6); s.material.opacity = k * 0.5 * Math.sin(Math.PI * p); });
      }
    };
  }
});

// 햇빛 아래 과자 봉지
SCENES.sunbag = tScene({
  name: '햇빛 아래 과자 봉지', T0: 20, T1: 45, flip: '🔁 햇빛 ↔ 그늘', volTo: '커짐 ↑', tname: '봉지 속 기체의 온도',
  caps: [
    '과자 봉지를 <b>햇빛이 드는 곳</b>에 두었어요. 봉지 속에는 과자와 함께 기체가 들어 있어요.',
    '햇빛을 받아 봉지 속 기체의 <b>온도가 높아지면</b> 입자의 <b>운동이 활발해져요</b>. 봉지 안쪽 벽에 <b>더 자주, 더 세게</b> 충돌해요.',
    '그래서 봉지 속 기체의 <b>부피가 커지고</b> 봉지가 <b>빵빵하게 부풀어요</b>. 봉지 속 기체의 압력이 바깥 압력과 <b>같아질 때까지</b> 커져요.',
    '입자의 <b>수와 크기는 그대로</b>예요. 3차시 ‘높은 산의 과자 봉지’는 <b>바깥 압력</b>이 달라져서, 오늘은 <b>온도</b>가 달라져서 부풀었어요.' + EXAG
  ],
  make: function (c) {
    c.ground(0xE9DFC8, 40, 24); var sh = c.blob(3.4, 2.2, 0, 0);
    var sun = new THREE.Group(); sun.position.set(-2.3, 3.9, -2.0); c.root.add(sun);
    var sm = new THREE.MeshBasicMaterial({ color: 0xFFC53D }); sun.add(mesh(new THREE.SphereGeometry(0.55, 24, 16), sm));
    for (var i = 0; i < 10; i++) { var ry = mesh(new THREE.ConeGeometry(0.08, 0.5, 8), sm, 0, 0.95, 0), h = new THREE.Group(); h.add(ry); h.rotation.z = i * Math.PI / 5; sun.add(h); }
    var beam = mesh(new THREE.PlaneGeometry(2.6, 6.5), new THREE.MeshBasicMaterial({ map: rayTex(), color: 0xFFE08A, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }), -1.0, 2.4, -1.0); beam.rotation.z = -0.82; c.root.add(beam);
    var bg = new THREE.Group(); bg.position.set(0.2, 1.75, 0); c.root.add(bg);
    var bag = mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ color: 0xFFB020, transparent: true, opacity: 0.45, roughness: 0.35, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide })); bg.add(bag);
    var seal = mat(0xE8590C, { roughness: 0.4 }), s1 = mesh(new THREE.BoxGeometry(1.5, 0.2, 0.05), seal, 0, 1.52, 0), s2 = mesh(new THREE.BoxGeometry(1.5, 0.2, 0.05), seal, 0, -1.52, 0); bg.add(s1, s2);
    var chip = mat(0xF2C14E, { roughness: 0.8 }); for (var n = 0; n < 7; n++) { var cp = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 16), chip, -0.5 + (n % 4) * 0.33, -1.0 + Math.floor(n / 4) * 0.16 - Math.abs((n % 4) - 1.5) * 0.08, (n % 2 ? 0.07 : -0.07)); cp.rotation.set(1.2 + n * 0.3, n, 0.4 * n); bg.add(cp); }
    var gas = c.gas(bg, { n: 30, shape: 'ell', b: { a: 1.05, b: 1.4, c: 0.3 }, pr: 0.07, wall: 'any' }); c.sound(gas);
    return {
      view: { look: [0.3, 2.05, 0], w: 3.1, h: 2.5, dir: [0.42, 0.14, 1] }, gases: [gas], at: [bg, [1.5, 0.3, 0]],
      apply: function (k, dt, tt) {
        var t = lerp(0.36, 0.95, k), w = lerp(1.15, 1.05, k); bag.scale.set(w, 1.48, t); gas.b.a = w - 0.06; gas.b.b = 1.4; gas.b.c = t - 0.05;
        sun.scale.setScalar(0.75 + 0.45 * k); sun.rotation.z = tt * 0.2; beam.material.opacity = 0.55 * k; sh.scale.set(1, 0.6 + 0.6 * k, 1);
      }
    };
  }
});

// 열기구
SCENES.hotair = tScene({
  name: '열기구', T0: 20, T1: 100, flip: '🔁 버너 켜기 ↔ 끄기', vol: false, sec: 4.5, tname: '풍선 속 기체의 온도',
  caps: [
    '열기구의 풍선은 <b>아래쪽이 열려</b> 있어요. 버너로 풍선 속 기체를 가열해 볼까요?',
    '풍선 속 기체의 <b>온도가 높아지면</b> 입자의 <b>운동이 활발해져</b> 기체의 <b>부피가 커져요</b>.',
    '부피가 커진 기체의 <b>일부가 열린 아래쪽으로 밀려 나가요</b>. 풍선 속 <b>입자 수가 줄어</b> 풍선 속 기체가 <b>가벼워져요</b>.',
    '주변의 차가운 공기보다 가벼워진 열기구가 <b>위로 떠올라요</b>. 다른 예와 달리 풍선이 열려 있어서 <b>입자 수가 달라지는</b> 점이 달라요.' + EXAG
  ],
  make: function (c) {
    c.ground(0xBFE3B4, 60, 30); c.scene.background = new THREE.Color(0xD8EEFF); var sh = c.blob(3.4, 3.4, 0, 0);
    for (var i = 0; i < 5; i++) { var cl = mesh(new THREE.SphereGeometry(0.6 + (i % 3) * 0.2, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }), -6 + i * 3, 5.2 + (i % 2) * 1.2, -5); cl.scale.set(1.8, 0.7, 1); c.root.add(cl); }
    var hb = new THREE.Group(); c.root.add(hb);
    var env = mesh(new THREE.SphereGeometry(1.7, 48, 32, 0, Math.PI * 2, 0, 2.55), new THREE.MeshStandardMaterial({ color: 0xFF5C7A, transparent: true, opacity: 0.4, roughness: 0.4, depthWrite: false, side: THREE.DoubleSide }), 0, 3.5, 0); env.scale.y = 1.12; hb.add(env);
    var stripe = mat(0xFFD43B, { roughness: 0.4 }); [0.9, 1.6, 2.2].forEach(function (th) { var t = mesh(new THREE.TorusGeometry(1.7 * Math.sin(th) + 0.01, 0.03, 8, 56), stripe, 0, 3.5 + 1.7 * 1.12 * Math.cos(th), 0); t.rotation.x = Math.PI / 2; hb.add(t); });
    var mouthY = 3.5 + 1.7 * 1.12 * Math.cos(2.55), mouthR = 1.7 * Math.sin(2.55);
    var bk = mat(0xB98A52, { roughness: 0.9 }); hb.add(mesh(new THREE.BoxGeometry(0.8, 0.55, 0.8), bk, 0, 0.45, 0));
    var rope = mat(0x5B4630); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { var a = new THREE.Vector3(q[0] * 0.38, 0.72, q[1] * 0.38), b = new THREE.Vector3(q[0] * mouthR * 0.7, mouthY, q[1] * mouthR * 0.7), l = a.distanceTo(b), r = mesh(new THREE.CylinderGeometry(0.015, 0.015, l, 6), rope); r.position.copy(a).add(b).multiplyScalar(0.5); r.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize()); hb.add(r); });
    hb.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 12), mat(0x6B7280, { metalness: 0.6 }), 0, 0.95, 0));
    var flame = mesh(new THREE.ConeGeometry(0.2, 0.9, 16), new THREE.MeshBasicMaterial({ color: 0xFF9F1C, transparent: true, opacity: 0.9 }), 0, 1.5, 0); hb.add(flame);
    var N = 34, gas = c.gas(hb, { n: N, shape: 'ell', b: { a: 1.55, b: 1.75, c: 1.55 }, pr: 0.085, wall: 'any' }); gas.g.position.y = 3.6; c.sound(gas);
    var out = []; for (var j = 0; j < 8; j++) { var o = mesh(SPH, mat(YEL, { emissive: YEL, emissiveIntensity: 0.28, transparent: true })); o.visible = false; o.userData.t = 9; hb.add(o); out.push(o); }
    var oi = 0, rise = 0, heat = false, lastK = 0;
    return {
      view: { look: [0.9, 3.7, 0], w: 3.6, h: 4.0, dir: [0.12, 0.06, 1] }, gases: [gas], at: [hb, [2.0, 3.6, 0]],
      apply: function (k, dt, tt) {
        heat = k > lastK + 1e-5 || (k >= 1); lastK = k;
        var want = Math.round(N * (1 - 0.38 * k));
        if (want < gas.count) { var o = out[oi++ % out.length]; o.visible = true; o.userData.t = 0; o.userData.a = Math.random() * 6.283; o.material.opacity = 1; }
        gas.count = want;
        out.forEach(function (o) { if (o.userData.t > 1.1) { o.visible = false; return; } o.userData.t += dt; var t = o.userData.t, a = o.userData.a; o.position.set(Math.cos(a) * (0.3 + t * 0.9), mouthY - 0.1 - t * 1.3, Math.sin(a) * (0.3 + t * 0.9)); o.scale.setScalar(0.085); o.material.opacity = Math.max(0, 1 - t / 1.1); });
        flame.visible = heat; flame.scale.set(1 + 0.2 * Math.sin(tt * 30), heat ? 0.8 + 0.5 * k + 0.15 * Math.sin(tt * 23) : 0.01, 1);
        var tg = k > 0.55 ? (k - 0.55) / 0.45 * 1.9 : 0; rise += (tg - rise) * Math.min(1, dt * 1.6); hb.position.y = rise + (rise > 0.05 ? Math.sin(tt * 1.1) * 0.05 : 0); sh.scale.setScalar(1 - Math.min(0.5, rise / 4));
        return '<br>풍선 속 입자 수 <b>' + gas.count + '개</b>' + (rise > 0.3 ? '<br><b>⬆ 떠올라요</b>' : '');
      }
    };
  }
});

// 추운 날의 풍선
SCENES.cold = tScene({
  name: '추운 날의 풍선', T0: 25, T1: -5, flip: '🔁 밖으로 ↔ 실내로', volTo: '작아짐 ↓', tname: '풍선 속 기체의 온도',
  caps: [
    '따뜻한 <b>실내</b>에서 분 풍선을 추운 <b>밖</b>으로 가지고 나가 볼까요?',
    '풍선 속 기체의 <b>온도가 낮아지면</b> 입자의 <b>운동이 둔해져요</b>. 풍선 안쪽 벽에 충돌하는 <b>횟수와 세기가 줄어들어요</b>.',
    '그래서 풍선 속 기체의 <b>부피가 작아져</b> 풍선이 <b>쪼그라들어요</b>. 풍선 속 기체의 압력이 바깥 압력과 <b>같아질 때까지</b> 작아져요.',
    '풍선이 작아졌다고 <b>입자 하나하나가 작아진 것은 아니에요</b>. 입자의 수와 크기는 그대로예요. 다시 실내로 들어가면 어떻게 될까요?' + EXAG
  ],
  make: function (c) {
    var gr = c.ground(0xF3E3C3, 60, 30); var warm = new THREE.Color(0xFFF1D6), coldC = new THREE.Color(0xCFE2F7), gw = new THREE.Color(0xF3E3C3), gc = new THREE.Color(0xF7FAFF);
    c.scene.background = warm.clone();
    var sn = []; for (var i = 0; i < 46; i++) { var f = mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }), -5 + Math.random() * 10, Math.random() * 6, -2.5 + Math.random() * 4); c.root.add(f); sn.push(f); }
    var bg = new THREE.Group(); bg.position.set(0, 3.0, 0); c.root.add(bg);
    var bal = mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ color: 0xFF5A5A, transparent: true, opacity: 0.42, roughness: 0.25, depthWrite: false, side: THREE.DoubleSide })); bg.add(bal);
    var knot = mesh(new THREE.ConeGeometry(0.12, 0.2, 12), mat(0xE03131), 0, 0, 0); bg.add(knot);
    var str = mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), mat(0x555555)); bg.add(str);
    var gas = c.gas(bg, { n: 32, shape: 'ell', b: { a: 1.3, b: 1.45, c: 1.3 }, pr: 0.08, wall: 'any' }); c.sound(gas);
    var where = c.label('', null, [-1.3, 5.0, 0]); where.className += ' mo-pop'; where.style.opacity = 1;
    return {
      view: { look: [0.8, 2.6, 0], w: 3.2, h: 2.9, dir: [0.1, 0.05, 1] }, gases: [gas], at: [bg, [1.75, 0.2, 0]],
      apply: function (k, dt, tt) {
        var r = lerp(1.38, 0.86, k); bal.scale.set(r, r * 1.12, r); gas.b.a = gas.b.c = r - 0.05; gas.b.b = r * 1.12 - 0.05;
        knot.position.y = -r * 1.12 - 0.06; var L = 3.0 - r * 1.12 - 0.15; str.scale.y = L; str.position.y = -r * 1.12 - 0.15 - L / 2; bg.position.x = Math.sin(tt * 0.8) * 0.08;
        c.scene.background.copy(warm).lerp(coldC, k); gr.material.color.copy(gw).lerp(gc, k);
        sn.forEach(function (f, n) { f.position.y -= dt * (0.7 + (n % 5) * 0.12); f.position.x += Math.sin(tt + n) * dt * 0.2; if (f.position.y < 0) f.position.y = 6; f.material.opacity = 0.95 * k; });
        var t = k < 0.5 ? '🏠 따뜻한 실내' : '❄️ 추운 바깥'; if (where.textContent !== t) where.textContent = t;
      }
    };
  }
});

// 스르르 움직이는 그릇
SCENES.bowl = tScene({
  name: '스르르 움직이는 그릇', T0: 20, T1: 70, flip: '🔁 뜨거운 그릇 ↔ 식은 그릇', volTo: '커짐 ↑', tname: '그릇 밑 기체의 온도',
  caps: [
    '뜨거운 국물이 담긴 그릇을 <b>물기가 있는 식탁</b>에 올려놓았어요. 그릇 밑바닥의 굽 안쪽에는 <b>기체가 갇혀</b> 있어요.',
    '뜨거운 그릇 때문에 그릇 밑 기체의 <b>온도가 높아지고</b> 입자의 <b>운동이 활발해져요</b>. 벽에 <b>더 자주, 더 세게</b> 충돌해요.',
    '그릇 밑 기체의 <b>부피가 커지면서</b> 그릇을 <b>살짝 들어 올려요</b>. 그래서 그릇이 식탁 위에서 <b>스르르 미끄러지듯 움직여요</b>.',
    '입자의 <b>수와 크기는 그대로</b>예요. 5차시 처음 영상의 라면 그릇이 움직인 까닭이에요. <small>굽의 크기와 그릇이 들리는 높이를 실제보다 크게 그렸어요.</small>'
  ],
  make: function (c) {
    c.ground(0xD8C7A0, 40, 24);
    var film = mesh(new THREE.CircleGeometry(3.4, 48), new THREE.MeshStandardMaterial({ color: 0x8EC5FF, transparent: true, opacity: 0.5, roughness: 0.05, depthWrite: false }), 0.6, 0.012, 0.2); film.rotation.x = -Math.PI / 2; film.scale.set(1.5, 0.8, 1); c.root.add(film);
    var bw = new THREE.Group(); c.root.add(bw); var sh = c.blob(4.6, 3.4, 0, 0.16);
    var H = 0.62, R = 1.15, por = mat(0xFFFFFF, { roughness: 0.3, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.3 });
    bw.add(mesh(new THREE.CylinderGeometry(R, R, H, 56, 1, true), glass(0xFFFFFF, 0.3), 0, H / 2, 0));
    var rg = mat(0xD9DEEA, { roughness: 0.3 }), t0 = mesh(new THREE.TorusGeometry(R, 0.035, 10, 56), rg, 0, 0.03, 0); t0.rotation.x = Math.PI / 2; bw.add(t0);
    var pts = [[0, H], [R, H], [R + 0.05, H + 0.02], [1.75, H + 0.75], [2.15, H + 1.45], [2.2, H + 1.5]].map(function (p) { return new THREE.Vector2(p[0], p[1]); });
    bw.add(mesh(new THREE.LatheGeometry(pts, 56), por));
    var soup = mesh(new THREE.CircleGeometry(2.02, 48), mat(0xE8590C, { roughness: 0.3 }), 0, H + 1.25, 0); soup.rotation.x = -Math.PI / 2; bw.add(soup);
    var nd = mat(0xFFE08A, { roughness: 0.6 }); for (var i = 0; i < 5; i++) { var t = mesh(new THREE.TorusGeometry(0.35 + i * 0.22, 0.05, 8, 40), nd, 0.1 * Math.sin(i * 2), H + 1.27, 0.1 * Math.cos(i * 3)); t.rotation.x = Math.PI / 2; bw.add(t); }
    var steam = []; for (var s = 0; s < 6; s++) { var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), transparent: true, opacity: 0, depthWrite: false })); sp.scale.setScalar(1.1); bw.add(sp); steam.push(sp); }
    var gas = c.gas(bw, { n: 26, shape: 'cyl', b: { R: R - 0.03, y0: 0, y1: H }, pr: 0.06, wall: 'any' }); c.sound(gas);
    var note = c.label('', bw, [0, -0.5, 0]); note.className += ' mo-pop';
    var x = -1.2, dirX = 1;
    return {
      view: { look: [0.6, 1.25, 0], w: 3.9, h: 2.1, dir: [0.05, 0.3, 1] }, gases: [gas], at: [bw, [2.5, 1.2, 0]],
      apply: function (k, dt, tt) {
        var lift = 0.2 * k; bw.position.y = lift; gas.b.y0 = -lift;
        if (k > 0.75) { x += dirX * dt * 0.45 * k; if (x > 1.6) { x = 1.6; dirX = -1; } if (x < -1.4) { x = -1.4; dirX = 1; } }
        bw.position.x = x; sh.position.x = x; sh.scale.setScalar(1 - lift);
        steam.forEach(function (sp, n) { var p = (tt * 0.4 + n / 6) % 1; sp.position.set(Math.sin(n * 2.4) * 1.2, H + 1.4 + p * 1.6, Math.cos(n * 1.7) * 0.9); sp.material.opacity = (0.15 + 0.4 * k) * Math.sin(Math.PI * p); });
        var m = k > 0.75 ? '그릇이 살짝 들려 스르르~' : ''; if (note.textContent !== m) { note.textContent = m; note.style.opacity = m ? 1 : 0; }
      }
    };
  }
});

function gauge(max, dec) {
  var d = document.createElement('div'); d.className = 'mo-gauge';
  var t = '', step = max > 6 ? 2 : max <= 1 ? 0.25 : max <= 2 ? 0.5 : 1;
  for (var v = 0; v <= max + 1e-6; v += step) { var a = (-120 + 240 * v / max) * Math.PI / 180, s = Math.sin(a), c = Math.cos(a); t += '<line x1="' + (60 + 40 * s).toFixed(1) + '" y1="' + (60 - 40 * c).toFixed(1) + '" x2="' + (60 + 47 * s).toFixed(1) + '" y2="' + (60 - 47 * c).toFixed(1) + '"/><text x="' + (60 + 30 * s).toFixed(1) + '" y="' + (64 - 30 * c).toFixed(1) + '">' + (+v.toFixed(2)) + '</text>'; }
  d.innerHTML = '<svg viewBox="0 0 120 104" aria-hidden="true"><circle cx="60" cy="60" r="54"/><g>' + t + '</g><line class="nd" x1="60" y1="60" x2="60" y2="18"/><circle class="hub" cx="60" cy="60" r="5"/></svg><b></b>';
  var nd = d.querySelector('.nd'), b = d.querySelector('b'), last = '';
  return { el: d, set: function (v) { var a = -120 + 240 * clamp(v, 0, max) / max, s = v.toFixed(dec) + ' 기압'; nd.setAttribute('transform', 'rotate(' + a.toFixed(1) + ' 60 60)'); if (s !== last) { b.textContent = s; last = s; } } };
}

export function mount(box, id, opt) {
  opt = opt || {};
  var S = SCENES[id]; if (!S) return null;
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { return null; }
  if (!renderer.getContext()) return null;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  var k = 0, dead = false;
  box.innerHTML = '<div class="mo-stage"><div class="mo-labs"></div><button type="button" class="mo-full" title="크게 보기">⛶ 크게</button><p class="mo-hint">👆 끌면 돌려 볼 수 있어요</p></div>' +
    '<div class="mo-bar"><span class="mo-pg">' + S.page + '</span><span class="mo-x"></span><button type="button" class="btn sm mo-snd" aria-pressed="true"></button></div>' +
    '<div class="mo-caps" aria-live="polite"></div><div class="mo-nav"><button type="button" class="btn sm mo-rs">↺ 처음부터</button><span class="mo-dots"></span><button type="button" class="btn pri mo-nx">다음 설명 ▶</button></div>';
  var stage = box.querySelector('.mo-stage'), labs = box.querySelector('.mo-labs'), cv = renderer.domElement;
  cv.className = 'mo-cv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', S.name + ' 입자 모형 3D 장면');
  stage.insertBefore(cv, labs);
  var scene = new THREE.Scene(); scene.background = new THREE.Color(0xEAF1FB);
  var cam = new THREE.PerspectiveCamera(34, 1.6, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xC9CEE8, 1.1));
  var sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(4, 9, 6); scene.add(sun);
  var fill = new THREE.DirectionalLight(0xCFE0FF, 0.5); fill.position.set(-6, 3, -4); scene.add(fill);
  var root = new THREE.Group(); scene.add(root);
  var gases = [], labels = [], sndGas = null;
  var C = {
    THREE: THREE, scene: scene, root: root, cam: cam,
    gas: function (parent, o) { var g = new Gas(parent, o); gases.push(g); return g; },
    sound: function (g) { gases.forEach(function (x) { x.sound = false; }); sndGas = g; g.sound = true; },
    gauge: gauge,
    label: function (html, obj, off, ay, side) { var el = document.createElement('div'); el.className = 'mo-lab' + (side ? ' s-' + side : ''); el.innerHTML = html; labs.appendChild(el); labels.push({ el: el, obj: obj, off: new THREE.Vector3(off[0], off[1], off[2]), ay: ay || '-50%', side: side }); return el; },
    blob: function (w, d, x, y, z) { var m = mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false }), x || 0, (y || 0) - 0.17, z || 0); m.rotation.x = -Math.PI / 2; root.add(m); return m; },
    ground: function (col, w, d) { scene.background = new THREE.Color(0xEAF1FB); var m = mesh(new THREE.PlaneGeometry(w, d), mat(col, { roughness: 0.95 }), 0, -0.01, 0); m.rotation.x = -Math.PI / 2; root.add(m); return m; },
    water: function (top, bot) {
      scene.background = new THREE.Color(0x0E3A66); scene.fog = new THREE.Fog(0x0E3A66, 14, 34);
      var surf = mesh(new THREE.PlaneGeometry(30, 14, 24, 8), new THREE.MeshStandardMaterial({ color: 0x9FE3FF, transparent: true, opacity: 0.55, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false }), 0, top, -2); surf.rotation.x = -Math.PI / 2; root.add(surf);
      var sky = mesh(new THREE.PlaneGeometry(40, 8), new THREE.MeshBasicMaterial({ color: 0xBFE6FF }), 0, top + 4, -9); root.add(sky);
      var bed = mesh(new THREE.PlaneGeometry(30, 14), mat(0xC8B68A, { roughness: 1 }), 0, bot, -2); bed.rotation.x = -Math.PI / 2; root.add(bed);
      for (var i = 0; i < 7; i++) { var rk = mesh(new THREE.DodecahedronGeometry(0.3 + Math.random() * 0.5), mat(0x5B6B7A, { roughness: 1 }), -6 + i * 2 + Math.random(), bot + 0.1, -2.5 - Math.random() * 2); rk.scale.y = 0.6; root.add(rk); }
      for (var j = 0; j < 9; j++) { var sw = mesh(new THREE.ConeGeometry(0.12, 1.2 + Math.random(), 6), mat(0x2E8B57), -5.5 + j * 1.4, bot + 0.6, -3 - Math.random()); root.add(sw); }
      var rays = []; for (var r = 0; r < 5; r++) { var ry = mesh(new THREE.PlaneGeometry(1.2, top - bot), new THREE.MeshBasicMaterial({ map: rayTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.35 }), -4 + r * 2.2, (top + bot) / 2, -3.5); ry.rotation.z = 0.25; root.add(ry); rays.push(ry); }
      var pv = surf.geometry.attributes.position, base = pv.array.slice(), tt = 0;
      return { sway: function (dt) { tt += dt; for (var i = 0; i < pv.count; i++) pv.array[i * 3 + 2] = base[i * 3 + 2] + Math.sin(base[i * 3] * 0.8 + tt * 1.6) * 0.06; pv.needsUpdate = true; rays.forEach(function (q, n) { q.material.opacity = 0.25 + 0.12 * Math.sin(tt * 0.7 + n); }); } };
    }
  };
  var D = S.build(C);
  var view = D.view, dir = new THREE.Vector3().fromArray(view.dir).normalize(), look = new THREE.Vector3().fromArray(view.look);
  var yaw = 0, pitch = 0, yawT = 0, pitchT = 0;

  // 조작 버튼
  var xb = box.querySelector('.mo-x');
  (S.ctl || []).forEach(function (c2) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm mo-c'; b.dataset.mo = c2[1]; b.textContent = c2[0]; xb.appendChild(b);
    if (c2[1] === 'hold') {
      var dn = function (e) { e.preventDefault(); audio(); b.classList.add('on'); D.act('hold', b, 'down'); }, upf = function () { b.classList.remove('on'); D.act('hold', b, 'up'); };
      b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', upf); b.addEventListener('pointerleave', upf); b.addEventListener('pointercancel', upf);
      b.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); dn(e); } }); b.addEventListener('keyup', upf);
    } else b.addEventListener('click', function () { audio(); D.act(c2[1], b); });
  });
  var sb = box.querySelector('.mo-snd');
  function paintSnd() { sb.textContent = AU.on ? '🔊 충돌 소리' : '🔇 소리 꺼짐'; sb.setAttribute('aria-pressed', AU.on ? 'true' : 'false'); }
  sb.addEventListener('click', function () { AU.on = !AU.on; if (AU.on) audio(); paintSnd(); }); paintSnd();

  // 설명 넘기기
  var capBox = box.querySelector('.mo-caps'), dots = box.querySelector('.mo-dots'), nx = box.querySelector('.mo-nx');
  function paintCaps() {
    showCap(k);
    dots.innerHTML = S.caps.map(function (t, i) { return '<button type="button" class="' + (i <= k ? 'on' : '') + '" data-i="' + i + '"' + (i > k ? ' disabled' : '') + ' aria-label="' + (i + 1) + '번 설명 다시 보기"></button>'; }).join('');
    nx.disabled = k >= S.caps.length - 1; nx.textContent = k >= S.caps.length - 1 ? '설명 끝 ✓' : '다음 설명 ▶';
    if (k >= S.caps.length - 1 && opt.onEnd) opt.onEnd();
  }
  function showCap(i) {
    capBox.innerHTML = '<div class="mo-cap' + (i === k ? ' now' : '') + '"><span class="mo-n">' + (i + 1) + '</span><div>' + S.caps[i] + (i < k ? '<small>지난 설명이에요. 오른쪽 아래 점을 눌러 지금 설명으로 돌아가요.</small>' : '') + '</div></div>';
    Array.prototype.forEach.call(dots.children, function (b, n) { b.classList.toggle('cur', n === i); });
  }
  dots.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && !b.disabled) showCap(+b.dataset.i); });
  nx.addEventListener('click', function () { audio(); if (k < S.caps.length - 1) { k++; D.step && D.step(k); paintCaps(); } });
  box.querySelector('.mo-rs').addEventListener('click', function () { ctl.stop(); var m2 = mount(box, id, opt); if (opt.onRemount) opt.onRemount(m2); });
  paintCaps();

  // 끌어서 돌려 보기
  var drag = null; cv.style.touchAction = 'pan-y';
  cv.addEventListener('pointerdown', function (e) { audio(); drag = { x: e.clientX, y: e.clientY, a: yawT, b: pitchT }; try { cv.setPointerCapture(e.pointerId); } catch (er) { } });
  cv.addEventListener('pointermove', function (e) { if (!drag) return; yawT = clamp(drag.a + (e.clientX - drag.x) * 0.007, -1.0, 1.0); pitchT = clamp(drag.b + (e.clientY - drag.y) * 0.004, -0.25, 0.45); });
  function endDrag() { drag = null; }
  cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
  cv.addEventListener('dblclick', function () { yawT = 0; pitchT = 0; });
  var fb = box.querySelector('.mo-full');
  fb.addEventListener('click', function () { var fe = document.fullscreenElement; if (fe) { document.exitFullscreen && document.exitFullscreen(); } else if (box.requestFullscreen) box.requestFullscreen().catch(function () { }); });

  // 크기 맞추기
  var W = 0, Hh = 0;
  function fit() {
    var full = document.fullscreenElement === box, w = stage.clientWidth || 600;
    var h = full ? Math.max(300, window.innerHeight - 200) : Math.round(clamp(w * 0.54, 260, 480));
    if (w === W && h === Hh) return; W = w; Hh = h;
    stage.style.height = h + 'px'; renderer.setSize(w, h, false); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  function place() {
    var tv = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), dist = Math.max(view.h / tv, view.w / (tv * cam.aspect)) * 1.05 + 1.2;
    var d = dir.clone().applyAxisAngle(UP, yaw); d.y += pitch; d.normalize();
    cam.position.copy(look).addScaledVector(d, dist); cam.lookAt(look);
  }
  function placeLabels() {
    scene.updateMatrixWorld();
    for (var i = 0; i < labels.length; i++) {
      var L = labels[i];
      if (L.obj) { L.obj.getWorldPosition(_w); _w.add(L.off); } else _w.copy(L.off);
      _w.project(cam);
      var x = (_w.x + 1) / 2 * W, y = (1 - _w.y) / 2 * Hh, tx = L.side === 'l' ? '0%' : L.side === 'r' ? '-100%' : '-50%';
      L.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(' + tx + ',' + L.ay + ')';
    }
  }
  var ro = window.ResizeObserver ? new ResizeObserver(fit) : null; if (ro) ro.observe(stage);
  window.addEventListener('resize', fit); document.addEventListener('fullscreenchange', fit);
  fit();

  var last = performance.now(), T = 0, raf = 0;
  function loop(now) {
    if (dead) return; raf = requestAnimationFrame(loop);
    if (!box.isConnected) return ctl.stop();
    var dt = Math.min(0.033, (now - last) / 1000); last = now;
    if (D.speed) dt *= D.speed();
    T += dt;
    yaw += (yawT - yaw) * 0.12; pitch += (pitchT - pitch) * 0.12;
    place();
    D.upd && D.upd(dt, T);
    for (var i = 0; i < gases.length; i++) gases[i].step(dt, T);
    placeLabels();
    renderer.render(scene, cam);
  }
  raf = requestAnimationFrame(loop);
  var ctl = {
    stop: function () {
      if (dead) return; dead = true; cancelAnimationFrame(raf);
      if (ro) ro.disconnect(); window.removeEventListener('resize', fit); document.removeEventListener('fullscreenchange', fit);
      scene.traverse(function (o) { if (o.geometry && o.geometry !== SPH && o.geometry !== SPHO) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (m.map && m.map !== FLASH && m.map !== BLOB && m.map !== RAY && m.map !== PUFF) m.map.dispose(); m.dispose(); }); } });
      renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { }
    }
  };
  return ctl;
}

export var LIST = Object.keys(SCENES).map(function (k) { return { id: k, name: SCENES[k].name, page: SCENES[k].page }; });
window.GasMotion4 = { mount: mount, LIST: LIST };
