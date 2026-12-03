const CACHE_NAME = 'devcine-pwa-v11';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './dashboard.html',
  './blogfilm.html',
  './perfil.html',
  './terminal-legado.html',
  './offline.html',
  './manifest.json',
  './favicon.svg',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

// Instalação do Service Worker & Precache do App Shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[DevCine SW] Fazendo pré-cache dos arquivos essenciais...');
      return cache.addAll(PRECACHE_ASSETS).catch((err) => {
        console.warn('[DevCine SW] Aviso durante pré-cache:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

// Ativação do Service Worker & Limpeza de caches antigos
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            console.log('[DevCine SW] Removendo cache obsoleto:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Interceptação de requisições com estratégias inteligentes
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Não intercepta requisições de outros esquemas (como chrome-extension://)
  if (!url.protocol.startsWith('http')) return;

  // Em ambiente local de desenvolvimento, busca sempre direto da rede para evitar cache antigo
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
    return;
  }

  // 1. Navegações de página (HTML): Network-first com fallback para Cache e offline.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          // Salva página visitada no cache para leitura offline
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(async () => {
          // Se falhou e está offline, tenta carregar do cache
          const cachedResponse = await caches.match(request);
          if (cachedResponse) return cachedResponse;
          // Se nem no cache existir, exibe a tela elegante de offline
          return caches.match('./offline.html');
        })
    );
    return;
  }

  // 2. CSS e JS locais: Network-first (sempre entrega alterações novas imediatamente, fallback offline para cache)
  const isCodeLocal = url.origin === self.location.origin &&
    (request.destination === 'style' ||
     request.destination === 'script' ||
     url.pathname.includes('/css/') ||
     url.pathname.includes('/js/') ||
     url.pathname.endsWith('.css') ||
     url.pathname.endsWith('.js'));

  if (isCodeLocal) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // 3. Imagens e Fontes Locais: Stale-While-Revalidate
  const isStaticLocal = url.origin === self.location.origin && 
    (request.destination === 'image' || 
     request.destination === 'font' ||
     url.pathname.includes('/assets/'));

  if (isStaticLocal) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const fetchPromise = fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
          }
          return networkResponse;
        }).catch(() => {
          // Se offline e falhar o fetch de imagem, tenta imagem de fallback
          if (request.destination === 'image') {
            return caches.match('/assets/images/popcorn_soda.jpg');
          }
        });

        return cachedResponse || fetchPromise;
      })
    );
    return;
  }

  // 3. Chamadas de API externas (OMDb, Supabase, Google Translate): Network-first com timeout
  event.respondWith(
    fetch(request)
      .then((response) => response)
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        // Retorna resposta vazia ou erro controlado em vez de falha não tratada
        return new Response(JSON.stringify({ error: 'offline', offline: true }), {
          headers: { 'Content-Type': 'application/json' },
          status: 503
        });
      })
  );
});
