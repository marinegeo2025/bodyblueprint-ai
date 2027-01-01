// Use current pages when online. Keep only same-origin static resources for offline use.
const CACHE = 'bodyblueprint-cache-v6';
const files = ['index.html','today.html','bmr.html','weight.html','meals.html','chat.html',
  'unlock.html','app.js','energy.js','landing.js','today.js','plan.js','weight.js','chat.js',
  'meals.js','log.js','styles.css','landing.css','manifest.json','mark.svg','icon-small.png',
  'icon.png','apple-touch-icon.png','maskable-192.png','maskable-512.png','favicon.ico','favicon-32.png',
  'bb2025.png','400Regular.woff','700Bold.woff','700Bold_Italic.woff','coast.webp'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(c=>c.addAll(files))));
self.addEventListener('activate', event => event.waitUntil(Promise.all(
  ['bodyblueprint-cache-v1','bodyblueprint-cache-v2','bodyblueprint-cache-v3','bodyblueprint-cache-v4','bodyblueprint-cache-v5'].map(key=>caches.delete(key))
)));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const name = url.pathname.split('/').pop() || 'index.html';
  if (!files.includes(name)) return;
  event.respondWith(fetch(event.request).catch(() => caches.open(CACHE).then(c=>c.match(name))));
});
