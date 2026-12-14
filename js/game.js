// 하늘길 배달부 — 한 판: 3·2·1 → 달리기(규칙은 rules.js) → 끝. 그리기·효과·HUD·안내
import { newRun, step, input, speedOf, jumpHeight, laneVisual, ITEM_TIME, HEARTS } from './rules.js';
import {
  W, H, VIEW_Z, sc, sx, sy, drawSky, drawRoad, sideThings, drawSide, drawObstacle, drawCoin, coinHeight, drawItem,
  drawItemIcon, drawRunner, heart, star, roundRect, FONT,
} from './render.js';

const PLAYER_Y = 575;
const TUT_TEXT = {
  lane: ['상자는 넘을 수 없어요', '왼쪽이나 오른쪽으로 밀어요'],
  jump: ['울타리는 뛰어넘어요', '위로 밀어요'],
  slide: ['나뭇가지 밑으로 지나가요', '아래로 밀어요'],
};
const ITEM_NAME = { magnet: '자석!', shield: '방패!', wings: '날개!' };

export class Game {
  // opts: {seed, first, char}, hooks: {sfx, vibrate, onEnd({dist, coins, quit}), onTutDone()}
  constructor(opts, hooks) {
    this.opts = opts; this.hooks = hooks;
    this.st = newRun({ seed: opts.seed, first: opts.first });
    this.char = opts.char || 0;
    this.state = 'count';       // count | run | end
    this.count = 3.0;
    this.t = 0; this.runPh = 0;
    this.fx = []; this.shake = 0; this.flash = 0; this.hitFlash = 0;
    this.result = null; this.endWait = 0; this.reported = false;
    this.lastCount = 4;
    this.coinStreak = 0; this.coinGap = 0;
  }
  press(dir) {
    if (this.state !== 'run') return false;
    const ok = input(this.st, dir);
    this.flush();
    return ok;
  }
  // 멈췄다 돌아오면 3·2·1부터
  resumeCount() { if (this.state === 'run') { this.state = 'count'; this.count = 3.0; this.lastCount = 4; } }
  quit() {
    if (this.state === 'end') return;
    this.finish(true);
  }
  finish(quit) {
    this.state = 'end';
    this.result = { dist: Math.floor(this.st.d), coins: this.st.coins, quit: !!quit };
    this.endWait = quit ? 0 : 1100;
    this.reported = false;
  }
  update(dt) {
    this.t += dt / 1000;
    const s = dt / 1000;
    if (this.state === 'count') {
      this.count -= s;
      const c = Math.ceil(this.count);
      if (c !== this.lastCount && c > 0) { this.lastCount = c; this.hooks.sfx('count'); }
      if (this.count <= 0) { this.state = 'run'; this.hooks.sfx('go'); this.addText(W / 2, 330, '출발!', '#ffffff', 46); }
    } else if (this.state === 'run') {
      const paused = this.st.tut && this.st.tut.pause;
      step(this.st, s);
      if (!paused) this.runPh += s * speedOf(this.st) * 1.15;
      this.flush();
      if (this.st.over) this.finish(false);
    } else if (this.state === 'end' && !this.reported) {
      this.endWait -= dt;
      if (this.endWait <= 0) { this.reported = true; this.hooks.onEnd(this.result); }
    }
    if (this.shake > 0) this.shake -= dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    this.coinGap += s;
    for (const f of this.fx) {
      f.t += dt;
      if (f.vx !== undefined) { f.x += f.vx * s; f.y += f.vy * s; f.vy += 600 * s; }
      if (f.k === 'txt') f.y -= 40 * s;
    }
    this.fx = this.fx.filter(f => f.t < f.life);
  }
  // 규칙에서 나온 일 → 소리·효과
  flush() {
    const st = this.st;
    const px = sx(laneVisual(st), 0), py = PLAYER_Y - 70;
    for (const e of st.events) {
      if (e.k === 'lane') this.hooks.sfx('lane');
      else if (e.k === 'edge') { this.hooks.sfx('edge'); this.shake = 90; }
      else if (e.k === 'jump') this.hooks.sfx('jump');
      else if (e.k === 'slide') this.hooks.sfx('slide');
      else if (e.k === 'coin') {
        if (this.coinGap > 0.6) this.coinStreak = 0;
        this.coinStreak++; this.coinGap = 0;
        this.hooks.sfx('coin', this.coinStreak);
        const cz = Math.max(0, e.dz);
        this.fx.push({ k: 'coinfly', x: sx(e.lane, cz), y: sy(cz, coinHeight(e.h)), tx: 300, ty: 40, t: 0, life: 380 });
        for (let i = 0; i < 4; i++) this.spark(px, py, '#ffe066');
      } else if (e.k === 'hit') {
        this.hooks.sfx('hit'); this.hooks.vibrate([60, 40, 60]);
        this.shake = 320; this.hitFlash = 260;
        this.fx.push({ k: 'heartpop', i: e.hearts, t: 0, life: 700 });
        for (let i = 0; i < 12; i++) this.spark(px, py, i % 2 ? '#ff8a7a' : '#ffffff');
      } else if (e.k === 'shield') {
        this.hooks.sfx('shield'); this.hooks.vibrate(40); this.shake = 160;
        for (let i = 0; i < 14; i++) this.spark(px, py, '#9cc6ff');
        this.addText(px, py - 40, '방패가 막았어요!', '#9cc6ff', 20);
      } else if (e.k === 'item') {
        this.hooks.sfx('item'); this.hooks.vibrate(30); this.flash = 160;
        this.addText(px, py - 50, ITEM_NAME[e.kind], '#ffffff', 28);
      } else if (e.k === 'land') this.addText(px, py - 40, '사뿐!', '#ffffff', 20);
      else if (e.k === 'tut') this.hooks.sfx('tut');
      else if (e.k === 'tutDone') {
        this.hooks.sfx('good'); this.addText(W / 2, 300, '잘했어요!', '#7cf29c', 34);
        if (st.tut && !st.tut.left.length && this.hooks.onTutDone) this.hooks.onTutDone();
      } else if (e.k === 'over') { this.hooks.sfx('over'); this.hooks.vibrate(120); }
    }
    st.events.length = 0;
  }
  spark(x, y, color) {
    const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 160;
    this.fx.push({ k: 'p', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, color, t: 0, life: 500 + Math.random() * 300, s: 3 + Math.random() * 3 });
  }
  addText(x, y, text, color, size) { this.fx.push({ k: 'txt', x, y, text, color, size, t: 0, life: 900 }); }

