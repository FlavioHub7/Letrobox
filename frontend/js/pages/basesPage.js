import {
  TENANT_UNITS,
  getCurrentSessionUser,
  hasSuperAdminAccess,
  canAccessTenant,
  getActiveTenant,
  setActiveTenant,
  getUserProfile
} from '../db.js';

export const title = 'DevCine — Escolha sua Base';
export const bodyClass = 'bases-body';

export const template = `
  <style>
    body.bases-body {
      margin: 0;
      min-height: 100vh;
      background-color: #060a13;
      background-image:
        radial-gradient(ellipse 65% 45% at 50% 0%, rgba(37, 99, 235, 0.14), transparent 70%),
        linear-gradient(rgba(255, 255, 255, 0.024) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255, 255, 255, 0.024) 1px, transparent 1px);
      background-size: 100% 100%, 34px 34px, 34px 34px;
      color: #f8fafc;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      display: flex;
      flex-direction: column;
      -webkit-font-smoothing: antialiased;
    }

    .bases-topbar {
      width: 100%;
      max-width: 1220px;
      margin: 0 auto;
      padding: 1.15rem 1.75rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      box-sizing: border-box;
    }

    .bases-brand {
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
      text-decoration: none;
      color: #ffffff;
      font-family: 'Outfit', sans-serif;
      font-weight: 800;
      font-size: 1.15rem;
      letter-spacing: -0.02em;
    }

    .bases-brand-icon {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: linear-gradient(135deg, #2563eb, #1d4ed8);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
      box-shadow: 0 8px 20px rgba(37, 99, 235, 0.35);
    }

    .bases-brand .highlight {
      color: #60a5fa;
    }

    .bases-user-wrap {
      position: relative;
    }

    .bases-user-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
      padding: 0.36rem 0.85rem 0.36rem 0.4rem;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.78);
      border: 1px solid rgba(255, 255, 255, 0.11);
      color: #f1f5f9;
      font-family: inherit;
      font-size: 0.84rem;
      font-weight: 600;
      cursor: pointer;
      backdrop-filter: blur(12px);
      transition: all 0.2s ease;
    }

    .bases-user-pill:hover {
      background: rgba(30, 41, 59, 0.9);
      border-color: rgba(255, 255, 255, 0.22);
    }

    .bases-user-avatar {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: linear-gradient(135deg, #334155, #1e293b);
      color: #ffffff;
      font-size: 0.78rem;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }

    .bases-user-avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .bases-user-menu {
      position: absolute;
      top: calc(100% + 8px);
      right: 0;
      width: 210px;
      background: rgba(13, 18, 30, 0.96);
      border: 1px solid rgba(255, 255, 255, 0.11);
      border-radius: 14px;
      padding: 0.45rem;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.7);
      backdrop-filter: blur(18px);
      z-index: 40;
    }

    .bases-user-menu.hidden {
      display: none !important;
    }

    .bases-user-menu-btn {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 0.55rem;
      padding: 0.58rem 0.75rem;
      border: none;
      border-radius: 9px;
      background: transparent;
      color: #e2e8f0;
      font-family: inherit;
      font-size: 0.83rem;
      font-weight: 600;
      cursor: pointer;
      text-align: left;
      transition: background 0.15s ease;
    }

    .bases-user-menu-btn:hover {
      background: rgba(255, 255, 255, 0.08);
    }

    .bases-user-menu-btn.danger {
      color: #fb7185;
    }

    /* Banner toast estilo Onity no canto superior direito */
    .bases-toast-pill {
      position: fixed;
      top: 16px;
      right: 18px;
      z-index: 50;
      display: inline-flex;
      align-items: center;
      gap: 0.55rem;
      padding: 0.62rem 0.95rem;
      border-radius: 10px;
      background: rgba(11, 20, 22, 0.94);
      border: 1px solid rgba(16, 185, 129, 0.45);
      border-left: 3px solid #10b981;
      color: #ecfdf5;
      font-size: 0.8rem;
      font-weight: 600;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.55);
      animation: basesFadeIn 0.28s ease;
    }

    .bases-toast-pill.hidden {
      display: none !important;
    }

    .bases-toast-close {
      background: transparent;
      border: none;
      color: #94a3b8;
      cursor: pointer;
      font-size: 1rem;
      line-height: 1;
      padding: 0 0 0 6px;
    }

    .bases-main {
      width: 100%;
      max-width: 1020px;
      margin: 1.5rem auto 3rem;
      padding: 0 1.5rem;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      align-items: center;
    }

    .bases-eyebrow {
      font-size: 0.72rem;
      font-weight: 800;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: #60a5fa;
      margin-bottom: 0.45rem;
      text-align: center;
    }

    .bases-heading {
      font-family: 'Outfit', sans-serif;
      font-size: clamp(1.8rem, 3.5vw, 2.35rem);
      font-weight: 800;
      letter-spacing: -0.025em;
      color: #ffffff;
      margin: 0 0 1.35rem;
      text-align: center;
    }

    /* Tabs Segmented Control (Bases / Atalhos) */
    .bases-tabs-bar {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 5px;
      border-radius: 14px;
      background: rgba(15, 23, 42, 0.82);
      border: 1px solid rgba(255, 255, 255, 0.09);
      margin-bottom: 1.15rem;
    }

    .bases-tab-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.52rem 1.05rem;
      border: none;
      border-radius: 10px;
      background: transparent;
      color: #94a3b8;
      font-family: inherit;
      font-size: 0.85rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .bases-tab-btn:hover {
      color: #f8fafc;
    }

    .bases-tab-btn.active {
      background: linear-gradient(135deg, #2563eb, #1d4ed8);
      color: #ffffff;
      box-shadow: 0 6px 18px rgba(37, 99, 235, 0.35);
    }

    .bases-tab-count {
      font-size: 0.72rem;
      font-weight: 700;
      padding: 1px 7px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.16);
      color: inherit;
    }

    /* Busca */
    .bases-search-wrap {
      position: relative;
      width: 100%;
      max-width: 340px;
      margin-bottom: 1.75rem;
    }

    .bases-search-icon {
      position: absolute;
      left: 13px;
      top: 50%;
      transform: translateY(-50%);
      color: #64748b;
      pointer-events: none;
    }

    .bases-search-input {
      width: 100%;
      box-sizing: border-box;
      padding: 0.68rem 0.95rem 0.68rem 2.4rem;
      border-radius: 12px;
      background: rgba(13, 19, 33, 0.88);
      border: 1px solid rgba(255, 255, 255, 0.09);
      color: #f8fafc;
      font-family: inherit;
      font-size: 0.86rem;
      outline: none;
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }

    .bases-search-input::placeholder {
      color: #64748b;
    }

    .bases-search-input:focus {
      border-color: rgba(59, 130, 246, 0.65);
      box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.18);
    }

    /* Grid de Cards 3 Colunas */
    .bases-grid {
      width: 100%;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
      gap: 1.1rem;
    }

    .bases-grid.hidden {
      display: none !important;
    }

    .base-card {
      background: rgba(14, 20, 34, 0.88);
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 16px;
      padding: 1.15rem 1.15rem 1rem;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 1.05rem;
      box-shadow: 0 16px 38px rgba(0, 0, 0, 0.42);
      transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.22s ease, box-shadow 0.22s ease;
    }

    .base-card:hover {
      transform: translateY(-3px);
      border-color: rgba(96, 165, 250, 0.4);
      box-shadow: 0 22px 46px rgba(0, 0, 0, 0.56);
    }

    .base-card.is-matriz {
      border-color: rgba(251, 191, 36, 0.35);
      background:
        radial-gradient(100% 90% at 100% 0%, rgba(251, 191, 36, 0.08), transparent 60%),
        rgba(14, 20, 34, 0.92);
    }

    .base-card.is-matriz:hover {
      border-color: rgba(251, 191, 36, 0.65);
    }

    .base-card-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.75rem;
    }

    .base-card-ident {
      display: flex;
      align-items: center;
      gap: 0.85rem;
      min-width: 0;
    }

    .base-monogram {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'Outfit', sans-serif;
      font-size: 0.95rem;
      font-weight: 800;
      color: #ffffff;
      flex-shrink: 0;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
    }

    .base-title-wrap {
      min-width: 0;
    }

    .base-title {
      font-family: 'Outfit', sans-serif;
      font-size: 0.98rem;
      font-weight: 700;
      color: #ffffff;
      margin: 0 0 0.35rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .base-meta-row {
      display: flex;
      align-items: center;
      gap: 0.45rem;
      flex-wrap: wrap;
    }

    .base-status-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 0.7rem;
      font-weight: 700;
      color: #34d399;
      background: rgba(16, 185, 129, 0.14);
      border: 1px solid rgba(16, 185, 129, 0.28);
      border-radius: 999px;
      padding: 2px 8px;
    }

    .base-status-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #34d399;
    }

    .base-genre-text {
      font-size: 0.74rem;
      color: #94a3b8;
      font-weight: 500;
    }

    .base-admin-pill {
      font-size: 0.64rem;
      font-weight: 800;
      color: #fde68a;
      background: rgba(251, 191, 36, 0.16);
      border: 1px solid rgba(251, 191, 36, 0.38);
      border-radius: 999px;
      padding: 2px 7px;
      letter-spacing: 0.04em;
    }

    .base-gear-btn {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      border: 1px solid transparent;
      background: transparent;
      color: #64748b;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
      transition: all 0.2s ease;
    }

    .base-gear-btn:hover {
      color: #e2e8f0;
      background: rgba(255, 255, 255, 0.06);
      border-color: rgba(255, 255, 255, 0.1);
    }

    .base-db-line {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.71rem;
      color: #64748b;
      margin-top: 0.25rem;
    }

    .base-card-actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.6rem;
    }

    .base-btn-secondary {
      height: 38px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: #cbd5e1;
      font-family: inherit;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.4rem;
      transition: all 0.2s ease;
    }

    .base-btn-secondary:hover {
      background: rgba(255, 255, 255, 0.09);
      color: #ffffff;
      border-color: rgba(255, 255, 255, 0.2);
    }

    .base-btn-primary {
      height: 38px;
      border-radius: 10px;
      background: linear-gradient(135deg, #2563eb, #1d4ed8);
      border: 1px solid rgba(147, 197, 253, 0.25);
      color: #ffffff;
      font-family: inherit;
      font-size: 0.82rem;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.4rem;
      box-shadow: 0 8px 20px rgba(37, 99, 235, 0.32);
      transition: all 0.2s ease;
    }

    .base-btn-primary:hover {
      background: linear-gradient(135deg, #3b82f6, #2563eb);
      transform: translateY(-1px);
      box-shadow: 0 12px 26px rgba(37, 99, 235, 0.45);
    }

    .bases-footer-note {
      margin-top: 1.5rem;
      font-size: 0.78rem;
      color: #64748b;
      text-align: center;
    }

    .bases-empty {
      grid-column: 1 / -1;
      text-align: center;
      padding: 2.5rem 1rem;
      color: #94a3b8;
      background: rgba(14, 20, 34, 0.6);
      border: 1px dashed rgba(255, 255, 255, 0.1);
      border-radius: 16px;
    }

    @keyframes basesFadeIn {
      from { opacity: 0; transform: translateY(-6px); }
      to { opacity: 1; transform: translateY(0); }
    }
  </style>

  <!-- Barra Superior -->
  <header class="bases-topbar">
    <a href="#/bases" class="bases-brand">
      <span class="bases-brand-icon">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="2" y="2" width="20" height="20" rx="4"></rect>
          <path d="M7 2v20M17 2v20M2 12h20"></path>
        </svg>
      </span>
      <span>DEV<span class="highlight">CINE</span></span>
    </a>

    <div class="bases-user-wrap">
      <button type="button" class="bases-user-pill" id="bases-user-pill">
        <span class="bases-user-avatar" id="bases-user-avatar">U</span>
        <span id="bases-user-name">@usuario</span>
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="6 9 12 15 18 9"></polyline></svg>
      </button>

      <div class="bases-user-menu hidden" id="bases-user-menu">
        <button type="button" class="bases-user-menu-btn" id="bases-menu-perfil">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
          <span>Meu Perfil</span>
        </button>
        <button type="button" class="bases-user-menu-btn danger" id="bases-menu-logout">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
          <span>Sair da Conta</span>
        </button>
      </div>
    </div>
  </header>

  <!-- Toast de bases encontradas -->
  <div class="bases-toast-pill hidden" id="bases-toast-pill">
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#10b981" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><polyline points="9 12 11 14 15 10"></polyline></svg>
    <span id="bases-toast-text">3 base(s) encontrada(s)</span>
    <button type="button" class="bases-toast-close" id="bases-toast-close" aria-label="Fechar aviso">&times;</button>
  </div>

  <!-- Conteúdo Central -->
  <main class="bases-main">
    <span class="bases-eyebrow">SUAS BASES</span>
    <h1 class="bases-heading">Escolha sua base</h1>

    <!-- Abas Bases / Atalhos -->
    <div class="bases-tabs-bar" role="tablist">
      <button type="button" class="bases-tab-btn active" id="tab-btn-bases" data-tab="bases">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path></svg>
        <span>Bases</span>
        <span class="bases-tab-count" id="bases-count-badge">3</span>
      </button>
      <button type="button" class="bases-tab-btn" id="tab-btn-atalhos" data-tab="atalhos">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect></svg>
        <span>Atalhos</span>
        <span class="bases-tab-count">4</span>
      </button>
    </div>

    <!-- Barra de Busca -->
    <div class="bases-search-wrap" id="bases-search-wrap">
      <svg class="bases-search-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2">
        <circle cx="11" cy="11" r="8"></circle>
        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
      </svg>
      <input type="search" id="bases-search-input" class="bases-search-input" placeholder="Buscar bases...">
    </div>

    <!-- Grid de Bases -->
    <section class="bases-grid" id="bases-cards-grid"></section>

    <!-- Grid de Atalhos -->
    <section class="bases-grid hidden" id="atalhos-cards-grid"></section>

    <div class="bases-footer-note" id="bases-footer-note">Página 1 de 1 • 3 bases</div>
  </main>
`;

