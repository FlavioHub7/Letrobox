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
      background-color: #111010;
      background-image:
        radial-gradient(60% 45% at 50% 0%, rgba(225, 29, 72, 0.14) 0%, transparent 65%),
        radial-gradient(45% 40% at 15% 85%, rgba(214, 211, 209, 0.06) 0%, transparent 60%),
        radial-gradient(45% 40% at 85% 80%, rgba(251, 191, 36, 0.06) 0%, transparent 60%);
      color: #f5f5f4;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      display: flex;
      flex-direction: column;
      -webkit-font-smoothing: antialiased;
      position: relative;
      overflow-x: hidden;
    }

    body.bases-body.theme-light {
      background-color: #f8fafc;
      background-image:
        radial-gradient(60% 45% at 50% 0%, rgba(225, 29, 72, 0.06) 0%, transparent 65%),
        radial-gradient(45% 40% at 85% 80%, rgba(15, 23, 42, 0.04) 0%, transparent 60%);
      color: #0f172a;
    }

    .bases-topbar {
      width: 100%;
      max-width: 1200px;
      margin: 0 auto;
      padding: 1.25rem 1.75rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      box-sizing: border-box;
    }

    .bases-brand {
      display: inline-flex;
      align-items: center;
      gap: 0.65rem;
      text-decoration: none;
      color: #fafaf9;
      font-family: 'Outfit', sans-serif;
      font-weight: 900;
      font-size: 1.22rem;
      letter-spacing: -0.02em;
    }

    body.theme-light .bases-brand {
      color: #0f172a;
    }

    .bases-brand-icon {
      width: 36px;
      height: 36px;
      border-radius: 11px;
      background: linear-gradient(135deg, #e11d48, #9f1239);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
      box-shadow: 0 8px 22px rgba(225, 29, 72, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.25);
    }

    .bases-brand .highlight {
      color: #a8a29e;
    }

    .bases-user-wrap {
      position: relative;
    }

    .bases-user-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
      padding: 0.36rem 0.9rem 0.36rem 0.4rem;
      border-radius: 999px;
      background: rgba(32, 30, 28, 0.85);
      border: 1px solid rgba(214, 211, 209, 0.16);
      color: #f5f5f4;
      font-family: inherit;
      font-size: 0.84rem;
      font-weight: 600;
      cursor: pointer;
      backdrop-filter: blur(14px);
      transition: all 0.2s ease;
    }

    .bases-user-pill:hover {
      background: rgba(46, 43, 40, 0.95);
      border-color: rgba(214, 211, 209, 0.32);
    }

    body.theme-light .bases-user-pill {
      background: #ffffff;
      border-color: #cbd5e1;
      color: #0f172a;
    }

    .bases-user-avatar {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: linear-gradient(135deg, #3f3b38, #1c1917);
      border: 1px solid rgba(214, 211, 209, 0.28);
      color: #fafaf9;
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
      width: 215px;
      background: rgba(24, 23, 22, 0.96);
      border: 1px solid rgba(214, 211, 209, 0.16);
      border-radius: 16px;
      padding: 0.45rem;
      box-shadow: 0 22px 55px rgba(0, 0, 0, 0.78);
      backdrop-filter: blur(20px);
      z-index: 40;
    }

    body.theme-light .bases-user-menu {
      background: #ffffff;
      border-color: #e2e8f0;
      box-shadow: 0 18px 42px rgba(15, 23, 42, 0.12);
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
      border-radius: 10px;
      background: transparent;
      color: #e7e5e4;
      font-family: inherit;
      font-size: 0.83rem;
      font-weight: 600;
      cursor: pointer;
      text-align: left;
      transition: background 0.15s ease;
    }

    .bases-user-menu-btn:hover {
      background: rgba(214, 211, 209, 0.1);
    }

    body.theme-light .bases-user-menu-btn {
      color: #0f172a;
    }

    body.theme-light .bases-user-menu-btn:hover {
      background: #f1f5f9;
    }

    .bases-user-menu-btn.danger {
      color: #fb7185;
    }

    /* Notificação sutil DevCine */
    .bases-toast-pill {
      position: fixed;
      bottom: 22px;
      right: 22px;
      z-index: 50;
      display: inline-flex;
      align-items: center;
      gap: 0.55rem;
      padding: 0.65rem 1rem;
      border-radius: 999px;
      background: rgba(24, 23, 22, 0.94);
      border: 1px solid rgba(52, 211, 153, 0.38);
      color: #f5f5f4;
      font-size: 0.8rem;
      font-weight: 600;
      box-shadow: 0 14px 34px rgba(0, 0, 0, 0.55);
      backdrop-filter: blur(16px);
      animation: basesFadeIn 0.28s ease;
    }

    .bases-toast-pill.hidden {
      display: none !important;
    }

    .bases-toast-close {
      background: transparent;
      border: none;
      color: #a8a29e;
      cursor: pointer;
      font-size: 1rem;
      line-height: 1;
      padding: 0 0 0 4px;
    }

    .bases-main {
      width: 100%;
      max-width: 1080px;
      margin: 0.75rem auto 3.5rem;
      padding: 0 1.5rem;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      align-items: center;
    }

    .bases-hero-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.34rem 0.9rem;
      border-radius: 999px;
      background: rgba(225, 29, 72, 0.12);
      border: 1px solid rgba(244, 63, 94, 0.3);
      color: #fda4af;
      font-size: 0.7rem;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      margin-bottom: 0.8rem;
    }

    .bases-hero-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #f43f5e;
      box-shadow: 0 0 10px rgba(244, 63, 94, 0.85);
    }

    body.theme-light .bases-hero-pill {
      background: rgba(225, 29, 72, 0.08);
      color: #be123c;
    }

    .bases-heading {
      font-family: 'Outfit', sans-serif;
      font-size: clamp(1.95rem, 3.8vw, 2.65rem);
      font-weight: 900;
      letter-spacing: -0.03em;
      color: #fafaf9;
      margin: 0 0 0.45rem;
      text-align: center;
    }

    body.theme-light .bases-heading {
      color: #0f172a;
    }

    .bases-subtitle {
      font-size: 0.92rem;
      color: #a8a29e;
      margin: 0 0 1.6rem;
      text-align: center;
      max-width: 540px;
      line-height: 1.5;
    }

    body.theme-light .bases-subtitle {
      color: #475569;
    }

    /* Barra de Controles (Abas em Cápsula + Busca lado a lado) */
    .bases-controls-bar {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.9rem;
      flex-wrap: wrap;
      margin-bottom: 1.5rem;
    }

    .bases-tabs-bar {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 5px;
      border-radius: 999px;
      background: rgba(28, 25, 23, 0.85);
      border: 1px solid rgba(214, 211, 209, 0.14);
      backdrop-filter: blur(16px);
    }

    body.theme-light .bases-tabs-bar {
      background: #f1f5f9;
      border-color: #e2e8f0;
    }

    .bases-tab-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      padding: 0.5rem 1.05rem;
      border: none;
      border-radius: 999px;
      background: transparent;
      color: #a8a29e;
      font-family: inherit;
      font-size: 0.83rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .bases-tab-btn:hover {
      color: #fafaf9;
    }

    .bases-tab-btn.active {
      background: linear-gradient(135deg, #f5f5f4, #d6d3d1);
      color: #141312;
      font-weight: 700;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
    }

    body.theme-light .bases-tab-btn {
      color: #475569;
    }

    body.theme-light .bases-tab-btn.active {
      background: #0f172a;
      color: #ffffff;
    }

    .bases-tab-count {
      font-size: 0.7rem;
      font-weight: 800;
      padding: 1px 7px;
      border-radius: 999px;
      background: rgba(120, 113, 108, 0.25);
      color: inherit;
    }

    .bases-tab-btn.active .bases-tab-count {
      background: rgba(20, 19, 18, 0.14);
    }

    body.theme-light .bases-tab-btn.active .bases-tab-count {
      background: rgba(255, 255, 255, 0.2);
    }

    .bases-search-wrap {
      position: relative;
      flex: 1 1 240px;
      max-width: 320px;
    }

    .bases-search-icon {
      position: absolute;
      left: 14px;
      top: 50%;
      transform: translateY(-50%);
      color: #78716c;
      pointer-events: none;
    }

    .bases-search-input {
      width: 100%;
      box-sizing: border-box;
      padding: 0.62rem 0.95rem 0.62rem 2.45rem;
      border-radius: 999px;
      background: rgba(24, 23, 22, 0.85);
      border: 1px solid rgba(214, 211, 209, 0.14);
      color: #fafaf9;
      font-family: inherit;
      font-size: 0.84rem;
      outline: none;
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }

    .bases-search-input::placeholder {
      color: #78716c;
    }

    .bases-search-input:focus {
      border-color: rgba(214, 211, 209, 0.45);
      box-shadow: 0 0 0 3px rgba(168, 162, 158, 0.14);
    }

    body.theme-light .bases-search-input {
      background: #ffffff;
      border-color: #cbd5e1;
      color: #0f172a;
    }

    /* Grid de Cards Cimento Queimado Glass */
    .bases-grid {
      width: 100%;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 1.15rem;
    }

    .bases-grid.hidden {
      display: none !important;
    }

    .base-card {
      position: relative;
      overflow: hidden;
      background: linear-gradient(165deg, rgba(34, 32, 30, 0.88) 0%, rgba(19, 18, 17, 0.95) 100%);
      border: 1px solid rgba(214, 211, 209, 0.13);
      border-radius: 22px;
      padding: 1.3rem 1.25rem 1.15rem;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 1.15rem;
      box-shadow: 0 22px 48px -18px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      backdrop-filter: blur(22px);
      transition: transform 0.24s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.24s ease, box-shadow 0.24s ease;
    }

    .base-card::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 3px;
      background: var(--unit-accent, linear-gradient(90deg, #e11d48, #fb7185));
      opacity: 0.85;
    }

    .base-card:hover {
      transform: translateY(-4px);
      border-color: rgba(214, 211, 209, 0.32);
      box-shadow: 0 28px 56px -16px rgba(0, 0, 0, 0.9), inset 0 1px 0 rgba(255, 255, 255, 0.14);
    }

    .base-card.is-matriz {
      border-color: rgba(251, 191, 36, 0.35);
      background:
        radial-gradient(110% 90% at 100% 0%, rgba(251, 191, 36, 0.09), transparent 60%),
        linear-gradient(165deg, rgba(36, 33, 30, 0.92) 0%, rgba(19, 18, 17, 0.97) 100%);
    }

    .base-card.is-matriz:hover {
      border-color: rgba(251, 191, 36, 0.65);
    }

    body.theme-light .base-card {
      background: #ffffff;
      border-color: #e2e8f0;
      box-shadow: 0 14px 32px rgba(15, 23, 42, 0.07);
    }

    .base-card-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.85rem;
    }

    .base-card-ident {
      display: flex;
      align-items: center;
      gap: 0.85rem;
      min-width: 0;
    }

    .base-icon-box {
      width: 46px;
      height: 46px;
      border-radius: 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
      flex-shrink: 0;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.28);
    }

    .base-title-wrap {
      min-width: 0;
    }

    .base-title {
      font-family: 'Outfit', sans-serif;
      font-size: 1.08rem;
      font-weight: 800;
      letter-spacing: -0.015em;
      color: #fafaf9;
      margin: 0 0 0.32rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    body.theme-light .base-title {
      color: #0f172a;
    }

    .base-meta-row {
      display: flex;
      align-items: center;
      gap: 0.42rem;
      flex-wrap: wrap;
    }

    .base-status-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 0.68rem;
      font-weight: 700;
      color: #34d399;
      background: rgba(16, 185, 129, 0.13);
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

    .base-admin-pill {
      font-size: 0.63rem;
      font-weight: 800;
      color: #fde68a;
      background: rgba(251, 191, 36, 0.16);
      border: 1px solid rgba(251, 191, 36, 0.38);
      border-radius: 999px;
      padding: 2px 7px;
      letter-spacing: 0.05em;
    }

    body.theme-light .base-admin-pill {
      color: #92400e;
      background: rgba(245, 158, 11, 0.15);
    }

    .base-genres-pills {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      flex-wrap: wrap;
    }

    .base-genre-chip {
      font-size: 0.74rem;
      font-weight: 600;
      color: #d6d3d1;
      background: rgba(214, 211, 209, 0.08);
      border: 1px solid rgba(214, 211, 209, 0.13);
      padding: 0.24rem 0.68rem;
      border-radius: 999px;
    }

    body.theme-light .base-genre-chip {
      color: #334155;
      background: #f1f5f9;
      border-color: #e2e8f0;
    }

    .base-card-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding-top: 0.85rem;
      border-top: 1px solid rgba(214, 211, 209, 0.09);
    }

    body.theme-light .base-card-footer {
      border-top-color: #e2e8f0;
    }

    .base-db-tag {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.71rem;
      color: #78716c;
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }

    .base-db-tag.is-current {
      color: #34d399;
      font-weight: 700;
    }

    .base-btn-enter {
      height: 36px;
      padding: 0 1.05rem;
      border-radius: 999px;
      background: linear-gradient(135deg, #f5f5f4, #d6d3d1);
      border: none;
      color: #141312;
      font-family: inherit;
      font-size: 0.8rem;
      font-weight: 800;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.35rem;
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.35);
      transition: all 0.2s ease;
    }

    .base-btn-enter:hover {
      background: linear-gradient(135deg, #ffffff, #e7e5e4);
      transform: translateX(2px);
    }

    .base-card.is-matriz .base-btn-enter {
      background: linear-gradient(135deg, #fbbf24, #d97706);
      color: #141312;
      box-shadow: 0 8px 20px rgba(245, 158, 11, 0.28);
    }

    body.theme-light .base-btn-enter {
      background: #0f172a;
      color: #ffffff;
    }

    .bases-footer-note {
      margin-top: 1.65rem;
      font-size: 0.78rem;
      color: #78716c;
      text-align: center;
    }

    .bases-empty {
      grid-column: 1 / -1;
      text-align: center;
      padding: 2.5rem 1rem;
      color: #a8a29e;
      background: rgba(24, 23, 22, 0.65);
      border: 1px dashed rgba(214, 211, 209, 0.15);
      border-radius: 20px;
    }

    @keyframes basesFadeIn {
      from { opacity: 0; transform: translateY(6px); }
      to { opacity: 1; transform: translateY(0); }
    }
  </style>

  <!-- Barra Superior -->
  <header class="bases-topbar">
    <a href="#/bases" class="bases-brand">
      <span class="bases-brand-icon">
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
          <rect x="2" y="2" width="20" height="20" rx="4"></rect>
          <path d="M7 2v20M17 2v20M2 12h20M2 7h5M2 17h5M17 17h5M17 7h5"></path>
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

  <!-- Notificação discreta -->
  <div class="bases-toast-pill hidden" id="bases-toast-pill">
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#34d399" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><polyline points="9 12 11 14 15 10"></polyline></svg>
    <span id="bases-toast-text">3 base(s) disponível(is)</span>
    <button type="button" class="bases-toast-close" id="bases-toast-close" aria-label="Fechar aviso">&times;</button>
  </div>

  <!-- Conteúdo Principal -->
  <main class="bases-main">
    <span class="bases-hero-pill">
      <span class="bases-hero-dot"></span>
      <span>Rede Multi-Bases DevCine</span>
    </span>
    <h1 class="bases-heading">Escolha sua Unidade</h1>
    <p class="bases-subtitle" id="bases-subtitle">Selecione em qual sala e base de dados você deseja navegar agora.</p>

    <!-- Abas & Busca -->
    <div class="bases-controls-bar">
      <div class="bases-tabs-bar" role="tablist">
        <button type="button" class="bases-tab-btn active" id="tab-btn-bases" data-tab="bases">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path></svg>
          <span>Unidades</span>
          <span class="bases-tab-count" id="bases-count-badge">3</span>
        </button>
        <button type="button" class="bases-tab-btn" id="tab-btn-atalhos" data-tab="atalhos">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect></svg>
          <span>Acesso Rápido</span>
          <span class="bases-tab-count">4</span>
        </button>
      </div>

      <div class="bases-search-wrap" id="bases-search-wrap">
        <svg class="bases-search-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <input type="search" id="bases-search-input" class="bases-search-input" placeholder="Buscar unidade ou gênero...">
      </div>
    </div>

    <!-- Grid de Unidades / Bases -->
    <section class="bases-grid" id="bases-cards-grid"></section>

    <!-- Grid de Acesso Rápido -->
    <section class="bases-grid hidden" id="atalhos-cards-grid"></section>

    <div class="bases-footer-note" id="bases-footer-note">3 unidades disponíveis</div>
  </main>
`;

const UNIT_VISUALS = {
  devcine: {
    accent: 'linear-gradient(90deg, #fbbf24, #d97706)',
    iconBg: 'linear-gradient(135deg, #fbbf24, #d97706)',
    pills: ['Todos os Gêneros', 'Gestão Global'],
    icon: `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="#141312" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18h20v2H2zM3 15l2-9 5 4 2-6 2 6 5-4 2 9z"/></svg>`
  },
  'devcine-iraja': {
    accent: 'linear-gradient(90deg, #e11d48, #fb7185)',
    iconBg: 'linear-gradient(135deg, #e11d48, #9f1239)',
    pills: ['Ação', 'Terror'],
    icon: `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`
  },
  'devcine-olaria': {
    accent: 'linear-gradient(90deg, #10b981, #34d399)',
    iconBg: 'linear-gradient(135deg, #10b981, #047857)',
    pills: ['Comédia', 'Drama'],
    icon: `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>`
  },
  'devcine-ramos': {
    accent: 'linear-gradient(90deg, #8b5cf6, #a78bfa)',
    iconBg: 'linear-gradient(135deg, #7c3aed, #4c1d95)',
    pills: ['Suspense', 'Super-Heróis'],
    icon: `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`
  }
};