  // ---------- 그리기 ----------
  draw(g) {
    const st = this.st, t = this.t, d = st.d;
    g.save();
    if (this.shake > 0) g.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6);
    drawSky(g, t, d);
    drawRoad(g, d);
    // 먼 것부터: 옆 장식·장애물·동전·아이템을 z로 모아서
    const list = [];
    for (const it of sideThings(d)) if (it.z > -2 && it.z < VIEW_Z) list.push({ z: it.z, f: () => drawSide(g, it, t) });
    for (const row of st.track.rows) {
      const z = row.z - d;
      if (z < -2.5 || z > VIEW_Z) continue;
      row.cells.forEach((cell, lane) => { if (cell) list.push({ z, f: () => drawObstacle(g, cell, lane, z, t) }); });
    }
    for (const c of st.track.coins) {
      if (c.taken) continue;
      const z = c.z - d;
      if (z < -1.5 || z > VIEW_Z) continue;
      list.push({ z: z - 0.01, f: () => drawCoin(g, c.lane, z, c.h, t, c.id) });
    }
    for (const it of st.track.items) {
      if (it.taken) continue;
      const z = it.z - d;
      if (z < -1.5 || z > VIEW_Z) continue;
      list.push({ z, f: () => drawItem(g, it.kind, it.lane, z, t) });
    }
    // 플레이어(z=0.3쯤)
    const blink = st.inv > 0 && Math.floor(t * 14) % 2 === 0;
    list.push({ z: 0.3, f: () => {
      if (blink) return;
      drawRunner(g, this.char, sx(laneVisual(st), 0), PLAYER_Y, sc(0), t, {
        jump: jumpHeight(st), slide: st.slideT >= 0, run: this.runPh, wings: st.wings > 0,
        lean: (st.lane - laneVisual(st)) * 1.5, shield: st.shield > 0,
      });
    } });
    list.sort((a, b) => b.z - a.z);
    for (const o of list) o.f();
    // 자석 끌림 표시
    if (st.magnet > 0) {
      g.save(); g.globalAlpha = 0.25 + 0.1 * Math.sin(t * 10); g.strokeStyle = '#ff8a9a'; g.lineWidth = 3;
      g.beginPath(); g.arc(sx(laneVisual(st), 0), PLAYER_Y - 60, 80 + Math.sin(t * 8) * 6, 0, Math.PI * 2); g.stroke(); g.restore();
    }
    this.drawFx(g);
    g.restore();
    if (this.hitFlash > 0) { g.fillStyle = `rgba(255,80,80,${0.3 * this.hitFlash / 260})`; g.fillRect(0, 0, W, H); }
    if (this.flash > 0) { g.fillStyle = `rgba(255,255,255,${0.35 * this.flash / 160})`; g.fillRect(0, 0, W, H); }
    this.drawHud(g);
    if (st.tut && st.tut.pause && this.state === 'run') this.drawTut(g, st.tut.pause);
    if (this.state === 'count') this.drawCount(g);
  }
  drawFx(g) {
    for (const f of this.fx) {
      const k = f.t / f.life;
      g.save();
      if (f.k === 'p') { g.globalAlpha = 1 - k; g.fillStyle = f.color; g.fillRect(f.x - f.s / 2, f.y - f.s / 2, f.s, f.s); }
      else if (f.k === 'txt') {
        g.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
        const sc2 = k < 0.15 ? 0.5 + k / 0.15 * 0.6 : k < 0.25 ? 1.1 - (k - 0.15) : 1;
        g.translate(f.x, f.y); g.scale(sc2, sc2);
        g.font = `900 ${f.size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 6; g.strokeStyle = 'rgba(30,60,110,0.85)'; g.strokeText(f.text, 0, 0); g.fillStyle = f.color; g.fillText(f.text, 0, 0);
      } else if (f.k === 'coinfly') {
        const e = k * k;
        g.globalAlpha = 1 - k * 0.5; g.fillStyle = '#ffcf2e';
        g.beginPath(); g.arc(f.x + (f.tx - f.x) * e, f.y + (f.ty - f.y) * e, 7 * (1 - k * 0.5), 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }
  }
  drawHud(g) {
    const st = this.st;
    g.save();
    // 위 띠
    g.fillStyle = 'rgba(30,70,120,0.35)'; roundRect(g, 10, 12, W - 20, 54, 18); g.fill();
    // 하트
    for (let i = 0; i < HEARTS; i++) {
      const pop = this.fx.find(f => f.k === 'heartpop' && f.i === i);
      const s = pop ? 1 + 0.6 * Math.sin(pop.t / pop.life * Math.PI) : 1;
      heart(g, 34 + i * 30, 39, 11 * s, i < st.hearts ? '#ff5a6e' : 'rgba(255,255,255,0.35)');
    }
    // 거리
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 28px ${FONT}`; g.lineWidth = 5; g.strokeStyle = 'rgba(20,50,90,0.6)';
    const dist = `${Math.floor(st.d)}m`;
    g.strokeText(dist, W / 2, 39); g.fillStyle = '#ffffff'; g.fillText(dist, W / 2, 39);
    // 동전
    g.fillStyle = '#ffcf2e'; g.beginPath(); g.arc(W - 96, 39, 11, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#a8700a'; g.lineWidth = 2; g.stroke();
    g.textAlign = 'left'; g.font = `900 20px ${FONT}`; g.lineWidth = 4; g.strokeStyle = 'rgba(20,50,90,0.6)';
    g.strokeText(String(st.coins), W - 80, 40); g.fillStyle = '#fff6c9'; g.fillText(String(st.coins), W - 80, 40);
    // 아이템 남은 시간
    let x = 20;
    for (const kind of ['magnet', 'shield', 'wings']) {
      const left = st[kind];
      if (left <= 0) continue;
      const k = left / ITEM_TIME[kind];
      const blink = left < 1.2 && Math.floor(this.t * 8) % 2;
      g.globalAlpha = blink ? 0.4 : 1;
      g.fillStyle = 'rgba(30,70,120,0.4)'; roundRect(g, x, 74, 96, 26, 13); g.fill();
      drawItemIcon(g, kind, x + 14, 87, 20);
      g.fillStyle = 'rgba(255,255,255,0.3)'; roundRect(g, x + 28, 83, 60, 8, 4); g.fill();
      g.fillStyle = '#ffffff'; roundRect(g, x + 28, 83, Math.max(4, 60 * k), 8, 4); g.fill();
      g.globalAlpha = 1;
      x += 104;
    }
    g.restore();
  }
  drawCount(g) {
    const c = Math.ceil(this.count);
    const k = 1 - (this.count - Math.floor(this.count));
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(20,50,90,0.25)'; g.fillRect(0, 0, W, H);
    g.translate(W / 2, 320); const s = 1.4 - 0.4 * Math.min(1, k * 3); g.scale(s, s);
    g.font = `900 96px ${FONT}`; g.lineWidth = 10; g.strokeStyle = 'rgba(20,50,90,0.8)';
    g.strokeText(String(c), 0, 0); g.fillStyle = '#ffcf4a'; g.fillText(String(c), 0, 0);
    g.restore();
  }
  drawTut(g, what) {
    const [a, b] = TUT_TEXT[what];
    g.save();
    g.fillStyle = 'rgba(20,50,90,0.35)'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(20,40,80,0.88)'; roundRect(g, 26, 128, W - 52, 92, 18); g.fill();
    g.strokeStyle = '#ffcf4a'; g.lineWidth = 3; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffffff'; g.font = `800 18px ${FONT}`; g.fillText(a, W / 2, 158);
    g.fillStyle = '#ffcf4a'; g.font = `900 24px ${FONT}`; g.fillText(b, W / 2, 192);
    // 움직이는 손가락 + 화살표
    const k = (this.t * 1.2) % 1;
    const dirs = what === 'lane' ? [[-1, 0], [1, 0]] : what === 'jump' ? [[0, -1]] : [[0, 1]];
    for (const [dx, dy] of dirs) {
      const cx = W / 2 + dx * 30, cy = 430 + dy * 10;
      g.globalAlpha = 1 - k * 0.6;
      g.fillStyle = '#ffffff';
      const hx = cx + dx * 70 * k, hy = cy + dy * 70 * k;
      g.beginPath(); g.arc(hx, hy, 18, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#2f7cf0'; g.lineWidth = 4; g.stroke();
      g.globalAlpha = 0.9; g.fillStyle = '#ffcf4a';
      const ax = cx + dx * 110, ay = cy + dy * 95;
      g.beginPath();
      if (dx) { g.moveTo(ax + dx * 18, ay); g.lineTo(ax - dx * 6, ay - 16); g.lineTo(ax - dx * 6, ay + 16); }
      else { g.moveTo(ax, ay + dy * 18); g.lineTo(ax - 16, ay - dy * 6); g.lineTo(ax + 16, ay - dy * 6); }
      g.closePath(); g.fill();
    }
    g.restore();
  }
}
