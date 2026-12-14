// 하늘길 배달부 — 코드로 그리는 그림: 원근 구름길, 하늘, 장애물, 동전, 아이템, 캐릭터 6명
export const W = 360, H = 640;
export const HORIZON = 232;
const F = 300, C = 3.0, CAMH = 3.45, LW = 1.0;
export const VIEW_Z = 60;

// 앞 거리 z(m) → 크기 배율, 화면 x·y
export const sc = (z) => F / (z + C);
export const sx = (lane, z) => W / 2 + (lane - 1) * LW * sc(z);          // lane: 0~2(소수 가능)
export const sxw = (x, z) => W / 2 + x * sc(z);                          // x: 길 가운데에서 m
export const sy = (z, h = 0) => HORIZON + (CAMH - h) * sc(z);

export function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
// ---------- 그림 파일(캔바로 그린 캐릭터·하늘). 못 읽으면 코드 그림으로 그린다 ----------
export const ART_NAMES = ['boy', 'bunny', 'bear', 'cat', 'penguin', 'robot'];
export const ART_POSES = ['run1', 'run2', 'jump', 'slide', 'face'];
export const ART_FILES = ['img/sky.jpg', ...ART_NAMES.flatMap((n) => ART_POSES.map((p) => `img/${n}_${p}.png`))];
const ART = { sky: null, ch: [] };
let artPromise = null;
export function loadArt() {
  if (artPromise) return artPromise;
  const one = (src) => new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im); im.onerror = () => res(null);
    im.src = src;
  });
  artPromise = Promise.all([
    one('img/sky.jpg').then((im) => { ART.sky = im; }),
    ...ART_NAMES.map((n, i) => Promise.all(ART_POSES.map((p) => one(`img/${n}_${p}.png`))).then((ims) => {
      if (ims.every(Boolean)) ART.ch[i] = { run1: ims[0], run2: ims[1], jump: ims[2], slide: ims[3], face: ims[4] };
    })),
  ]).then(() => ART);
  return artPromise;
}
export const artReady = (idx) => !!ART.ch[idx];

const FONT = 'Pretendard, "Noto Sans KR", "Malgun Gothic", sans-serif';
export { FONT };

