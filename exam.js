/* ═══════════════════════════════════════════════════════════════════════
   📝 정기시험 연습실 — Ⅵ. 기체의 성질 (천재(정) 194~213쪽)
   힘 탐정 사무소(question)·아라호 2(araho-earthmoon)의 ‘시험 연습’ 구간을 옮겨 오고,
   문항·그림은 기체 단원으로 새로 만듦.
   ① 한 문제씩: 조건 찾기 → ①~⑤(ㄱ~ㄷ) 모두 ○/✕ 판단 → 답 고르기
   ② 14문항을 모두 맞히면 실전 모드: 시험지처럼 쭉 풀고 제출한 뒤 채점
   ③ 논술형: 조건 찾기 → 쓰기 + 자동 점검 → 제출 → 예시 답안·채점 기준으로 스스로 채점
   저장: 학생 여권(S.xm, 다른 기기에서도 이어짐) + 이 기기 + 구글 시트(종류 'exam', 서버 재배포 없이 기존 저장 방식 사용)
   실제 정기시험과 형식은 같게, 자료·수치·묻는 내용은 다르게 만든 연습 문항입니다.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
'use strict';
var G = window.GTX || {};
var TEACHER = false, GUEST = false, me = null;
function xWho() { G = window.GTX || {}; TEACHER = !!(G.isTP && G.isTP()); GUEST = !!(G.isG && G.isG()) && !TEACHER; me = G.me ? G.me() : null; if (me && String(me.cls) === '0') me = null; }
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function xEnsure() {
  if ($('exm')) return;
  var d = document.createElement('div'); d.id = 'exm'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', '정기시험 연습실');
  d.innerHTML = '<div class="th"><b>📝 정기시험 연습실</b><span class="pg" id="exmPg"></span><button id="exmX" type="button">닫기</button></div><div class="bd" id="exmBd"></div>';
  document.body.appendChild(d);
  $('exmX').addEventListener('click', exmClose);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('exm') && $('exm').classList.contains('on')) exmClose(); });
}

/* ── 그림 도구 (교과서·시험지처럼 흰 종이 위 검은 선, 회색 물체) ── */
var XFONT="Pretendard,'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
function xsvg(w,h,body,mw){return '<svg viewBox="0 0 '+w+' '+h+'" width="'+(mw||w)+'" style="max-width:100%;height:auto;display:block;margin:0 auto" font-family="'+XFONT+'">'+body+'</svg>';}
function xt(x,y,s,o){o=o||{};return '<text x="'+(+x).toFixed(1)+'" y="'+(+y).toFixed(1)+'" font-size="'+(o.size||15)+'" text-anchor="'+(o.anchor||'middle')+'" font-weight="'+(o.bold?700:400)+'" fill="'+(o.fill||'#111')+'">'+s+'</text>';}
function xArrow(x1,y1,x2,y2,o){o=o||{};var w=o.w||3,hl=o.head||12,hw=o.hw||7,a=Math.atan2(y2-y1,x2-x1),bx=x2-hl*Math.cos(a),by=y2-hl*Math.sin(a),
 px=-Math.sin(a)*hw,py=Math.cos(a)*hw,c=o.color||'#111';
 return '<line x1="'+x1.toFixed(1)+'" y1="'+y1.toFixed(1)+'" x2="'+bx.toFixed(1)+'" y2="'+by.toFixed(1)+'" stroke="'+c+'" stroke-width="'+w+'"/>'+
  '<path d="M'+x2.toFixed(1)+','+y2.toFixed(1)+' L'+(bx+px).toFixed(1)+','+(by+py).toFixed(1)+' L'+(bx-px).toFixed(1)+','+(by-py).toFixed(1)+'z" fill="'+c+'"/>';}
function xGrid(x0,y0,cols,rows,c){var b='';for(var i=0;i<=cols;i++)b+='<line x1="'+(x0+i*c)+'" y1="'+y0+'" x2="'+(x0+i*c)+'" y2="'+(y0+rows*c)+'" stroke="#b5b5b5" stroke-width="1"/>';
 for(var j=0;j<=rows;j++)b+='<line x1="'+x0+'" y1="'+(y0+j*c)+'" x2="'+(x0+cols*c)+'" y2="'+(y0+j*c)+'" stroke="#b5b5b5" stroke-width="1"/>';return b;}
