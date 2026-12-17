/* Service worker do Padrão Softclyn.
   Guarda só os arquivos estáticos do site. Nenhum dado de paciente.
   Estratégia: network-first com espera de 3s; se a rede falhar ou demorar, usa o cache.
   vendor/* (pdf.js, tesseract.js, modelo de português): não entra no precache; é guardado na 1ª
   utilização (cache-first, cache próprio versionado) para a transcrição de exames funcionar offline. */
var CACHE = 'padrao-softclyn-v8';
var CACHE_VENDOR = 'padrao-softclyn-vendor-v1';
var TIMEOUT = 3000;
var PRECACHE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function(event) {
  event.waitUntil((async function() {
    var cache = await caches.open(CACHE);
    await Promise.all(PRECACHE.map(async function(u) {
      var res = await fetch(u, { cache: 'no-store' });
      if (!res || !res.ok) throw new Error('falha ao guardar ' + u);
      await cache.put(u, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function(event) {
  event.waitUntil((async function() {
    var keys = await caches.keys();
    await Promise.all(keys.map(function(k) {
      if (k !== CACHE && k !== CACHE_VENDOR) return caches.delete(k);
    }));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', function(event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (/\/vendor\//.test(url.pathname)) { event.respondWith(vendorCacheFirst(req)); return; }
  event.respondWith(networkFirst(req));
});

function buscarComTimeout(request, ms) {
  var ctrl = new AbortController();
  var tid = setTimeout(function() { ctrl.abort(); }, ms);
  return fetch(request, { cache: 'no-store', signal: ctrl.signal }).finally(function() {
    clearTimeout(tid);
  });
}

async function doCache(cache, request, response) {
  await cache.put(request, response.clone());
  try {
    var url = new URL(request.url);
    var path = url.pathname;
    if (path.endsWith('/') || /\/padrao-softclyn\/?$/.test(path)) {
      await cache.put(new URL('index.html', url.href.endsWith('/') ? url.href : url.href + '/').href, response.clone());
    }
  } catch (e) {}
}

async function networkFirst(request) {
  var cache = await caches.open(CACHE);
  try {
    var res = await buscarComTimeout(request, TIMEOUT);
    if (res && res.ok) {
      await doCache(cache, request, res);
      return res;
    }
  } catch (e) {}
  var cached = await cache.match(request);
  if (cached) return cached;
  if (request.mode === 'navigate') {
    cached = await cache.match('./index.html') || await cache.match('./') || await cache.match('index.html');
    if (cached) return cached;
  }
  return fetch(request, { cache: 'no-store' });
}

// bibliotecas grandes e imutáveis: cache primeiro; só baixa na 1ª vez
async function vendorCacheFirst(request) {
  var cache = await caches.open(CACHE_VENDOR);
  var cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;
  var res = await fetch(request);
  if (res && res.ok && res.status === 200) await cache.put(request, res.clone());
  return res;
}