// ---------- 하늘·먼 섬 ----------
export function drawSky(g, t, d) {
  if (ART.sky) {
    // 하늘 그림(구름 바다 윗선이 지평선 HORIZON에 오게 키워서 위로 올림), 아주 천천히 좌우로 흔들림
    const w = 400, h = w * ART.sky.height / ART.sky.width;
    g.drawImage(ART.sky, -20 + Math.sin(t * 0.15) * 8, HORIZON - h * 0.445, w, h);
    for (let i = 0; i < 3; i++) {
      const x = ((i * 140 - t * (5 + i * 2)) % (W + 120) + W + 120) % (W + 120) - 60;
      puff(g, x, 150 + i * 30, 12 + i * 4, 'rgba(255,255,255,0.45)');
    }
    return;
  }
  const grd = g.createLinearGradient(0, 0, 0, HORIZON + 20);
  grd.addColorStop(0, '#5fb4f0'); grd.addColorStop(0.65, '#a9dcfb'); grd.addColorStop(1, '#ffe8c4');
  g.fillStyle = grd; g.fillRect(0, 0, W, HORIZON + 20);
  // 해
  const rg = g.createRadialGradient(286, 120, 6, 286, 120, 70);
  rg.addColorStop(0, 'rgba(255,248,214,1)'); rg.addColorStop(0.35, 'rgba(255,236,170,0.8)'); rg.addColorStop(1, 'rgba(255,236,170,0)');
  g.fillStyle = rg; g.fillRect(200, 40, 170, 170);
  g.fillStyle = '#fff6d6'; g.beginPath(); g.arc(286, 120, 22, 0, Math.PI * 2); g.fill();
  // 먼 구름(천천히 흐름)
  for (let i = 0; i < 6; i++) {
    const x = ((i * 83 - t * (6 + i)) % (W + 120) + W + 120) % (W + 120) - 60;
    puff(g, x, 70 + (i * 37) % 110, 16 + (i % 3) * 6, 'rgba(255,255,255,0.75)');
  }
  // 떠 있는 섬과 집(지평선 위)
  island(g, 70, HORIZON - 6, 1, t);
  island(g, 300, HORIZON - 2, 0.75, t + 2);
}
function puff(g, x, y, r, color) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2); g.arc(x + r * 0.9, y + r * 0.2, r * 0.8, 0, Math.PI * 2);
  g.arc(x - r * 0.9, y + r * 0.25, r * 0.7, 0, Math.PI * 2); g.arc(x + r * 0.2, y - r * 0.5, r * 0.75, 0, Math.PI * 2);
  g.fill();
}
function island(g, x, y, k, t) {
  const b = Math.sin(t * 0.8) * 2;
  g.save(); g.translate(x, y + b); g.scale(k, k);
  g.fillStyle = '#c99a6a'; g.beginPath(); g.moveTo(-34, 0); g.lineTo(34, 0); g.lineTo(10, 22); g.lineTo(-6, 26); g.closePath(); g.fill();
  g.fillStyle = '#7dcf7a'; roundRect(g, -36, -6, 72, 9, 4); g.fill();
  // 집 두 채
  for (const [hx, c] of [[-16, '#ff8a7a'], [10, '#ffcf4a']]) {
    g.fillStyle = '#fff4e6'; g.fillRect(hx - 8, -20, 16, 14);
    g.fillStyle = c; g.beginPath(); g.moveTo(hx - 10, -20); g.lineTo(hx, -30); g.lineTo(hx + 10, -20); g.closePath(); g.fill();
    g.fillStyle = '#6d8fb3'; g.fillRect(hx - 2, -14, 4, 8);
  }
  g.restore();
}

