// 하늘길 배달부 — 효과음·배경음(코드로 합성, 파일 없음)·진동
let ac = null, master = null, musicGain = null, on = true;
let musicTimer = null, musicStep = 0, nextNote = 0;
const lastPlay = {};

export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain(); master.gain.value = on ? 0.5 : 0; master.connect(ac.destination);
  musicGain = ac.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
}

export function setSound(v) {
  on = !!v;
  if (master) master.gain.value = on ? 0.5 : 0;
}
export function soundOn() { return on; }

export function suspendAudio() { if (ac && ac.state === 'running') ac.suspend(); }
export function resumeAudio() { if (ac && ac.state === 'suspended') ac.resume(); }

function tone(freq, dur, type = 'square', vol = 0.2, slide = 0, delay = 0, dest = master) {
  if (!ac || !on) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(dest);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, vol = 0.3, delay = 0) {
  if (!ac || !on) return;
  const t = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = 1800;
  s.buffer = buf; g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master);
  s.start(t);
}

/** 같은 소리가 너무 자주 나지 않게 */
function gate(name, gap) {
  const now = performance.now();
  if (lastPlay[name] && now - lastPlay[name] < gap) return false;
  lastPlay[name] = now; return true;
}

export function sfx(name, level = 1) {
  if (!ac || !on) return;
  switch (name) {
    case 'tap': tone(700, 0.05, 'sine', 0.12); break;
    case 'nope': tone(220, 0.12, 'triangle', 0.16, -60); break;
    case 'lane': tone(520, 0.05, 'sine', 0.09, 180); break;
    case 'edge': tone(180, 0.06, 'triangle', 0.1); break;
    case 'jump': tone(420, 0.18, 'square', 0.08, 500); break;
    case 'slide': noise(0.14, 0.12); tone(300, 0.12, 'triangle', 0.08, -120); break;
    case 'coin': if (gate(name, 35)) { const f = 1320 * Math.pow(2, (level % 8) / 24); tone(f, 0.07, 'square', 0.07); tone(f * 1.5, 0.09, 'sine', 0.06, 0, 0.04); } break;
    case 'hit': noise(0.25, 0.4); tone(160, 0.3, 'square', 0.16, -80); break;
    case 'shield': [1200, 900, 600].forEach((f, k) => tone(f, 0.08, 'triangle', 0.12, 0, k * 0.05)); break;
    case 'item': [784, 988, 1319].forEach((f, k) => tone(f, 0.1, 'square', 0.1, 0, k * 0.06)); break;
    case 'count': tone(660, 0.12, 'triangle', 0.16); break;
    case 'go': tone(990, 0.25, 'triangle', 0.18, 200); break;
    case 'tut': [523, 659].forEach((f, k) => tone(f, 0.12, 'sine', 0.13, 0, k * 0.08)); break;
    case 'good': [659, 784, 1047].forEach((f, k) => tone(f, 0.12, 'triangle', 0.15, 0, k * 0.07)); break;
    case 'over': [523, 440, 349, 262].forEach((f, k) => tone(f, 0.26, 'triangle', 0.17, 0, k * 0.18)); break;
    case 'best': [523, 659, 784, 1047, 1319].forEach((f, k) => tone(f, 0.18, 'square', 0.12, 0, k * 0.1)); break;
    case 'buy': [1047, 1319, 1568].forEach((f, k) => tone(f, 0.12, 'square', 0.1, 0, k * 0.07)); break;
  }
}

let vibOn = true;
export function setVibrate(v) { vibOn = !!v; }
export function vibrate(ms) {
  if (vibOn && navigator.vibrate) { try { navigator.vibrate(ms); } catch { /* 무시 */ } }
}

// 밝은 달리기 배경음(다장조 펜타토닉)
const MEL = [72, 76, 79, 76, 74, 76, 72, 69, 72, 74, 76, 79, 81, 79, 76, 74];
const BASS = [48, 48, 53, 53, 55, 55, 48, 48];
const mf = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function startMusic() {
  if (!ac || musicTimer) return;
  nextNote = ac.currentTime + 0.05;
  musicTimer = setInterval(() => {
    if (!ac || ac.state !== 'running') return;
    while (nextNote < ac.currentTime + 0.25) {
      const st = musicStep % 16;
      if (on) {
        const t = nextNote - ac.currentTime;
        tone(mf(MEL[st]), 0.22, 'triangle', 0.6, 0, t, musicGain);
        if (st % 2 === 0) tone(mf(BASS[(st / 2) % 8]), 0.3, 'triangle', 0.9, 0, t, musicGain);
      }
      musicStep++;
      nextNote += 0.2;
    }
  }, 60);
}

export function stopMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}
