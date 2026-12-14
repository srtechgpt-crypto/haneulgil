// 하늘길 배달부 — 화면 전환·밀기 입력·저장·루프
import {
  SAVE_KEY, SLOTS, CHARS, loadSave, applyOp, newPlayer, checkName, slotOf, coinsOf, recordRun, buyChar, selectChar,
} from './core.js';
import { Game } from './game.js';
import { W, H, drawSky, drawRoad, drawRunner, drawFace, sc, sx, loadArt } from './render.js';
import { initAudio, sfx, vibrate, setSound, setVibrate, startMusic, stopMusic, suspendAudio, resumeAudio } from './audio.js';

export const VERSION = '1.0.1';
const $ = (id) => document.getElementById(id);
const stageEl = $('stage');
const cv = $('cv');
const ctx = cv.getContext('2d');

// ---------- 저장 (보석 광산과 같은 방식: 잠금 안에서 최신 원문 위에 적용) ----------
let save, readonly = false, saveFailed = false, lastRaw = null, backedRaw = null;
let pendingOps = [];
function backupRaw(raw) {
  const key = `${SAVE_KEY}.bak.${Date.now()}.${Math.floor(Math.random() * 1e6)}`;
  try { localStorage.setItem(key, raw); return localStorage.getItem(key) === raw; } catch { return false; }
}
function readSave() {
  let raw = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch {
    save = loadSave(null).save; readonly = true;
    later(() => toast('기록을 읽지 못해 이번에는 저장하지 않아요'));
    return;
  }
  const r = loadSave(raw);
  save = r.save; readonly = r.readonly; lastRaw = raw;
  if (r.backup && raw != null) {
    if (!backupRaw(raw)) { readonly = true; later(() => toast('예전 기록을 보관하지 못해 이번에는 저장하지 않아요')); }
    else { backedRaw = raw; if (r.status === 'broken') later(() => toast('예전 기록이 깨져서 새로 시작해요(예전 것은 보관했어요)')); }
  }
  if (r.status === 'newer') later(() => toast('새 버전 기록이라 이 앱에서는 저장하지 않아요'));
}
function later(fn) { setTimeout(fn, 600); }
const isOk = (st) => st === 'ok' || st === 'local';
function failBar(msg) { saveFailed = true; showSaveBar(msg, pendingOps.length > 0); return 'fail'; }
function writeOnce(op) {
  for (let tries = 0; tries < 3; tries++) {
    let now;
    try { now = localStorage.getItem(SAVE_KEY); } catch { return failBar('기록을 저장하지 못했어요'); }
    const r = applyOp(now, backedRaw != null && now === backedRaw ? now : lastRaw, save, op);
    if (r.status === 'newer') { readonly = true; showSaveBar('새 버전 기록이 있어 저장하지 않아요', false); return 'readonly'; }
    if (r.status === 'refused') { if (r.fresh) { save = r.base; lastRaw = now; } return 'refused'; }
    if (r.backupRaw != null) {
      if (!backupRaw(r.backupRaw)) return failBar('예전 기록을 보관하지 못해 저장하지 않았어요');
      let again;
      try { again = localStorage.getItem(SAVE_KEY); } catch { return failBar('기록을 저장하지 못했어요'); }
      if (again !== now) continue;
    }
    try { localStorage.setItem(SAVE_KEY, r.txt); } catch { return failBar('기록을 저장하지 못했어요'); }
    save = r.next; lastRaw = r.txt; backedRaw = null;
    if (!pendingOps.length) { saveFailed = false; $('saveFail').hidden = true; }
    return 'ok';
  }
  return failBar('기록을 저장하지 못했어요');
}
// retry: 실패하면 [다시]로 다시 할 작업(판 결과·설정). 사기·고르기·이름은 실패를 바로 알림
function mutate(op, retry = false) {
  if (readonly) {
    const next = JSON.parse(JSON.stringify(save));
    if (op(next) === false) return Promise.resolve('refused');
    save = next; showSaveBar('읽기 전용이라 기록을 저장하지 않아요', false);
    return Promise.resolve('local');
  }
  const run = () => {
    const st = writeOnce(op);
    if (st === 'fail' && retry) { pendingOps.push(op); showSaveBar($('saveMsg').textContent, true); }
    return st;
  };
  if (navigator.locks && navigator.locks.request) {
    return navigator.locks.request('srrun-save', run).catch(() => {
      if (retry) pendingOps.push(op);         // 잠금을 못 얻어도 판 결과는 [다시]로 남김
      return failBar('기록을 저장하지 못했어요');
    });
  }
  return Promise.resolve(run());
}
function showSaveBar(msg, retry) { $('saveMsg').textContent = msg; $('btnSaveRetry').hidden = !retry; $('saveFail').hidden = false; }
$('btnSaveRetry').onclick = async () => {
  const ops = pendingOps; pendingOps = [];
  let ok = true;
  for (let i = 0; i < ops.length; i++) {
    const st = await mutate(ops[i]);
    if (st === 'ok') continue;
    if (st === 'refused') { ok = false; toast('이 사람 기록이 없어져 그 판은 저장하지 못했어요'); continue; }
    // 실패·읽기 전용: 남은 작업은 그대로 두고 멈춤
    pendingOps = ops.slice(i).concat(pendingOps); ok = false;
    showSaveBar(st === 'fail' ? '기록을 저장하지 못했어요' : '읽기 전용이라 저장하지 못했어요', st === 'fail');
    break;
  }
  if (ok) { saveFailed = false; $('saveFail').hidden = true; toast('저장했어요'); refreshScreen(); }
};
window.addEventListener('storage', (e) => {
  if (e.key !== SAVE_KEY || readonly || e.newValue == null) return;
  const r = loadSave(e.newValue);
  if (r.status === 'newer' || r.status === 'broken') return;
  save = r.save;
  if (!r.backup) lastRaw = e.newValue;
  refreshScreen();
});
function refreshScreen() { if (mode === 'title') goTitle(); else if (mode === 'who') goWho(); else if (mode === 'chars') renderChars(); }