export async function mount() {
  if (localStorage.getItem('lexcine_theme') === 'light') {
    document.body.classList.add('theme-light');
  }

  const sessionUser = getCurrentSessionUser();
  if (!sessionUser || !sessionUser.isLoggedIn) {
    window.location.hash = '#/login';
    return;
  }

  const isSuper = hasSuperAdminAccess(sessionUser);
  const currentActive = getActiveTenant(sessionUser);

  const subtitleEl = document.getElementById('bases-subtitle');
  if (subtitleEl && isSuper) {
    subtitleEl.textContent = 'Você tem acesso exclusivo à DevCine Matriz (Super Admin) e a todas as unidades regionais.';
  }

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
    toastText.textContent = `${accessibleUnits.length} unidade(s) liberada(s) para @${cleanHandle}`;
    toastPill.classList.remove('hidden');
    const hideTimer = setTimeout(() => toastPill.classList.add('hidden'), 4200);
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
      footerNote.textContent = `${list.length} unidade${list.length === 1 ? '' : 's'} disponível${list.length === 1 ? '' : 'is'} • Rede DevCine`;
    }

    if (list.length === 0) {
      basesGrid.innerHTML = `<div class="bases-empty">Nenhuma unidade encontrada para "${query}".</div>`;
      return;
    }

    basesGrid.innerHTML = list.map((u) => {
      const vis = UNIT_VISUALS[u.slug] || UNIT_VISUALS['devcine-iraja'];
      const isCurrent = currentActive.slug === u.slug;
      return `
        <article class="base-card ${u.isMatriz ? 'is-matriz' : ''}" style="--unit-accent: ${vis.accent};" data-slug="${u.slug}">
          <div class="base-card-top">
            <div class="base-card-ident">
              <div class="base-icon-box" style="background: ${vis.iconBg};">${vis.icon}</div>
              <div class="base-title-wrap">
                <h2 class="base-title">${u.name}</h2>
                <div class="base-meta-row">
                  <span class="base-status-pill">
                    <span class="base-status-dot"></span>
                    Online
                  </span>
                  ${u.isMatriz ? '<span class="base-admin-pill">SUPER ADMIN</span>' : ''}
                </div>
              </div>
            </div>
          </div>

          <div class="base-genres-pills">
            ${vis.pills.map((p) => `<span class="base-genre-chip">${p}</span>`).join('')}
          </div>

          <div class="base-card-footer">
            <span class="base-db-tag ${isCurrent ? 'is-current' : ''}">
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path></svg>
              <span>${u.dbName}${isCurrent ? ' (atual)' : ''}</span>
            </span>
            <button type="button" class="base-btn-enter" data-access-slug="${u.slug}">
              <span>Entrar</span>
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
  }

  function renderShortcuts() {
    if (!atalhosGrid) return;
    const shortcuts = [
      {
        title: 'Meu Perfil',
        tag: 'Personalização',
        desc: 'Avatar, cor da capa e carteirinha 3D',
        accent: 'linear-gradient(90deg, #a8a29e, #d6d3d1)',
        iconBg: 'linear-gradient(135deg, #57534e, #292524)',
        icon: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
        route: '#/perfil'
      },
      {
        title: 'BlogFilm',
        tag: 'Comunidade',
        desc: 'Críticas, debates e notícias de cinema',
        accent: 'linear-gradient(90deg, #e11d48, #fb7185)',
        iconBg: 'linear-gradient(135deg, #e11d48, #9f1239)',
        icon: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
        route: '#/blogfilm'
      },
      {
        title: 'Terminal SISLOC',
        tag: 'Modo Retrô',
        desc: 'Locadora clássica MS-DOS dos anos 90',
        accent: 'linear-gradient(90deg, #10b981, #34d399)',
        iconBg: 'linear-gradient(135deg, #059669, #065f46)',
        icon: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>`,
        route: '#/terminal'
      },
      {
        title: 'Catálogo Atual',
        tag: currentActive.name,
        desc: `Voltar direto para ${currentActive.subtitle}`,
        accent: 'linear-gradient(90deg, #fbbf24, #d97706)',
        iconBg: 'linear-gradient(135deg, #d97706, #92400e)',
        icon: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>`,
        route: '#/dashboard'
      }
    ];

    atalhosGrid.innerHTML = shortcuts.map((s) => `
      <article class="base-card" style="--unit-accent: ${s.accent};">
        <div class="base-card-top">
          <div class="base-card-ident">
            <div class="base-icon-box" style="background: ${s.iconBg};">${s.icon}</div>
            <div class="base-title-wrap">
              <h2 class="base-title">${s.title}</h2>
              <div class="base-meta-row">
                <span class="base-genre-chip">${s.tag}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="base-genres-pills">
          <span style="font-size: 0.8rem; color: #a8a29e;">${s.desc}</span>
        </div>
        <div class="base-card-footer">
          <span class="base-db-tag">Atalho DevCine</span>
          <button type="button" class="base-btn-enter" data-shortcut-route="${s.route}">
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
