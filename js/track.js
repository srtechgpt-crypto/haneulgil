// 하늘길 배달부 — 길 만들기 (DOM 없음, node 시험·봇이 그대로 씀)
// 장애물은 줄(row) 단위: 같은 z에 세 칸(왼·가운데·오른) 각각 null | 'box' | 'fence' | 'branch'
// 공정성: 줄마다 "도달 가능한 칸 집합"을 다음 줄로 넘긴다. 집합이 비는 줄은 만들지 않는다.

export const LANE_N = 3;
export const PR = 0.3;                                  // 플레이어 반지름(m)
export const DEPTH = { box: 1.0, fence: 0.5, branch: 0.5 };
export const REACT = 0.25, SWIPE = 0.30;                // 첫 반응, 밀기 한 번(판단·밀기·손 떼기)
export const MIN_GAP = 12, GAP_TIME = 1.15;
export const VIEW = 60;                                 // 보이는 거리(m)

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const rng = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.int = (n) => Math.floor(rng() * n);
  rng.pick = (arr) => arr[Math.floor(rng() * arr.length)];
  return rng;
}

// 속도: 거리 d에서 m/s. 처음 하는 사람(first)은 0~200m ×0.8, 200~300m에 1.0까지 서서히
export function speedAt(d, first = false) {
  const base = 8 + 8 * Math.min(1, Math.max(0, d) / 2400);
  if (!first) return base;
  const m = d < 200 ? 0.8 : d < 300 ? 0.8 + 0.2 * ((d - 200) / 100) : 1;
  return base * m;
}

const half = (cell) => (cell ? DEPTH[cell] / 2 : 0);
const rowHalf = (row) => Math.max(0, ...row.cells.map(half));

// 앞 줄(prev)에서 갈 수 있던 칸 집합 R → 이번 줄(row)에서 안전하게 있을 수 있는 칸 집합
// 밀기 예산: 0.25 + 0.30 × (줄 이동 수 + 자세 동작 1) ≤ 두 줄 충돌 구간 사이 시간. 두 칸 이동은 만들지 않음(아이용)
export function reachNext(R, prevRow, row, v) {
  const prevEnd = prevRow ? prevRow.z + rowHalf(prevRow) + PR : 0;
  const out = new Set();
  const okFrom = new Set();
  for (let L2 = 0; L2 < LANE_N; L2++) {
    const cell = row.cells[L2];
    if (cell === 'box') continue;
    const start = row.z - half(cell) - PR;
    const free = (start - prevEnd) / v;
    for (const L of R) {
      const dl = Math.abs(L - L2);
      if (dl > 1) continue;
      const k = dl + (cell === 'fence' || cell === 'branch' ? 1 : 0);
      if (k === 0 || REACT + SWIPE * k <= free) { out.add(L2); okFrom.add(L); }
    }
  }
  // 앞 줄에서 있을 수 있던 **모든** 칸에서 이번 줄로 갈 길이 있어야 함(어느 칸으로 피했든 막다른 길 없음)
  for (const L of R) if (!okFrom.has(L)) return new Set();
  return out;
}

