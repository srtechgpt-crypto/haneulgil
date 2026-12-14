// 하늘길 배달부 — 오프라인 저장. 배포마다 CACHE 이름(=js/ui.js VERSION)을 꼭 올린다.
// 새 버전은 받아 두고, 화면이 첫 화면일 때만 새로고침(달리는 중엔 안 바뀜). 지우는 캐시는 이 앱 경로의 srrun- 것만.
const PREFIX = 'srrun-' + new URL(self.registration.scope).pathname + '-';
const CACHE = PREFIX + '1.0.1';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'js/ui.js', 'js/core.js', 'js/rules.js', 'js/track.js', 'js/game.js', 'js/render.js', 'js/audio.js',
  'icons/icon-192.png', 'icons/icon-512.png',
  'img/sky.jpg',
  'img/boy_run1.png', 'img/boy_run2.png', 'img/boy_jump.png', 'img/boy_slide.png', 'img/boy_face.png',
  'img/bunny_run1.png', 'img/bunny_run2.png', 'img/bunny_jump.png', 'img/bunny_slide.png', 'img/bunny_face.png',
  'img/bear_run1.png', 'img/bear_run2.png', 'img/bear_jump.png', 'img/bear_slide.png', 'img/bear_face.png',
  'img/cat_run1.png', 'img/cat_run2.png', 'img/cat_jump.png', 'img/cat_slide.png', 'img/cat_face.png',
  'img/penguin_run1.png', 'img/penguin_run2.png', 'img/penguin_jump.png', 'img/penguin_slide.png', 'img/penguin_face.png',
  'img/robot_run1.png', 'img/robot_run2.png', 'img/robot_jump.png', 'img/robot_slide.png', 'img/robot_face.png',
];
// 앱 파일은 하나라도 못 받으면 설치 실패(옛 버전 유지). 그림은 못 받아도 설치는 하고, 그 캐릭터만 코드 그림으로 그림
self.addEventListener('install', (e) => {
  const core = FILES.filter((f) => !f.startsWith('img/'));
  const art = FILES.filter((f) => f.startsWith('img/'));
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(core).then(() =>
    Promise.all(art.map((f) => c.add(f).catch(() => null))))));
});
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
