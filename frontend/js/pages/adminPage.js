import '../../css/styles.css';
import '../../css/dashboard.css';
import {
  TENANT_UNITS,
  getCurrentSessionUser,
  hasSuperAdminAccess,
  hasBaseAdminAccess,
  hasAnyAdminAccess,
  canManageTenantUsers,
  getActiveTenant,
  fetchUserAllowedTenants,
  getUserProfile,
  getLocadoraAdminStats,
  getLocadoraAdminStatsAsync,
  setUserTenantLink,
  setUserBaseAdmin,
  setUserAccountStatus,
  deleteUserAccountPermanently,
  registerManagedUserAccount
} from '../db.js';

export const title = 'DevCine — Central Super Admin';
export const bodyClass = 'bases-body admin-workspace-body';

export const template = `
  <div class="bases-bg-ambient" aria-hidden="true"></div>

  <style>
    body.admin-workspace-body {
      min-height: 100vh;
      margin: 0;
      background: #141312;
      color: #f5f5f4;
      font-family: 'Plus Jakarta Sans', 'Outfit', sans-serif;
    }

    .admin-page-shell {
      position: relative;
      z-index: 2;
      max-width: 1220px;
      margin: 0 auto;
      padding: 1.35rem 1.5rem 3.5rem;
      display: flex;
      flex-direction: column;
      gap: 1.35rem;
    }

    .admin-topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
      padding: 0.75rem 1rem;
      border-radius: 16px;
      background: rgba(25, 24, 23, 0.85);
      border: 1px solid rgba(255, 255, 255, 0.08);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
    }

    .admin-topbar-left {
      display: flex;
      align-items: center;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .admin-brand-link {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      text-decoration: none;
      color: #fafaf9;
      font-family: 'Outfit', sans-serif;
      font-weight: 800;
      font-size: 1.05rem;
      letter-spacing: 0.06em;
    }

    .admin-brand-icon {
      width: 32px;
      height: 32px;
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.07);
      border: 1px solid rgba(255, 255, 255, 0.12);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #e7e5e4;
    }

    .admin-nav-pills {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px;
      border-radius: 999px;
      background: rgba(12, 11, 10, 0.65);
      border: 1px solid rgba(255, 255, 255, 0.08);
      flex-wrap: wrap;
    }

    .admin-nav-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 13px;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 700;
      color: #a8a29e;
      text-decoration: none;
      transition: all 0.16s ease;
    }

    .admin-nav-link:hover {
      color: #f5f5f4;
      background: rgba(255, 255, 255, 0.06);
    }

    .admin-nav-link.active {
      background: rgba(251, 191, 36, 0.16);
      color: #fbbf24;
      border: 1px solid rgba(251, 191, 36, 0.34);
    }

    .admin-topbar-right {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      flex-wrap: wrap;
    }

    .admin-unit-chip {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.72rem;
      font-weight: 700;
      padding: 5px 10px;
      border-radius: 999px;
      background: rgba(16, 185, 129, 0.12);
      border: 1px solid rgba(52, 211, 153, 0.28);
      color: #34d399;
    }

    .admin-user-chip {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 4px 12px 4px 5px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.09);
      font-size: 0.8rem;
      font-weight: 700;
      color: #f5f5f4;
    }

    .admin-user-avatar {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: #292524;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 0.75rem;
      overflow: hidden;
    }

    .admin-user-avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .admin-logout-btn {
      padding: 6px 12px;
      border-radius: 999px;
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(248, 113, 113, 0.25);
      color: #fca5a5;
      font-size: 0.76rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.16s ease;
    }

    .admin-logout-btn:hover {
      background: rgba(239, 68, 68, 0.22);
      color: #fff;
    }

    .admin-hero-bar {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
      padding: 1.35rem 1.5rem;
      border-radius: 18px;
      background: linear-gradient(155deg, rgba(29, 28, 26, 0.94), rgba(18, 17, 16, 0.96));
      border: 1px solid rgba(255, 255, 255, 0.085);
      box-shadow: 0 20px 55px rgba(0, 0, 0, 0.45);
    }

    .admin-hero-title {
      margin: 0;
      font-family: 'Outfit', sans-serif;
      font-size: 1.65rem;
      font-weight: 800;
      color: #fbbf24;
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .admin-hero-desc {
      margin: 0.35rem 0 0;
      font-size: 0.86rem;
      color: #a8a29e;
    }

    .admin-subtabs {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px;
      border-radius: 12px;
      background: rgba(12, 11, 10, 0.65);
      border: 1px solid rgba(255, 255, 255, 0.08);
      flex-wrap: wrap;
    }

    .admin-subtab-btn {
      padding: 7px 14px;
      border-radius: 9px;
      border: none;
      background: transparent;
      color: #a8a29e;
      font-size: 0.79rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.16s ease;
    }

    .admin-subtab-btn:hover {
      color: #fafaf9;
      background: rgba(255, 255, 255, 0.05);
    }

    .admin-subtab-btn.active {
      background: #fafaf9;
      color: #141312;
    }

    .admin-workspace-panel {
      padding: 1.35rem 1.5rem;
      border-radius: 18px;
      background: linear-gradient(160deg, rgba(24, 23, 22, 0.94), rgba(16, 15, 14, 0.96));
      border: 1px solid rgba(255, 255, 255, 0.085);
      box-shadow: 0 18px 45px rgba(0, 0, 0, 0.4);
    }

    .admin-analytics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 1.25rem;
    }

    .admin-panel-subtitle {
      margin: 0 0 10px;
      font-size: 0.86rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #d6d3d1;
    }

    .admin-list-scroll {
      max-height: 360px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 7px;
      padding-right: 3px;
    }

    .admin-page-profiles-list {
      max-height: 560px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 0.7rem;
      padding-right: 3px;
    }

    .admin-toast-fixed {
      position: fixed;
      bottom: 22px;
      right: 22px;
      z-index: 9999;
      display: flex;
      flex-direction: column;
      gap: 8px;
      pointer-events: none;
    }

    .admin-toast-item {
      pointer-events: auto;
      padding: 0.75rem 1rem;
      border-radius: 12px;
      background: rgba(24, 23, 22, 0.96);
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: #f5f5f4;
      font-size: 0.82rem;
      font-weight: 600;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.55);
      backdrop-filter: blur(12px);
    }

    .admin-toast-item.is-success {
      border-color: rgba(52, 211, 153, 0.45);
      color: #a7f3d0;
    }

    .admin-toast-item.is-error {
      border-color: rgba(248, 113, 113, 0.45);
      color: #fecaca;
    }

    @media (max-width: 720px) {
      .admin-page-shell {
        padding: 0.9rem 0.85rem 2.5rem;
      }
      .admin-hero-bar,
      .admin-workspace-panel {
        padding: 1rem;
      }
    }
  </style>

  <div class="admin-page-shell">
    <!-- Barra de Navegação Superior -->
    <header class="admin-topbar">
      <div class="admin-topbar-left">
        <a href="#/dashboard" class="admin-brand-link">
          <span class="admin-brand-icon">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2" y="2" width="20" height="20" rx="4"></rect>
              <path d="M7 2v20"></path><path d="M17 2v20"></path><path d="M2 12h20"></path>
            </svg>
          </span>
          <span>DEVCINE</span>
        </a>

        <nav class="admin-nav-pills" aria-label="Abas do Sistema">
          <a href="#/dashboard" class="admin-nav-link" id="admin-nav-catalogo">Catálogo</a>
          <a href="#/bases" class="admin-nav-link">Unidades</a>
          <a href="#/blogfilm" class="admin-nav-link">BlogFilm</a>
          <a href="#/admin" class="admin-nav-link active" id="admin-nav-tab-self">👑 Super Admin</a>
        </nav>
      </div>

      <div class="admin-topbar-right">
        <span class="admin-unit-chip" id="admin-page-unit-chip">devcine</span>
        <div class="admin-user-chip">
          <span class="admin-user-avatar" id="admin-page-user-avatar">A</span>
          <span id="admin-page-user-handle">@flaviohub7</span>
        </div>
        <button type="button" class="admin-logout-btn" id="admin-page-logout-btn">Sair</button>
      </div>
    </header>

    <!-- Cabeçalho Hero da Aba Admin -->
    <section class="admin-hero-bar">
      <div>
        <h1 class="admin-hero-title" id="admin-page-title">
          <span>👑</span> Central Super Admin
        </h1>
        <p class="admin-hero-desc" id="admin-page-subtitle">
          Gerencie contas, libere ou inative acessos, promova Admins por base, crie logins e acompanhe a locadora.
        </p>
      </div>

      <div style="display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap;">
        <div class="admin-subtabs" role="tablist">
          <button type="button" class="admin-subtab-btn active" data-admin-view="all">Todas as Funções</button>
          <button type="button" class="admin-subtab-btn" data-admin-view="accounts">Contas &amp; Bases</button>
          <button type="button" class="admin-subtab-btn" data-admin-view="create">Criar Login</button>
          <button type="button" class="admin-subtab-btn" data-admin-view="analytics">Locadora &amp; Logs</button>
        </div>
        <button type="button" class="admin-refresh-btn" id="btn-admin-refresh-stats" title="Recarregar dados do MySQL">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>
          <span>Atualizar</span>
        </button>
      </div>
    </section>

    <div id="admin-api-sync-banner" class="admin-api-warning-banner hidden">
      <span>⚠️</span>
      <div>
        <strong>Sem conexão com o banco MySQL online:</strong> os vínculos e alterações feitas agora ficaram apenas neste navegador e serão sincronizados quando a API responder.
      </div>
    </div>

    <!-- KPIs -->
    <section class="admin-workspace-panel" id="admin-section-kpis">
      <div class="locadora-admin-kpis" style="margin-bottom: 0;">
        <div class="kpi-card">
          <span class="kpi-card-label">Perfis no Site</span>
          <span class="kpi-card-val" id="admin-stat-total-profiles" style="color: #a78bfa;">0</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-card-label">Faturamento Total</span>
          <span class="kpi-card-val" id="admin-stat-total-revenue" style="color: #34d399;">R$ 0,00</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-card-label">Faturamento Avulso</span>
          <span class="kpi-card-val" id="admin-stat-rental-revenue" style="color: #6ee7b7;">R$ 0,00</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-card-label">Faturamento Planos</span>
          <span class="kpi-card-val" id="admin-stat-sub-revenue" style="color: #fbbf24;">R$ 0,00</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-card-label">Total de Locações</span>
          <span class="kpi-card-val" id="admin-stat-total-rentals">0</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-card-label">Locações Ativas</span>
          <span class="kpi-card-val" id="admin-stat-active-rentals" style="color: #d6d3d1;">0</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-card-label">Filmes Devolvidos</span>
          <span class="kpi-card-val" id="admin-stat-returned-rentals">0</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-card-label">Reembolsos (30m)</span>
          <span class="kpi-card-val" id="admin-stat-refunded-rentals" style="color: #38bdf8;">0</span>
        </div>
      </div>
    </section>

    <!-- Criar Novo Login -->
    <section class="admin-workspace-panel" id="admin-section-create">
      <div id="admin-create-login-card" class="admin-create-card" style="margin-bottom: 0;">
        <div class="admin-create-card-top">
          <div>
            <strong class="admin-create-title">➕ Criar Novo Login &amp; Vincular</strong>
            <span class="admin-create-sub" id="admin-create-sub">Crie uma conta e já libere o acesso às unidades desejadas.</span>
          </div>
          <div id="admin-create-target-bases" class="admin-create-targets"></div>
        </div>
        <form id="admin-create-login-form" class="admin-create-form-grid">
          <input type="text" id="admin-new-username" class="admin-create-input" placeholder="@usuario (ex: maria)" required>
          <input type="email" id="admin-new-email" class="admin-create-input" placeholder="e-mail@exemplo.com" required>
          <input type="password" id="admin-new-password" class="admin-create-input" placeholder="Senha (mín. 6 dígitos)" minlength="6" required>
          <button type="submit" id="btn-admin-create-login" class="admin-create-submit-btn">Criar &amp; Vincular</button>
        </form>
      </div>
    </section>

    <!-- Rede Multi-Bases, Vínculos, Admin da Base, Inativar e Excluir -->
    <section class="admin-workspace-panel" id="admin-section-accounts">
      <div class="admin-section-header">
        <div>
          <h4 class="admin-section-title">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path></svg>
            <span>Contas, Bases &amp; Controle de Acesso</span>
          </h4>
          <p class="admin-section-sub">Vincule bases, promova Admins por unidade (👑), inative ou exclua contas não usadas.</p>
        </div>
        <div class="admin-section-actions">
          <input type="search" id="admin-profiles-search" class="admin-profiles-search" placeholder="Buscar por nome, @usuario ou e-mail...">
        </div>
      </div>

      <div id="admin-bases-overview" class="admin-bases-overview"></div>
      <div id="admin-profiles-list" class="admin-page-profiles-list"></div>
    </section>

    <!-- Top Filmes & Locações Recentes -->
    <section class="admin-workspace-panel" id="admin-section-analytics">
      <div class="admin-analytics-grid">
        <div>
          <h4 class="admin-panel-subtitle">🏆 Filmes Mais Alugados</h4>
          <div id="admin-top-movies-list" class="admin-list-scroll"></div>
        </div>
        <div>
          <h4 class="admin-panel-subtitle">🕒 Locações Recentes</h4>
          <div id="admin-recent-rentals-list" class="admin-list-scroll"></div>
        </div>
      </div>
    </section>
  </div>

  <div class="admin-toast-fixed" id="admin-toast-stack" aria-live="polite"></div>
`;

