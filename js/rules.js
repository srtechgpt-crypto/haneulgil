// 하늘길 배달부 — 달리기 규칙 (DOM 없음). 1/120초씩 고정 시간으로 계산
import { Track, speedAt, DEPTH, PR } from './track.js';

export const STEP = 1 / 120;
export const JUMP = 0.7, SLIDE = 0.7;
export const JUMP_OK = [0.084, 0.616];     // 울타리를 넘는 공중 구간(초)
export const SLIDE_OK = [0.05, 0.65];      // 가지 밑을 지나는 숙임 구간(초)
export const LANE_TIME = 0.15;             // 줄 옮기는 그림 시간(판정은 바로)
export const HEARTS = 3, INV = 1.5, SHIELD_INV = 0.6;
export const ITEM_TIME = { magnet: 8, shield: 15, wings: 6 };
export const LAND_INV = 1.0;
export const MAGNET_RANGE = 6;
export const TUT_KINDS = { lane: 'box', jump: 'fence', slide: 'branch' };

// opts: {seed, first(처음 하는 사람: 안내·느린 시작)}
export function newRun(opts) {
  const track = new Track(opts.seed, { first: !!opts.first });
  const st = {
    track, first: !!opts.first,
    d: 0, time: 0, lane: 1, laneFrom: 1, laneT: 1,
    jumpT: -1, slideT: -1,
    hearts: HEARTS, inv: 0, shield: 0, magnet: 0, wings: 0,
    coins: 0, over: false,
    hit: new Set(), events: [],
    tut: opts.first ? { left: ['lane', 'jump', 'slide'], pause: null } : null,
  };
  track.ensure(0);
  return st;
}

export function speedOf(st) { return speedAt(st.d, st.first); }
export function jumpHeight(st) {
  if (st.wings > 0) return 1;
  if (st.jumpT < 0) return 0;
  const u = st.jumpT / JUMP;
  return 4 * u * (1 - u);                    // 0~1
}
const ev = (st, e) => st.events.push(e);

// 입력: 'left' | 'right' | 'up' | 'down'. 돌려줌: 처리했으면 true
export function input(st, dir) {
  if (st.over) return false;
  if (st.tut && st.tut.pause) {
    const need = st.tut.pause;
    const okDir = need === 'lane' ? (dir === 'left' || dir === 'right') : need === 'jump' ? dir === 'up' : dir === 'down';
    if (!okDir) return false;                 // 안내 중엔 맞는 방향만
    st.tut.left = st.tut.left.filter(k => k !== need);
    st.tut.pause = null;
    ev(st, { k: 'tutDone', what: need });
    // 안내한 동작은 반드시 지금 시작(이미 점프·숙이는 중이어도 처음부터 다시) — 장애물에 딱 맞게
    if (need === 'jump') { st.slideT = -1; st.jumpT = 0; ev(st, { k: 'jump' }); return true; }
    if (need === 'slide') { st.jumpT = -1; st.slideT = 0; ev(st, { k: 'slide' }); return true; }
  }
  if (dir === 'left' || dir === 'right') {
    const to = st.lane + (dir === 'left' ? -1 : 1);
    if (to < 0 || to > 2) { ev(st, { k: 'edge' }); return false; }
    st.laneFrom = laneVisual(st); st.lane = to; st.laneT = 0;
    ev(st, { k: 'lane' });
    return true;
  }
  if (st.wings > 0) return false;
  if (dir === 'up') {
    if (st.jumpT >= 0) return false;
    st.slideT = -1; st.jumpT = 0;
    ev(st, { k: 'jump' });
    return true;
  }
  if (dir === 'down') {
    if (st.slideT >= 0) return false;
    st.jumpT = -1; st.slideT = 0;            // 공중이면 바로 내려와 숙이기
    ev(st, { k: 'slide' });
    return true;
  }
  return false;
}
export function laneVisual(st) {
  const k = Math.min(1, st.laneT);
  const e = 1 - Math.pow(1 - k, 3);
  return st.laneFrom + (st.lane - st.laneFrom) * e;
}

// 이 장애물을 그 자세(p: {jumpT, slideT, wings})로 안전하게 지나는가
function safeFor(p, cell) {
  if (p.wings > 0) return true;
  if (cell === 'fence') return p.jumpT >= JUMP_OK[0] && p.jumpT <= JUMP_OK[1];
  if (cell === 'branch') return p.slideT >= SLIDE_OK[0] && p.slideT <= SLIDE_OK[1];
  return false;
}

export function step(st, dt) {
  if (st.over) return;
  let left = Math.min(dt, 0.1);
  while (left > 1e-9 && !st.over) {
    const h = Math.min(STEP, left);
    left -= h;
    tick(st, h);
    if (st.tut && st.tut.pause) break;        // 안내 중엔 멈춤
  }
}