const UNIT_STYLE_MAP = {
  devcine: {
    monogram: 'DM',
    gradient: 'linear-gradient(135deg, #f59e0b, #d97706)',
    toolLabel: 'Sede Admin'
  },
  'devcine-iraja': {
    monogram: 'DI',
    gradient: 'linear-gradient(135deg, #0d9488, #0f766e)',
    toolLabel: 'Ação & Terror'
  },
  'devcine-olaria': {
    monogram: 'DO',
    gradient: 'linear-gradient(135deg, #db2777, #9d174d)',
    toolLabel: 'Comédia & Drama'
  },
  'devcine-ramos': {
    monogram: 'DR',
    gradient: 'linear-gradient(135deg, #4f46e5, #3730a3)',
    toolLabel: 'Suspense & Heróis'
  }
};

export async function mount() {
  const sessionUser = getCurrentSessionUser();
  if (!sessionUser || !sessionUser.isLoggedIn) {
    window.location.hash = '#/login';
    return;
  }

  const isSuper = hasSuperAdminAccess(sessionUser);
  const currentActive = getActiveTenant(sessionUser);

  // Preenche topo com nome e avatar do usuário
  const userAvatarEl = document.getElementById('bases-user-avatar');
  const userNameEl = document.getElementById('bases-user-name');
  const cleanHandle = String(sessionUser.username || '').replace(/^@/, '');
  if (userNameEl) userNameEl.textContent = sessionUser.displayName || `@${cleanHandle}`;
  if (userAvatarEl) {
    userAvatarEl.textContent = (cleanHandle.charAt(0) || 'U').toUpperCase();
  }

  getUserProfile(sessionUser.username).then((profile) => {
    if (!profile) return;
    if (userNameEl && (profile.displayName || profile.name)) {
      userNameEl.textContent = profile.displayName || profile.name;
    }
    const avatar = profile.avatarUrl || profile.avatar || '';
    if (userAvatarEl && (avatar.startsWith('http') || avatar.startsWith('data:image'))) {
      userAvatarEl.innerHTML = `<img src="${avatar}" alt="${cleanHandle}">`;
    }
  }).catch(() => {});

  // Menu do usuário no topo
  const userPill = document.getElementById('bases-user-pill');
  const userMenu = document.getElementById('bases-user-menu');
  const btnMenuPerfil = document.getElementById('bases-menu-perfil');
  const btnMenuLogout = document.getElementById('bases-menu-logout');

  if (userPill && userMenu) {
    userPill.addEventListener('click', (e) => {
      e.stopPropagation();
      userMenu.classList.toggle('hidden');
    });
    document.addEventListener('click', () => {
      userMenu.classList.add('hidden');
    });
  }

  if (btnMenuPerfil) {
    btnMenuPerfil.addEventListener('click', () => {
      window.location.hash = '#/perfil';
    });
  }

  if (btnMenuLogout) {
    btnMenuLogout.addEventListener('click', () => {
      localStorage.removeItem('devcine_user');
      sessionStorage.removeItem('devcine_user');
      localStorage.removeItem('lexcine_user');
      sessionStorage.removeItem('lexcine_user');
      localStorage.removeItem('devcine_active_tenant');
      window.location.hash = '#/login';
    });
  }

  // Lista de bases acessíveis conforme papel do usuário
  const accessibleUnits = Object.values(TENANT_UNITS).filter((u) => canAccessTenant(u.slug, sessionUser));

  const basesGrid = document.getElementById('bases-cards-grid');
  const atalhosGrid = document.getElementById('atalhos-cards-grid');
  const searchInput = document.getElementById('bases-search-input');
  const searchWrap = document.getElementById('bases-search-wrap');
  const countBadge = document.getElementById('bases-count-badge');
  const footerNote = document.getElementById('bases-footer-note');

  const toastPill = document.getElementById('bases-toast-pill');
  const toastText = document.getElementById('bases-toast-text');
  const toastClose = document.getElementById('bases-toast-close');

  if (countBadge) countBadge.textContent = accessibleUnits.length;
  if (toastPill && toastText) {
    toastText.textContent = `${accessibleUnits.length} base(s) encontrada(s)`;
    toastPill.classList.remove('hidden');
    const hideTimer = setTimeout(() => toastPill.classList.add('hidden'), 4500);
    if (toastClose) {
      toastClose.addEventListener('click', () => {
        clearTimeout(hideTimer);
        toastPill.classList.add('hidden');
      });
    }
  }

  function renderBases(query = '') {
    if (!basesGrid) return;
    const q = query.trim().toLowerCase();
    const list = accessibleUnits.filter((u) => {
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.subtitle.toLowerCase().includes(q) ||
        u.dbName.toLowerCase().includes(q) ||
        u.slug.toLowerCase().includes(q)
      );
    });

    if (footerNote) {
      footerNote.textContent = `Página 1 de 1 • ${list.length} base${list.length === 1 ? '' : 's'}`;
    }

    if (list.length === 0) {
      basesGrid.innerHTML = `<div class="bases-empty">Nenhuma base encontrada para "${query}".</div>`;
      return;
    }

    basesGrid.innerHTML = list.map((u) => {
      const styleCfg = UNIT_STYLE_MAP[u.slug] || UNIT_STYLE_MAP['devcine-iraja'];
      const isCurrent = currentActive.slug === u.slug;
      return `
        <article class="base-card ${u.isMatriz ? 'is-matriz' : ''}" data-slug="${u.slug}">
          <div class="base-card-top">
            <div class="base-card-ident">
              <div class="base-monogram" style="background: ${styleCfg.gradient};">${styleCfg.monogram}</div>
              <div class="base-title-wrap">
                <h2 class="base-title">${u.name}</h2>
                <div class="base-meta-row">
                  <span class="base-status-pill">
                    <span class="base-status-dot"></span>
                    Ativa
                  </span>
                  <span class="base-genre-text">${u.subtitle}</span>
                  ${u.isMatriz ? '<span class="base-admin-pill">SUPER ADMIN</span>' : ''}
                </div>
                <div class="base-db-line">base: ${u.dbName}${isCurrent ? ' • atual' : ''}</div>
              </div>
            </div>
            <button type="button" class="base-gear-btn" data-access-slug="${u.slug}" title="Abrir ${u.name}">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="3"></circle>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
              </svg>
            </button>
          </div>

          <div class="base-card-actions">
            <button type="button" class="base-btn-secondary" data-preview-slug="${u.slug}">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg>
              <span>${u.isMatriz && isSuper ? 'Catálogo Total' : 'Gêneros'}</span>
            </button>
            <button type="button" class="base-btn-primary" data-access-slug="${u.slug}">
              <span>Acessar</span>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"></polyline></svg>
            </button>
          </div>
        </article>
      `;
    }).join('');

    basesGrid.querySelectorAll('[data-access-slug]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slug = btn.getAttribute('data-access-slug');
        const res = setActiveTenant(slug, sessionUser);
        if (res.accessDenied) return;
        window.location.hash = '#/dashboard';
      });
    });

    basesGrid.querySelectorAll('[data-preview-slug]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slug = btn.getAttribute('data-preview-slug');
        const unit = TENANT_UNITS[slug];
        if (!unit || !toastPill || !toastText) return;
        toastText.textContent = `${unit.name} (${unit.dbName}): ${unit.subtitle}`;
        toastPill.classList.remove('hidden');
      });
    });
  }

  function renderShortcuts() {
    if (!atalhosGrid) return;
    const shortcuts = [
      {
        title: 'Meu Perfil',
        desc: 'Editar avatar, cor da capa e carteirinha',
        mono: 'PF',
        grad: 'linear-gradient(135deg, #2563eb, #1e40af)',
        route: '#/perfil'
      },
      {
        title: 'BlogFilm',
        desc: 'Resenhas, notícias e comunidade cinéfila',
        mono: 'BF',
        grad: 'linear-gradient(135deg, #e11d48, #9f1239)',
        route: '#/blogfilm'
      },
      {
        title: 'Terminal SISLOC',
        desc: 'Locadora retrô DOS dos anos 90',
        mono: 'MS',
        grad: 'linear-gradient(135deg, #059669, #065f46)',
        route: '#/terminal'
      },
      {
        title: 'Catálogo Rápido',
        desc: `Entrar direto em ${currentActive.name}`,
        mono: 'CT',
        grad: 'linear-gradient(135deg, #7c3aed, #4c1d95)',
        route: '#/dashboard'
      }
    ];

    atalhosGrid.innerHTML = shortcuts.map((s) => `
      <article class="base-card">
        <div class="base-card-top">
          <div class="base-card-ident">
            <div class="base-monogram" style="background: ${s.grad};">${s.mono}</div>
            <div class="base-title-wrap">
              <h2 class="base-title">${s.title}</h2>
              <div class="base-meta-row">
                <span class="base-genre-text">${s.desc}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="base-card-actions" style="grid-template-columns: 1fr;">
          <button type="button" class="base-btn-primary" data-shortcut-route="${s.route}">
            <span>Abrir</span>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"></polyline></svg>
          </button>
        </div>
      </article>
    `).join('');

    atalhosGrid.querySelectorAll('[data-shortcut-route]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.location.hash = btn.getAttribute('data-shortcut-route');
      });
    });
  }

  // Abas Bases / Atalhos
  const tabBases = document.getElementById('tab-btn-bases');
  const tabAtalhos = document.getElementById('tab-btn-atalhos');

  if (tabBases && tabAtalhos) {
    tabBases.addEventListener('click', () => {
      tabBases.classList.add('active');
      tabAtalhos.classList.remove('active');
      basesGrid?.classList.remove('hidden');
      atalhosGrid?.classList.add('hidden');
      searchWrap?.classList.remove('hidden');
      renderBases(searchInput ? searchInput.value : '');
    });

    tabAtalhos.addEventListener('click', () => {
      tabAtalhos.classList.add('active');
      tabBases.classList.remove('active');
      atalhosGrid?.classList.remove('hidden');
      basesGrid?.classList.add('hidden');
      searchWrap?.classList.add('hidden');
      if (footerNote) footerNote.textContent = '4 atalhos disponíveis';
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      renderBases(e.target.value);
    });
  }

  renderBases();
  renderShortcuts();
}
