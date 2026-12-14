// 하늘길 배달부 — 저장 읽기·고치기·기록·캐릭터 (DOM 없음)
export const SAVE_KEY = 'srrun.v1';
export const SAVE_VER = 1;
export const SLOTS = 6;
export const NAME_MAX = 6;
// 캐릭터 값 — 잔액을 계산으로 구하므로 **값을 바꾸지 말 것**(바꾸면 이미 산 사람의 잔액이 바뀜)
export const CHARS = [
  { name: '꼬마 배달부', price: 0 },
  { name: '토끼', price: 200 },
  { name: '곰', price: 300 },
  { name: '고양이', price: 400 },
  { name: '펭귄', price: 500 },
  { name: '로봇', price: 700 },
];
const RUNS_KEEP = 20;
const EARN_MAX = 1e9;

export function defaultSave() { return { v: SAVE_VER, sound: true, vib: true, last: -1, players: Array(SLOTS).fill(null) }; }
export function newId() { return Math.random().toString(36).slice(2, 10).padEnd(8, '0'); }
export function newPlayer(name, id = newId()) { return { id, name, best: 0, earned: 0, owned: [0], char: 0, tut: false, runs: [] }; }

// raw → {save, readonly, backup, status:'new'|'ok'|'fixed'|'broken'|'newer'}
export function loadSave(raw) {
  if (raw == null) return { save: defaultSave(), readonly: false, backup: false, status: 'new' };
  let obj;
  try { obj = JSON.parse(raw); } catch { return { save: defaultSave(), readonly: false, backup: true, status: 'broken' }; }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { save: defaultSave(), readonly: false, backup: true, status: 'broken' };
  if (typeof obj.v === 'number' && obj.v > SAVE_VER) return { save: sanitize(obj).save, readonly: true, backup: false, status: 'newer' };
  if (obj.v !== SAVE_VER) return { save: defaultSave(), readonly: false, backup: true, status: 'broken' };
  const r = sanitize(obj);
  return { save: r.save, readonly: false, backup: r.fixed, status: r.fixed ? 'fixed' : 'ok' };
}

const isInt = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
function sanitize(obj) {
  const s = defaultSave();
  let fixed = false;
  const bad = () => { fixed = true; };
  if (typeof obj.sound === 'boolean') s.sound = obj.sound; else bad();
  if (typeof obj.vib === 'boolean') s.vib = obj.vib; else bad();
  if (Object.keys(obj).some(k => !['v', 'sound', 'vib', 'last', 'players'].includes(k))) bad();
  const ps = Array.isArray(obj.players) ? obj.players : (bad(), []);
  if (ps.length > SLOTS) bad();
  const ids = new Set(), names = new Set();
  const KEYS = ['id', 'name', 'best', 'earned', 'owned', 'char', 'tut', 'runs'];
  for (let i = 0; i < SLOTS; i++) {
    const p = ps[i];
    if (p == null) continue;
    if (typeof p !== 'object' || Array.isArray(p) || Object.keys(p).some(k => !KEYS.includes(k))) bad();
    const raw = typeof p.name === 'string' ? p.name : '';
    const name = [...raw.trim()].slice(0, NAME_MAX).join('');
    if (name !== raw) bad();
    if (!name || names.has(name)) { bad(); continue; }
    let id = typeof p.id === 'string' && /^[a-z0-9]{8}$/.test(p.id) && !ids.has(p.id) ? p.id : (bad(), newId());
    const pl = newPlayer(name, id);
    if (isInt(p.best, 0, EARN_MAX)) pl.best = p.best; else bad();
    if (isInt(p.earned, 0, EARN_MAX)) pl.earned = p.earned; else bad();
    // 가진 캐릭터: 0 포함, 0~5 정수, 중복 없이(중복으로 값이 두 번 빠지지 않게)
    const own = new Set([0]);
    if (Array.isArray(p.owned)) {
      const seen = new Set();
      for (const c of p.owned) { if (isInt(c, 0, CHARS.length - 1) && !seen.has(c)) { seen.add(c); own.add(c); } else bad(); }
      if (!seen.has(0)) bad();
    } else bad();
    pl.owned = [...own].sort((a, b) => a - b);
    if (Array.isArray(p.owned) && JSON.stringify(p.owned) !== JSON.stringify(pl.owned)) bad();   // 정렬만 달라도 원문과 다르면 백업
    if (isInt(p.char, 0, CHARS.length - 1) && own.has(p.char)) pl.char = p.char; else bad();
    if (typeof p.tut === 'boolean') pl.tut = p.tut; else bad();
    if (Array.isArray(p.runs) && p.runs.every(x => typeof x === 'string' && x.length <= 24) && p.runs.length <= RUNS_KEEP) pl.runs = p.runs.slice(); else bad();
    ids.add(id); names.add(name);
    s.players[i] = pl;
  }
  if (isInt(obj.last, -1, SLOTS - 1) && (obj.last === -1 || s.players[obj.last])) s.last = obj.last; else bad();
  return { save: s, fixed };
}

// 저장 변경 한 번: 저장소의 지금 원문(nowRaw) 위에 작업(op) 적용(보석 광산과 같은 방식)
// 돌려줌: {status:'ok', next, txt, backupRaw} | {status:'refused', base, fresh} | {status:'newer'}
export function applyOp(nowRaw, lastRaw, mem, op) {
  let base = mem, backupRaw = null, fresh = false;
  if (nowRaw != null && nowRaw !== lastRaw) {
    const r = loadSave(nowRaw);
    if (r.status === 'newer') return { status: 'newer' };
    if (r.backup) backupRaw = nowRaw;
    if (r.status !== 'broken') { base = r.save; fresh = true; }
  }
  const next = JSON.parse(JSON.stringify(base));
  if (op(next) === false) return { status: 'refused', base, fresh: fresh && !backupRaw };
  return { status: 'ok', next, txt: JSON.stringify(next), backupRaw };
}

export function checkName(save, name, exceptIdx = -1) {
  const t = (name || '').trim();
  if (!t) return '이름을 적어 주세요';
  if ([...t].length > NAME_MAX) return `이름은 ${NAME_MAX}글자까지예요`;
  if (save.players.some((p, i) => p && i !== exceptIdx && p.name === t)) return '같은 이름이 있어요';
  return null;
}
export function slotOf(save, id) { return save.players.findIndex(p => p && p.id === id); }
export function coinsOf(p) { return p ? p.earned - p.owned.reduce((a, c) => a + CHARS[c].price, 0) : 0; }

// 판 결과: runId가 이미 반영됐으면 아무 일 없음(다시 시도해도 두 번 더하지 않음)
export function recordRun(p, runId, dist, coins) {
  if (!p || p.runs.includes(runId)) return { applied: false };
  const newBest = dist > p.best;
  p.earned = Math.min(EARN_MAX, p.earned + Math.max(0, Math.floor(coins)));
  p.best = Math.max(p.best, Math.floor(dist));
  p.runs.push(runId); if (p.runs.length > RUNS_KEEP) p.runs.splice(0, p.runs.length - RUNS_KEEP);
  return { applied: true, newBest };
}
// 사기: 안 가졌고 잔액 ≥ 값이면 → 가짐 + 바로 그 캐릭터로
export function buyChar(p, c) {
  if (!p || !isInt(c, 1, CHARS.length - 1) || p.owned.includes(c) || coinsOf(p) < CHARS[c].price) return false;
  p.owned.push(c); p.owned.sort((a, b) => a - b); p.char = c;
  return true;
}
export function selectChar(p, c) {
  if (!p || !p.owned.includes(c)) return false;
  p.char = c; return true;
}