function tick(st, h) {
  if (st.tut && st.tut.pause) return;
  const tr = st.track;
  // 처음 안내: 아직 안 배운 종류의 안내 줄이 시작하기 좋은 거리에 오면 멈춤
  if (st.tut && st.tut.left.length) {
    const v = speedOf(st);
    for (const row of tr.rows) {
      if (!row.tut || !st.tut.left.includes(row.tut)) continue;
      const ahead = row.z - st.d;
      const at = row.tut === 'lane' ? v * 0.9 + 1.5 : v * 0.35;      // 점프·숙임은 지금 시작하면 딱 맞는 거리
      if (ahead > 0 && ahead <= at) {
        // 줄 바꾸기 안내는 상자가 내 칸에 있을 때만(이미 비켜 있으면 배운 것으로)
        if (row.tut === 'lane' && row.cells[st.lane] !== 'box') { st.tut.left = st.tut.left.filter(k => k !== 'lane'); continue; }
        st.tut.pause = row.tut; ev(st, { k: 'tut', what: row.tut, row: row.id });
        return;
      }
    }
  }
  const v = speedOf(st);
  const prev = st.d;
  const pose0 = { jumpT: st.jumpT, slideT: st.slideT, wings: st.wings };   // 틱 시작 자세
  st.d += v * h;
  st.time += h;
  if (st.laneT < 1) st.laneT += h / LANE_TIME;
  if (st.jumpT >= 0) { st.jumpT += h; if (st.jumpT >= JUMP) st.jumpT = -1; }
  if (st.slideT >= 0) { st.slideT += h; if (st.slideT >= SLIDE) st.slideT = -1; }
  if (st.inv > 0) st.inv = Math.max(0, st.inv - h);
  if (st.magnet > 0) st.magnet = Math.max(0, st.magnet - h);
  if (st.shield > 0) st.shield = Math.max(0, st.shield - h);
  if (st.wings > 0) {
    st.wings = Math.max(0, st.wings - h);
    if (st.wings === 0) { st.inv = Math.max(st.inv, LAND_INV); ev(st, { k: 'land' }); }
  }
  tr.ensure(st.d);
  // 장애물: 내 칸의 충돌 구간 [z−깊이/2−PR, z+깊이/2+PR] 안에 있으면 자세 검사
  for (const row of tr.rows) {
    if (row.z - 2 > st.d) break;
    const cell = row.cells[st.lane];
    if (!cell) continue;
    const a = row.z - DEPTH[cell] / 2 - PR, b = row.z + DEPTH[cell] / 2 + PR;
    if (st.d < a || prev > b) continue;
    const key = row.id * 3 + st.lane;
    if (st.hit.has(key)) continue;
    // 틱 안에서 들어오면 끝 자세, 나가면 시작 자세, 안에 있으면 둘 다 안전해야 함(자세가 바뀌는 순간을 놓치지 않게)
    const entering = prev < a, leaving = st.d > b;
    const pose1 = { jumpT: st.jumpT, slideT: st.slideT, wings: st.wings };
    const safe = entering && leaving ? safeFor(pose0, cell) && safeFor(pose1, cell)
      : entering ? safeFor(pose1, cell) : leaving ? safeFor(pose0, cell) : safeFor(pose0, cell) && safeFor(pose1, cell);
    if (safe) continue;
    st.hit.add(key);
    if (st.inv > 0) continue;
    if (st.shield > 0) { st.shield = 0; st.inv = SHIELD_INV; ev(st, { k: 'shield', cell }); continue; }
    st.hearts--; st.inv = INV;
    ev(st, { k: 'hit', cell, hearts: st.hearts });
    if (st.hearts <= 0) { st.over = true; ev(st, { k: 'over' }); return; }
  }
  // 동전
  for (const c of tr.coins) {
    if (c.taken) continue;
    const dz = c.z - st.d;
    if (dz > MAGNET_RANGE + 1) continue;      // 하늘 동전이 뒤에 붙으므로 z 순서가 아님
    if (dz < -1) continue;
    let got = false;
    if (st.magnet > 0 && c.h !== 'sky' && dz <= MAGNET_RANGE && dz >= -0.5) got = true;
    else if (c.lane === st.lane && Math.abs(dz) < 0.6) {
      if (c.h === 'sky') got = st.wings > 0;
      else if (c.h === 'arc') got = true;
      else got = st.wings === 0;
    } else if (c.h === 'sky' && st.wings > 0 && st.magnet > 0 && dz <= MAGNET_RANGE && dz >= -0.5) got = true;
    if (got) { c.taken = true; st.coins++; ev(st, { k: 'coin', id: c.id, lane: c.lane, h: c.h, dz }); }
  }
  // 아이템
  for (const it of tr.items) {
    if (it.taken) continue;
    const dz = it.z - st.d;
    if (dz > 2) continue;
    if (dz < -1) continue;
    if (it.lane === st.lane && Math.abs(dz) < 0.8) {
      it.taken = true;
      st[it.kind] = ITEM_TIME[it.kind];
      if (it.kind === 'wings') { st.jumpT = -1; st.slideT = -1; tr.addSky(st.d, speedOf(st) * ITEM_TIME.wings); }
      ev(st, { k: 'item', kind: it.kind });
    }
  }
}

export function result(st) { return { dist: Math.floor(st.d), coins: st.coins }; }