export async function mount() {
  if (localStorage.getItem('lexcine_theme') === 'light') {
    document.body.classList.add('theme-light');
  }

  const currentUser = getCurrentSessionUser();
  if (!currentUser || !currentUser.isLoggedIn) {
    window.location.hash = '#/login';
    return;
  }

  function showAdminToast(message, type = 'info') {
    const stack = document.getElementById('admin-toast-stack');
    if (!stack) return;
    const item = document.createElement('div');
    item.className = `admin-toast-item ${type === 'success' ? 'is-success' : (type === 'error' ? 'is-error' : '')}`;
    item.textContent = message;
    stack.appendChild(item);
    setTimeout(() => item.remove(), 3800);
  }

  await fetchUserAllowedTenants(currentUser).catch(() => {});
  if (currentUser.accountStatus === 'inactive' || currentUser.accountStatus === 'deleted') {
    localStorage.removeItem('devcine_user');
    sessionStorage.removeItem('devcine_user');
    localStorage.removeItem('lexcine_user');
    sessionStorage.removeItem('lexcine_user');
    localStorage.removeItem('devcine_active_tenant');
    window.location.hash = '#/login';
    return;
  }

  let activeTenant = getActiveTenant(currentUser);
  const isSuper = hasSuperAdminAccess(currentUser);
  const isBaseAdmin = !isSuper && activeTenant && !activeTenant.noAccess && hasBaseAdminAccess(activeTenant.slug, currentUser);

  if (!isSuper && !isBaseAdmin) {
    // Se for admin de outra base mas estava sem base ativa admin, verifica se administra alguma
    const adminAllowed = hasAnyAdminAccess(currentUser);
    if (!adminAllowed) {
      window.location.hash = '#/bases';
      return;
    }
  }

  const activeSlug = activeTenant?.slug;
  const pageTitleEl = document.getElementById('admin-page-title');
  const pageSubEl = document.getElementById('admin-page-subtitle');
  const navSelfEl = document.getElementById('admin-nav-tab-self');
  const unitChipEl = document.getElementById('admin-page-unit-chip');
  const userHandleEl = document.getElementById('admin-page-user-handle');
  const userAvatarEl = document.getElementById('admin-page-user-avatar');
  const catalogoLinkEl = document.getElementById('admin-nav-catalogo');

  if (catalogoLinkEl && (!activeTenant || activeTenant.noAccess)) {
    catalogoLinkEl.style.display = 'none';
  }
  if (unitChipEl) {
    unitChipEl.textContent = activeTenant?.dbName || activeTenant?.slug || 'devcine';
  }
  const cleanHandle = String(currentUser.username || '').replace(/^@/, '');
  if (userHandleEl) userHandleEl.textContent = `@${cleanHandle}`;
  if (userAvatarEl) userAvatarEl.textContent = (cleanHandle.charAt(0) || 'A').toUpperCase();

  if (!isSuper && activeTenant) {
    const shortUnit = activeTenant.name.replace('DevCine ', '');
    if (pageTitleEl) pageTitleEl.innerHTML = `<span>🛡️</span> Gestão da Base — ${activeTenant.name}`;
    if (pageSubEl) pageSubEl.textContent = `Você é Admin da unidade ${activeTenant.name}. Crie logins e gerencie usuários vinculados a ela.`;
    if (navSelfEl) navSelfEl.textContent = `🛡️ Admin ${shortUnit}`;
  }

  getUserProfile(currentUser.username).then((prof) => {
    if (!prof) return;
    const avatar = prof.avatarUrl || prof.avatar || '';
    if (userAvatarEl && (avatar.startsWith('http') || avatar.startsWith('data:image'))) {
      userAvatarEl.innerHTML = `<img src="${avatar}" alt="${cleanHandle}">`;
    }
  }).catch(() => {});

  const logoutBtn = document.getElementById('admin-page-logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      localStorage.removeItem('devcine_user');
      sessionStorage.removeItem('devcine_user');
      localStorage.removeItem('lexcine_user');
      sessionStorage.removeItem('lexcine_user');
      localStorage.removeItem('devcine_active_tenant');
      window.location.hash = '#/login';
    });
  }

  // Sub-abas internas da página Admin
  const sectionKpis = document.getElementById('admin-section-kpis');
  const sectionCreate = document.getElementById('admin-section-create');
  const sectionAccounts = document.getElementById('admin-section-accounts');
  const sectionAnalytics = document.getElementById('admin-section-analytics');
  document.querySelectorAll('[data-admin-view]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const view = tabBtn.getAttribute('data-admin-view');
      document.querySelectorAll('[data-admin-view]').forEach((b) => b.classList.toggle('active', b === tabBtn));
      if (sectionKpis) sectionKpis.classList.toggle('hidden', view !== 'all' && view !== 'analytics');
      if (sectionCreate) sectionCreate.classList.toggle('hidden', view !== 'all' && view !== 'create');
      if (sectionAccounts) sectionAccounts.classList.toggle('hidden', view !== 'all' && view !== 'accounts');
      if (sectionAnalytics) sectionAnalytics.classList.toggle('hidden', view !== 'all' && view !== 'analytics');
    });
  });

  let cachedAdminProfiles = [];
  let activeAdminBaseFilter = 'all';
  let lastAdminMutationAt = 0;

  const adminProfilesListEl = document.getElementById('admin-profiles-list');
  const adminProfilesSearchInput = document.getElementById('admin-profiles-search');

  function renderAdminCreateLoginControls() {
    const targetsWrap = document.getElementById('admin-create-target-bases');
    const createSubEl = document.getElementById('admin-create-sub');
    if (createSubEl) {
      createSubEl.textContent = isSuper
        ? 'Crie um novo login e selecione as bases iniciais (ou deixe sem base).'
        : `Crie novos logins vinculados diretamente à ${activeTenant?.name || 'sua base'}.`;
    }
    if (!targetsWrap) return;
    if (isSuper) {
      const regionalUnits = Object.values(TENANT_UNITS).filter((u) => !u.requiresSuperAdmin);
      targetsWrap.innerHTML = regionalUnits.map((u) => `
        <label class="admin-create-target-chip">
          <input type="checkbox" value="${u.slug}" name="admin-create-base-opt">
          <span>${u.name.replace('DevCine ', '')}</span>
        </label>
      `).join('');
    } else if (activeSlug && TENANT_UNITS[activeSlug]) {
      targetsWrap.innerHTML = `<span class="admin-create-locked-pill">✓ ${TENANT_UNITS[activeSlug].name}</span>`;
    } else {
      targetsWrap.innerHTML = '';
    }
  }

  function renderAdminBasesOverview() {
    const overviewEl = document.getElementById('admin-bases-overview');
    if (!overviewEl) return;

    const managedUnits = isSuper
      ? Object.values(TENANT_UNITS)
      : Object.values(TENANT_UNITS).filter((u) => !u.requiresSuperAdmin && u.slug === activeSlug);

    const visibleProfiles = isSuper
      ? cachedAdminProfiles
      : cachedAdminProfiles.filter((p) => p.role !== 'super_admin');

    const noBaseCount = visibleProfiles.filter(
      (p) => p.role !== 'super_admin' && p.status !== 'inactive' && (!Array.isArray(p.linkedTenants) || p.linkedTenants.length === 0)
    ).length;
    const inactiveCount = visibleProfiles.filter((p) => p.status === 'inactive').length;

    const cards = [
      {
        key: 'all',
        name: 'Todos os Perfis',
        meta: `${visibleProfiles.length} conta(s)`,
        count: visibleProfiles.length,
        isMatriz: false
      },
      ...managedUnits.map((u) => {
        const count = visibleProfiles.filter((p) =>
          p.status !== 'inactive' && (
            u.isMatriz
              ? p.role === 'super_admin'
              : (p.role === 'super_admin' || (Array.isArray(p.linkedTenants) && p.linkedTenants.includes(u.slug)))
          )
        ).length;
        return {
          key: u.slug,
          name: u.name,
          meta: u.dbName,
          count,
          isMatriz: Boolean(u.isMatriz)
        };
      }),
      ...(isSuper ? [
        {
          key: 'none',
          name: 'Sem Vínculo',
          meta: 'aguardando',
          count: noBaseCount,
          isMatriz: false
        },
        {
          key: 'inactive',
          name: 'Inativas',
          meta: 'bloqueadas',
          count: inactiveCount,
          isMatriz: false
        }
      ] : [])
    ];

    if (!isSuper && activeAdminBaseFilter !== 'all' && activeAdminBaseFilter !== activeSlug) {
      activeAdminBaseFilter = 'all';
    }

    overviewEl.innerHTML = cards.map((c) => `
      <button type="button" class="admin-base-stat-card ${activeAdminBaseFilter === c.key ? 'active' : ''} ${c.isMatriz ? 'is-matriz' : ''}" data-admin-base-filter="${c.key}">
        <div class="admin-base-stat-top">
          <span class="admin-base-stat-name">${c.name}</span>
          <span class="admin-base-stat-count">${c.count}</span>
        </div>
        <span class="admin-base-stat-meta">${c.meta}</span>
      </button>
    `).join('');

    overviewEl.querySelectorAll('[data-admin-base-filter]').forEach((cardBtn) => {
      cardBtn.addEventListener('click', () => {
        activeAdminBaseFilter = cardBtn.getAttribute('data-admin-base-filter') || 'all';
        renderAdminBasesOverview();
        renderAdminProfilesList(adminProfilesSearchInput ? adminProfilesSearchInput.value : '');
      });
    });
  }

  function renderAdminProfilesList(query = '') {
    if (!adminProfilesListEl) return;

    const q = query.trim().toLowerCase();
    const filtered = cachedAdminProfiles.filter((p) => {
      if (!isSuper && p.role === 'super_admin') return false;
      const matchesSearch = !q || (
        (p.displayName || '').toLowerCase().includes(q) ||
        (p.username || '').toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q)
      );
      if (!matchesSearch) return false;
      if (activeAdminBaseFilter === 'all') return true;
      if (activeAdminBaseFilter === 'inactive') return p.status === 'inactive';
      if (activeAdminBaseFilter === 'none') {
        return p.role !== 'super_admin' && p.status !== 'inactive' && (!Array.isArray(p.linkedTenants) || p.linkedTenants.length === 0);
      }
      if (activeAdminBaseFilter === 'devcine') return p.role === 'super_admin';
      return p.status !== 'inactive' && (p.role === 'super_admin' || (Array.isArray(p.linkedTenants) && p.linkedTenants.includes(activeAdminBaseFilter)));
    });

    if (filtered.length === 0) {
      adminProfilesListEl.innerHTML = `<div style="color: #a8a29e; font-size: 0.85rem; padding: 14px 4px;">Nenhum perfil encontrado para este filtro.</div>`;
      return;
    }

    const manageableUnits = isSuper
      ? Object.values(TENANT_UNITS).filter((u) => !u.requiresSuperAdmin)
      : Object.values(TENANT_UNITS).filter((u) => !u.requiresSuperAdmin && u.slug === activeSlug && canManageTenantUsers(u.slug, currentUser));

    adminProfilesListEl.innerHTML = filtered.map((p) => {
      const initial = (p.displayName || p.username || 'U').replace(/^@/, '').charAt(0).toUpperCase();
      const avatarHtml = p.avatarUrl && (p.avatarUrl.startsWith('http') || p.avatarUrl.startsWith('data:image'))
        ? `<img src="${p.avatarUrl}" alt="${p.displayName}" style="width: 38px; height: 38px; border-radius: 50%; object-fit: cover; border: 1px solid rgba(255,255,255,0.16); flex-shrink: 0;">`
        : `<div style="width: 38px; height: 38px; border-radius: 50%; background: linear-gradient(135deg, #292524, #1c1917); color: #f5f5f4; font-weight: 800; font-size: 0.92rem; display: flex; align-items: center; justify-content: center; border: 1px solid rgba(255,255,255,0.14); flex-shrink: 0;">${initial}</div>`;

      const linkedList = Array.isArray(p.linkedTenants) ? p.linkedTenants : [];
      const adminList = Array.isArray(p.adminTenants) ? p.adminTenants : [];
      const isInactive = p.status === 'inactive';

      const roleBadge = p.role === 'super_admin'
        ? `<span style="font-size: 0.65rem; font-weight: 800; padding: 2px 7px; border-radius: 999px; background: rgba(251,191,36,0.15); color: #fbbf24; border: 1px solid rgba(251,191,36,0.34);">SUPER ADMIN</span>`
        : (adminList.length > 0
          ? `<span style="font-size: 0.65rem; font-weight: 800; padding: 2px 7px; border-radius: 999px; background: rgba(251,191,36,0.12); color: #fde68a; border: 1px solid rgba(251,191,36,0.3);">ADMIN DA BASE</span>`
          : `<span style="font-size: 0.65rem; font-weight: 700; padding: 2px 7px; border-radius: 999px; background: rgba(255,255,255,0.06); color: #a8a29e;">USUÁRIO</span>`);

      const statusBadge = isInactive ? `<span class="admin-status-badge-inactive">INATIVO</span>` : '';

      const planBadge = p.planName
        ? `<span style="font-size: 0.68rem; font-weight: 700; padding: 2px 7px; border-radius: 999px; background: rgba(16,185,129,0.16); color: #34d399; border: 1px solid rgba(52,211,153,0.3);">${p.planName}</span>`
        : `<span style="font-size: 0.68rem; color: #78716c;">Avulso</span>`;

      const createdStr = p.createdAt ? new Date(p.createdAt).toLocaleDateString('pt-BR') : '';
      const walletStr = p.walletBalance !== null && p.walletBalance !== undefined
        ? `Carteira: R$ ${Number(p.walletBalance).toFixed(2).replace('.', ',')}`
        : '';

      const accountLifecycleHtml = (isSuper && p.role !== 'super_admin')
        ? `<div class="admin-account-actions">
             <button type="button" class="admin-account-status-btn ${isInactive ? 'is-reactivate' : ''}" data-user="${p.username}" data-next-status="${isInactive ? 'active' : 'inactive'}" title="${isInactive ? 'Reativar conta' : 'Inativar conta'}">${isInactive ? '▶ Reativar' : '⏸ Inativar'}</button>
             <button type="button" class="admin-account-delete-btn" data-user="${p.username}" title="Excluir conta permanentemente">🗑 Excluir</button>
           </div>`
        : '';

      const baseControlsHtml = p.role === 'super_admin'
        ? `<div class="admin-profile-bases-bar">
             <span style="font-size: 0.72rem; color: #fbbf24; font-weight: 700;">👑 Acesso irrestrito (DevCine Matriz + todas as regionais)</span>
           </div>`
        : `<div class="admin-profile-bases-bar">
             <span style="font-size: 0.72rem; color: ${isInactive ? '#fca5a5' : (linkedList.length > 0 ? '#a8a29e' : '#fca5a5')}; font-weight: 600;">
               ${isInactive ? '⛔ Conta inativada (acesso bloqueado)' : (linkedList.length === 0 ? '🔒 Sem bases vinculadas' : `🔗 ${linkedList.length} base(s) liberada(s)`)}
             </span>
             <div class="admin-base-toggles">
               ${manageableUnits.map((u) => {
                 const isLinked = linkedList.includes(u.slug);
                 const isBaseAdm = adminList.includes(u.slug);
                 const shortName = u.name.replace('DevCine ', '');
                 if (isSuper) {
                   return `<div class="admin-base-pair">
                     <button type="button" class="admin-tenant-link-btn ${isLinked ? 'is-linked' : ''}" data-user="${p.username}" data-slug="${u.slug}" data-linked="${isLinked ? '1' : '0'}">${isLinked ? '✓ ' : '+ '}${shortName}</button>
                     <button type="button" class="admin-base-crown-btn ${isBaseAdm ? 'is-base-admin' : ''}" data-user="${p.username}" data-slug="${u.slug}" data-base-admin="${isBaseAdm ? '1' : '0'}" title="${isBaseAdm ? `Remover Admin de ${u.name}` : `Tornar Admin da base ${u.name}`}">👑${isBaseAdm ? ' Admin' : ''}</button>
                   </div>`;
                 }
                 return `<button type="button" class="admin-tenant-link-btn ${isLinked ? 'is-linked' : ''}" data-user="${p.username}" data-slug="${u.slug}" data-linked="${isLinked ? '1' : '0'}">${isLinked ? '✓ ' : '+ '}${shortName}</button>`;
               }).join('')}
               ${accountLifecycleHtml}
             </div>
           </div>`;

      return `
        <div class="admin-profile-card ${isInactive ? 'is-inactive' : ''}">
          <div class="admin-profile-main">
            <div class="admin-profile-ident">
              ${avatarHtml}
              <div style="min-width: 0;">
                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                  <strong style="color: #fafaf9; font-size: 0.88rem;">${p.displayName || p.username}</strong>
                  <span style="color: #a8a29e; font-size: 0.76rem;">${p.username}</span>
                  ${roleBadge}
                  ${statusBadge}
                </div>
                <div style="color: #78716c; font-size: 0.74rem; margin-top: 2px;">
                  ${p.email || 'Sem e-mail'}${createdStr ? ` • Criado em ${createdStr}` : ''}
                </div>
              </div>
            </div>
            <div class="admin-profile-metrics">
              ${planBadge}
              <span style="color: #d6d3d1; font-weight: 600;">${p.rentalsCount || 0} locação(ões)</span>
              ${walletStr ? `<span style="color: #34d399; font-weight: 700;">${walletStr}</span>` : ''}
            </div>
          </div>
          ${baseControlsHtml}
        </div>
      `;
    }).join('');
  }

  function renderAdminStatsUI(stats) {
    const fmtBRL = (val) => `R$ ${(Number(val) || 0).toFixed(2).replace('.', ',')}`;
    const el = (id) => document.getElementById(id);

    if (el('admin-stat-total-profiles')) el('admin-stat-total-profiles').textContent = stats.totalProfiles || 0;
    if (el('admin-stat-total-rentals')) el('admin-stat-total-rentals').textContent = stats.totalRentals || 0;
    if (el('admin-stat-total-revenue')) el('admin-stat-total-revenue').textContent = fmtBRL(stats.totalRevenue);
    if (el('admin-stat-rental-revenue')) el('admin-stat-rental-revenue').textContent = fmtBRL(stats.rentalRevenue);
    if (el('admin-stat-sub-revenue')) {
      const subLabel = stats.activeSubscribers ? ` (${stats.activeSubscribers})` : '';
      el('admin-stat-sub-revenue').textContent = `${fmtBRL(stats.subscriptionRevenue)}${subLabel}`;
    }
    if (el('admin-stat-active-rentals')) el('admin-stat-active-rentals').textContent = stats.activeRentals || 0;
    if (el('admin-stat-returned-rentals')) el('admin-stat-returned-rentals').textContent = stats.returnedRentals || 0;
    if (el('admin-stat-refunded-rentals')) el('admin-stat-refunded-rentals').textContent = stats.refundedRentals || 0;

    const syncBanner = el('admin-api-sync-banner');
    if (syncBanner && typeof stats.cloudApiSynced === 'boolean') {
      syncBanner.classList.toggle('hidden', stats.cloudApiSynced);
    }

    if (Array.isArray(stats.profiles)) {
      cachedAdminProfiles = stats.profiles;
      renderAdminBasesOverview();
      renderAdminProfilesList(adminProfilesSearchInput ? adminProfilesSearchInput.value : '');
    }

    const topList = el('admin-top-movies-list');
    if (topList) {
      if (!stats.topMovies || stats.topMovies.length === 0) {
        topList.innerHTML = `<div style="color: #78716c; font-size: 0.85rem;">Nenhum aluguel computado ainda.</div>`;
      } else {
        topList.innerHTML = stats.topMovies.map((m, idx) => `
          <div style="display: flex; justify-content: space-between; padding: 8px 12px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06); border-radius: 10px; font-size: 0.84rem;">
            <span>${idx + 1}. <strong>${m.title}</strong></span>
            <span style="color: #fbbf24; font-weight: 700;">${m.count}x</span>
          </div>
        `).join('');
      }
    }

    const recentList = el('admin-recent-rentals-list');
    if (recentList) {
      if (!stats.recentRentals || stats.recentRentals.length === 0) {
        recentList.innerHTML = `<div style="color: #78716c; font-size: 0.85rem;">Nenhuma locação recente.</div>`;
      } else {
        recentList.innerHTML = stats.recentRentals.map((r) => {
          const priceNum = Number(r.price) || 0;
          const priceText = priceNum === 0 ? 'Grátis (Plano)' : fmtBRL(priceNum);
          const statusLabel = r.status === 'active'
            ? 'Ativo'
            : (r.status === 'returned' ? 'Devolvido' : (r.status === 'refunded' ? 'Reembolsado' : 'Expirado'));
          const statusStyle = r.status === 'active'
            ? 'background: rgba(16,185,129,0.2); color: #34d399;'
            : (r.status === 'refunded'
              ? 'background: rgba(56,189,248,0.2); color: #38bdf8;'
              : 'background: rgba(255,255,255,0.1); color: #a8a29e;');
          return `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06); border-radius: 10px; font-size: 0.82rem;">
              <div>
                <strong style="color: #fff;">${r.title}</strong>
                <div style="color: #78716c; font-size: 0.72rem;">${r.userHandle || '@' + (r.username || 'usuario')} • ${priceText}</div>
              </div>
              <span style="font-size: 0.72rem; padding: 2px 7px; border-radius: 6px; ${statusStyle}">
                ${statusLabel}
              </span>
            </div>
          `;
        }).join('');
      }
    }
  }

  if (adminProfilesListEl) {
    adminProfilesListEl.addEventListener('click', async (event) => {
      const statusBtn = event.target.closest('.admin-account-status-btn');
      if (statusBtn && !statusBtn.disabled) {
        if (!isSuper) {
          showAdminToast('Apenas o Super Admin pode inativar ou reativar contas.', 'error');
          return;
        }
        const targetUser = statusBtn.getAttribute('data-user');
        const nextStatus = statusBtn.getAttribute('data-next-status') === 'inactive' ? 'inactive' : 'active';
        if (!targetUser) return;

        const profileObj = cachedAdminProfiles.find(
          (item) => String(item.username || '').toLowerCase() === targetUser.toLowerCase()
        );
        statusBtn.disabled = true;
        statusBtn.style.opacity = '0.6';
        lastAdminMutationAt = Date.now();

        const res = await setUserAccountStatus(targetUser, nextStatus, {
          adminUser: currentUser,
          currentLinked: profileObj?.linkedTenants,
          currentAdmin: profileObj?.adminTenants
        });
        if (!res.success) {
          statusBtn.disabled = false;
          statusBtn.style.opacity = '1';
          showAdminToast(res.message || 'Erro ao alterar status da conta.', 'error');
          return;
        }

        lastAdminMutationAt = Date.now();
        if (profileObj) profileObj.status = res.status;
        renderAdminBasesOverview();
        renderAdminProfilesList(adminProfilesSearchInput ? adminProfilesSearchInput.value : '');
        showAdminToast(
          res.status === 'inactive'
            ? `Conta ${targetUser} inativada!`
            : `Conta ${targetUser} reativada com sucesso!`,
          res.status === 'inactive' ? 'info' : 'success'
        );
        return;
      }

      const deleteBtn = event.target.closest('.admin-account-delete-btn');
      if (deleteBtn && !deleteBtn.disabled) {
        if (!isSuper) {
          showAdminToast('Apenas o Super Admin pode excluir contas.', 'error');
          return;
        }
        const targetUser = deleteBtn.getAttribute('data-user');
        if (!targetUser) return;

        if (deleteBtn.getAttribute('data-confirming') !== '1') {
          deleteBtn.setAttribute('data-confirming', '1');
          deleteBtn.classList.add('is-confirming');
          deleteBtn.textContent = 'Confirmar?';
          setTimeout(() => {
            if (deleteBtn.isConnected && deleteBtn.getAttribute('data-confirming') === '1') {
              deleteBtn.removeAttribute('data-confirming');
              deleteBtn.classList.remove('is-confirming');
              deleteBtn.textContent = '🗑 Excluir';
            }
          }, 4000);
          return;
        }

        deleteBtn.disabled = true;
        deleteBtn.style.opacity = '0.6';
        lastAdminMutationAt = Date.now();

        const res = await deleteUserAccountPermanently(targetUser, { adminUser: currentUser });
        if (!res.success) {
          deleteBtn.disabled = false;
          deleteBtn.style.opacity = '1';
          deleteBtn.removeAttribute('data-confirming');
          deleteBtn.classList.remove('is-confirming');
          deleteBtn.textContent = '🗑 Excluir';
          showAdminToast(res.message || 'Erro ao excluir conta.', 'error');
          return;
        }

        lastAdminMutationAt = Date.now();
        cachedAdminProfiles = cachedAdminProfiles.filter(
          (item) => String(item.username || '').toLowerCase() !== targetUser.toLowerCase()
        );
        const totalEl = document.getElementById('admin-stat-total-profiles');
        if (totalEl) totalEl.textContent = cachedAdminProfiles.length;
        renderAdminBasesOverview();
        renderAdminProfilesList(adminProfilesSearchInput ? adminProfilesSearchInput.value : '');
        showAdminToast(`Conta ${targetUser} excluída permanentemente.`, 'info');
        return;
      }

      const crownBtn = event.target.closest('.admin-base-crown-btn');
      if (crownBtn && !crownBtn.disabled) {
        if (!isSuper) {
          showAdminToast('Apenas o Super Admin pode conceder Admin de base.', 'error');
          return;
        }
        const targetUser = crownBtn.getAttribute('data-user');
        const targetSlug = crownBtn.getAttribute('data-slug');
        const currentlyAdmin = crownBtn.getAttribute('data-base-admin') === '1';
        const nextAdmin = !currentlyAdmin;
        if (!targetUser || !targetSlug) return;

        const profileObj = cachedAdminProfiles.find(
          (item) => String(item.username || '').toLowerCase() === targetUser.toLowerCase()
        );
        crownBtn.disabled = true;
        crownBtn.style.opacity = '0.6';
        lastAdminMutationAt = Date.now();

        const res = await setUserBaseAdmin(targetUser, targetSlug, nextAdmin, {
          adminUser: currentUser,
          currentLinked: profileObj?.linkedTenants,
          currentAdmin: profileObj?.adminTenants
        });
        if (!res.success) {
          crownBtn.disabled = false;
          crownBtn.style.opacity = '1';
          showAdminToast(res.message || 'Erro ao alterar permissão Admin.', 'error');
          return;
        }

        lastAdminMutationAt = Date.now();
        if (profileObj) {
          profileObj.linkedTenants = res.linkedTenants;
          profileObj.adminTenants = res.adminTenants;
          profileObj.role = res.adminTenants.length > 0 ? 'admin' : 'user';
        }
        renderAdminBasesOverview();
        renderAdminProfilesList(adminProfilesSearchInput ? adminProfilesSearchInput.value : '');
        const unitLabel = TENANT_UNITS[targetSlug]?.name || targetSlug;
        showAdminToast(
          nextAdmin
            ? `👑 ${targetUser} agora é Admin da base ${unitLabel}!`
            : `${targetUser} voltou a ser usuário comum em ${unitLabel}.`,
          nextAdmin ? 'success' : 'info'
        );
        return;
      }

      const btn = event.target.closest('.admin-tenant-link-btn');
      if (!btn || btn.disabled) return;

      const targetUser = btn.getAttribute('data-user');
      const targetSlug = btn.getAttribute('data-slug');
      const currentlyLinked = btn.getAttribute('data-linked') === '1';
      const nextLinked = !currentlyLinked;
      if (!targetUser || !targetSlug) return;

      const profileObj = cachedAdminProfiles.find(
        (item) => String(item.username || '').toLowerCase() === targetUser.toLowerCase()
      );
      btn.disabled = true;
      btn.style.opacity = '0.6';
      lastAdminMutationAt = Date.now();

      const res = await setUserTenantLink(targetUser, targetSlug, nextLinked, {
        adminUser: currentUser,
        currentLinked: profileObj?.linkedTenants,
        currentAdmin: profileObj?.adminTenants
      });
      if (!res.success) {
        btn.disabled = false;
        btn.style.opacity = '1';
        showAdminToast(res.message || 'Erro ao atualizar vínculo.', 'error');
        return;
      }

      lastAdminMutationAt = Date.now();
      if (profileObj) {
        profileObj.linkedTenants = res.linkedTenants;
        if (Array.isArray(res.adminTenants)) {
          profileObj.adminTenants = res.adminTenants;
          profileObj.role = res.adminTenants.length > 0 ? 'admin' : 'user';
        }
      }
      renderAdminBasesOverview();
      renderAdminProfilesList(adminProfilesSearchInput ? adminProfilesSearchInput.value : '');

      const syncBanner = document.getElementById('admin-api-sync-banner');
      if (syncBanner) syncBanner.classList.toggle('hidden', Boolean(res.cloudSynced));

      const unitLabel = TENANT_UNITS[targetSlug]?.name || targetSlug;
      showAdminToast(
        res.cloudSynced
          ? (nextLinked ? `${targetUser} vinculada à ${unitLabel}!` : `${targetUser} desvinculada de ${unitLabel}.`)
          : 'Sem conexão com a API: alteração salva só localmente.',
        res.cloudSynced ? (nextLinked ? 'success' : 'info') : 'error'
      );
    });
  }

  const createForm = document.getElementById('admin-create-login-form');
  if (createForm) {
    createForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const userEl = document.getElementById('admin-new-username');
      const emailEl = document.getElementById('admin-new-email');
      const passEl = document.getElementById('admin-new-password');
      const submitBtn = document.getElementById('btn-admin-create-login');

      const username = (userEl?.value || '').trim();
      const email = (emailEl?.value || '').trim();
      const password = passEl?.value || '';
      if (!username || !email || password.length < 6) {
        showAdminToast('Preencha usuário, e-mail válido e senha com no mínimo 6 caracteres.', 'error');
        return;
      }

      const targetSlugs = isSuper
        ? Array.from(document.querySelectorAll('input[name="admin-create-base-opt"]:checked')).map((el) => el.value)
        : (activeSlug ? [activeSlug] : []);

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Criando...';
      }

      const res = await registerManagedUserAccount({
        username,
        email,
        password,
        targetSlugs,
        adminUser: currentUser
      });

      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Criar & Vincular';
      }

      if (!res.success) {
        showAdminToast(res.message || 'Erro ao criar login.', 'error');
        return;
      }

      if (userEl) userEl.value = '';
      if (emailEl) emailEl.value = '';
      if (passEl) passEl.value = '';

      showAdminToast(
        targetSlugs.length > 0
          ? `Login ${res.user.username} criado e vinculado com sucesso!`
          : `Login ${res.user.username} criado (sem bases vinculadas).`,
        'success'
      );

      lastAdminMutationAt = Date.now();
      const liveStats = await getLocadoraAdminStatsAsync();
      renderAdminStatsUI(liveStats);
    });
  }

  if (adminProfilesSearchInput) {
    adminProfilesSearchInput.addEventListener('input', (e) => {
      renderAdminProfilesList(e.target.value);
    });
  }

  const refreshBtn = document.getElementById('btn-admin-refresh-stats');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', async () => {
      refreshBtn.disabled = true;
      refreshBtn.style.opacity = '0.6';
      const liveStats = await getLocadoraAdminStatsAsync();
      renderAdminStatsUI(liveStats);
      refreshBtn.disabled = false;
      refreshBtn.style.opacity = '1';
      showAdminToast('Dados atualizados!', 'info');
    });
  }

  renderAdminCreateLoginControls();
  const loadStartedAt = Date.now();
  renderAdminStatsUI(getLocadoraAdminStats());
  const liveStats = await getLocadoraAdminStatsAsync();
  if (lastAdminMutationAt > loadStartedAt && Array.isArray(liveStats.profiles)) {
    const localMap = new Map(
      cachedAdminProfiles.map((p) => [String(p.username || '').toLowerCase(), p])
    );
    liveStats.profiles = liveStats.profiles
      .filter((p) => localMap.has(String(p.username || '').toLowerCase()) || !lastAdminMutationAt)
      .map((p) => {
        const edited = localMap.get(String(p.username || '').toLowerCase());
        return edited ? { ...p, linkedTenants: edited.linkedTenants, adminTenants: edited.adminTenants, role: edited.role, status: edited.status } : p;
      });
  }
  renderAdminStatsUI(liveStats);
}