// ---------- 화면 크기 ----------
let scale = 1;
function fit() {
  const vw = window.innerWidth, vh = window.innerHeight;
  scale = Math.min(vw / W, vh / H);
  const w = Math.floor(W * scale), h = Math.floor(H * scale);
  Object.assign(stageEl.style, { width: w + 'px', height: h + 'px', left: Math.floor((vw - w) / 2) + 'px', top: Math.floor((vh - h) / 2) + 'px', fontSize: (16 * scale) + 'px' });
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  if (mode === 'chars') renderChars();
}
window.addEventListener('resize', fit);

// ---------- 화면 전환 ----------
const SCREENS = ['scrTitle', 'scrWho', 'scrName', 'scrPause', 'scrResult', 'scrChars'];
function show(id) {
  for (const s of SCREENS) $(s).hidden = s !== id;
  $('btnPause').hidden = id !== null;
}
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.tm); toast.tm = setTimeout(() => { t.hidden = true; }, 2400);
}

let mode = 'title';    // title | who | name | play | pause | result | chars
let game = null;
let cur = -1;          // 고른 칸
let curId = null;      // 그 칸 사람의 id(이름이 바뀌어도 같은 사람)
let nameFor = -1;
let charsFrom = 'title';
let charSel = 0;
function player() { const i = curId ? slotOf(save, curId) : -1; return i >= 0 ? save.players[i] : null; }

// ---------- 첫 화면 ----------
let waitingWorker = null;
function goTitle() {
  if (waitingWorker && !saveFailed && !pendingOps.length) { waitingWorker.postMessage('skip'); waitingWorker = null; }
  mode = 'title'; game = null; stopMusic();
  const last = save.last >= 0 ? save.players[save.last] : null;
  $('btnContinue').hidden = !last; $('btnOther').hidden = !last; $('btnTitleChars').hidden = !last;
  $('btnStart').hidden = !!last;
  if (last) { $('contName').textContent = last.name; $('contSub').textContent = last.best ? `최고 ${last.best.toLocaleString()}m` : '처음 달려요'; }
  syncToggles();
  show('scrTitle');
}
$('btnStart').onclick = () => { initAudio(); sfx('tap'); goWho(); };
$('btnOther').onclick = () => { initAudio(); sfx('tap'); goWho(); };
$('btnContinue').onclick = () => { initAudio(); sfx('tap'); const p = save.players[save.last]; if (!p) return goWho(); cur = save.last; curId = p.id; startRun(); };
$('btnTitleChars').onclick = () => { initAudio(); sfx('tap'); const p = save.players[save.last]; if (!p) return; cur = save.last; curId = p.id; goChars('title'); };