let uid = 1;
export class Track {
  // opts: {first: 처음 하는 사람(안내 줄 3개 + 느린 속도)}
  constructor(seed, opts = {}) {
    this.rng = makeRng(seed);
    this.first = !!opts.first;
    this.rows = [];        // {id, z, cells:[3], tut?:'lane'|'jump'|'slide', reach:[...]}
    this.coins = [];       // {id, z, lane, h:'ground'|'arc'|'sky', taken}
    this.items = [];       // {id, z, lane, kind:'magnet'|'shield'|'wings', taken}
    this.reach = new Set([1]);      // 출발은 가운데 칸
    this.last = null;
    this.z = 0;            // 마지막 줄 위치
    this.nextItem = 300 + this.rng.int(200);
    if (this.first) {
      this.addRow(60, [null, 'box', null], 'lane');
      this.addRow(110, ['fence', 'fence', 'fence'], 'jump');
      this.addRow(160, ['branch', 'branch', 'branch'], 'slide');
      this.z = 160;
    } else this.z = 25;
  }
  addRow(z, cells, tut) {
    const row = { id: uid++, z, cells, tut };
    const v = speedAt(z, this.first);
    const R = reachNext(this.reach, this.last, row, v);
    if (!R.size) return false;
    row.reach = [...R];
    this.rows.push(row); this.reach = R; this.last = row;
    return true;
  }
  tier(z) { return z < 300 ? 0 : z < 900 ? 1 : z < 1800 ? 2 : 3; }
  // d + VIEW + 여유까지 만든다
  ensure(d) {
    while (this.z < d + VIEW + 40) this.genRow();
    // 지나간 것 정리(뒤 20m)
    if (this.rows.length > 60) this.rows = this.rows.filter(r => r.z > d - 20);
    if (this.coins.length > 300) this.coins = this.coins.filter(c => c.z > d - 20);
    if (this.items.length > 20) this.items = this.items.filter(c => c.z > d - 20);
  }
  genRow() {
    const r = this.rng;
    const z0 = this.z;
    const t = this.tier(z0);
    const v = speedAt(z0 + 15, this.first);
    const gap = Math.max(MIN_GAP, v * GAP_TIME) + [10, 6, 3, 0][t] + r() * [6, 6, 5, 5][t];
    const z = z0 + gap;
    let ok = false;
    for (let tries = 0; tries < 8 && !ok; tries++) ok = this.addRow(z, this.pattern(t));
    if (!ok) {
      // 쉬운 줄도 같은 검사, 그래도 안 되면 빈 구간
      const lane = r.int(3);
      const cells = [null, null, null]; cells[lane] = 'fence';
      ok = this.addRow(z, cells);
    }
    this.z = z;
    // 동전: 다음에 갈 칸(도달 가능한 칸) 하나를 따라 6개 띠
    if (this.last && this.last.z === z) {
      const lane = r.pick(this.last.reach);
      const cell = this.last.cells[lane];
      if (cell === 'fence' && r() < 0.6) {
        for (let k = -1; k <= 1; k++) this.coins.push({ id: uid++, z: z + k * 1.2, lane, h: 'arc' });
      } else if (cell !== 'branch') {
        const n = 6;
        for (let k = 0; k < n; k++) this.coins.push({ id: uid++, z: z + 3 + k * 2, lane, h: 'ground' });
      }
      if (z >= this.nextItem) {
        const L = r.pick(this.last.reach);
        this.items.push({ id: uid++, z: z + gap / 2, lane: L, kind: r.pick(['magnet', 'shield', 'wings']) });
        this.nextItem = z + 300 + r.int(200);
      }
    }
  }
  pattern(t) {
    const r = this.rng;
    const cells = [null, null, null];
    const kinds = ['box', 'fence', 'branch'];
    const n = t === 0 ? 1 : t === 1 ? 1 + r.int(2) : 2 + r.int(2);
    const lanes = [0, 1, 2].sort(() => r() - 0.5).slice(0, n);
    for (const L of lanes) cells[L] = r.pick(kinds);
    if (cells.every(c => c === 'box')) cells[r.int(3)] = r() < 0.5 ? 'fence' : 'branch';
    return cells;
  }
  // 날개: d부터 길이만큼 하늘 동전
  addSky(d, len) {
    for (let z = d + 6; z < d + len; z += 2.5) this.coins.push({ id: uid++, z, lane: Math.floor(((z - d) / 7.5)) % 3, h: 'sky' });
  }
}

// 시험용: 줄 목록을 처음부터 다시 검사(도달 집합이 끝까지 비지 않는지)
export function verifyRows(rows, first = false) {
  let R = new Set([1]), prev = null;
  for (const row of rows) {
    R = reachNext(R, prev, row, speedAt(row.z, first));
    if (!R.size) return { ok: false, at: row.z };
    prev = row;
  }
  return { ok: true };
}