// ---------- 구름길 ----------
export function drawRoad(g, d) {
  // 길 밖: 구름 바다(아래로 갈수록 진한 하늘색)
  if (!ART.sky) {
    const sea = g.createLinearGradient(0, HORIZON, 0, H);
    sea.addColorStop(0, '#fff3dd'); sea.addColorStop(0.25, '#d9efff'); sea.addColorStop(1, '#9fd2f5');
    g.fillStyle = sea; g.fillRect(0, HORIZON, W, H - HORIZON);
  }
  // 구름 바다 무늬(흘러감)
  for (let k = 0; k < 10; k++) {
    const z = ((k * 8 - d * 0.6) % 80 + 80) % 80 + 1;
    const s = sc(z);
    for (const side of [-1, 1]) {
      const x = sxw(side * (3.2 + (k % 3) * 1.1), z);
      puff(g, x, sy(z) + 0.1 * s, 0.45 * s, 'rgba(255,255,255,0.55)');
    }
  }
  const z0 = -2.2, z1 = VIEW_Z;
  const edge = 1.62;
  // 길 바탕(먼 쪽이 연함)
  const quad = (za, zb, x0, x1, color) => {
    g.fillStyle = color; g.beginPath();
    g.moveTo(sxw(x0, za), sy(za)); g.lineTo(sxw(x1, za), sy(za)); g.lineTo(sxw(x1, zb), sy(zb)); g.lineTo(sxw(x0, zb), sy(zb)); g.closePath(); g.fill();
  };
  // 구름 가장자리
  quad(z0, z1, -edge - 0.35, edge + 0.35, '#ffffff');
  // 줄무늬 띠(달리는 느낌): 4m마다 번갈아
  const off = d % 4;
  for (let z = z0 - off; z < z1; z += 4) {
    const za = Math.max(z0, z), zb = Math.min(z1, z + 2);
    if (zb > za) quad(za, zb, -edge, edge, '#fdf3e2');
    const zc = Math.max(z0, z + 2), zd = Math.min(z1, z + 4);
    if (zd > zc) quad(zc, zd, -edge, edge, '#f7e7cc');
  }
  // 칸 나누는 점선(하늘색)
  for (const x of [-0.5, 0.5]) {
    for (let z = z0 - (d % 3); z < z1; z += 3) {
      const za = Math.max(z0, z), zb = Math.min(z1, z + 1.4);
      if (zb <= za) continue;
      quad(za, zb, x - 0.035, x + 0.035, 'rgba(120,190,235,0.75)');
    }
  }
  // 가장자리 금색 줄
  for (const x of [-edge, edge]) quad(z0, z1, x - 0.05, x + 0.05, '#ffcf6b');
  // 지평선 안개
  if (ART.sky) {
    // 그림 하늘: 지평선 위아래로 부드럽게 번지는 안개(딱 끊긴 줄이 안 보이게)
    const fog = g.createLinearGradient(0, HORIZON - 30, 0, HORIZON + 46);
    fog.addColorStop(0, 'rgba(236,244,255,0)'); fog.addColorStop(0.4, 'rgba(236,244,255,0.9)');
    fog.addColorStop(1, 'rgba(236,244,255,0)');
    g.fillStyle = fog; g.fillRect(0, HORIZON - 30, W, 76);
  } else {
    const fog = g.createLinearGradient(0, HORIZON, 0, HORIZON + 40);
    fog.addColorStop(0, 'rgba(255,240,215,1)'); fog.addColorStop(1, 'rgba(255,240,215,0)');
    g.fillStyle = fog; g.fillRect(0, HORIZON - 2, W, 42);
  }
}
// 길 옆 구름 덩이·우체통(지나가는 느낌)
export function sideThings(d) {
  const out = [];
  for (let k = 0; k < 12; k++) {
    const z = ((k * 6.5 - d) % 78 + 78) % 78 - 4;
    const side = k % 2 ? 1 : -1;
    out.push({ z, kind: k % 4 === 1 ? 'post' : 'cloud', x: side * (2.35 + (k % 3) * 0.45), k });
  }
  return out;
}
export function drawSide(g, it, t) {
  if (it.z < 1.2) return;                 // 카메라 바로 앞은 너무 커져서 안 그림
  const s = sc(it.z);
  const x = sxw(it.x, it.z), y = sy(it.z);
  if (it.kind === 'cloud') { puff(g, x, y - 0.15 * s, 0.32 * s, 'rgba(255,255,255,0.95)'); return; }
  // 우체통
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100);
  g.fillStyle = '#8a5a2b'; g.fillRect(-4, -70, 8, 70);
  g.fillStyle = '#e8384f'; roundRect(g, -20, -100, 40, 32, 10); g.fill();
  g.fillStyle = '#ffffff'; g.fillRect(-12, -88, 24, 4);
  g.fillStyle = '#ffcf4a'; g.fillRect(14, -110, 4, 18); g.fillRect(14, -110, 12, 7);
  g.restore();
}