function syncToggles() {
  for (const id of ['tSound', 'tSound2']) { $(id).textContent = save.sound ? '소리 켜짐' : '소리 꺼짐'; $(id).classList.toggle('off', !save.sound); }
  for (const id of ['tVib', 'tVib2']) { $(id).textContent = save.vib ? '진동 켜짐' : '진동 꺼짐'; $(id).classList.toggle('off', !save.vib); }
  setSound(save.sound); setVibrate(save.vib);
}
for (const id of ['tSound', 'tSound2']) $(id).onclick = () => { initAudio(); const v = !save.sound; mutate((s) => { s.sound = v; }, true).then(() => { syncToggles(); sfx('tap'); }); };
for (const id of ['tVib', 'tVib2']) $(id).onclick = () => { const v = !save.vib; mutate((s) => { s.vib = v; }, true).then(() => { syncToggles(); vibrate(30); }); };

// ---------- 누가 할까요 ----------
function goWho() {
  mode = 'who';
  const box = $('slots'); box.innerHTML = '';
  let full = true;
  for (let i = 0; i < SLOTS; i++) {
    const p = save.players[i];
    const b = document.createElement('button');
    if (p) {
      b.className = 'slot' + (i === save.last ? ' last' : '');
      const cvs = document.createElement('canvas'); cvs.width = cvs.height = 96;
      cvs.dataset.face = `${p.char},48,54,30`;
      drawFace(cvs.getContext('2d'), p.char, 48, 54, 30);
      b.appendChild(cvs);
      const txt = document.createElement('div'); txt.innerHTML = '<b></b><span></span>';
      txt.querySelector('b').textContent = p.name;
      txt.querySelector('span').textContent = `최고 ${p.best.toLocaleString()}m`;
      b.appendChild(txt);
      b.onclick = () => { sfx('tap'); choose(i); };
      const ed = document.createElement('button');
      ed.className = 'edit'; ed.textContent = '✎'; ed.setAttribute('aria-label', p.name + ' 이름 바꾸기');
      ed.onclick = (e) => { e.stopPropagation(); openName(i); };
      b.appendChild(ed);
    } else {
      full = false;
      b.className = 'slot empty'; b.textContent = '+ 새 이름';
      b.onclick = () => openName(i);
    }
    box.appendChild(b);
  }
  $('whoFull').hidden = !full;
  show('scrWho');
}
$('btnWhoBack').onclick = () => goTitle();
function choose(i) {
  const p = save.players[i]; if (!p) return;
  const id = p.id;
  mutate((s) => { const k = slotOf(s, id); if (k < 0) return false; s.last = k; }).then((st) => {
    if (st === 'refused') { toast('그사이 바뀌었어요'); goWho(); return; }
    if (st === 'fail') return;                                   // 저장 실패 막대가 떠 있음
    if (slotOf(save, id) < 0) { goWho(); return; }
    if (st !== 'ok') toast('이번 판은 저장되지 않아요(읽기 전용)');
    cur = slotOf(save, id); curId = id; startRun();
  });
}
function openName(i) {
  nameFor = i; mode = 'name';
  $('nameTitle').textContent = save.players[i] ? '이름 바꾸기' : '이름 만들기';
  $('nameHint').hidden = !save.players[i];
  $('nameInput').value = save.players[i] ? save.players[i].name : '';
  $('nameErr').hidden = true;
  show('scrName');
  setTimeout(() => $('nameInput').focus(), 50);
}
function confirmName() {
  const v = $('nameInput').value;
  const err = checkName(save, v, nameFor);
  if (err) { $('nameErr').textContent = err; $('nameErr').hidden = false; sfx('nope'); return; }
  const name = v.trim(), slot = nameFor, isNew = !save.players[slot];
  const oldId = isNew ? null : save.players[slot].id;
  const fresh = newPlayer(name);
  mutate((s) => {
    if (checkName(s, name, slot)) return false;
    if (isNew) { if (s.players[slot]) return false; s.players[slot] = fresh; s.last = slot; }
    else { if (!s.players[slot] || s.players[slot].id !== oldId) return false; s.players[slot].name = name; }
  }).then((st) => {
    if (st === 'refused') { $('nameErr').textContent = '그사이 바뀌었어요. 다시 골라 주세요'; $('nameErr').hidden = false; sfx('nope'); return; }
    if (!isOk(st)) return;
    $('nameInput').blur();
    if (isNew) { cur = slot; curId = fresh.id; startRun(); } else goWho();
  });
}
$('btnNameOk').onclick = confirmName;
$('nameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') confirmName(); });
$('btnNameCancel').onclick = () => { $('nameInput').blur(); goWho(); };