function xBox(x,y,w,h,lab,size){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="#d4d4d4" stroke="#111" stroke-width="1.6"/>'+(lab?xt(x+w/2,y+h/2+(size||15)*0.36,lab,{size:size||15}):'');}
function xGround(x1,x2,y){var b='<line x1="'+x1+'" y1="'+y+'" x2="'+x2+'" y2="'+y+'" stroke="#111" stroke-width="2"/>';return b;}
function xSpring(x1,y,x2,n,amp,vert){ /* 지그재그 용수철: 가로(x1→x2, 높이 y) 또는 세로(vert: x=y, y1=x1→y2=x2) */
 var pts=[],L=x2-x1,i;pts.push([x1,0]);pts.push([x1+L*0.06,0]);
 for(i=0;i<n;i++){var t=0.06+0.88*(i+0.5)/n;pts.push([x1+L*t,(i%2?1:-1)*amp]);}
 pts.push([x1+L*0.94,0]);pts.push([x2,0]);
 return '<polyline fill="none" stroke="#111" stroke-width="1.6" points="'+pts.map(function(p){return vert?(y+p[1]).toFixed(1)+','+p[0].toFixed(1):p[0].toFixed(1)+','+(y+p[1]).toFixed(1);}).join(' ')+'"/>';}
function xGraph(g){ /* 교과서식 그래프: 원점 0, 눈금, 점선 보조선, 직선 */
 var W=g.W||380,H=g.H||270,L=58,T=18,PW=W-L-30,PH=H-T-52,X=function(v){return L+PW*v/g.xmax;},Y=function(v){return T+PH-PH*v/g.ymax;};
 var b='';
 (g.xt||[]).forEach(function(v){b+='<line x1="'+X(v)+'" y1="'+T+'" x2="'+X(v)+'" y2="'+(T+PH)+'" stroke="#e1e1e1"/>';});
 (g.yt||[]).forEach(function(v){b+='<line x1="'+L+'" y1="'+Y(v)+'" x2="'+(L+PW)+'" y2="'+Y(v)+'" stroke="#e1e1e1"/>';});
 (g.guides||[]).forEach(function(p){b+='<path d="M'+L+','+Y(p[1]).toFixed(1)+' H'+X(p[0]).toFixed(1)+' V'+(T+PH)+'" fill="none" stroke="#777" stroke-dasharray="4 4"/>';});
 b+='<line x1="'+L+'" y1="'+(T+PH)+'" x2="'+(L+PW+12)+'" y2="'+(T+PH)+'" stroke="#111" stroke-width="1.6"/><line x1="'+L+'" y1="'+(T+PH)+'" x2="'+L+'" y2="'+(T-6)+'" stroke="#111" stroke-width="1.6"/>';
 (g.xt||[]).forEach(function(v){b+='<line x1="'+X(v)+'" y1="'+(T+PH)+'" x2="'+X(v)+'" y2="'+(T+PH+5)+'" stroke="#111"/>'+(v?xt(X(v),T+PH+20,v,{size:14}):'');});
 (g.yt||[]).forEach(function(v){if(v===0)return;b+='<line x1="'+(L-5)+'" y1="'+Y(v)+'" x2="'+L+'" y2="'+Y(v)+'" stroke="#111"/>'+xt(L-8,Y(v)+5,v,{size:14,anchor:'end'});});
 b+=xt(L-8,T+PH+20,'0',{size:14,anchor:'end'});
 (g.lines||[]).forEach(function(l){b+='<line x1="'+X(l.p[0][0])+'" y1="'+Y(l.p[0][1])+'" x2="'+X(l.p[1][0]).toFixed(1)+'" y2="'+Y(l.p[1][1]).toFixed(1)+'" stroke="#111" stroke-width="2.4"/>'+xt(X(l.lab[1]),Y(l.lab[2]),l.lab[0],{size:16,bold:1});});
 b+=xt(L+PW/2,H-8,g.xl,{size:14})+'<text x="16" y="'+(T+PH/2)+'" font-size="14" text-anchor="middle" transform="rotate(-90 16 '+(T+PH/2)+')" fill="#111">'+g.yl+'</text>';
 return xsvg(W,H,b,W);}
function xTable(head,rows){return '<table class="xtbl"><tr>'+head.map(function(h){return '<th>'+h+'</th>';}).join('')+'</tr>'+rows.map(function(r){return '<tr>'+r.map(function(c,i){return i===0?'<th>'+c+'</th>':'<td>'+c+'</td>';}).join('')+'</tr>';}).join('')+'</table>';}
function xList(items){return '<div class="xlist">'+items.map(function(s){return '<div>'+s+'</div>';}).join('')+'</div>';}
/* ── 기체 단원 그림 도구 (교과서·시험지처럼 흰 종이 위 검은 선) ── */
function xRnd(seed){var s=seed||1;return function(){s=(s*16807)%2147483647;return (s-1)/2147483646;};}
/* 입자 n개를 (x,y,w,h) 안에 겹치지 않게 흩뿌림. o.arrow: 화살표 길이(0이면 없음), o.dir: 'down'|'right' 등 한 방향 고정 */
function xDots(x,y,w,h,n,seed,o){o=o||{};var R=o.r||6,r=xRnd(seed),pts=[],b='',tries=0;
 while(pts.length<n&&tries<4000){tries++;var px=x+R+2+r()*(w-2*R-4),py=y+R+2+r()*(h-2*R-4),ok=true;
  for(var i=0;i<pts.length;i++){var dx=pts[i][0]-px,dy=pts[i][1]-py;if(dx*dx+dy*dy<(o.gap||(R*3.4))*(o.gap||(R*3.4))){ok=false;break;}}
  if(ok)pts.push([px,py]);}
 pts.forEach(function(p,i){var L=o.arrow||0;
  if(L){var a=o.dir==='down'?Math.PI/2:o.dir==='right'?0:r()*Math.PI*2;b+=xArrow(p[0],p[1],p[0]+Math.cos(a)*L,p[1]+Math.sin(a)*L,{w:1.6,head:6,hw:3.6});}
  b+='<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="'+R+'" fill="'+(o.fill||'#9a9a9a')+'" stroke="#111" stroke-width="1.2"/>';});
 return b;}
/* 실린더(위가 열린 통)와 피스톤: 통 안쪽 (x,y)~(x+w,y+h), 피스톤 윗면 높이 py */
function xCyl(x,y,w,h,py,o){o=o||{};var b='';
 b+='<path d="M'+x+','+y+' V'+(y+h)+' H'+(x+w)+' V'+y+'" fill="none" stroke="#111" stroke-width="2.2"/>';
 b+='<rect x="'+(x+1.5)+'" y="'+py+'" width="'+(w-3)+'" height="12" fill="#d4d4d4" stroke="#111" stroke-width="1.6"/>';
 if(o.rod!==false)b+='<rect x="'+(x+w/2-4)+'" y="'+(py-30)+'" width="8" height="30" fill="#d4d4d4" stroke="#111" stroke-width="1.4"/>';
 return b;}
/* 가로 주사기: 몸통 (x,y) 길이 L, 높이 H, 피스톤 고무 위치 px(몸통 안), 끝은 막힘 */
function xSyr(x,y,L,H,px,o){o=o||{};var b='',RL=o.rod||130;
 b+='<rect x="'+x+'" y="'+y+'" width="'+L+'" height="'+H+'" fill="#fff" stroke="#111" stroke-width="2"/>';
 b+='<rect x="'+(x-8)+'" y="'+(y-10)+'" width="8" height="'+(H+20)+'" fill="#d4d4d4" stroke="#111" stroke-width="1.4"/>';
 b+='<path d="M'+(x+L)+','+(y+H/2-7)+' h14 v14 h-14" fill="#fff" stroke="#111" stroke-width="1.8"/><rect x="'+(x+L+14)+'" y="'+(y+H/2-9)+'" width="9" height="18" fill="#111"/>';
 b+='<rect x="'+px+'" y="'+(y+1.5)+'" width="12" height="'+(H-3)+'" fill="#555" stroke="#111"/>';
 b+='<rect x="'+(px-RL)+'" y="'+(y+H/2-4)+'" width="'+RL+'" height="8" fill="#d4d4d4" stroke="#111" stroke-width="1.2"/>';
 b+='<rect x="'+(px-RL-12)+'" y="'+(y+H/2-16)+'" width="12" height="32" fill="#d4d4d4" stroke="#111" stroke-width="1.4"/>';
 return b;}
function xGraph2(g){ /* 곡선·점 그래프: g.curve=[[x,y]...](매끄러운 선), g.pts=[[x,y,'A',dx,dy]], g.line=[[x1,y1],[x2,y2]] */
 var W=g.W||380,H=g.H||270,L=58,T=18,PW=W-L-30,PH=H-T-52,X=function(v){return L+PW*(v-(g.xmin||0))/(g.xmax-(g.xmin||0));},Y=function(v){return T+PH-PH*v/g.ymax;};
 var b='';
 (g.xt||[]).forEach(function(v){b+='<line x1="'+X(v)+'" y1="'+T+'" x2="'+X(v)+'" y2="'+(T+PH)+'" stroke="#e1e1e1"/>';});
 (g.yt||[]).forEach(function(v){b+='<line x1="'+L+'" y1="'+Y(v)+'" x2="'+(L+PW)+'" y2="'+Y(v)+'" stroke="#e1e1e1"/>';});
 (g.guides||[]).forEach(function(p){b+='<path d="M'+L+','+Y(p[1]).toFixed(1)+' H'+X(p[0]).toFixed(1)+' V'+(T+PH)+'" fill="none" stroke="#777" stroke-dasharray="4 4"/>';});
 b+='<line x1="'+L+'" y1="'+(T+PH)+'" x2="'+(L+PW+12)+'" y2="'+(T+PH)+'" stroke="#111" stroke-width="1.6"/><line x1="'+L+'" y1="'+(T+PH)+'" x2="'+L+'" y2="'+(T-6)+'" stroke="#111" stroke-width="1.6"/>';
 (g.xt||[]).forEach(function(v){b+='<line x1="'+X(v)+'" y1="'+(T+PH)+'" x2="'+X(v)+'" y2="'+(T+PH+5)+'" stroke="#111"/>'+(v||g.xmin?xt(X(v),T+PH+20,v,{size:14}):'');});
 (g.yt||[]).forEach(function(v){if(v===0)return;b+='<line x1="'+(L-5)+'" y1="'+Y(v)+'" x2="'+L+'" y2="'+Y(v)+'" stroke="#111"/>'+xt(L-8,Y(v)+5,v,{size:14,anchor:'end'});});
 if(!g.xmin)b+=xt(L-8,T+PH+20,'0',{size:14,anchor:'end'});
 if(g.curve){var c=g.curve,d='M'+X(c[0][0]).toFixed(1)+','+Y(c[0][1]).toFixed(1);for(var i=1;i<c.length;i++)d+=' L'+X(c[i][0]).toFixed(1)+','+Y(c[i][1]).toFixed(1);b+='<path d="'+d+'" fill="none" stroke="#111" stroke-width="2.4"/>';}
 if(g.line)b+='<line x1="'+X(g.line[0][0])+'" y1="'+Y(g.line[0][1])+'" x2="'+X(g.line[1][0])+'" y2="'+Y(g.line[1][1])+'" stroke="#111" stroke-width="2.4"/>';
 (g.pts||[]).forEach(function(p){b+='<circle cx="'+X(p[0])+'" cy="'+Y(p[1])+'" r="4.5" fill="#111"/>'+(p[2]?xt(X(p[0])+(p[3]||10),Y(p[1])+(p[4]||-10),p[2],{size:16,bold:1}):'');});
 b+=xt(L+PW/2,H-8,g.xl,{size:14})+'<text x="16" y="'+(T+PH/2)+'" font-size="14" text-anchor="middle" transform="rotate(-90 16 '+(T+PH/2)+')" fill="#111">'+g.yl+'</text>';
 return xsvg(W,H,b,W);}
function xInv(k,a,bx){var p=[];for(var x=a;x<=bx+1e-9;x+=(bx-a)/40)p.push([x,k/x]);return p;}

/* ── 1. 압력 ── */
function xg12(){ /* 찰흙 위 같은 나무 도막: (가) 눕혀 1개 (나) 세워 1개 (다) 눕혀 2개 겹침 */
 var b='';[['(가)',0],['(나)',1],['(다)',2]].forEach(function(r,i){var ox=i*170;
  b+='<rect x="'+(ox+10)+'" y="120" width="150" height="34" fill="#e7d6b8" stroke="#111" stroke-width="1.6"/>'+xt(ox+85,142,'찰흙',{size:13});
  if(i===1)b+=xBox(ox+68,18,34,102,'',0);
  else{b+=xBox(ox+34,86,102,34,'',0);if(i===2)b+=xBox(ox+34,52,102,34,'',0);}
  b+=xt(ox+85,178,r[0],{size:16,bold:1});});
 return xsvg(510,190,b,470);}
function xg13(){return xList(['(가) 눈 위를 걸을 때 설피를 덧신는다.','(나) 압정은 바늘 끝을 뾰족하게 만든다.','(다) 무거운 짐을 나르는 트럭은 바퀴의 수가 많다.']);}

/* ── 2. 기체의 압력 ── */
function xg21(){var b='<ellipse cx="160" cy="112" rx="104" ry="96" fill="#fff" stroke="#111" stroke-width="2.2"/><path d="M152,207 l8,14 l8,-14" fill="#d4d4d4" stroke="#111" stroke-width="1.4"/>';
 b+=xDots(84,40,152,140,11,7,{arrow:20,r:6,gap:30});
 return xsvg(320,232,b,300);}
function xg22(){return xList(['(가) 자전거 타이어에 공기를 넣으면 타이어가 팽팽해진다.','(나) 공기 포장재로 유리컵을 감싸면 유리컵이 잘 깨지지 않는다.','(다) 공기를 넣은 공기 베개에 머리를 대어도 베개가 납작해지지 않는다.']);}
function xg23(){var PW=150,PH=120,G=18,b='';
 var P=[[0,0],[1,0],[2,0],[0.5,1],[1.5,1]];
 P.forEach(function(p,i){var ox=p[0]*(PW+G),oy=p[1]*(PH+44),s='';
  s+='<rect x="0" y="0" width="'+PW+'" height="'+PH+'" fill="#fff" stroke="#111" stroke-width="2"/>';
  if(i===0)s+=xDots(4,4,PW-8,PH-8,7,3,{arrow:18,dir:'down',r:6,gap:30});
  if(i===1){var bt=[[22,108],[44,108],[66,108],[88,108],[110,108],[33,96],[77,96]];bt.forEach(function(q){s+='<circle cx="'+q[0]+'" cy="'+q[1]+'" r="6" fill="#9a9a9a" stroke="#111" stroke-width="1.2"/>';});}
  if(i===4)s+=xDots(4,4,PW-8,PH-8,7,11,{arrow:18,r:6,gap:30});
  if(i===2){var wl=[[8,20],[8,60],[8,100],[142,40],[142,80],[40,8],[100,112]];wl.forEach(function(q){s+='<circle cx="'+q[0]+'" cy="'+q[1]+'" r="6" fill="#9a9a9a" stroke="#111" stroke-width="1.2"/>';});}
  if(i===3)s+=xDots(4,4,PW-8,PH-8,7,5,{arrow:18,dir:'right',r:6,gap:30});
  b+='<g transform="translate('+ox+','+oy+')">'+s+xt(PW/2,PH+26,'①②③④⑤'[i],{size:19,bold:1})+'</g>';});
 return xsvg(3*PW+2*G,2*PH+80,b,3*PW+2*G);}

/* ── 3. 압력과 부피 (보일 법칙) ── */
function xg31(){return xTable(['측정 순서','1','2','3','4'],[['기체의 압력(기압)','1.0','1.25','2.0','㉠'],['기체의 부피(mL)','50','40','25','20']]);}
function xg32(){var PW=150,PH=118,G=18,b='';
 var P=[[0,0],[1,0],[2,0],[0.5,1],[1.5,1]];
 var C=['M22,14 Q34,92 138,98','M20,40 H138','M20,22 L138,104','M20,104 L138,22','M20,104 Q60,22 138,18'];
 P.forEach(function(p,i){var ox=p[0]*(PW+G),oy=p[1]*(PH+50),s='';
  s+='<line x1="16" y1="104" x2="146" y2="104" stroke="#111" stroke-width="1.6"/><line x1="16" y1="104" x2="16" y2="6" stroke="#111" stroke-width="1.6"/>';
  s+=xt(10,112,'0',{size:12,anchor:'end'})+xt(120,122,'압력',{size:13})+'<text x="6" y="50" font-size="13" text-anchor="middle" transform="rotate(-90 6 50)" fill="#111">부피</text>';
  s+='<path d="'+C[i]+'" fill="none" stroke="#111" stroke-width="2.4"/>';
  b+='<g transform="translate('+ox+','+oy+')">'+s+xt(PW/2,PH+28,'①②③④⑤'[i],{size:19,bold:1})+'</g>';});
 return xsvg(3*PW+2*G,2*PH+96,b,3*PW+2*G);}
function xg33(){return xGraph2({W:400,H:280,xmax:4,ymax:70,xt:[0,1,2,3,4],yt:[0,10,20,30,40,50,60,70],xl:'기체의 압력(기압)',yl:'기체의 부피(mL)',
 curve:xInv(60,0.9,4),pts:[[1,60,'A',12,-6],[2,30,'B',10,-10],[3,20,'C',10,-10]],guides:[[1,60],[2,30],[3,20]]});}

/* ── 4. 보일 법칙과 입자 · 생활 ── */
function xg41(){var b='<rect x="20" y="20" width="300" height="240" fill="#eef3f8" stroke="#111" stroke-width="1.6"/><path d="M20,44 q25,-8 50,0 t50,0 t50,0 t50,0 t50,0 t50,0" fill="none" stroke="#111" stroke-width="1.6"/>';
 b+=xt(300,38,'수면',{size:13,anchor:'end'});
 [[170,232,8,'A'],[170,150,13,'B'],[170,78,19,'C']].forEach(function(c){b+='<circle cx="'+c[0]+'" cy="'+c[1]+'" r="'+c[2]+'" fill="#fff" stroke="#111" stroke-width="1.8"/>'+xt(c[0]+c[2]+16,c[1]+6,c[3],{size:17,bold:1});});
 b+='<path d="M170,240 v12" stroke="#111" stroke-dasharray="3 3"/>'+xt(90,246,'잠수부',{size:13});
 return xsvg(340,276,b,320);}
function xg42(){var b='';
 b+=xt(30,76,'(가)',{size:16,bold:1})+xSyr(170,44,180,62,262)+xDots(276,48,72,54,6,4,{r:5,gap:18});
 b+=xt(30,192,'(나)',{size:16,bold:1})+xSyr(170,160,180,62,192)+xDots(206,164,142,54,6,9,{r:5,gap:30});
 return xsvg(380,236,b,380);}
function xg43(){return xList(['(가) 하늘 높이 올라간 헬륨 풍선이 점점 커진다.','(나) 압축 천연가스(CNG)는 큰 압력을 가해 가스통에 저장한다.','(다) 공기 주머니가 든 운동화를 신고 뛰었다가 착지하면 공기 주머니가 눌린다.']);}

/* ── 5. 온도와 부피 (샤를 법칙) ── */
function xg51(){return xGraph2({W:400,H:280,xmax:100,ymax:160,xt:[0,25,50,75,100],yt:[0,20,40,60,80,100,120,140,160],xl:'기체의 온도(℃)',yl:'기체의 부피(mL)',
 line:[[0,100],[100,140]],pts:[[0,100,'A',12,-10],[50,120,'B',4,-14],[100,140,'C',-14,-14]],guides:[[0,100],[50,120],[100,140]]});}
function xg52(){var b='';[['(가) 얼음물',16,0],['(나) 실온의 물',22,1],['(다) 뜨거운 물',30,2]].forEach(function(r,i){var ox=i*150,cx=ox+75;
  b+='<path d="M'+(ox+20)+',120 V210 H'+(ox+130)+' V120" fill="#eef3f8" stroke="#111" stroke-width="1.8"/>';
  b+='<path d="M'+(cx-12)+',96 V130 L'+(cx-36)+',196 H'+(cx+36)+' L'+(cx+12)+',130 V96" fill="#fff" stroke="#111" stroke-width="1.8"/>';
  b+='<ellipse cx="'+cx+'" cy="'+(96-r[1])+'" rx="'+(r[1]*0.8)+'" ry="'+r[1]+'" fill="#d4d4d4" stroke="#111" stroke-width="1.6"/>';
  b+=xt(cx,236,r[0],{size:14,bold:1});});
 return xsvg(450,248,b,440);}
function xg53(){return xTable(['물의 온도(℃)','0','10','20','30'],[['기체의 부피(mL)','40.0','41.5','43.0','㉠']]);}

/* ── 6. 샤를 법칙과 입자 · 생활 ── */
function xg61(){var b='';
 [['(가) 냉동실에 넣기 전',0,92,20],['(나) 냉동실에 넣은 뒤',220,66,10]].forEach(function(r,i){var cx=r[1]+100,cy=110,R=r[2];
  b+='<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+R+'" ry="'+(R*0.95)+'" fill="#fff" stroke="#111" stroke-width="2.2"/>';
  b+=xDots(cx-R*0.62,cy-R*0.62,R*1.24,R*1.24,7,i?21:13,{arrow:r[3],r:5.5,gap:i?20:28});
  b+=xt(cx,226,r[0],{size:14,bold:1});});
 return xsvg(440,240,b,430);}
function xg63(){return xList(['(가) 겨울철 밖에 세워 둔 자전거의 타이어가 수축한다.','(나) 뚜껑을 닫은 빈 페트병을 냉장고에 넣어 두면 찌그러진다.','(다) 햇빛이 드는 창가에 둔 과자 봉지가 시간이 지나면 부풀어 오른다.']);}

/* ── 7. 압력·온도와 부피 종합 ── */
function xg71(){return xList(['(가) 물속 깊은 곳의 공기 방울이 위로 올라올수록 커진다.','(나) 열기구 속 공기를 가열하면 열기구가 부풀어 하늘로 떠오른다.','(다) 공기를 넣은 축구공을 추운 겨울날 밖에 오래 두면 공이 물렁해진다.']);}
function xg72(){return xList(['(가) 피스톤을 천천히 눌러 기체의 부피를 줄인다.','(나) 주사기를 뜨거운 물에 넣었더니 피스톤이 밀려 나와 기체의 부피가 커진다.']);}
function xg73(){var b='';
 [['(가)',0,120],['(나)',190,40]].forEach(function(r,i){var ox=r[1]+30;
  b+=xCyl(ox,40,120,180,r[2]);b+=xDots(ox+4,r[2]+14,112,218-r[2]-16,6,i?17:3,{arrow:18,r:6,gap:i?34:26});
  b+=xt(ox+60,246,r[0],{size:16,bold:1});});
 return xsvg(380,258,b,360);}

/* ── 논술 그림 ── */
function xgn1(){return xGraph2({W:420,H:290,xmax:6,ymax:140,xt:[0,1,2,3,4,5,6],yt:[0,20,40,60,80,100,120,140],xl:'기체에 작용하는 압력(기압)',yl:'기체의 부피(mL)',
 curve:xInv(120,0.86,4.4),pts:[[1,120,'',0,0],[2,60,'',0,0],[3,40,'',0,0],[4,30,'',0,0]],guides:[[1,120],[2,60],[3,40],[4,30]]});}
function xgn2(){var b='<path d="M20,120 V230 H300 V120" fill="#eef3f8" stroke="#111" stroke-width="1.8"/>'+xt(278,222,'뜨거운 물',{size:13,anchor:'end'});
 b+='<path d="M148,60 V110 L104,206 H216 L172,110 V60" fill="#fff" stroke="#111" stroke-width="1.8"/>';
 b+='<path d="M148,60 Q160,30 172,60" fill="none" stroke="#111" stroke-width="1.8"/>'+xt(196,44,'비누막',{size:13,anchor:'start'});
 b+='<path d="M200,170 L236,150" stroke="#111"/>'+xt(240,150,'삼각 플라스크',{size:13,anchor:'start'});
 return xsvg(320,262,b,300);}

/* ── 문항 ── kind: bogi(보기 조합) · one(옳은 것은?) · pair(짝 짓기·분류 표) · pos(그림 번호 고르기)
   keys: 꼼꼼히 읽어야 할 조건 [어구, 왜 중요한지] — 어구는 발문·자료 설명 글에 그대로 들어 있어야 함
   원칙: <보기> ㄱ→ㄷ, 선택지 ①→⑤는 짧은 것부터 / 자료 (가)→(다)는 길어지게 / 그림의 기호는 문항에서 모두 언급
   실제 정기시험과 형식은 같게, 자료·수치·묻는 내용은 다르게 만든 연습 문항입니다. */
var XSET={A:[["ㄱ"],["ㄴ"],["ㄱ","ㄷ"],["ㄴ","ㄷ"],["ㄱ","ㄴ","ㄷ"]], C:[["ㄱ"],["ㄴ"],["ㄷ"],["ㄱ","ㄴ"],["ㄴ","ㄷ"]], D:[["ㄱ"],["ㄷ"],["ㄱ","ㄴ"],["ㄱ","ㄷ"],["ㄴ","ㄷ"]]};
var XNUM="①②③④⑤", XL=["ㄱ","ㄴ","ㄷ"], XPTS_FIRST=2, XPTS_RETRY=1;
var XK_ALL=["있는 대로","옳은 것이 1개일 수도, 3개일 수도 있어. 개수를 짐작하지 말고 ㄱ, ㄴ, ㄷ을 모두 판단!"];
var XK_ONE=["옳은 것은","‘옳은 것’ 하나를 고르는 문제야. ‘옳지 않은 것은?’과 헷갈리지 않기!"];
var XG={};
var BQ="이에 대한 설명으로 옳은 것만을 <보기>에서 있는 대로 고른 것은?";
var XQ=[
 /* ── 1. 압력 ── */
 {id:"g12",topic:"압력",pts:4,kind:"bogi",set:"D",
  stem:"그림 (가)~(다)는 찰흙 위에 똑같은 직육면체 나무 도막을 서로 다른 방법으로 올려놓은 모습을 나타낸 것이다. (가)와 (다)는 넓은 면이, (나)는 좁은 면이 찰흙에 닿아 있고, (다)는 나무 도막 2개를 겹쳐 올렸다.",fig:xg12,
  q:BQ+" (단, 찰흙이 눌린 정도는 나타내지 않았다.)",
  keys:[["똑같은 직육면체 나무 도막","나무 도막 1개의 무게는 모두 같아. 찰흙을 누르는 힘 = 올려놓은 나무 도막의 무게."],["(가)와 (다)는 넓은 면이","(가)와 (다)는 힘을 받는 면적이 같아 — 힘만 달라."],["(나)는 좁은 면이","(가)와 (나)는 힘은 같고 면적이 달라."],["나무 도막 2개를 겹쳐","(다)는 누르는 힘이 1개일 때의 2배야."],XK_ALL],
  bogi:[["찰흙을 누르는 힘의 크기는 (가)와 (나)가 같다.",1,"(가)와 (나)는 모두 나무 도막 1개를 올렸으므로 찰흙을 누르는 힘(나무 도막의 무게)이 같다."],
        ["찰흙이 받는 압력은 (다)가 (가)의 2배이다.",1,"(가)와 (다)는 넓은 면이 닿아 힘을 받는 면적이 같고, (다)는 누르는 힘이 2배이므로 압력도 2배이다."],
        ["(가)와 (나)를 비교하면 힘의 크기와 압력의 관계를 알 수 있다.",0,"(가)와 (나)는 누르는 힘이 같고 힘을 받는 면적이 다르다. 그래서 면적과 압력의 관계를 알 수 있다. 힘의 크기와 압력의 관계는 면적이 같은 (가)와 (다)를 비교해야 알 수 있다."]]},
 {id:"g13",topic:"압력",pts:4,kind:"pair",
  stem:"다음은 생활 속에서 압력을 이용하는 예이다.",fig:xg13,
  q:"(가)~(다)를 압력을 이용하는 방법에 따라 옳게 분류한 것은?",
  keys:[["(가)~(다)","세 가지 예를 모두 한 칸씩 분류해야 해."],["압력을 이용하는 방법","힘을 받는 면적을 넓혀 압력을 작게 하는지, 좁혀 압력을 크게 하는지 따져 봐."]],
  head:["압력을 작게 하여 이용","압력을 크게 하여 이용"],rows:[["(가)","(나), (다)"],["(가), (다)","(나)"],["(나)","(가), (다)"],["(가), (나)","(다)"],["(나), (다)","(가)"]],ans:1,
  why:"(가) 설피는 눈에 닿는 면적을 넓혀 압력을 작게 한다. (나) 압정의 뾰족한 끝은 면적을 좁혀 압력을 크게 한다. (다) 바퀴가 많으면 무게를 받는 면적이 넓어져 바퀴 하나하나가 땅을 누르는 압력이 작아진다.",
  hint:"넓게 → 압력 작게, 뾰족하게·좁게 → 압력 크게."},

 /* ── 2. 기체의 압력 ── */
 {id:"g21",topic:"기체의 압력",pts:3,kind:"one",
  stem:"그림은 공기를 넣고 입구를 묶은 고무풍선 속 기체 입자의 운동을 모형으로 나타낸 것이다.",fig:xg21,
  q:"이에 대한 설명으로 옳은 것은? (단, 온도는 일정하다.)",
  keys:[["기체 입자의 운동","입자가 어떻게 움직이고 벽에 부딪치는지가 기체의 압력과 연결돼."],["온도는 일정하다","입자의 운동 빠르기는 변하지 않아."],XK_ONE],
  opts:[["기체 입자는 한 방향으로만 운동한다.",0,"기체 입자는 모든 방향으로 끊임없이 운동한다."],
        ["기체 입자는 벽에 부딪치면 운동을 멈춘다.",0,"기체 입자는 벽에 부딪친 뒤에도 멈추지 않고 계속 운동한다."],
        ["풍선 속 기체의 압력은 위쪽으로만 작용한다.",0,"기체 입자가 모든 방향으로 운동하며 풍선 안쪽 면 곳곳에 충돌하므로 기체의 압력은 모든 방향으로 작용한다."],
        ["기체 입자는 풍선 안쪽 면 곳곳에 충돌하여 힘을 가한다.",1,"모든 방향으로 운동하는 기체 입자가 풍선 안쪽 면 곳곳에 충돌하여 힘을 가한다. 이 힘 때문에 기체의 압력이 나타나고 풍선이 둥글게 부풀어 있다."],
        ["기체 입자가 풍선 안쪽 면에 부딪치면 입자의 크기가 작아진다.",0,"기체 입자의 크기는 충돌해도 변하지 않는다."]],
  hint:"기체의 압력 = 끊임없이 모든 방향으로 운동하는 입자가 벽에 충돌하여 생기는 힘."},
 {id:"g23",topic:"기체의 압력",pts:4,kind:"pos",
  stem:"그림 ①~⑤는 밀폐된 용기 속 기체 입자의 모습을 모형으로 나타낸 것이다. 화살표는 기체 입자가 운동하는 방향을 나타낸다.",fig:xg23,
  q:"기체 입자의 운동을 가장 옳게 나타낸 것은?",
  keys:[["①~⑤","다섯 그림을 하나씩 따져 봐."],["화살표는 기체 입자가 운동하는 방향","화살표가 한쪽으로만 향하는지, 여러 방향인지, 화살표가 없는지 봐."]],
  ans:4,why:"① 모두 아래로만 운동한다 — 기체 입자는 모든 방향으로 운동한다. ② 화살표가 없고 아래에 모여 있다 — 기체 입자는 멈춰 있지 않다. ③ 벽에 붙어 멈춰 있다 — 입자는 벽에 부딪친 뒤에도 계속 운동한다. ④ 모두 오른쪽으로만 운동한다. ⑤ 용기 전체에 퍼져 모든 방향으로 운동한다 — 옳다.",
  hint:"기체 입자: 용기 전체에 퍼져 있고, 모든 방향으로, 쉬지 않고."},

 /* ── 3. 압력과 부피 ── */
 {id:"g31",topic:"압력과 부피",pts:4,kind:"bogi",set:"A",
  stem:"표는 온도가 일정할 때 끝을 막은 주사기의 피스톤을 눌러 가며 주사기 속 기체의 압력과 부피를 측정한 결과를 나타낸 것이다.",fig:xg31,
  q:BQ+" (단, 주사기 속 기체는 새어 나가지 않는다.)",
  keys:[["온도가 일정할 때","온도가 일정하면 압력과 부피가 반비례해 — 압력 × 부피가 일정."],["끝을 막은","기체 입자의 수가 변하지 않아."],["새어 나가지 않는다","입자 수 일정 — 보일 법칙을 그대로 쓸 수 있어."],XK_ALL],
  bogi:[["㉠은 2.5이다.",1,"압력 × 부피 = 1.0 × 50 = 50이 일정하므로 ㉠ × 20 = 50, ㉠ = 2.5이다."],
        ["부피가 50 mL에서 25 mL로 줄면 압력은 1/2배가 된다.",0,"부피가 1/2배가 되면 압력은 2배(1.0기압 → 2.0기압)가 된다."],
        ["측정 순서 1~4에서 압력과 부피를 곱한 값은 모두 같다.",1,"1.0 × 50 = 1.25 × 40 = 2.0 × 25 = 2.5 × 20 = 50으로 모두 같다."]]},
 {id:"g33",topic:"압력과 부피",pts:5,kind:"bogi",set:"C",
  stem:"그래프는 온도가 일정할 때 일정량의 기체에 작용하는 압력에 따른 부피를 나타낸 것이다. A~C는 그래프 위의 점이다.",fig:xg33,q:BQ,
  keys:[["온도가 일정할 때","압력 × 부피가 일정 — A에서 1 × 60 = 60."],["A~C","세 점을 모두 비교해야 해. 눈금을 정확히 읽어."],XK_ALL],
  bogi:[["A에서 C로 갈 때 기체의 부피는 1/3배가 된다.",1,"A의 부피는 60 mL, C의 부피는 20 mL이므로 1/3배가 된다."],
        ["압력이 4기압이 되면 기체의 부피는 15 mL가 된다.",1,"압력 × 부피 = 60이 일정하므로 4기압일 때 부피는 60 ÷ 4 = 15 mL이다."],
        ["기체 입자 사이의 거리는 B가 A보다 멀다.",0,"B는 A보다 부피가 작으므로 입자 사이의 거리가 가깝다."]]},

 /* ── 4. 보일 법칙과 입자 · 생활 ── */
 {id:"g41",topic:"압력과 부피의 입자 설명",pts:5,kind:"bogi",set:"C",
  stem:"그림은 물속에서 잠수부가 내쉰 공기 방울이 수면으로 올라가는 모습을 나타낸 것이다. A~C는 공기 방울의 위치이다.",fig:xg41,
  q:BQ+" (단, 물의 온도는 일정하고, 공기 방울 속 기체는 빠져나가지 않는다.)",
  keys:[["수면으로 올라가는","깊이가 얕아질수록 공기 방울에 작용하는 물의 압력이 작아져."],["A~C","세 위치를 모두 비교해."],["물의 온도는 일정","입자의 운동 빠르기는 그대로야."],["빠져나가지 않는다","공기 방울 속 기체 입자 수는 그대로야."],XK_ALL],
  bogi:[["공기 방울에 작용하는 물의 압력은 C에서 가장 크다.",0,"수면에 가까울수록 물의 압력이 작다. 가장 깊은 A에서 압력이 가장 크고, C에서 가장 작다."],
        ["공기 방울 속 기체 입자의 수는 A~C에서 모두 같다.",1,"공기 방울 속 기체는 빠져나가지 않으므로 입자 수는 A~C에서 모두 같다. 부피만 커진다."],
        ["같은 시간 동안 공기 방울 안쪽 면의 같은 면적에 기체 입자가 충돌하는 횟수는 B가 C보다 많다.",1,"B는 C보다 압력이 커서 부피가 작다. 입자가 움직일 공간이 좁아 같은 면적에 더 자주 충돌한다."]]},
 {id:"g42",topic:"압력과 부피의 입자 설명",pts:4,kind:"one",
  stem:"그림 (가)는 끝을 막은 주사기 속 기체를, (나)는 (가)의 피스톤을 잡아당겨 기체의 부피를 늘린 모습을 입자 모형으로 나타낸 것이다.",fig:xg42,
  q:"(가)에서 (나)로 변할 때 주사기 속 기체에 대한 설명으로 옳은 것은? (단, 온도는 일정하다.)",
  keys:[["끝을 막은","기체 입자의 수는 변하지 않아."],["잡아당겨","피스톤을 당겼으니 부피가 커지는 쪽이야. 누를 때와 반대로 생각해."],["온도는 일정하다","입자의 운동 빠르기와 크기는 그대로야."],XK_ONE],
  opts:[["기체의 압력이 커진다.",0,"부피가 커지면 입자가 벽에 충돌하는 횟수가 줄어 압력이 작아진다."],
        ["기체 입자의 수가 늘어난다.",0,"끝을 막았으므로 입자의 수는 변하지 않는다."],
        ["기체 입자의 크기가 커진다.",0,"기체 입자의 크기는 변하지 않는다. 입자 사이의 거리가 달라질 뿐이다."],
        ["기체 입자 사이의 거리가 멀어진다.",1,"입자 수는 그대로인데 부피가 커졌으므로 입자 사이의 거리가 멀어진다."],
        ["같은 시간 동안 주사기 안쪽 벽의 같은 면적에 기체 입자가 충돌하는 횟수가 늘어난다.",0,"입자가 움직일 공간이 넓어져 같은 면적에 충돌하는 횟수가 줄어든다."]],
  hint:"부피가 커질 때: 입자 수·크기·빠르기는 그대로, 입자 사이 거리 ↑, 충돌 횟수 ↓, 압력 ↓."},

 /* ── 5. 온도와 부피 ── */
 {id:"g51",topic:"온도와 부피",pts:4,kind:"bogi",set:"C",
  stem:"그래프는 압력이 일정할 때 일정량의 기체의 온도에 따른 부피를 나타낸 것이다. A~C는 그래프 위의 점이다.",fig:xg51,q:BQ,
  keys:[["압력이 일정할 때","샤를 법칙 — 온도가 높아지면 부피가 일정하게 커져."],["A~C","세 점의 온도와 부피를 눈금에서 정확히 읽어."],XK_ALL],
  bogi:[["A에서 기체의 부피는 0이다.",0,"A는 0 ℃일 때의 점으로, 이때 기체의 부피는 100 mL이다. 0 ℃에서 부피가 0인 것이 아니다."],
        ["B에서 C로 온도가 50 ℃ 높아질 때 기체의 부피는 20 mL 커진다.",1,"B는 120 mL, C는 140 mL이므로 부피가 20 mL 커진다."],
        ["기체 입자 사이의 거리는 A가 C보다 멀다.",0,"A는 C보다 온도가 낮고 부피가 작으므로 입자 사이의 거리가 가깝다."]]},
 {id:"g52",topic:"온도와 부피",pts:4,kind:"bogi",set:"D",
  stem:"그림은 고무풍선을 씌운 같은 삼각 플라스크를 각각 (가) 얼음물, (나) 실온의 물, (다) 뜨거운 물에 넣고 충분한 시간이 지난 뒤의 모습을 나타낸 것이다.",fig:xg52,
  q:BQ+" (단, 바깥 공기의 압력은 일정하고, 플라스크 속 공기는 새어 나가지 않는다.)",
  keys:[["충분한 시간이 지난 뒤","플라스크 속 공기의 온도가 물의 온도와 같아졌어."],["(가) 얼음물, (나) 실온의 물, (다) 뜨거운 물","(가)→(다)로 갈수록 온도가 높아."],["바깥 공기의 압력은 일정","온도에 따른 부피 변화(샤를 법칙)로 생각해."],["새어 나가지 않는다","입자 수는 그대로야."],XK_ALL],
  bogi:[["고무풍선의 크기는 (다)에서 가장 크다.",1,"온도가 가장 높은 (다)에서 기체의 부피가 가장 커지므로 고무풍선이 가장 크게 부푼다."],
        ["(가)에서는 기체 입자가 고무풍선 안쪽 면에 충돌하는 세기가 (나)에서보다 약하다.",1,"온도가 낮으면 입자의 운동이 둔해져 충돌하는 세기가 약해진다."],
        ["(나)에서 (다)로 옮기면 플라스크 속 기체 입자의 크기가 커진다.",0,"온도가 높아져도 입자의 크기는 변하지 않는다. 입자의 운동이 활발해져 부피가 커진다."]]},

 /* ── 6. 샤를 법칙과 입자 · 생활 ── */
 {id:"g61",topic:"온도와 부피의 입자 설명",pts:4,kind:"bogi",set:"C",
  stem:"그림 (가)는 입구를 묶은 고무풍선 속 기체를, (나)는 이 고무풍선을 냉동실에 넣어 둔 뒤의 모습을 입자 모형으로 나타낸 것이다. 화살표의 길이는 기체 입자의 운동 빠르기를 나타낸다.",fig:xg61,
  q:BQ+" (단, 고무풍선 속 기체는 새어 나가지 않는다.)",
  keys:[["냉동실에 넣어 둔","온도가 낮아졌어."],["화살표의 길이는 기체 입자의 운동 빠르기","(가)와 (나)의 화살표 길이를 비교해."],["새어 나가지 않는다","입자 수는 그대로야."],XK_ALL],
  bogi:[["기체 입자의 운동은 (가)가 (나)보다 활발하다.",1,"(가)의 화살표가 더 길다. 온도가 높은 (가)에서 입자의 운동이 더 활발하다."],
        ["고무풍선 속 기체 입자의 수는 (나)가 (가)보다 적다.",0,"기체가 새어 나가지 않으므로 입자 수는 (가)와 (나)가 같다. 부피만 작아졌다."],
        ["기체 입자가 고무풍선 안쪽 면에 충돌하는 세기는 (나)가 (가)보다 강하다.",0,"온도가 낮아진 (나)에서는 입자의 운동이 둔해져 충돌하는 세기가 약하다."]]},
 {id:"g63",topic:"온도와 부피의 입자 설명",pts:5,kind:"bogi",set:"C",
  stem:"다음은 생활 속에서 기체의 부피가 변하는 현상이다.",fig:xg63,
  q:BQ+" (단, 기체는 새어 나가지 않는다.)",
  keys:[["기체의 부피가 변하는","부피가 커지는지 작아지는지, 그 까닭이 무엇인지 따져 봐."],["새어 나가지 않는다","입자 수는 그대로야."],XK_ALL],
  bogi:[["(가)에서 타이어 속 기체 입자의 수가 줄어든다.",0,"기체가 새어 나가지 않으므로 입자 수는 그대로이다. 온도가 낮아져 부피가 작아진 것이다."],
        ["(나)와 (다)에서 기체 입자가 안쪽 면에 충돌하는 세기는 모두 약해진다.",0,"(나)는 온도가 낮아져 충돌 세기가 약해지지만, (다)는 햇빛을 받아 온도가 높아지므로 충돌 세기가 강해진다."],
        ["(가)~(다)는 모두 온도에 따른 기체의 부피 변화로 설명할 수 있다.",1,"(가)·(나)는 온도가 낮아져 부피가 작아지고, (다)는 온도가 높아져 부피가 커진다. 모두 샤를 법칙으로 설명할 수 있다."]]},

 /* ── 7. 종합 ── */
 {id:"g71",topic:"압력·온도와 부피 종합",pts:4,kind:"pair",
  stem:"다음은 생활 속에서 기체의 부피가 변하는 현상이다.",fig:xg71,
  q:"(가)~(다)를 기체의 부피가 변하는 까닭에 따라 옳게 분류한 것은?",
  keys:[["(가)~(다)","세 현상을 모두 분류해야 해."],["부피가 변하는 까닭","압력이 바뀌었는지, 온도가 바뀌었는지 찾아봐."]],
  head:["압력 변화에 따른 부피 변화","온도 변화에 따른 부피 변화"],rows:[["(가)","(나), (다)"],["(나)","(가), (다)"],["(다)","(가), (나)"],["(가), (나)","(다)"],["(나), (다)","(가)"]],ans:0,
  why:"(가) 위로 올라올수록 물의 압력이 작아져 공기 방울이 커진다 — 압력 변화. (나) 가열하여 온도가 높아져 부피가 커진다 — 온도 변화. (다) 추운 곳에서 온도가 낮아져 공 속 기체의 부피가 작아진다 — 온도 변화.",
  hint:"‘깊은 곳 → 위로’는 압력, ‘가열’·‘추운 겨울날’은 온도."},
 {id:"g73",topic:"압력·온도와 부피 종합",pts:5,kind:"one",
  stem:"그림 (가)는 실린더 속 기체를, (나)는 어떤 방법으로 (가)의 기체의 부피를 늘린 뒤의 모습을 입자 모형으로 나타낸 것이다. 화살표의 길이는 기체 입자의 운동 빠르기를 나타낸다.",fig:xg73,
  q:"(가)를 (나)로 변하게 하는 방법으로 가장 적절한 것은? (단, 실린더 속 기체는 새어 나가지 않는다.)",
  keys:[["화살표의 길이는 기체 입자의 운동 빠르기","(가)와 (나)의 화살표 길이가 같은지 먼저 봐 — 같으면 온도도 같아."],["부피를 늘린","부피가 커졌어."],["새어 나가지 않는다","입자 수는 그대로야."]],
  opts:[["기체의 온도를 높인다.",0,"온도를 높이면 입자의 운동이 빨라져 화살표가 길어져야 한다. (가)와 (나)의 화살표 길이는 같다."],
        ["실린더에 기체를 더 넣는다.",0,"(가)와 (나)의 입자 수는 같다."],
        ["피스톤을 더 세게 눌러 준다.",0,"피스톤을 누르면 압력이 커져 부피가 작아진다."],
        ["온도를 일정하게 하고 기체에 작용하는 압력을 낮춘다.",1,"화살표 길이가 같으므로 온도는 같고, 입자 수도 같다. 압력을 낮추면 부피가 커진다(보일 법칙)."],
        ["압력을 일정하게 하고 실린더를 차가운 물에 넣어 기체를 식힌다.",0,"온도를 낮추면 입자의 운동이 둔해져 부피가 작아진다."]],
  hint:"화살표 길이(온도)와 입자 수가 그대로인데 부피만 커졌다면, 무엇이 바뀐 걸까?"}];
XQ.forEach(function(q){if(q.kind==="bogi"){var t=XL.filter(function(l,i){return q.bogi[i][1];});q.ans=XSET[q.set].findIndex(function(s){return s.join()===t.join();});}
 else if(q.kind==="one")q.ans=q.opts.findIndex(function(o){return o[1];});});
var XTOPICS=["압력","기체의 압력","압력과 부피","압력과 부피의 입자 설명","온도와 부피","온도와 부피의 입자 설명","압력·온도와 부피 종합"];
var XTOTAL=XQ.reduce(function(a,q){return a+q.pts;},0);

/* ── 논술형 (실제 정기시험 논술과 같은 형식, 자료·수치·묻는 내용은 다르게) ── */
var XN=[
 {id:"n1",topic:"보일 법칙 · 자료 해석과 입자 설명",pts:5,
  stem:"그래프는 온도가 일정할 때 실린더 속 일정량의 기체에 작용하는 압력을 바꾸며 기체의 부피를 측정한 결과를 나타낸 것이다.",
  fig:xgn1,
  subs:[{q:"그래프를 근거로 기체의 압력과 부피 사이의 관계를 서술하고, 압력이 6기압일 때 기체의 부피가 몇 mL인지 풀이 과정과 함께 구하시오.",pts:3,type:"text",ph:"그래프에서 압력이 2배가 되면 부피는 … 압력 × 부피 = … 이므로 6기압일 때 부피는 …",
         cond:["그래프에서 읽은 값을 근거로 쓸 것","답에 단위를 쓸 것"],
         spec:{min:40,groups:[{name:"반비례 (압력 × 부피 일정)",words:["반비례","곱","일정"]},{name:"그래프 값(1기압·120 mL 등)",words:["120","60 mL","60mL","40 mL","30 mL"]},{name:"답 20 mL",words:["20 mL","20mL","20 ml","20ml","20밀리"]}]}},
        {q:"압력이 1기압에서 2기압으로 커질 때, 같은 시간 동안 실린더 안쪽 벽의 같은 면적에 기체 입자가 충돌하는 횟수가 어떻게 달라지는지 쓰고, 그 까닭을 서술하시오.",pts:2,type:"text",ph:"충돌하는 횟수는 … 왜냐하면 부피가 …",
         cond:["‘부피’와 ‘충돌 횟수’라는 말을 포함할 것"],
         spec:{min:30,groups:[{name:"충돌 횟수가 많아짐",words:["많아","늘어","증가"]},{name:"‘부피’",words:["부피"]},{name:"‘충돌 횟수’",words:["충돌 횟수","충돌하는 횟수"]},{name:"공간이 좁아짐(입자 사이 거리 가까워짐)",words:["좁아","공간","가까워"]}]}}],
  keys:[["온도가 일정할 때","보일 법칙을 쓰는 조건이야."],["일정량의 기체","입자 수가 변하지 않아."],["관계를 서술하고","(1)은 두 가지를 써야 해 — 관계와 계산."],["6기압","그래프 밖의 값이야. 규칙(압력 × 부피 일정)으로 구해."],["풀이 과정","식과 답을 함께 써야 점수를 받아."],["단위","mL를 빼먹지 않기."],["같은 시간 동안 실린더 안쪽 벽의 같은 면적","충돌 ‘횟수’를 비교하는 기준이야."],["‘부피’와 ‘충돌 횟수’","조건: 두 말이 꼭 들어가야 해."]],
  model:["그래프에서 압력이 1기압일 때 부피는 120 mL, 2기압일 때 60 mL, 4기압일 때 30 mL로, 압력이 2배가 되면 부피는 1/2배가 된다. 따라서 기체의 압력과 부피는 반비례한다(압력 × 부피 = 120으로 일정). 6기압일 때 부피는 120 ÷ 6 = 20 mL이다.",
         "충돌 횟수가 많아진다. 압력이 커지면 기체의 부피가 작아져(120 mL → 60 mL) 입자가 움직일 공간이 좁아지므로, 같은 시간 동안 벽의 같은 면적에 충돌하는 횟수가 많아지기 때문이다."],
  rubric:[["(1) 그래프의 값을 근거로 압력이 커지면 부피가 작아짐을 씀",1],["(1) 압력과 부피가 반비례(압력 × 부피 일정)함을 씀",1],["(1) 6기압일 때 부피 20 mL를 식과 단위와 함께 구함",1],["(2) 충돌 횟수가 많아짐을 씀",1],["(2) 부피가 작아져 입자가 움직일 공간이 좁아지기 때문임을 씀",1]],
  ai:""},
 {id:"n2",topic:"샤를 법칙 · 입자로 설명하기",pts:5,
  stem:"그림과 같이 삼각 플라스크 입구에 비누막을 만든 뒤 뜨거운 물이 든 수조에 넣었더니, 비누막이 위로 볼록하게 부풀어 올랐다. 이때 바깥 공기의 압력은 일정하고, 플라스크 속 공기는 새어 나가지 않는다.",
  fig:xgn2,
  subs:[{q:"뜨거운 물에 넣었을 때 플라스크 속 기체에 일어나는 변화를 각각 고르시오.",pts:2,type:"pick",picks:[["기체 입자의 운동",["활발해진다","둔해진다","변하지 않는다"],"활발해진다"],["기체 입자의 수",["늘어난다","줄어든다","변하지 않는다"],"변하지 않는다"],["기체 입자의 크기",["커진다","작아진다","변하지 않는다"],"변하지 않는다"]]},
        {q:"비누막이 위로 볼록하게 부풀어 오른 까닭을 기체 입자의 운동과 관련지어 서술하시오.",pts:3,type:"text",ph:"플라스크 속 기체의 온도가 높아지면 기체 입자의 운동이 … 그래서 …",
         cond:["‘온도’, ‘충돌’, ‘부피’라는 말을 모두 포함할 것"],
         spec:{min:40,groups:[{name:"‘온도’가 높아짐",words:["온도"]},{name:"입자 운동이 활발(빨라짐)",words:["활발","빨라","빠르게"]},{name:"‘충돌’ 횟수·세기 증가",words:["충돌"]},{name:"‘부피’가 커짐",words:["부피"]}]}}],
  keys:[["뜨거운 물","플라스크 속 기체의 온도가 높아져."],["바깥 공기의 압력은 일정","온도에 따른 부피 변화(샤를 법칙)로 생각해."],["새어 나가지 않는다","입자 수는 그대로야."],["각각 고르시오","(1)은 세 가지를 모두 골라야 해."],["기체 입자의 운동과 관련지어","(2)는 입자의 운동 → 충돌 → 부피 순서로 써."],["‘온도’, ‘충돌’, ‘부피’","조건: 세 말이 모두 들어가야 해."]],
  model:["기체 입자의 운동: 활발해진다, 기체 입자의 수: 변하지 않는다, 기체 입자의 크기: 변하지 않는다",
         "플라스크 속 기체의 온도가 높아지면 기체 입자의 운동이 활발해져 입자가 플라스크와 비누막 안쪽 면에 충돌하는 횟수와 세기가 늘어난다. 따라서 비누막을 밀어 올려 기체의 부피가 커지므로 비누막이 볼록하게 부풀어 오른다."],
  rubric:[["(1) 입자의 운동이 활발해진다를 고름",1],["(1) 입자의 수와 크기가 변하지 않는다를 모두 고름",1],["(2) 온도가 높아져 입자의 운동이 활발해짐을 씀",1],["(2) 입자의 충돌 횟수·세기가 늘어남을 씀",1],["(2) 기체의 부피가 커져 비누막이 부풀어 오름을 씀",1]],
  ai:""}];

/* ── 저장 · 점수 (통통 입자 여행에 맞춤) ──
   · 학생: 여권 기록(S.xm) + 이 기기(localStorage 'gastrip_xprac_반-번호') + 시트(종류 'exam': 스냅숏·최근 풀이 기록)
   · 대표님(교사)·참관: 시범용 — 모든 모드가 열리고, 아무것도 저장되지 않음
   · 연습 점수만큼 마일도 쌓임 (마일 키 'xprac') */
let XS={exam:{},essay:{},xfull:{},pts:0,log:[]};
let XMARK={},XCUT={},XFOUND={},XMISS={},XMODE=null,XCUR=0,XPAPER=null,XRE={};   /* 화면 상태 — 저장 안 함 */
let XNCUR=0,XND={},XNRE={},XNCK={};
const XN_PTS=3;
const XLINKS=/(때문|따라서|그러므로|왜냐하면|그래서|이므로|으므로)/;
/* 🎉 연습 완료 팡파레 — 선택형을 모두 풀었을 때 한 번 울린다 (색종이 + 짧은 소리 + 축하 글) */
function xFanfare(title,sub){try{
 if(document.getElementById('xFanBox'))return;
 var box=document.createElement('div');box.id='xFanBox';box.setAttribute('role','alertdialog');box.setAttribute('aria-label',title);
 box.style.cssText='position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(10,18,40,.55);padding:20px';
 box.innerHTML='<canvas style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></canvas><div style="position:relative;background:#fff;color:#16223a;border-radius:22px;padding:26px 24px;max-width:420px;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.35);font-family:inherit"><div style="font-size:54px;line-height:1.1">🎉🎺🎉</div><div style="font-size:23px;font-weight:800;margin:10px 0 6px;word-break:keep-all"></div><div style="font-size:16px;color:#46546e;word-break:keep-all"></div><button type="button" style="margin-top:18px;border:0;background:#16223a;color:#fff;font:inherit;font-size:16px;font-weight:700;border-radius:12px;padding:11px 26px;cursor:pointer">고마워요!</button></div>';
 var d=box.children[1];d.children[1].textContent=title;d.children[2].textContent=sub||'끝까지 해낸 너, 정말 멋져!';
 document.body.appendChild(box);
 var done=false,raf=0;function close(){if(done)return;done=true;cancelAnimationFrame(raf);if(box.parentNode)box.parentNode.removeChild(box);}
 d.children[3].onclick=close;box.onclick=function(e){if(e.target===box)close();};try{d.children[3].focus();}catch(e){}
 /* 소리: 짧은 상승 화음. 소리를 낼 수 없는 기기에서는 조용히 넘어간다 */
 try{var AC=window.AudioContext||window.webkitAudioContext;if(AC){var ac=new AC(),t0=ac.currentTime+0.05;
  [[523.25,0,.16],[659.25,.16,.16],[783.99,.32,.16],[1046.5,.48,.5],[783.99,.48,.5],[659.25,.48,.5]].forEach(function(n){var o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.value=n[0];
   g.gain.setValueAtTime(0.0001,t0+n[1]);g.gain.exponentialRampToValueAtTime(0.16,t0+n[1]+0.02);g.gain.exponentialRampToValueAtTime(0.0001,t0+n[1]+n[2]);o.connect(g);g.connect(ac.destination);o.start(t0+n[1]);o.stop(t0+n[1]+n[2]+0.05);});
  setTimeout(function(){try{ac.close();}catch(e){}},1800);}}catch(e){}
 /* 색종이 */
 var still=false;try{still=window.matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){}
 if(!still){var cv=box.children[0],cx=cv.getContext('2d'),W=cv.width=window.innerWidth,H=cv.height=window.innerHeight,C=['#ff6b6b','#ffd66b','#5fd38d','#5aa9ff','#b98cff','#ff9f43'],P=[];
  for(var i=0;i<140;i++)P.push({x:Math.random()*W,y:-20-Math.random()*H*0.6,w:6+Math.random()*7,h:8+Math.random()*8,vx:-1.5+Math.random()*3,vy:2+Math.random()*3.5,r:Math.random()*6.3,vr:-0.2+Math.random()*0.4,c:C[i%C.length]});
  var t=0;(function step(){if(done)return;cx.clearRect(0,0,W,H);P.forEach(function(p){p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;cx.save();cx.translate(p.x,p.y);cx.rotate(p.r);cx.fillStyle=p.c;cx.fillRect(-p.w/2,-p.h/2,p.w,p.h);cx.restore();});
   if(++t<260)raf=requestAnimationFrame(step);else cx.clearRect(0,0,W,H);})();}
 setTimeout(close,12000);
}catch(e){}}
/* ── 연습 완료: 팡파레 + 완료 암호(세 단원을 모두 마치면 정기시험 연습실이 열린다) ── */
const XU={k:'gas',nm:'기체의 성질 정기시험 연습'};
function xUnitCode(u,c,n){const s={force:1373,gas:2741,moon:4217}[u]||0;return String(((Number(c)*131+Number(n)*977+s)*7919)%9000+1000);}
function xDoneMark(){try{
 if(xDemo()||!me||!/^\d+$/.test(String(me.cls))||!/^\d+$/.test(String(me.num)))return null;
 const ex=XS.exam||{}; if(!XQ.every(q=>ex[q.id]&&ex[q.id].ok))return null;
 const c=Number(me.cls),n=Number(me.num),id=XU.k+'|'+c+'|'+n,code=XU.k==='final'?'':xUnitCode(XU.k,c,n);let first=false;
 try{const o=JSON.parse(localStorage.getItem('g1_done')||'{}')||{};if(!o[id]){o[id]=1;first=true;localStorage.setItem('g1_done',JSON.stringify(o));}}catch(e){}
 if(first)setTimeout(()=>xFanfare(XU.nm+' 완료!',code?'완료 암호 '+code+' — 정기시험 연습실을 여는 열쇠예요. 끝까지 해낸 너, 정말 멋져!':'세 단원을 모두 끝냈어. 끝까지 해낸 너, 정말 멋져!'),600);
 return {code};}catch(e){return null;}}
function xDoneBar(){const d=xDoneMark();if(!d)return '';
 return `<div style="background:#eaf8ef;border:2px solid #2f9e63;color:#135c36;border-radius:12px;padding:10px 14px;margin:0 0 10px;font-size:15px;line-height:1.5">🎉 <b>${XU.nm} 완료!</b> ${d.code?`완료 암호 <b style="font-size:19px;letter-spacing:.12em;background:#fff;border-radius:6px;padding:1px 8px">${d.code}</b><br><span style="font-size:13.5px">다른 기기에서 <b>정기시험 연습실</b>을 열 때 이 암호를 넣어요. 이 기기에서는 자동으로 열려요.</span>`:'끝까지 해낸 너, 정말 멋져!'}</div>`;}
/* ── 복습 회차: 1차 = 처음 풀이(exam). 선택형을 다 풀면 '처음부터 다시 풀기'로 2차, 3차… 를 rd[]에 따로 기록한다.
   회차 점수 = 그 회차에서 처음 시도에 맞힌 문항의 배점 합 (선생님 현황판에 1차·2차… 점수로 보인다) */
function xRdCur(){const r=XS.rd||[],L=r[r.length-1];return L&&!L.end?L:null;}
function xRdScore(ex){let s=0,d=0;XQ.forEach(q=>{const v=ex&&ex[q.id];if(v&&v.ok){d++;if(v.t===1&&!v.gv)s+=q.pts;}});return {s:s,d:d};}
function xRdTot(){return XQ.reduce((a,q)=>a+q.pts,0);}
function xRdSync(){const R=xRdCur();if(!R)return;if(XQ.every(q=>R.exam[q.id]&&R.exam[q.id].ok)){R.end=R.end||Date.now();return;}XQ.forEach(q=>{const v=R.exam[q.id];if(!(v&&v.ok))XRE[q.id]=1;});}
function xReBar(){const ex=XS.exam||{},one=xRdScore(ex);if(!one.d)return '';xRdSync();
 const all=XQ.every(q=>ex[q.id]&&ex[q.id].ok),R=xRdCur(),rd=XS.rd||[],tot=xRdTot();
 const parts=[`1차 <b>${one.s}점</b>`+(all?'':` <small>(${one.d}/${XQ.length}문항)</small>`)].concat(rd.map((r,k)=>{const c=xRdScore(r.exam);return `${k+2}차 <b>${c.s}점</b>`+(r.end?'':` <small>(푸는 중 ${c.d}/${XQ.length})</small>`);}));
 let h=`<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;background:#f3f6fb;border:1px solid #d7deea;color:#16223a;border-radius:12px;padding:9px 12px;margin:0 0 10px;font-size:14.5px;line-height:1.5"><span>📒 ${parts.join(' · ')} <small style="color:#5a6873">/ ${tot}점</small></span>`;
 if(R)h+=`<span style="color:#1f5fb8;font-weight:700">🔁 ${rd.length+1}차 복습 중 — 처음 시도에 맞힌 문항만 점수가 돼요</span>`;
 else if(all)h+=`<button type="button" data-xall="1" style="margin-left:auto;border:0;background:#16223a;color:#fff;font:inherit;font-weight:700;border-radius:10px;padding:8px 14px;cursor:pointer">🔁 처음부터 다시 풀기 (${rd.length+2}차 복습)</button>`;
 else h+=`<span style="color:#5a6873;font-size:13px">선택형을 모두 풀면 처음부터 다시 풀 수 있어요</span>`;
 return h+`</div>`;}
function xRdStart(){const ex=XS.exam||{};if(xRdCur()||!XQ.every(q=>ex[q.id]&&ex[q.id].ok))return;
 XS.rd=XS.rd||[];XS.rd.push({exam:{},st:Date.now()});
 XQ.forEach(q=>{XRE[q.id]=1;XMARK[q.id]={};XCUT[q.id]={};XFOUND[q.id]=new Set();XMISS[q.id]=0;});
 XMODE="step";XCUR=0;xSave();renderExamPrac();if(typeof xTopScroll==="function")xTopScroll();else window.scrollTo(0,0);}
function xRdPick(id,ok){const R=xRdCur();if(!R||!XRE[id])return;const v=R.exam[id]||{t:0};if(v.ok)return;v.t=(v.t||0)+1;if(ok)v.ok=1;R.exam[id]=v;
 if(XQ.every(q=>R.exam[q.id]&&R.exam[q.id].ok)){R.end=Date.now();const n=XS.rd.length+1,sc=xRdScore(R.exam).s;setTimeout(()=>xFanfare(n+'차 복습 완료!','이번 점수 '+sc+'점 / '+xRdTot()+'점. 다시 풀수록 진짜 내 것이 돼!'),700);}
 xSave();}
document.addEventListener("click",function(e){const b=e.target&&e.target.closest&&e.target.closest("[data-xall]");if(b)xRdStart();});
/* ── 여러 기기의 연습 기록 합치기: 문항마다 더 나은 기록을 남긴다 (맞힘 > 처음에 맞힘 > 적은 시도) ── */
function xMergeRec(a,b){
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
function xDemo(){return !!(TEACHER||GUEST||!me||!me.cls);}
function xKey(){return 'gastrip_xprac_'+(me&&me.cls?me.cls+'-'+me.num:'guest');}
function xFresh(){return {exam:{},essay:{},xfull:{},pts:0,log:[]};}
function xLoadState(){
 if(xDemo()){XS=xFresh();return;}
 var g=G.getX&&G.getX(),l=null;try{l=JSON.parse(localStorage.getItem(xKey())||'null');}catch(e){}
 /* 서버 기록(다른 기기에서 푼 것)과 이 기기 기록을 문항별로 합친다 */
 XS=Object.assign(xFresh(),xMergeRec(l,g)||{});if(!Array.isArray(XS.log))XS.log=[];
 /* 합친 결과가 어느 한쪽과 다르면 이 기기와 서버에 다시 저장해 두 곳을 맞춘다 */
 var ek=function(o){return JSON.stringify((o&&o.exam)||{})+JSON.stringify((o&&o.rd)||[]);};
 if(g&&l&&(ek(XS)!==ek(g)||ek(XS)!==ek(l)))setTimeout(function(){if(!xDemo())xSave();},0);}
let XSNAP=null;
function xSave(){
 if(xDemo())return;
 try{localStorage.setItem(xKey(),JSON.stringify(XS));}catch(e){}
 if(G.setX)G.setX(XS);
 clearTimeout(XSNAP);XSNAP=setTimeout(xSnap,1500);}
function xSnap(){if(xDemo())return;
 G.sync('exam',{exam:XS.exam,essay:XS.essay,xfull:XS.xfull,pts:XS.pts||0,rd:XS.rd||[],log:(XS.log||[]).slice(-30)});}
function xLog(item,text,result){if(xDemo())return;
 XS.log=XS.log||[];XS.log.push({t:Date.now(),item:item,text:String(text||'').slice(0,600),result:result});if(XS.log.length>60)XS.log=XS.log.slice(-60);}
function xAdd(p){XS.pts=(XS.pts||0)+p;xSave();xHead();if(!xDemo()&&G.mile)G.mile('xprac',XS.pts);}
function xToast(t){const o=document.querySelector('#exm .xtoast');if(o)o.remove();const d=document.createElement('div');d.className='xtoast';d.textContent=t;$('exm').appendChild(d);setTimeout(()=>d.remove(),2600);}
function xBody(){return $('exmBd');}
function xTopScroll(){xBody().scrollTop=0;}
function xHead(){$('exmPg').textContent=xDemo()?(GUEST?'참관 둘러보기 · 저장 안 됨':'대표님 시범 · 저장 안 됨'):'연습 점수 '+(XS.pts||0)+'점';}
window.addEventListener('xprac:sync',function(){if(!$('exm')||!$('exm').classList.contains('on')||xDemo())return;const before=JSON.stringify(XS);xLoadState();if(JSON.stringify(XS)!==before){xSave();renderExamPrac();}});
function exmOpen(){xEnsure();xWho();xLoadState();XMODE=null;XPAPER=null;XMARK={};XCUT={};XRE={};XNRE={};XND={};XNCK={};
 $('exm').classList.add('on');document.body.style.overflow='hidden';xHead();renderExamPrac();xTopScroll();}
function exmClose(){$('exm').classList.remove('on');document.body.style.overflow='';clearInterval(XCLK);}
function xCheckWrite(text,spec){
 const t=(text||"").trim(),msgs=[];let got=0,need=0;
 need++;if(t.length>=spec.min){got++;msgs.push({y:1,m:`길이 충분 (${t.length}자)`});}else msgs.push({y:0,m:`조금 더 자세히! 최소 ${spec.min}자 (지금 ${t.length}자)`});
 (spec.groups||[]).forEach(g=>{need++;const hit=g.words.some(w=>t.replace(/\s+/g,' ').includes(w));
  if(hit){got++;msgs.push({y:1,m:`들어 있음: ${g.name}`});}else msgs.push({y:0,m:`이 내용이 보이지 않아요 → ${g.name}`});});
 if(spec.link!==false){need++;if(XLINKS.test(t)){got++;msgs.push({y:1,m:"까닭·결론 연결어 사용 (때문에, 따라서, 이므로 등)"});}else msgs.push({y:0,m:"‘~이므로’, ‘~ 때문에’, ‘따라서’로 근거와 결론을 이어 보세요"});}
 return {pass:got>=need,got,need,msgs};}
function xCoach(){}

/* ── 공통 ── */
function xGrpRange(q){if(!q.grp)return "";const ids=XQ.map((z,i)=>z.grp===q.grp?i+1:0).filter(Boolean);return `[${ids[0]}~${ids[ids.length-1]}]`;}
function xDone(){return XQ.filter(q=>XS.exam[q.id]&&XS.exam[q.id].ok).length;}
function xAllDone(){return xDone()>=XQ.length;}
function xOptLabel(q,i){return q.kind==="bogi"?XSET[q.set][i].join(", "):q.kind==="one"?q.opts[i][0]:q.kind==="pos"?"그림":q.rows[i].join(" / ");}
function xItemById(id){return XQ.find(z=>z.id===id)||XN.find(z=>z.id===id);}
function xKeysDone(q){if(q.subs)return xnKeysDone(q);const sv=XS.exam[q.id];return (!XRE[q.id]&&sv&&(sv.k||sv.ok))||(XFOUND[q.id]&&XFOUND[q.id].size>=q.keys.length);}

/* 문장을 눌러 볼 수 있는 어절로 나누고, 조건 어구는 한 덩어리로 */
function xTapHTML(txt,q,live){
 const keys=q.keys.map((k,i)=>({s:k[0],i})),fd=XFOUND[q.id]||new Set(),done=xKeysDone(q);let out="",pos=0;const used=new Set();
 while(pos<txt.length){let best=null;keys.forEach(k=>{if(used.has(k.i))return;const j=txt.indexOf(k.s,pos);if(j>=0&&(!best||j<best.j))best={j,k};});
  let end=best?best.j:txt.length;
  if(best){let a=best.j,b=best.j+best.k.s.length;while(a>pos&&!/\s/.test(txt[a-1]))a--;while(b<txt.length&&!/\s/.test(txt[b]))b++;end=a;best.a=a;best.b=b;}
  out+=txt.slice(pos,end).split(/(\s+)/).map(w=>!w?"":/^\s+$/.test(w)?w:(live?`<span class="xw" data-q="${q.id}">${esc(w)}</span>`:esc(w))).join("");
  if(!best)break; used.add(best.k.i);const on=done||fd.has(best.k.i),seg=esc(txt.slice(best.a,best.b));
  out+=live?`<span class="xw xk ${on?'on':''}" data-q="${q.id}" data-k="${best.k.i}">${seg}</span>`:(on?`<mark class="xhl">${seg}</mark>`:seg);
  pos=best.b;}
 return out;}
function xTextBlock(q,n,mode){
 const live=mode==="step"&&!xKeysDone(q);const T=s=>mode==="step"?xTapHTML(s,q,live):esc(s);
 let h="";
 if(q.grp&&mode==="step")h+=`<p class="xgrp"><b>${xGrpRange(q)}</b> ${T(XG[q.grp].stem)}</p><div class="xfig xwide">${XG[q.grp].fig()}</div>`;
 h+=`<p class="xstem"><b class="qn">${n}.</b>${q.stem?T(q.stem):T(q.q)+` <span class="xp">[${q.pts}점]</span>`}</p>`;
 if(q.fig)h+=`<div class="xfig xwide">${q.fig()}</div>`;
 if(q.stem)h+=`<p class="xq2">${T(q.q)} <span class="xp">[${q.pts}점]</span></p>`;
 return h;}

/* 문항 몸통 — mode: step(한 문제씩) · paper(실전 풀이) · review(실전 채점 결과) */
function xItemHTML(q,n,mode){
 const sv=XS.exam[q.id]||{},re=mode==="step"&&XRE[q.id],done=mode==="step"&&sv.ok&&!re,rev=mode==="review",m=XMARK[q.id]||{},cut=XCUT[q.id]||{};
 const pick=mode==="paper"||rev?(XPAPER&&XPAPER.a[q.id]):undefined,showWhy=done||rev;
 let h=`<div class="xq ${done?'done':''}" id="xq_${q.id}"><div class="xtop"><span class="xtopic">${q.topic}</span>`;
 if(mode==="step")h+=re?`<span class="xtry">🔁 다시 풀기 중 (점수 없음)</span>`:done?`<span class="xstamp">정답! +${sv.p}</span>`:(sv.t?`<span class="xtry">${sv.t}번 시도</span>`:"");
 if(rev)h+=pick===q.ans?`<span class="xres o">○ ${q.pts}점</span>`:`<span class="xres x">✕ 0점</span>`;
 h+=`</div>`+xTextBlock(q,n,mode);
 if(mode==="step"&&!xKeysDone(q)){const k=XFOUND[q.id]?XFOUND[q.id].size:0;
  h+=`<div class="xstage s1"><b>🔎 1단계 — 조건 찾기</b> <span class="small">답을 정하는 데 꼭 필요한 말을 위 문제에서 찾아 눌러 봐 (<b>${k}/${q.keys.length}</b>)</span>
   ${(XMISS[q.id]||0)>=3?`<button class="xshow" data-q="${q.id}">남은 조건 보여 줘</button>`:""}<div id="xm_${q.id}" class="small"></div>${xKeyNotes(q)}</div><div id="xf_${q.id}"></div></div>`;return h;}
 if(mode==="step")h+=`<details class="xknotes"><summary>🔎 찾은 조건 ${q.keys.length}개 다시 보기</summary>${xKeyNotes(q,true)}</details>`;
 const judge=mode==="step"&&!done&&q.kind!=="bogi";
 const lockOpt=mode==="step"&&!done&&(q.kind==="bogi"?XL.some(l=>!m[l]):[0,1,2,3,4].some(i=>!m[i]));
 const OX=(i)=>`<span class="xox"><button data-q="${q.id}" data-l="${i}" data-m="o" class="o ${m[i]==='o'?'on':''}" aria-label="${XNUM[i]} 맞음">○</button><button data-q="${q.id}" data-l="${i}" data-m="x" class="x ${m[i]==='x'?'on':''}" aria-label="${XNUM[i]} 틀림">✕</button></span>`;
 const STEP3=lockOpt?'<div class="xstage"><b>🎯 3단계 — 답 고르기</b> <span class="small">①~⑤를 모두 ○/✕로 판단하면 열려요</span></div>':(judge?'<div class="xstage"><b>🎯 3단계 — ○로 판단한 것을 답으로 고르기</b></div>':'');
 if(q.kind==="bogi"){
  if(mode==="step"&&!done)h+=`<div class="xstage"><b>✏️ 2단계 — ㄱ, ㄴ, ㄷ을 하나씩 읽고 ○/✕ 판단</b></div>`;
  h+=`<div class="xbogi"><span class="lb">보 기</span>${q.bogi.map((b,i)=>{const l=XL[i];
   return `<div class="xbl"><span class="t"><b>${l}.</b> ${esc(b[0])}</span>${showWhy?`<span class="xjudge ${b[1]?'o':'x'}">${b[1]?'○':'✕'}</span>`:`<span class="xox"><button data-q="${q.id}" data-l="${l}" data-m="o" class="o ${m[l]==='o'?'on':''}" aria-label="${l} 옳음">○</button><button data-q="${q.id}" data-l="${l}" data-m="x" class="x ${m[l]==='x'?'on':''}" aria-label="${l} 틀림">✕</button></span>`}</div>
    ${showWhy?`<div class="xwhy">${esc(b[2])}</div>`:""}`;}).join("")}</div>`;
  if(mode==="step"&&!done)h+=`<div class="xstage"><b>🎯 3단계 — 답 고르기</b> ${lockOpt?'<span class="small">ㄱ, ㄴ, ㄷ을 모두 ○/✕로 판단하면 열려요</span>':''}</div>`;
  h+=`<div class="xopts">${XSET[q.set].map((s,i)=>xOptBtn(q,i,`${XNUM[i]} ${s.join(", ")}`,mode,done,pick,lockOpt)).join("")}</div>`;
 } else if(q.kind==="one"){
  if(judge)h+=`<div class="xstage"><b>✏️ 2단계 — ①~⑤를 끝까지 하나씩 읽고, 옳으면 ○ 틀리면 ✕</b> <span class="small">답을 찾은 것 같아도 나머지 선택지까지 모두 판단해요</span></div>`+STEP3;
  h+=`<div class="xopts col">${q.opts.map((o,i)=>`<div class="xorow">${xOptBtn(q,i,`${XNUM[i]} ${esc(o[0])}`,mode,done,pick,lockOpt,cut[i])}${showWhy?"":judge?OX(i):`<button class="xstrike ${cut[i]?'on':''}" data-q="${q.id}" data-s="${i}" aria-label="${XNUM[i]} 지우기">✕</button>`}</div>${showWhy?`<div class="xwhy">${o[1]?'○':'✕'} ${esc(o[2])}</div>`:""}`).join("")}</div>`;
 } else if(q.kind==="pos"){
  if(judge){h+=`<div class="xstage"><b>✏️ 2단계 — 그림 ①~⑤를 하나씩 따져 보고, 맞으면 ○ 아니면 ✕</b></div>`+STEP3;
   h+=`<div class="xopts col">${[0,1,2,3,4].map(i=>`<div class="xorow">${xOptBtn(q,i,`${XNUM[i]} 그림`,mode,done,pick,lockOpt)}${OX(i)}</div>`).join("")}</div>`;}
  else h+=`<div class="xopts">${[0,1,2,3,4].map(i=>xOptBtn(q,i,XNUM[i],mode,done,pick,false,cut[i])).join("")}</div>`;
  if(showWhy)h+=`<div class="xwhy">${esc(q.why)}</div>`;
 } else {
  if(judge)h+=`<div class="xstage"><b>✏️ 2단계 — ①~⑤ 줄을 하나씩 확인하고, 모두 맞으면 ○ 하나라도 틀리면 ✕</b></div>`+STEP3;
  h+=`<div class="xwide"><table class="xtbl pick"><tr><th></th>${q.head.map(x=>`<th>${x}</th>`).join("")}${showWhy?"":'<th class="xs"></th>'}</tr>${q.rows.map((r,i)=>`<tr class="${(showWhy&&i===q.ans)?'ok':''} ${!showWhy&&cut[i]?'cut':''}"><td>${xOptBtn(q,i,XNUM[i],mode,done,pick,lockOpt,false,"xnum")}</td>${r.map(c=>`<td>${esc(c)}</td>`).join("")}${showWhy?"":judge?`<td class="xs">${OX(i)}</td>`:`<td class="xs"><button class="xstrike ${cut[i]?'on':''}" data-q="${q.id}" data-s="${i}" aria-label="${XNUM[i]} 지우기">✕</button></td>`}</tr>`).join("")}</table></div>`;
  if(showWhy)h+=`<div class="xwhy">${esc(q.why)}</div>`;
 }
 if(rev&&pick!==q.ans)h+=`<div class="xfb no">내 답: ${pick==null?'(고르지 않음)':XNUM[pick]+' '+esc(xOptLabel(q,pick))} → 정답: ${XNUM[q.ans]} ${esc(xOptLabel(q,q.ans))}</div>`;
 h+=`<div id="xf_${q.id}"></div></div>`;return h;}
function xOptBtn(q,i,label,mode,done,pick,lock,isCut,cls){
 const rev=mode==="review",ok=(done||rev)&&i===q.ans,bad=rev&&pick===i&&i!==q.ans,sel=mode==="paper"&&pick===i;
 return `<button class="xopt ${cls||''} ${ok?'ok':''} ${bad?'bad':''} ${sel?'sel':''} ${isCut&&!done&&!rev?'cut':''}" data-q="${q.id}" data-i="${i}" ${done||rev||lock?'disabled':''}>${label}</button>`;}
function xKeyNotes(q,all){const fd=XFOUND[q.id]||new Set(),done=all||xKeysDone(q);
 const list=q.keys.map((k,i)=>done||fd.has(i)?`<li><mark class="xhl">${esc(k[0])}</mark> — ${esc(k[1])}</li>`:"").join("");
 return list?`<ul class="xkl">${list}</ul>`:"";}

/* ── 화면 ── */
function renderExamPrac(){
 const open=xAllDone()||xDemo();
 if(!XMODE)XMODE=xAllDone()?"paper":"step";
 if(XMODE==="paper"&&!open)XMODE="step";
 const d=xDone(),fb=XS.xfull.best,nd=xnDone();
 let h=`<p class="xintro">Ⅵ. 기체의 성질 · 선택형 ${XQ.length}문항(주제 7개 × 2문항) + 논술형 ${XN.length}문항. 먼저 <b>한 문제씩</b> 조건을 찾아 가며 풀고, 선택형을 모두 맞히면 <b>실전 모드</b>가 열려요. <b>논술형</b>은 언제든 연습할 수 있어요. 실제 시험과 <b>형식은 같고 자료·수치는 다른</b> 연습 문항이에요.</p>`;
 if(xDemo())h+=`<div class="xdemo">${GUEST?'참관 둘러보기':'대표님 시범'} — 모든 모드가 열려 있고, 푼 기록은 저장되지 않아요.</div>`;
 h+=`<div class="xmodes"><button class="${XMODE==='step'?'on':''}" data-xm="step">① 한 문제씩 연습 <span class="pill ${d>=XQ.length?'g':d?'w':''}">${d}/${XQ.length}</span></button>
  <button class="${XMODE==='paper'?'on':''}" data-xm="paper" ${open?'':'disabled'}>② 실전 모드 ${open?(fb!=null?`<span class="pill g">최고 ${fb}/${XTOTAL}점</span>`:'<span class="pill">열림</span>'):`<span style="font-size:12px">🔒 ${XQ.length}문항을 모두 맞히면 열려요</span>`}</button>
  <button class="${XMODE==='essay'?'on':''}" data-xm="essay">③ 논술형 연습 <span class="pill ${nd>=XN.length?'g':nd?'w':''}">${nd}/${XN.length}</span></button></div>`;
 h+=XMODE==="step"?xStepHTML():XMODE==="essay"?xnHTML():xPaperHTML();
 xBody().innerHTML=h; xHead(); xBind(); if(XMODE==="essay")xnBind();
 xBody().querySelectorAll("[data-xm]").forEach(b=>b.onclick=()=>{XMODE=b.dataset.xm;renderExamPrac();xTopScroll();});}

function xStepHTML(){
 if(XCUR<0||XCUR>=XQ.length)XCUR=0;
 const q=XQ[XCUR],sv=XS.exam[q.id]||{};
 let h=xDoneBar()+xReBar()+`<div class="xdots">${XQ.map((z,i)=>{const v=XS.exam[z.id];return `<button class="${i===XCUR?'cur':''} ${(xRdCur()?((xRdCur().exam[z.id]||{}).ok):(v&&v.ok))?'ok':''}" data-xj="${i}" title="${z.topic}">${i+1}</button>`;}).join("")}</div>`;
 if(XCUR===0&&!sv.ok&&!sv.t&&!xKeysDone(q))h+=`<div class="xcard"><h3>✏️ 처음 보는 정기시험, 이렇게 풀어요</h3><ol class="xsteps">
  <li><b>조건부터 찾기</b> — ‘온도가 일정할 때’, ‘압력이 일정할 때’, ‘새어 나가지 않는다’, ‘있는 대로’처럼 답을 정하는 말을 먼저 찾아요</li>
  <li><b>그림의 기호</b>(A~C, (가)~(다), ①~⑤)가 문제에서 모두 쓰인다는 걸 기억하기. 표와 그래프의 숫자에는 <b>단위</b>(기압, mL, ℃)가 붙어요</li>
  <li>&lt;보기&gt;의 ㄱ, ㄴ, ㄷ이나 선택지 ①~⑤를 <b>하나씩 끝까지 읽고 ○/✕</b>로 판단한 다음, 답을 골라요</li></ol></div>`;
 h+=`<div class="xpaper one"><div class="xhead"><b>${XCUR+1} / ${XQ.length}</b><span>${q.topic}</span></div>${xItemHTML(q,XCUR+1,"step")}
  <div class="xnav"><button class="xbtn g" data-xj="${XCUR-1}" ${XCUR===0?'disabled':''}>← 이전 문제</button>${sv.ok&&!XRE[q.id]?`<button class="xbtn g" data-xre="${q.id}">🔁 이 문제 다시 풀기</button>`:""}${sv.ok&&!XRE[q.id]?`<button class="xbtn p" data-xj="${XCUR+1<XQ.length?XCUR+1:-1}">${XCUR+1<XQ.length?'다음 문제 →':(xAllDone()?'📝 실전 모드로 →':'안 푼 문제로 →')}</button>`:`<button class="xbtn g" data-xj="${XCUR+1}" ${XCUR+1>=XQ.length?'disabled':''}>건너뛰기 →</button>`}</div></div>`;
 return h;}

function xPaperHTML(){
 if(!XPAPER)XPAPER={a:{},t0:Date.now(),sub:false};
 const rev=XPAPER.sub,n=Object.keys(XPAPER.a).length;let h="";
 if(rev){const r=XPAPER.res;h+=`<div class="xcard"><h3>📊 채점 결과 — <b>${r.s} / ${XTOTAL}점</b> <span style="font-size:13px;color:#9fb3c8">(${r.c}/${XQ.length}문항 · ${r.min}분)</span></h3>
   <div class="xprog">${XTOPICS.map(t=>{const qs=XQ.filter(q=>q.topic===t),k=qs.filter(q=>XPAPER.a[q.id]===q.ans).length;return `<div><span>${t}</span><span class="pill ${k>=qs.length?'g':k?'w':''}">${k}/${qs.length}</span></div>`;}).join("")}</div>
   <p style="margin-top:8px">${r.pts?`첫 실전 제출 보너스 +${r.pts}점이 들어갔어요. `:''}틀린 문항은 아래에서 내 답과 정답, 보기마다의 까닭을 확인해 봐.</p>
   <button class="xbtn p" id="xAgain" style="margin-top:8px">🔁 다시 풀기</button></div>`;}
 else h+=`<div class="xcard"><h3>📝 실전 모드 — 시험 시간처럼 쭉 풀어 보기</h3><p>조건 찾기·해설 없이 시험지처럼 풀어요. 선택지 옆 ✕는 시험지에 연필로 지우는 것처럼 쓸 수 있어요. 다 풀면 맨 아래 <b>제출하기</b>. 처음 제출할 때 맞힌 문항 수만큼 연습 점수를 받아요.</p>
   <div class="xbar"><span>고른 답 <b id="xCnt">${n}</b> / ${XQ.length}</span><span>⏱ <b id="xClock">0:00</b></span></div></div>`;
 h+=`<div class="xpaper"><div class="xhead"><b>2026학년도 2학기 과학 · ${rev?'실전 연습 채점':'실전 연습'}</b><span>Ⅵ. 기체의 성질 · ${XQ.length}문항 · ${XTOTAL}점</span></div><div class="xcols">`;
 const seen=new Set();
 XQ.forEach((q,i)=>{if(q.grp&&!seen.has(q.grp)){seen.add(q.grp);h+=`<div class="xgrpbox"><p class="xgrp"><b>${xGrpRange(q)}</b> ${esc(XG[q.grp].stem)} 물음에 답하시오.</p><div class="xfig xwide">${XG[q.grp].fig()}</div></div>`;}
  h+=xItemHTML(q,i+1,rev?"review":"paper");});
 h+=`</div>${rev?"":`<button class="xbtn p" id="xSubmit" style="width:100%;margin-top:14px">제출하기</button><div id="xSubMsg"></div>`}</div>`;
 return h;}

function xBind(){const B=xBody();
 B.querySelectorAll("[data-xj]").forEach(b=>b.onclick=()=>{let j=+b.dataset.xj;
  if(j===-1){if(xAllDone()){XMODE="paper";}else{j=XQ.findIndex(q=>!(XS.exam[q.id]&&XS.exam[q.id].ok));XCUR=j<0?0:j;}}else XCUR=j;
  renderExamPrac();xTopScroll();});
 B.querySelectorAll(".xw").forEach(w=>w.onclick=()=>xTap(w));
 B.querySelectorAll("[data-xre]").forEach(b=>b.onclick=()=>{const id=b.dataset.xre;XRE[id]=1;XMARK[id]={};XCUT[id]={};XFOUND[id]=new Set();XMISS[id]=0;renderExamPrac();xTopScroll();});
 B.querySelectorAll(".xshow").forEach(b=>b.onclick=()=>{const q=xItemById(b.dataset.q);XFOUND[q.id]=new Set(q.keys.map((k,i)=>i));xKeysFinished(q,true);});
 B.querySelectorAll(".xox button").forEach(b=>b.onclick=()=>{const id=b.dataset.q,l=b.dataset.l,m=(XMARK[id]=XMARK[id]||{});m[l]=m[l]===b.dataset.m?undefined:b.dataset.m;xRedraw(id);});
 B.querySelectorAll(".xstrike").forEach(b=>b.onclick=()=>{const id=b.dataset.q,c=(XCUT[id]=XCUT[id]||{});c[b.dataset.s]=!c[b.dataset.s];xRedraw(id);});
 B.querySelectorAll(".xopt[data-i]").forEach(b=>b.onclick=()=>{if(XMODE==="paper")xPaperPick(b.dataset.q,+b.dataset.i);else xPick(b.dataset.q,+b.dataset.i);});
 const sb=document.getElementById("xSubmit");if(sb)sb.onclick=xSubmit;
 const ag=document.getElementById("xAgain");if(ag)ag.onclick=()=>{XPAPER=null;XMARK={};XCUT={};renderExamPrac();xTopScroll();};
 xClock();}
let XCLK=null;function xClock(){clearInterval(XCLK);const el=document.getElementById("xClock");if(!el||!XPAPER)return;
 const f=()=>{const e=document.getElementById("xClock");if(!e){clearInterval(XCLK);return;}const s=Math.floor((Date.now()-XPAPER.t0)/1000);e.textContent=Math.floor(s/60)+":"+String(s%60).padStart(2,"0");};f();XCLK=setInterval(f,1000);}
function xRedraw(id){const q=XQ.find(z=>z.id===id),el=document.getElementById("xq_"+id);if(!el)return;const fe=document.getElementById("xf_"+id),f=fe?fe.innerHTML:"";
 const mode=XMODE==="paper"?(XPAPER&&XPAPER.sub?"review":"paper"):"step";
 const w=document.createElement("div");w.innerHTML=xItemHTML(q,XQ.indexOf(q)+1,mode);el.replaceWith(w.firstElementChild);const fn=document.getElementById("xf_"+id);if(fn)fn.innerHTML=f;xBind();}
function xKeep(fn){const B=xBody(),y=B.scrollTop;fn();B.scrollTop=y;}

function xTap(w){const id=w.dataset.q,q=xItemById(id),fd=(XFOUND[id]=XFOUND[id]||new Set());
 if(w.dataset.k!=null){const k=+w.dataset.k;if(fd.has(k))return;fd.add(k);
  if(fd.size>=q.keys.length){xKeysFinished(q,false);return;}
  if(q.subs)xKeep(renderExamPrac);else xRedraw(id);const m=document.getElementById("xm_"+id);if(m)m.innerHTML=`<span style="color:#1f7a4d">✔ 찾았다! 남은 조건 ${q.keys.length-fd.size}개</span>`;return;}
 XMISS[id]=(XMISS[id]||0)+1;w.classList.add("miss");setTimeout(()=>w.classList.remove("miss"),700);
 const m=document.getElementById("xm_"+id);if(m)m.innerHTML=`🤔 ‘${esc(w.textContent)}’도 읽어야 할 말이지만, 이 문제에서 <b>답을 가르는 조건</b>은 따로 있어. <b>무엇이 일정한지</b>(온도·압력), <b>‘새어 나가지 않는다’</b>, <b>‘옳은 것만 있는 대로’</b>, 그림의 기호처럼 놓치면 틀리는 말을 찾아봐.`;
 if(XMISS[id]===3){if(q.subs)xKeep(renderExamPrac);else xRedraw(id);setTimeout(()=>{const mm=document.getElementById("xm_"+id);if(mm)mm.innerHTML="막히면 ‘남은 조건 보여 줘’를 눌러도 돼.";},0);}}
function xKeysFinished(q,shown){if(q.subs){if(!XNRE[q.id]){XS.essay[q.id]=XS.essay[q.id]||{};XS.essay[q.id].k=1;xSave();}xKeep(renderExamPrac);xToast(shown?"조건을 확인했어. 이제 써 보자!":"🔎 물음과 조건을 모두 찾았어!");return;}
 if(!XRE[q.id]){XS.exam[q.id]=XS.exam[q.id]||{t:0};XS.exam[q.id].k=shown?2:1;xSave();}
 xRedraw(q.id);const f=document.getElementById("xf_"+q.id);if(f)f.innerHTML="";
 const el=document.querySelector(`#xq_${q.id} .xknotes`);if(el){el.open=true;}
 xToast(shown?"조건을 확인했어. 이제 판단해 보자!":"🔎 조건을 모두 찾았어!");}

function xPick(id,i){
 const q=XQ.find(z=>z.id===id); const sv=XS.exam[id]||{t:0};
 if(sv.ok&&!XRE[id])return;
 if(XRE[id]){ /* 다시 풀기: 점수·첫 기록은 그대로 */ xRdPick(id,i===q.ans);
  if(i===q.ans){delete XRE[id];sv.re=(sv.re||0)+1;XS.exam[id]=sv;xSave();XMARK[id]={};XCUT[id]={};
   xLog(`연습 ${XQ.indexOf(q)+1}번 다시 풀기`,`${XNUM[i]} ${xOptLabel(q,i)}`,'다시 풀기 정답');
   renderExamPrac();document.getElementById("xf_"+id).innerHTML=`<div class="xfb ok"><b>🎯 다시 풀기 정답! ${XNUM[i]} ${esc(xOptLabel(q,i))}</b><div class="small">점수는 처음 맞혔을 때만 들어가요. 보기마다 까닭을 다시 확인해 봐.</div></div>`;return;}
  }
 if(!XRE[id])sv.t=(sv.t||0)+1;
 if(i===q.ans&&!XRE[id]){const p=sv.t===1?XPTS_FIRST:XPTS_RETRY; sv.ok=1;sv.p=p; XS.exam[id]=sv;xDoneMark();
   xLog(`연습 ${XQ.indexOf(q)+1}번 (${q.topic})`,`${XNUM[i]} ${xOptLabel(q,i)}`,sv.t===1?'첫 시도 정답':`${sv.t}번째 정답`);
   xAdd(p); XMARK[id]={};XCUT[id]={};
   renderExamPrac();
   document.getElementById("xf_"+id).innerHTML=`<div class="xfb ok"><b>🎯 정답! ${XNUM[i]} ${esc(xOptLabel(q,i))}</b><div class="small">${q.kind==="bogi"?'보기마다':'선택지마다'} ○/✕ 까닭을 확인해 봐.</div></div>`;
   if(xAllDone())setTimeout(()=>xToast(`📝 ${XQ.length}문항 완주! 실전 모드가 열렸어요`),1200);
   return;}
 XS.exam[id]=sv; xSave();
 if(!XRE[id])xLog(`연습 ${XQ.indexOf(q)+1}번 (${q.topic})`,`${XNUM[i]} ${xOptLabel(q,i)}`,`${sv.t}번째 오답`);
 let msg;
 if(q.kind==="bogi"){const m=XMARK[id]||{},s=XSET[q.set][i];
  const off=XL.some(l=>(m[l]==="x"&&s.includes(l))||(m[l]==="o"&&!s.includes(l)));
  if(off)msg="네가 표시한 ○/✕와 고른 답이 서로 달라! ○로 판단한 보기만 모은 선택지를 골라 봐.";
  else{const wrong=XL.filter((l,k)=>(m[l]==="o")!==!!q.bogi[k][1]).length;msg=`고른 답은 네 ○/✕ 판단과 맞아. 그렇다면 ㄱ, ㄴ, ㄷ 중 판단이 틀린 것이 <b>${wrong}개</b> 있어. 찾은 조건과 그림을 다시 확인해 봐.`;}}
 else{const m=XMARK[id]||{},tr=k=>q.kind==="one"?!!q.opts[k][1]:k===q.ans,os=[0,1,2,3,4].filter(k=>m[k]==="o");
  if(m[i]==="x")msg="네가 ✕로 판단한 선택지를 골랐어! ○로 판단한 것을 답으로 골라 봐.";
  else if(os.length>1)msg=`○로 판단한 선택지가 <b>${os.length}개</b>(${os.map(k=>XNUM[k]).join(", ")})야. 답은 하나뿐이니 ○ 표시한 것끼리 다시 비교해 봐.`;
  else{const wrong=[0,1,2,3,4].filter(k=>(m[k]==="o")!==tr(k)).length;msg=`①~⑤ 중 판단이 틀린 것이 <b>${wrong}개</b> 있어. ${q.hint||"찾은 조건과 그림을 다시 확인해 봐."}`;}}
 const b=xBody().querySelector(`.xopt[data-q="${id}"][data-i="${i}"]`); if(b){b.classList.add("no");setTimeout(()=>b.classList.remove("no"),900);}
 const t=xBody().querySelector(`#xq_${id} .xtop`); if(t&&!XRE[id]){if(!t.querySelector(".xtry"))t.insertAdjacentHTML("beforeend",`<span class="xtry"></span>`);t.querySelector(".xtry").textContent=sv.t+"번 시도";}
 document.getElementById("xf_"+id).innerHTML=`<div class="xfb no">🔎 ${XNUM[i]}은(는) 아니야. ${msg}</div>`;}

function xPaperPick(id,i){if(!XPAPER||XPAPER.sub)return;XPAPER.a[id]=XPAPER.a[id]===i?undefined:i;if(XPAPER.a[id]===undefined)delete XPAPER.a[id];
 xRedraw(id);const c=document.getElementById("xCnt");if(c)c.textContent=Object.keys(XPAPER.a).length;}
function xSubmit(){
 const left=XQ.filter(q=>XPAPER.a[q.id]==null).length,msg=document.getElementById("xSubMsg"),bt=document.getElementById("xSubmit");
 if(left&&!bt.dataset.ok){bt.dataset.ok=1;bt.textContent=`아직 고르지 않은 문항이 ${left}개 — 그래도 제출하기`;msg.innerHTML=`<p class="small" style="text-align:center">빈 문항: ${XQ.map((q,i)=>XPAPER.a[q.id]==null?(i+1)+"번":"").filter(Boolean).join(", ")}</p>`;return;}
 const c=XQ.filter(q=>XPAPER.a[q.id]===q.ans).length,s=XQ.reduce((a,q)=>a+(XPAPER.a[q.id]===q.ans?q.pts:0),0),min=Math.max(1,Math.round((Date.now()-XPAPER.t0)/60000));
 let pts=0; const xf=XS.xfull;
 if(!xDemo()){if(!xf.n)pts=c; xf.n=(xf.n||0)+1; if(xf.first==null)xf.first=s; xf.best=Math.max(xf.best||0,s); xf.last=s;
  xLog(`실전 모드 ${xf.n}회`,XQ.map((q,i)=>`${i+1}:${XPAPER.a[q.id]==null?'-':XNUM[XPAPER.a[q.id]]}`).join(" "),`${s}/${XTOTAL}점 (${c}/${XQ.length}) ${min}분`);
  if(pts)xAdd(pts);else xSave();}
 else{xf.best=Math.max(xf.best||0,s);}
 XPAPER.sub=true;XPAPER.res={c,s,min,pts};clearInterval(XCLK);renderExamPrac();xTopScroll();}

/* ═══ ③ 논술형 — 조건 찾기 → 쓰기 → 자동 점검 → 제출 후 예시 답안·채점 기준으로 스스로 채점 ═══ */
function xnSv(n){return XS.essay[n.id]||{};}
function xnDone(){return XN.filter(n=>XS.essay[n.id]&&XS.essay[n.id].ok).length;}
function xnKeysDone(n){const sv=xnSv(n);return (!XNRE[n.id]&&(sv.k||sv.ok))||(XFOUND[n.id]&&XFOUND[n.id].size>=n.keys.length);}
function xnAns(n,j,k){const d=XND[n.id]||{},sv=xnSv(n),src=(XNRE[n.id]?{}:(sv.a||{}));const key=k==null?j:j+"_"+k;return d[key]!=null?d[key]:(src[key]!=null?src[key]:"");}
function xnHTML(){
 if(XNCUR<0||XNCUR>=XN.length)XNCUR=0;
 const n=XN[XNCUR],sv=xnSv(n),re=!!XNRE[n.id],done=sv.ok&&!re,keys=xnKeysDone(n),T=s=>xTapHTML(s,n,!keys);
 let h=`<div class="xdots ess">${XN.map((z,i)=>{const v=XS.essay[z.id];return `<button class="${i===XNCUR?'cur':''} ${v&&v.ok?'ok':''}" data-xn="${i}" title="${z.topic}">논술 ${i+1}</button>`;}).join("")}</div>`;
 if(XNCUR===0&&!sv.ok&&!keys)h+=`<div class="xcard"><h3>✍️ 논술형, 이렇게 써요</h3><ol class="xsteps">
  <li><b>물음과 조건부터</b> — (1), (2)마다 <b>무엇을 몇 가지</b> 쓰라는지, &lt;조건&gt;에 <b>꼭 넣을 말</b>이 무엇인지 먼저 찾아요</li>
  <li>계산은 <b>식 → 답(단위)</b>, 설명은 <b>근거 → 결론</b>으로: “~이므로 ~이다.”</li>
  <li>다 쓰면 <b>자동 점검</b>으로 빠진 요소를 확인하고, 제출한 뒤 <b>예시 답안과 채점 기준</b>으로 내 답을 스스로 채점해요</li></ol></div>`;
 h+=`<div class="xpaper one"><div class="xhead"><b>논술형 ${XNCUR+1} / ${XN.length}</b><span>${n.topic}</span></div><div class="xq" id="xn_${n.id}">
  <div class="xtop"><span class="xtopic">${n.topic}</span>${re?'<span class="xtry">🔁 다시 쓰기 중 (점수 없음)</span>':done?`<span class="xstamp">제출 완료${sv.p?' +'+sv.p:''}</span>`:''}</div>
  <p class="xstem"><b class="qn">${XNCUR+1}.</b>${T(n.stem)} 물음에 답하시오. <span class="xp">[${n.pts}점]</span></p><div class="xfig xwide">${n.fig()}</div>`;
 n.subs.forEach((s,j)=>{h+=`<p class="xq2"><b>(${j+1})</b> ${T(s.q)} <span class="xp">[${s.pts}점]</span></p>`;
  if(s.cond)h+=`<div class="xbogi"><span class="lb">조 건</span>${s.cond.map(c=>`<div class="xbl"><span class="t">◦ ${T(c)}</span></div>`).join("")}</div>`;
  if(keys){
   if(s.type==="pick")h+=`<div class="xpick">${s.picks.map((p,k)=>`<label>${p[0]}: <select data-xna="${n.id}" data-j="${j}" data-k="${k}" ${done?'disabled':''}><option value="">고르기</option>${p[1].map(o=>`<option ${xnAns(n,j,k)===o?'selected':''}>${o}</option>`).join("")}</select></label>`).join("")}</div>`;
   else h+=`<textarea class="xta" data-xna="${n.id}" data-j="${j}" ${done?'readonly':''} placeholder="${esc(s.ph||'')}">${esc(xnAns(n,j))}</textarea>`;
   const ck=XNCK[n.id]&&XNCK[n.id][j];if(ck&&!done)h+=`<div class="xfb ${ck.pass?'ok':'no'}"><b>${ck.pass?'✔ 점검 통과':'✦ 점검 '+ck.got+'/'+ck.need}</b><ul class="xck">${ck.msgs.map(m=>`<li class="${m.y?'y':'n'}">${esc(m.m)}</li>`).join("")}</ul></div>`;}});
 if(!keys){const k=XFOUND[n.id]?XFOUND[n.id].size:0;
  h+=`<div class="xstage s1"><b>🔎 1단계 — 물음과 조건 찾기</b> <span class="small">무엇을 써야 하는지, 꼭 넣을 말이 무엇인지 위에서 찾아 눌러 봐 (<b>${k}/${n.keys.length}</b>)</span>${(XMISS[n.id]||0)>=3?`<button class="xshow" data-q="${n.id}">남은 조건 보여 줘</button>`:""}<div id="xm_${n.id}" class="small"></div>${xKeyNotes(n)}</div>`;}
 else if(!done){h+=`<details class="xknotes"><summary>🔎 찾은 조건 ${n.keys.length}개 다시 보기</summary>${xKeyNotes(n,true)}</details>
  <div class="xstage"><b>✍️ 2단계 — 쓰고 점검받기</b> <span class="small">모든 물음이 점검을 통과하면 제출할 수 있어요${re||xDemo()?'':` · 처음 제출하면 +${XN_PTS}점`}</span></div>
  <div class="xnav"><button class="xbtn g" id="xnChk">🔍 자동 점검</button><button class="xbtn p" id="xnSub" ${XNCK[n.id]&&XNCK[n.id].all?'':'disabled'}>제출하기</button></div><div id="xnAIout"></div>`;}
 else{h+=`<div class="xstage"><b>📋 예시 답안과 채점 기준 — 내 답을 스스로 채점해 봐</b></div>
  ${n.model.map((m,j)=>`<div class="xwhy"><b>(${j+1}) 예시 답안</b> ${esc(m)}</div>`).join("")}
  <table class="xtbl xrub"><tr><th>채점 기준</th><th>배점</th><th>내 답</th></tr>${n.rubric.map((r,i)=>`<tr><td style="text-align:left">${esc(r[0])}</td><td>${r[1]}</td><td><input type="checkbox" data-xself="${n.id}" data-i="${i}" ${(sv.self||[]).includes(i)?'checked':''} aria-label="충족"></td></tr>`).join("")}
   <tr><th style="text-align:right">내가 매긴 점수</th><th colspan="2" id="xnSelf">${(sv.self||[]).reduce((a,i)=>a+n.rubric[i][1],0)} / ${n.pts}점</th></tr></table>
  <p class="small">자동 점검보다 <b>채점 기준표로 내 답을 다시 읽어 보는 것</b>이 시험 준비에 가장 좋아요. 빠진 요소가 있으면 ‘다시 쓰기’로 고쳐 써 봐.</p>
  <div class="xnav"><span></span><button class="xbtn g" data-xnre="${n.id}">🔁 다시 쓰기</button></div><div id="xnAIout"></div>`;}
 h+=`</div><div class="xnav"><button class="xbtn g" data-xn="${XNCUR-1}" ${XNCUR===0?'disabled':''}>← 이전</button><button class="xbtn g" data-xn="${XNCUR+1}" ${XNCUR+1>=XN.length?'disabled':''}>다음 →</button></div></div>`;
 return h;}
function xnBind(){const B=xBody();
 B.querySelectorAll("[data-xn]").forEach(b=>b.onclick=()=>{XNCUR=+b.dataset.xn;renderExamPrac();xTopScroll();});
 B.querySelectorAll("[data-xna]").forEach(el=>{const f=()=>{const id=el.dataset.xna,key=el.dataset.k!=null?el.dataset.j+"_"+el.dataset.k:el.dataset.j;(XND[id]=XND[id]||{})[key]=el.value;
   if(XNCK[id]){XNCK[id].all=false;const sb=document.getElementById("xnSub");if(sb)sb.disabled=true;}};el.oninput=f;el.onchange=f;});
 const n=XN[XNCUR];
 const ck=document.getElementById("xnChk");if(ck)ck.onclick=()=>{XNCK[n.id]=xnCheck(n);xKeep(renderExamPrac);const sb=document.getElementById("xnSub");if(sb)sb.scrollIntoView({block:"center"});};
 const sb=document.getElementById("xnSub");if(sb)sb.onclick=()=>xnSubmit(n);
 const ai=document.getElementById("xnAI");if(ai)ai.onclick=()=>xCoach(`논술 연습 ${XNCUR+1}`,n.ai,xnText(n),document.getElementById("xnAIout"));
 B.querySelectorAll("[data-xself]").forEach(c=>c.onchange=()=>{const sv=XS.essay[n.id];sv.self=[...B.querySelectorAll("[data-xself]")].filter(x=>x.checked).map(x=>+x.dataset.i);
  document.getElementById("xnSelf").textContent=sv.self.reduce((a,i)=>a+n.rubric[i][1],0)+" / "+n.pts+"점";xSave();});
 B.querySelectorAll("[data-xnre]").forEach(b=>b.onclick=()=>{const id=b.dataset.xnre;XNRE[id]=1;XND[id]={};XNCK[id]=null;XFOUND[id]=new Set();XMISS[id]=0;renderExamPrac();xTopScroll();});}
function xnText(n){return n.subs.map((s,j)=>`(${j+1}) `+(s.type==="pick"?s.picks.map((p,k)=>p[0]+": "+(xnAns(n,j,k)||"(안 고름)")).join(", "):xnAns(n,j))).join("\n");}
function xnCheck(n){const r={all:true};
 n.subs.forEach((s,j)=>{let c;
  if(s.type==="pick"){const msgs=s.picks.map((p,k)=>{const v=xnAns(n,j,k);return v?{y:1,m:`${p[0]} 골랐음`}:{y:0,m:`${p[0]}을(를) 골라 주세요`};});c={pass:msgs.every(m=>m.y),got:msgs.filter(m=>m.y).length,need:msgs.length,msgs};}
  else c=xCheckWrite(xnAns(n,j),s.spec);
  r[j]=c;if(!c.pass)r.all=false;});
 return r;}
function xnSubmit(n){
 const ck=xnCheck(n);XNCK[n.id]=ck;if(!ck.all){xKeep(renderExamPrac);return;}
 const sv=XS.essay[n.id]||{},a={};
 n.subs.forEach((s,j)=>{if(s.type==="pick")s.picks.forEach((p,k)=>a[j+"_"+k]=xnAns(n,j,k));else a[j]=xnAns(n,j);});
 const pickOk=n.subs.every((s,j)=>s.type!=="pick"||s.picks.every((p,k)=>a[j+"_"+k]===p[2]));
 const first=!sv.ok;sv.a=a;sv.k=1;sv.n=(sv.n||0)+1;sv.self=[];
 if(first){sv.ok=1;sv.p=xDemo()?0:XN_PTS;}
 XS.essay[n.id]=sv;delete XNRE[n.id];XND[n.id]={};XNCK[n.id]=null;
 xLog(`논술 연습 ${XN.indexOf(n)+1}${first?'':' 다시 쓰기'}`,xnText(n),pickOk?'고르기 정답':'고르기 오답 있음');
 if(first&&!xDemo())xAdd(XN_PTS);else xSave();
 renderExamPrac();xTopScroll();
 xToast(first?"✍️ 제출! 이제 채점 기준으로 스스로 채점해 봐":"✍️ 다시 쓴 답을 제출했어");}

/* ═══ 대표님 화면 — 📝 시험 연습 (반별 진행 · 문항별 첫 시도 정답률 · 실전 점수 · 논술 답) ═══
   rows: 교사 화면이 불러온 반 기록 중 종류가 'exam'인 것 [{num,name,val:{exam,essay,xfull,pts,log}}] */
function xTeacherHTML(rows) {
  rows = (rows || []).filter(function (r) { return r && r.key === 'exam' && r.val; }).sort(function (a, b) { return Number(a.num) - Number(b.num); })
    .map(function (r) { var d = r.val || {}; return { x: r, ex: d.exam || {}, es: d.essay || {}, xf: d.xfull || {}, pts: d.pts || 0, log: d.log || [] }; });
  var h = '<div class="card xteach"><h3>📝 정기시험 연습실 <small>참여 ' + rows.length + '명 · 학생 기기에서 저장될 때마다 갱신</small></h3>' +
    '<p class="tiny">선택형 ' + XQ.length + '문항(주제 7개 × 2) · 논술형 ' + XN.length + '문항. 실제 시험과 형식은 같고 자료·수치는 다른 연습 문항이에요. <button class="btn sm" type="button" onclick="XPRAC.open()">연습실 시범으로 열기</button></p>';
  h += '<div class="scroll"><table class="tbl xtq"><thead><tr><th>문항</th>';
  XQ.forEach(function (q, i) { h += '<th title="' + esc(q.topic) + '">' + (i + 1) + '</th>'; });
  h += '</tr></thead><tbody><tr><th>처음에 맞힘 / 푼 학생</th>';
  XQ.forEach(function (q) {
    var tried = rows.filter(function (r) { return r.ex[q.id] && r.ex[q.id].t; }).length, first = rows.filter(function (r) { return r.ex[q.id] && r.ex[q.id].ok && r.ex[q.id].t === 1; }).length, p = tried ? first / tried : null;
    h += '<td class="' + (p != null && p < 0.5 ? 'low' : '') + '">' + (tried ? first + '/' + tried : '-') + '</td>';
  });
  h += '</tr></tbody></table></div><p class="tiny">빨간 칸은 처음에 맞힌 학생이 절반이 안 되는 문항 — 수업에서 다시 짚을 문항이에요. ' + XTOPICS.map(function (t, k) { return (k * 2 + 1) + '~' + (k * 2 + 2) + ' ' + t; }).join(' · ') + '</p>';
  h += '<div class="scroll"><table class="tbl xtp"><thead><tr><th>번호 이름</th><th>한 문제씩</th><th>처음에 맞힘</th><th>실전 (첫/최고)</th><th>논술</th><th>연습 점수</th><th></th></tr></thead><tbody>';
  rows.forEach(function (r, ri) {
    var ok = XQ.filter(function (q) { return r.ex[q.id] && r.ex[q.id].ok; }).length, f1 = XQ.filter(function (q) { return r.ex[q.id] && r.ex[q.id].ok && r.ex[q.id].t === 1; }).length;
    var es = XN.map(function (n, i) { var v = r.es[n.id]; if (!v || !v.ok) return '논' + (i + 1) + ' -'; var s = (v.self || []).reduce(function (a, k) { return a + n.rubric[k][1]; }, 0); return '논' + (i + 1) + ' ' + s + '/' + n.pts; }).join(' · ');
    h += '<tr><td>' + esc(r.x.num) + '번 ' + esc(r.x.name || '') + '</td><td>' + ok + '/' + XQ.length + '</td><td>' + f1 + '</td><td>' + (r.xf.n ? esc(r.xf.first) + ' / ' + esc(r.xf.best) + '점 (' + r.xf.n + '회)' : '-') + '</td><td>' + es + '</td><td>' + esc(r.pts) + '</td><td><button class="btn sm" type="button" onclick="XPRAC.tog(' + ri + ')">풀이·답 보기</button></td></tr>';
    var det = XN.map(function (n, i) {
      var v = r.es[n.id]; if (!v || !v.a) return '';
      return '<div><b>논술 ' + (i + 1) + ' · ' + esc(n.topic) + '</b><br>' + n.subs.map(function (s, j) { return '(' + (j + 1) + ') ' + (s.type === 'pick' ? s.picks.map(function (p, k) { var a = v.a[j + '_' + k]; return esc(p[0]) + ': ' + esc(a || '-') + (a === p[2] ? ' ✔' : ' ✘'); }).join(', ') : esc(v.a[j] || '')); }).join('<br>') + '</div>';
    }).join('');
    var lg = (r.log || []).slice(-12).reverse().map(function (l) { return '<li>' + esc(l.item) + ' — ' + esc(l.text) + ' <em>' + esc(l.result) + '</em></li>'; }).join('');
    h += '<tr class="xtd" id="xtd_' + ri + '" hidden><td colspan="7">' + (det || '<p class="tiny">아직 제출한 논술이 없어요.</p>') + (lg ? '<p class="tiny" style="margin:8px 0 2px">최근 풀이 기록</p><ul class="plain">' + lg + '</ul>' : '') + '</td></tr>';
  });
  h += '</tbody></table></div>';
  if (!rows.length) h += '<p class="tiny">아직 이 반에서 시험 연습을 저장한 학생이 없어요.</p>';
  return h + '</div>';
}

window.XPRAC = {
  open: exmOpen, close: exmClose, teacherHTML: xTeacherHTML,
  tog: function (i) { var t = $('xtd_' + i); if (t) t.hidden = !t.hidden; },
  count: function () { return { q: XQ.length, n: XN.length }; },
  _data: { XQ: XQ, XN: XN, XSET: XSET }
};
})();
