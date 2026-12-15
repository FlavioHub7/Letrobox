/**
 * DEVCINE — Roteador SPA 100% em JavaScript (frontend/js/router.js)
 * Carrega dinamicamente cada tela a partir de frontend/js/pages/*.js
 */

const ROUTES = {
  '/': () => import('./pages/loginPage.js'),
  '/login': () => import('./pages/loginPage.js'),
  '/bases': () => import('./pages/basesPage.js'),
  '/dashboard': () => import('./pages/dashboardPage.js'),
  '/blogfilm': () => import('./pages/blogfilmPage.js'),
  '/perfil': () => import('./pages/perfilPage.js'),
  '/admin': () => import('./pages/adminPage.js'),
  '/terminal': () => import('./pages/terminalPage.js'),
  '/pagar': () => import('./pages/payPage.js')
};

function getCurrentRoutePath() {
  const rawHash = window.location.hash || '';
  if (!rawHash || rawHash === '#' || rawHash === '#/') return '/login';
  const clean = rawHash.replace(/^#/, '').split('?')[0];
  if (ROUTES[clean]) return clean;
  // Suporte a âncoras internas dentro da própria página (ex: #blogfilm-feed)
  return null;
}

let activeRoutePath = getCurrentRoutePath() || '/login';

async function bootRoute(routePath) {
  const loader = ROUTES[routePath] || ROUTES['/login'];
  const page = await loader();

  document.title = page.title || 'DevCine';
  document.body.className = page.bodyClass || '';
  document.body.innerHTML = page.template || '';

  // Se houver ?query=... no hash (ex: #/dashboard?query=Interestelar), expõe em window.__devcineRouteQuery
  const hashQuery = (window.location.hash || '').split('?')[1] || '';
  window.__devcineRouteQuery = hashQuery;

  await page.mount();

  // Dispara DOMContentLoaded para inicializar todos os módulos que aguardam DOM pronto
  document.dispatchEvent(new Event('DOMContentLoaded', { bubbles: true, cancelable: true }));
}

// Quando o usuário troca de rota (#/dashboard -> #/blogfilm), recarrega limpo para isolar CSS e timers
window.addEventListener('hashchange', () => {
  const nextRoute = getCurrentRoutePath();
  if (nextRoute && nextRoute !== activeRoutePath) {
    window.location.reload();
  }
});

// Helper global opcional para navegação programática
window.navigateDevCine = (route) => {
  const target = route.startsWith('#') ? route : `#${route}`;
  if (window.location.hash === target) {
    window.location.reload();
  } else {
    window.location.hash = target;
  }
};

bootRoute(activeRoutePath);