// ---------- 달리기 ----------
function startRun() {
  initAudio();
  const p = player(); if (!p) { goWho(); return; }
  const id = p.id;
  const runId = Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  const seed = (Date.now() ^ 0x5bd1e995) >>> 0;
  const g = new Game({ seed, first: !p.tut, char: p.char }, {
    sfx, vibrate,
    onEnd: (r) => { if (g === game) onResult(r, id, runId); },
    onTutDone: () => { mutate((s) => { const k = slotOf(s, id); if (k < 0) return false; s.players[k].tut = true; }, true); },
  });
  game = g; mode = 'play';
  show(null); startMusic(); last = performance.now();
}
let lastResult = null, shownRun = null;
function onResult(r, id, runId) {
  if (mode !== 'play' && mode !== 'pause') return;
  mode = 'result'; stopMusic();
  const before = player() ? player().best : 0;
  lastResult = r; shownRun = runId;
  $('resDist').textContent = `${r.dist.toLocaleString()}m 달렸어요!`;
  $('resCoins').textContent = `+${r.coins}`;
  $('resBest').hidden = true;
  $('resQuit').hidden = !r.quit;
  show('scrResult');
  // 판 결과는 runId로 한 번만 반영(다시 시도해도 두 번 더하지 않음)
  mutate((s) => { const k = slotOf(s, id); if (k < 0) return false; recordRun(s.players[k], runId, r.dist, r.coins); }, true).then((st) => {
    if (shownRun !== runId || mode === 'play') return;          // 그사이 다음 판으로 넘어갔으면 화면을 건드리지 않음
    if (st === 'refused') { toast('이 사람 기록을 찾지 못해 저장하지 않았어요'); return; }
    const p = player();
    if (p && r.dist > before && before > 0 && isOk(st)) { $('resBest').hidden = false; sfx('best'); }
    else sfx(r.quit ? 'tap' : 'over');
    if (p) $('resTotal').textContent = `가진 동전 ${Math.max(0, coinsOf(p)).toLocaleString()}개 · 최고 ${p.best.toLocaleString()}m`;
  });
}
$('btnAgain').onclick = () => { sfx('tap'); startRun(); };
$('btnResChars').onclick = () => { sfx('tap'); goChars('result'); };
$('btnResHome').onclick = () => { sfx('tap'); goTitle(); };

function pause() {
  releasePtr();
  if (mode !== 'play' || !game) return;
  mode = 'pause'; syncToggles(); stopMusic(); suspendAudio();
  show('scrPause');
}
$('btnPause').onclick = () => { sfx('tap'); pause(); };
$('btnResume').onclick = () => { resumeAudio(); mode = 'play'; show(null); if (game) game.resumeCount(); last = performance.now(); startMusic(); };
$('btnQuit').onclick = () => { resumeAudio(); if (game) { mode = 'play'; game.quit(); } };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', pause);

// ---------- 캐릭터 ----------
function goChars(from) {
  charsFrom = from; mode = 'chars';
  const p = player(); if (!p) { goTitle(); return; }
  charSel = p.char;
  renderChars();
  show('scrChars');
}
function renderChars() {
  const p = player(); if (!p) return;
  $('charCoins').textContent = Math.max(0, coinsOf(p)).toLocaleString();
  const box = $('charList'); box.innerHTML = '';
  CHARS.forEach((c, i) => {
    const b = document.createElement('button');
    const own = p.owned.includes(i);
    b.className = 'card' + (i === charSel ? ' sel' : '') + (own ? '' : ' locked') + (i === p.char ? ' using' : '');
    const cvs = document.createElement('canvas'); cvs.width = cvs.height = 120;
    cvs.dataset.face = `${i},60,66,34`;
    drawFace(cvs.getContext('2d'), i, 60, 66, 34);
    b.appendChild(cvs);
    const n = document.createElement('b'); n.textContent = c.name; b.appendChild(n);
    const s = document.createElement('span'); s.textContent = i === p.char ? '고른 캐릭터' : own ? '가짐' : `동전 ${c.price}`; b.appendChild(s);
    b.onclick = () => { sfx('tap'); charSel = i; renderChars(); };
    box.appendChild(b);
  });
  const sel = charSel, own = p.owned.includes(sel);
  const btn = $('btnCharMain');
  if (!own) {
    const can = coinsOf(p) >= CHARS[sel].price;
    btn.textContent = `동전 ${CHARS[sel].price}개로 사기`;
    btn.disabled = !can;
    $('charHint').textContent = can ? '사면 바로 이 캐릭터로 달려요' : `동전이 ${CHARS[sel].price - Math.max(0, coinsOf(p))}개 더 필요해요`;
  } else if (sel !== p.char) { btn.textContent = '이 캐릭터로 고르기'; btn.disabled = false; $('charHint').textContent = '다음 판부터 이 캐릭터로 달려요'; }
  else { btn.textContent = '달리러 가기 ▶'; btn.disabled = false; $('charHint').textContent = ''; }
}
$('btnCharMain').onclick = () => {
  const p = player(); if (!p) return;
  const sel = charSel, id = p.id;
  if (!p.owned.includes(sel)) {
    mutate((s) => { const k = slotOf(s, id); return k >= 0 && buyChar(s.players[k], sel); }).then((st) => {
      if (isOk(st)) { sfx('buy'); vibrate([30, 40, 30]); toast(`${CHARS[sel].name}를 샀어요!`); }
      else if (st === 'refused') { sfx('nope'); toast('동전이 모자라요'); }
      if (mode === 'chars') renderChars();
    });
  } else if (sel !== p.char) {
    mutate((s) => { const k = slotOf(s, id); return k >= 0 && selectChar(s.players[k], sel); }).then(() => { sfx('tap'); if (mode === 'chars') renderChars(); });
  } else { sfx('tap'); startRun(); }
};
$('btnCharBack').onclick = () => { sfx('tap'); if (charsFrom === 'result') { mode = 'result'; show('scrResult'); } else goTitle(); };