// ---------- 장애물 ----------
export function drawObstacle(g, cell, lane, z, t) {
  const s = sc(z), x = sx(lane, z), y = sy(z);
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100);
  // 그림자
  g.fillStyle = 'rgba(80,90,120,0.22)'; g.beginPath(); g.ellipse(0, 2, 44, 9, 0, 0, Math.PI * 2); g.fill();
  if (cell === 'box') {
    // 큰 택배 상자(높아서 못 넘음)
    const w = 82, h = 84;
    g.fillStyle = '#d99a52'; g.fillRect(-w / 2, -h, w, h);
    g.fillStyle = '#c4823c'; g.fillRect(-w / 2, -h, w, 12);
    g.strokeStyle = '#8a5424'; g.lineWidth = 4; g.strokeRect(-w / 2, -h, w, h);
    g.fillStyle = '#f2d7a8'; g.fillRect(-6, -h, 12, h);           // 테이프
    g.fillStyle = '#ffffff'; roundRect(g, -30, -52, 22, 16, 3); g.fill();
    g.fillStyle = '#e8384f'; g.fillRect(-27, -48, 16, 3); g.fillRect(-27, -42, 10, 3);
    g.fillStyle = '#e8384f'; g.beginPath(); g.arc(24, -30, 9, 0, Math.PI * 2); g.fill();   // 빨간 표시(피해요)
    g.fillStyle = '#fff'; g.font = '900 12px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 24, -30);
  } else if (cell === 'fence') {
    // 낮은 하얀 울타리(점프)
    const w = 88, h = 40;
    g.fillStyle = '#ffffff'; g.strokeStyle = '#d7b98e'; g.lineWidth = 3;
    for (let i = -3; i <= 3; i++) {
      const px = i * 12;
      g.beginPath(); g.moveTo(px - 5, 0); g.lineTo(px - 5, -h + 6); g.lineTo(px, -h); g.lineTo(px + 5, -h + 6); g.lineTo(px + 5, 0); g.closePath(); g.fill(); g.stroke();
    }
    g.fillStyle = '#ff8a7a'; g.fillRect(-w / 2, -26, w, 7); g.fillRect(-w / 2, -12, w, 7);
    // 위 화살표 힌트
    g.fillStyle = 'rgba(80,170,255,0.85)'; g.beginPath(); g.moveTo(0, -h - 26); g.lineTo(11, -h - 12); g.lineTo(-11, -h - 12); g.closePath(); g.fill();
  } else if (cell === 'branch') {
    // 머리 높이 나뭇가지 문(숙이기)
    g.fillStyle = '#8a5a2b';
    g.fillRect(-46, -112, 7, 112); g.fillRect(39, -112, 7, 112);
    g.fillStyle = '#9b6a35'; roundRect(g, -52, -118, 104, 18, 8); g.fill();
    g.strokeStyle = '#6b4320'; g.lineWidth = 3; g.stroke();
    for (let i = 0; i < 7; i++) {
      const lx = -42 + i * 14, ly = -96 + (i % 2) * 6 + Math.sin(t * 3 + i) * 1.5;
      g.fillStyle = i % 2 ? '#5fbf6a' : '#7dd67f';
      g.beginPath(); g.ellipse(lx, ly, 8, 12, (i % 2 ? 0.3 : -0.3), 0, Math.PI * 2); g.fill();
    }
    // 아래 화살표 힌트
    g.fillStyle = 'rgba(80,170,255,0.85)'; g.beginPath(); g.moveTo(0, -58); g.lineTo(11, -72); g.lineTo(-11, -72); g.closePath(); g.fill();
  }
  g.restore();
}