// ---------- 밀기 입력 ----------
let ptr = null, sx0 = 0, sy0 = 0, used = false;
function releasePtr() { if (ptr !== null) { try { cv.releasePointerCapture(ptr); } catch { /* 무시 */ } } ptr = null; }
const threshold = () => Math.max(15, Math.min(30, Math.min(window.innerWidth, window.innerHeight) * 0.05));
cv.addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || !game || ptr !== null) return;
  ptr = e.pointerId; sx0 = e.clientX; sy0 = e.clientY; used = false;
  try { cv.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
});
cv.addEventListener('pointermove', (e) => {
  if (e.pointerId !== ptr || used || !game || mode !== 'play') return;
  const dx = e.clientX - sx0, dy = e.clientY - sy0;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold()) return;
  used = true;                          // 한 번 터치에 동작 하나
  game.press(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'));
});
const endPtr = (e) => { if (e.pointerId === ptr) ptr = null; };
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('lostpointercapture', endPtr);
window.addEventListener('keydown', (e) => {
  if (mode === 'play' && game) {
    const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
    if (map[e.key]) { e.preventDefault(); if (!e.repeat) game.press(map[e.key]); }
    if (e.key === 'Escape' || e.key === 'p') pause();
  }
});

// ---------- 루프 ----------
let last = performance.now();
function frame(now) {
  let dt = now - last; last = now;
  if (dt > 100) dt = 100; if (dt < 0) dt = 0;
  if (game && (mode === 'play' || mode === 'result')) { game.update(dt); game.draw(ctx); }
  else if (game && mode === 'pause') game.draw(ctx);
  else drawDemo(now / 1000);
  requestAnimationFrame(frame);
}
let demoD = 0;
function drawDemo(t) {
  demoD += 0.12;
  drawSky(ctx, t, demoD);
  drawRoad(ctx, demoD);
  const idx = mode === 'chars' ? charSel : (save.last >= 0 && save.players[save.last] ? save.players[save.last].char : 0);
  drawRunner(ctx, idx, sx(1, 0), 575, sc(0), t, { jump: 0, slide: false, run: t * 9, wings: false, lean: 0, shield: false });
}

// ---------- 시작 ----------
readSave();
fit();
$('ver').textContent = 'v' + VERSION;
goTitle();
requestAnimationFrame(frame);
// 그림 파일을 다 읽으면 얼굴 카드가 있는 화면을 다시 그림(그 전엔 코드 그림)
// 버튼은 그대로 두고 얼굴 그림만 다시 그려서, 고르던 칸·키보드 위치가 흔들리지 않게
loadArt().then(() => {
  for (const c of document.querySelectorAll('canvas[data-face]')) {
    const [i, x, y, r] = c.dataset.face.split(',').map(Number);
    const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); drawFace(g, i, x, y, r);
  }
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) waitingWorker = reg.waiting;
    navigator.serviceWorker.ready.then(() => { $('offline').textContent = '오프라인 준비 완료 ·'; });
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing; if (!nw) return;
      nw.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          if (mode === 'title' && !saveFailed && !pendingOps.length) nw.postMessage('skip'); else waitingWorker = nw;
        }
      });
    });
  }).catch(() => { /* 오프라인 저장 실패해도 게임은 됨 */ });
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded && mode === 'title') { reloaded = true; location.reload(); } });
}

// 시험용 창구
window.__srrun = {
  get game() { return game; }, get mode() { return mode; }, get save() { return save; }, VERSION, startRun,
  coins: () => coinsOf(player()), player,
};