// ---------- 동전·아이템 ----------
export function coinHeight(h) { return h === 'sky' ? 1.55 : h === 'arc' ? 0.95 : 0.35; }
export function drawCoin(g, lane, z, h, t, id) {
  const s = sc(z), x = sx(lane, z), y = sy(z, coinHeight(h));
  const r = 0.17 * s;
  if (r < 1) return;
  const spin = Math.abs(Math.cos(t * 5 + id * 0.7));
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(80,90,120,0.18)'; if (h === 'ground') { g.beginPath(); g.ellipse(0, 0.35 * s, r * 0.9, r * 0.25, 0, 0, Math.PI * 2); g.fill(); }
  g.scale(Math.max(0.18, spin), 1);
  const grd = g.createLinearGradient(-r, -r, r, r);
  grd.addColorStop(0, '#fff3a0'); grd.addColorStop(0.5, '#ffcf2e'); grd.addColorStop(1, '#c98a0a');
  g.fillStyle = grd; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  g.lineWidth = r * 0.16; g.strokeStyle = '#a8700a'; g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(-r * 0.15, -r * 0.55, r * 0.3, r * 1.1);
  g.restore();
}
export function drawItem(g, kind, lane, z, t) {
  const s = sc(z), x = sx(lane, z), y = sy(z, 0.55 + Math.sin(t * 4) * 0.06);
  const r = 0.26 * s;
  g.save(); g.translate(x, y);
  const rg = g.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.6);
  rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.beginPath(); g.arc(0, 0, r * 1.6, 0, Math.PI * 2); g.fill();
  drawItemIcon(g, kind, 0, 0, r * 2);
  g.restore();
}
export function drawItemIcon(g, kind, cx, cy, size) {
  const r = size / 2;
  g.save(); g.translate(cx, cy);
  if (kind === 'magnet') {
    g.lineWidth = r * 0.42; g.lineCap = 'butt';
    g.strokeStyle = '#e8384f'; g.beginPath(); g.arc(0, -r * 0.05, r * 0.55, Math.PI, 0); g.stroke();
    g.strokeStyle = '#e8384f'; g.beginPath(); g.moveTo(-r * 0.55, -r * 0.05); g.lineTo(-r * 0.55, r * 0.45); g.moveTo(r * 0.55, -r * 0.05); g.lineTo(r * 0.55, r * 0.45); g.stroke();
    g.strokeStyle = '#e9eef2'; g.beginPath(); g.moveTo(-r * 0.55, r * 0.35); g.lineTo(-r * 0.55, r * 0.7); g.moveTo(r * 0.55, r * 0.35); g.lineTo(r * 0.55, r * 0.7); g.stroke();
  } else if (kind === 'shield') {
    g.beginPath(); g.moveTo(0, -r * 0.85); g.lineTo(r * 0.75, -r * 0.5); g.quadraticCurveTo(r * 0.7, r * 0.5, 0, r * 0.9); g.quadraticCurveTo(-r * 0.7, r * 0.5, -r * 0.75, -r * 0.5); g.closePath();
    const sg = g.createLinearGradient(0, -r, 0, r); sg.addColorStop(0, '#9cc6ff'); sg.addColorStop(1, '#2f7cf0');
    g.fillStyle = sg; g.fill(); g.lineWidth = r * 0.12; g.strokeStyle = '#123f8f'; g.stroke();
    g.fillStyle = '#fff6c9'; star(g, 0, 0, r * 0.35);
  } else {
    for (const sgn of [-1, 1]) {
      g.save(); g.scale(sgn, 1);
      g.fillStyle = '#ffffff'; g.strokeStyle = '#9cc6ff'; g.lineWidth = r * 0.08;
      g.beginPath(); g.moveTo(r * 0.1, 0); g.quadraticCurveTo(r * 0.5, -r * 0.9, r * 0.95, -r * 0.55);
      g.quadraticCurveTo(r * 0.75, -r * 0.25, r * 0.9, -r * 0.1); g.quadraticCurveTo(r * 0.6, r * 0.05, r * 0.75, r * 0.3);
      g.quadraticCurveTo(r * 0.4, r * 0.35, r * 0.1, r * 0.2); g.closePath(); g.fill(); g.stroke();
      g.restore();
    }
    g.fillStyle = '#ffcf4a'; g.beginPath(); g.arc(0, 0, r * 0.16, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}
export function star(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}
export function heart(g, x, y, r, color) {
  g.save(); g.translate(x, y); g.fillStyle = color;
  g.beginPath(); g.moveTo(0, r * 0.9);
  g.bezierCurveTo(-r * 1.3, -r * 0.1, -r * 0.6, -r * 1.1, 0, -r * 0.4);
  g.bezierCurveTo(r * 0.6, -r * 1.1, r * 1.3, -r * 0.1, 0, r * 0.9);
  g.fill(); g.restore();
}

// ---------- 캐릭터 6명 (뒷모습, 달리는 중) ----------
export const CHAR_LOOK = [
  { body: '#2f7cf0', skin: '#ffd9b3', head: '#5a3b22', bag: '#c4823c' },   // 꼬마 배달부
  { body: '#ff8ab3', skin: '#ffffff', head: '#ffffff', bag: '#7dcf7a' },   // 토끼
  { body: '#5fbf6a', skin: '#a0612a', head: '#a0612a', bag: '#ffcf4a' },   // 곰
  { body: '#ffcf4a', skin: '#ff9a3c', head: '#ff9a3c', bag: '#2f7cf0' },   // 고양이
  { body: '#2a3140', skin: '#2a3140', head: '#2a3140', bag: '#e8384f' },   // 펭귄
  { body: '#9aa3ad', skin: '#c5ccd4', head: '#c5ccd4', bag: '#ff8a7a' },   // 로봇
];
// pose: {jump 0~1, slide bool, run 위상, wings bool, lean -1~1}
export const RUNNER_H = 150;   // 그림 캐릭터 키(배율 1일 때, 화면 단위)
function wingsAt(g, t, y) {
  const f = Math.sin(t * 14) * 0.35;
  for (const sg of [-1, 1]) {
    g.save(); g.translate(sg * 12, y); g.rotate(sg * (0.5 + f));
    g.fillStyle = '#ffffff'; g.strokeStyle = '#9cc6ff'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(sg * 30, 0, 32, 13, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.restore();
  }
}
function shieldAt(g, t, x, y, k) {
  g.save(); g.globalAlpha = 0.35 + 0.15 * Math.sin(t * 6);
  g.strokeStyle = '#9cc6ff'; g.lineWidth = 4; g.fillStyle = 'rgba(156,198,255,0.18)';
  g.beginPath(); g.ellipse(x, y, 54 * k, 80 * k, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.restore();
}
export function drawRunner(g, idx, x, yFeet, s, t, pose) {
  const k = s / 100;
  const lift = pose.jump * 120 * k;
  // 그림자
  g.fillStyle = 'rgba(80,90,120,0.28)';
  g.beginPath(); g.ellipse(x, yFeet + 2, 30 * k * (1 - pose.jump * 0.4), 8 * k * (1 - pose.jump * 0.4), 0, 0, Math.PI * 2); g.fill();
  const art = ART.ch[idx];
  if (art) {
    const sw = Math.sin(pose.run);
    const im = pose.slide ? art.slide : pose.jump > 0 ? art.jump : sw >= 0 ? art.run1 : art.run2;
    const sc0 = RUNNER_H / art.run1.height;            // 네 자세 같은 배율(달리기 1번 키 = RUNNER_H)
    const w = im.width * sc0, h = im.height * sc0;
    const bob = pose.slide || pose.jump > 0 ? 0 : -Math.abs(sw) * 5;
    g.save(); g.translate(x, yFeet - lift + bob); g.scale(k, k); g.rotate(pose.lean * 0.12);
    if (pose.wings) wingsAt(g, t, -RUNNER_H * 0.6);
    g.drawImage(im, -w / 2, -h + 4, w, h);           // 발끝이 그림 맨 아래보다 조금 위라 4만큼 내림
    g.restore();
    if (pose.shield) shieldAt(g, t, x, yFeet - lift - 72 * k, k);
    return;
  }
  const L = CHAR_LOOK[idx] || CHAR_LOOK[0];
  g.save(); g.translate(x, yFeet - lift); g.scale(k, k); g.rotate(pose.lean * 0.12);
  if (pose.slide) g.scale(1.12, 0.55);
  const ph = pose.run;
  const sw = pose.jump > 0 || pose.slide ? 0 : Math.sin(ph);
  // 날개
  if (pose.wings) {
    const f = Math.sin(t * 14) * 0.35;
    for (const sg of [-1, 1]) {
      g.save(); g.translate(sg * 10, -70); g.rotate(sg * (0.5 + f));
      g.fillStyle = '#ffffff'; g.strokeStyle = '#9cc6ff'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(sg * 26, 0, 28, 12, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.restore();
    }
  }
  // 다리
  g.fillStyle = idx === 4 ? '#ff9a3c' : idx === 5 ? '#6d7680' : '#3a4a6b';
  roundRect(g, -14, -38 + sw * 6, 11, 38 - sw * 6, 5); g.fill();
  roundRect(g, 3, -38 - sw * 6, 11, 38 + sw * 6, 5); g.fill();
  // 몸
  g.fillStyle = L.body; roundRect(g, -20, -78, 40, 44, 12); g.fill();
  // 팔
  g.fillStyle = L.body;
  g.save(); g.translate(-20, -72); g.rotate(0.3 + sw * 0.6); roundRect(g, -5, 0, 10, 30, 5); g.fill(); g.restore();
  g.save(); g.translate(20, -72); g.rotate(-0.3 + sw * 0.6); roundRect(g, -5, 0, 10, 30, 5); g.fill(); g.restore();
  // 편지 가방(오른쪽 옆) + 끈
  g.strokeStyle = '#6b4320'; g.lineWidth = 4; g.beginPath(); g.moveTo(-16, -76); g.lineTo(16, -42); g.stroke();
  g.fillStyle = L.bag; roundRect(g, 10, -52, 20, 18, 4); g.fill();
  g.fillStyle = '#fff'; g.fillRect(14, -48, 12, 3);
  // 꼬리
  if (idx === 3) { g.strokeStyle = L.head; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -38); g.quadraticCurveTo(14, -30 + Math.sin(t * 8) * 6, 8, -16); g.stroke(); }
  if (idx === 1 || idx === 2) { g.fillStyle = L.head; g.beginPath(); g.arc(0, -36, 7, 0, Math.PI * 2); g.fill(); }
  // 머리(뒷모습)
  const hy = -98;
  if (idx === 5) {
    g.fillStyle = L.head; roundRect(g, -20, hy - 20, 40, 36, 8); g.fill();
    g.strokeStyle = '#6d7680'; g.lineWidth = 3; g.strokeRect(-20, hy - 20, 40, 36);
    g.fillStyle = '#6d7680'; g.fillRect(-2, hy - 34, 4, 14);
    g.fillStyle = t % 1 < 0.5 ? '#e8384f' : '#ffcf4a'; g.beginPath(); g.arc(0, hy - 36, 5, 0, Math.PI * 2); g.fill();
  } else {
    // 귀
    if (idx === 1) { g.fillStyle = L.head; for (const sg of [-1, 1]) { g.beginPath(); g.ellipse(sg * 9, hy - 34, 6, 18, sg * 0.15, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffc2d6'; g.beginPath(); g.ellipse(sg * 9, hy - 34, 3, 12, sg * 0.15, 0, Math.PI * 2); g.fill(); g.fillStyle = L.head; } }
    if (idx === 2) { g.fillStyle = L.head; for (const sg of [-1, 1]) { g.beginPath(); g.arc(sg * 16, hy - 14, 8, 0, Math.PI * 2); g.fill(); } }
    if (idx === 3) { g.fillStyle = L.head; for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(sg * 6, hy - 14); g.lineTo(sg * 18, hy - 30); g.lineTo(sg * 20, hy - 8); g.closePath(); g.fill(); } }
    g.fillStyle = L.head; g.beginPath(); g.arc(0, hy, 21, 0, Math.PI * 2); g.fill();
    if (idx === 0) {
      // 파란 모자(뒤로 쓴 챙)
      g.fillStyle = '#2f7cf0'; g.beginPath(); g.arc(0, hy - 4, 22, Math.PI, 0); g.fill();
      g.fillStyle = '#1d5fc4'; roundRect(g, -14, hy + 2, 28, 7, 3); g.fill();
      g.fillStyle = '#ffcf4a'; g.beginPath(); g.arc(0, hy - 25, 4, 0, Math.PI * 2); g.fill();
    }
  }
  g.restore();
  // 방패 거품
  if (pose.shield) {
    g.save(); g.globalAlpha = 0.35 + 0.15 * Math.sin(t * 6);
    g.strokeStyle = '#9cc6ff'; g.lineWidth = 4; g.fillStyle = 'rgba(156,198,255,0.18)';
    g.beginPath(); g.ellipse(x, yFeet - lift - 60 * k, 46 * k, 66 * k, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.restore();
  }
}

// 캐릭터 얼굴(카드용, 앞모습)
export function drawFace(g, idx, cx, cy, r) {
  const art = ART.ch[idx];
  if (art) {
    // 얼굴 그림: 키 2.9r, 아래 끝이 cy+1.5r
    const im = art.face, h = r * 2.9, w = im.width * h / im.height;
    g.drawImage(im, cx - w / 2, cy + r * 1.5 - h, w, h);
    return;
  }
  const L = CHAR_LOOK[idx] || CHAR_LOOK[0];
  g.save(); g.translate(cx, cy);
  const ear = (fn) => { g.fillStyle = L.head; fn(); };
  if (idx === 1) ear(() => { for (const sg of [-1, 1]) { g.beginPath(); g.ellipse(sg * r * 0.4, -r * 1.25, r * 0.26, r * 0.75, sg * 0.15, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffc2d6'; g.beginPath(); g.ellipse(sg * r * 0.4, -r * 1.25, r * 0.12, r * 0.5, sg * 0.15, 0, Math.PI * 2); g.fill(); g.fillStyle = L.head; } });
  if (idx === 2) ear(() => { for (const sg of [-1, 1]) { g.beginPath(); g.arc(sg * r * 0.72, -r * 0.7, r * 0.34, 0, Math.PI * 2); g.fill(); } });
  if (idx === 3) ear(() => { for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(sg * r * 0.25, -r * 0.7); g.lineTo(sg * r * 0.8, -r * 1.3); g.lineTo(sg * r * 0.9, -r * 0.35); g.closePath(); g.fill(); } });
  if (idx === 5) { g.fillStyle = L.head; roundRect(g, -r, -r * 0.9, r * 2, r * 1.8, r * 0.35); g.fill(); g.fillStyle = '#6d7680'; g.fillRect(-r * 0.08, -r * 1.5, r * 0.16, r * 0.6); g.fillStyle = '#e8384f'; g.beginPath(); g.arc(0, -r * 1.55, r * 0.18, 0, Math.PI * 2); g.fill(); }
  else { g.fillStyle = idx === 0 ? L.skin : L.head; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); }
  if (idx === 0) { g.fillStyle = '#2f7cf0'; g.beginPath(); g.arc(0, -r * 0.2, r * 1.02, Math.PI, 0); g.fill(); g.fillStyle = '#1d5fc4'; roundRect(g, -r * 1.1, -r * 0.3, r * 1.3, r * 0.25, r * 0.1); g.fill(); }
  if (idx === 4) { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(0, r * 0.25, r * 0.7, r * 0.65, 0, 0, Math.PI * 2); g.fill(); }
  // 눈·볼·입
  const eyeC = idx === 5 ? '#2f7cf0' : '#2a2018';
  g.fillStyle = eyeC;
  for (const sg of [-1, 1]) { g.beginPath(); g.arc(sg * r * 0.35, r * 0.05, r * 0.12, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = 'rgba(255,120,140,0.5)';
  for (const sg of [-1, 1]) { g.beginPath(); g.ellipse(sg * r * 0.6, r * 0.35, r * 0.15, r * 0.09, 0, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = idx === 4 ? '#ff9a3c' : eyeC; g.lineWidth = r * 0.08; g.lineCap = 'round';
  if (idx === 4) { g.fillStyle = '#ff9a3c'; g.beginPath(); g.moveTo(-r * 0.15, r * 0.28); g.lineTo(r * 0.15, r * 0.28); g.lineTo(0, r * 0.45); g.closePath(); g.fill(); }
  else { g.beginPath(); g.arc(0, r * 0.3, r * 0.18, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
  g.restore();
}
