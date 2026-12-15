import {
  TENANT_UNITS,
  getCurrentSessionUser,
  hasSuperAdminAccess,
  hasBaseAdminAccess,
  hasAnyAdminAccess,
  canAccessTenant,
  getActiveTenant,
  setActiveTenant,
  getUserProfile,
  fetchUserAllowedTenants
} from '../db.js';

export const title = 'DevCine — Escolha sua Base';
export const bodyClass = 'bases-body';

export const template = `
  <style>
    body.bases-body {
      margin: 0;
      min-height: 100vh;
      background-color: #141312;
      background-image:
        radial-gradient(70% 50% at 50% 0%, rgba(168, 162, 158, 0.11) 0%, transparent 65%),
        radial-gradient(50% 45% at 12% 90%, rgba(120, 113, 108, 0.08) 0%, transparent 60%),
        radial-gradient(50% 45% at 88% 85%, rgba(87, 83, 78, 0.09) 0%, transparent 60%),
        linear-gradient(180deg, #161514 0%, #111010 100%);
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
        radial-gradient(60% 45% at 50% 0%, rgba(15, 23, 42, 0.04) 0%, transparent 65%);
      color: #0f172a;
    }

    .bases-topbar {
      width: 100%;
      max-width: 1120px;
      margin: 0 auto;
      padding: 1.35rem 1.75rem;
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
      font-size: 1.2rem;
      letter-spacing: -0.02em;
    }

    body.theme-light .bases-brand {
      color: #0f172a;
    }

    .bases-brand-icon {
      width: 36px;
      height: 36px;
      border-radius: 11px;
      background: linear-gradient(145deg, #3f3b38, #1c1917);
      border: 1px solid rgba(214, 211, 209, 0.24);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #e7e5e4;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.14);
    }

    body.theme-light .bases-brand-icon {
      background: #0f172a;
      border-color: #0f172a;
      color: #ffffff;
    }

    .bases-brand .highlight {
      color: #a8a29e;
      font-weight: 700;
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
      background: rgba(34, 32, 30, 0.85);
      border: 1px solid rgba(214, 211, 209, 0.15);
      color: #f5f5f4;
      font-family: inherit;
      font-size: 0.83rem;
      font-weight: 600;
      cursor: pointer;
      backdrop-filter: blur(16px);
      transition: all 0.2s ease;
    }

    .bases-user-pill:hover {
      background: rgba(46, 43, 40, 0.95);
      border-color: rgba(214, 211, 209, 0.3);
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
      background: linear-gradient(135deg, #44403c, #1c1917);
      border: 1px solid rgba(214, 211, 209, 0.25);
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
      width: 210px;
      background: rgba(28, 25, 23, 0.97);
      border: 1px solid rgba(214, 211, 209, 0.16);
      border-radius: 16px;
      padding: 0.45rem;
      box-shadow: 0 22px 55px rgba(0, 0, 0, 0.8);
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
      color: #fca5a5;
    }

    /* Notificação sutil cinza queimado */
    .bases-toast-pill {
      position: fixed;
      bottom: 22px;
      right: 22px;
      z-index: 50;
      display: inline-flex;
      align-items: center;
      gap: 0.55rem;
      padding: 0.62rem 1rem;
      border-radius: 999px;
      background: rgba(28, 25, 23, 0.94);
      border: 1px solid rgba(214, 211, 209, 0.22);
      color: #e7e5e4;
      font-size: 0.79rem;
      font-weight: 600;
      box-shadow: 0 14px 34px rgba(0, 0, 0, 0.55);
      backdrop-filter: blur(16px);
      animation: basesFadeIn 0.25s ease;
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
      max-width: 1040px;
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
      background: rgba(168, 162, 158, 0.1);
      border: 1px solid rgba(214, 211, 209, 0.18);
      color: #d6d3d1;
      font-size: 0.69rem;
      font-weight: 700;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      margin-bottom: 0.85rem;
    }

    .bases-hero-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #a8a29e;
    }

    body.theme-light .bases-hero-pill {
      background: #f1f5f9;
      border-color: #cbd5e1;
      color: #475569;
    }

    .bases-heading {
      font-family: 'Outfit', sans-serif;
      font-size: clamp(1.95rem, 3.6vw, 2.55rem);
      font-weight: 800;
      letter-spacing: -0.03em;
      color: #fafaf9;
      margin: 0 0 0.45rem;
      text-align: center;
    }

    body.theme-light .bases-heading {
      color: #0f172a;
    }

    .bases-subtitle {
      font-size: 0.9rem;
      color: #a8a29e;
      margin: 0 0 1.75rem;
      text-align: center;
      max-width: 520px;
      line-height: 1.55;
    }

    body.theme-light .bases-subtitle {
      color: #475569;
    }

    /* Barra de Controles */
    .bases-controls-bar {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.9rem;
      flex-wrap: wrap;
      margin-bottom: 1.4rem;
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
      padding: 0.48rem 1rem;
      border: none;
      border-radius: 999px;
      background: transparent;
      color: #a8a29e;
      font-family: inherit;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .bases-tab-btn:hover {
      color: #fafaf9;
    }

    .bases-tab-btn.active {
      background: linear-gradient(135deg, rgba(168, 162, 158, 0.26), rgba(120, 113, 108, 0.2));
      border: 1px solid rgba(214, 211, 209, 0.34);
      color: #fafaf9;
      font-weight: 700;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.14);
    }

    body.theme-light .bases-tab-btn {
      color: #475569;
    }

    body.theme-light .bases-tab-btn.active {
      background: #0f172a;
      border-color: #0f172a;
      color: #ffffff;
    }

    .bases-tab-count {
      font-size: 0.69rem;
      font-weight: 700;
      padding: 1px 7px;
      border-radius: 999px;
      background: rgba(214, 211, 209, 0.12);
      color: inherit;
    }

    .bases-search-wrap {
      position: relative;
      flex: 1 1 240px;
      max-width: 310px;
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
      padding: 0.6rem 0.95rem 0.6rem 2.4rem;
      border-radius: 999px;
      background: rgba(24, 23, 22, 0.85);
      border: 1px solid rgba(214, 211, 209, 0.14);
      color: #fafaf9;
      font-family: inherit;
      font-size: 0.83rem;
      outline: none;
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }

    .bases-search-input::placeholder {
      color: #78716c;
    }

    .bases-search-input:focus {
      border-color: rgba(214, 211, 209, 0.42);
      box-shadow: 0 0 0 3px rgba(168, 162, 158, 0.14);
    }

    body.theme-light .bases-search-input {
      background: #ffffff;
      border-color: #cbd5e1;
      color: #0f172a;
    }

    /* Container das Seções */
    .bases-sections-stack {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 1.15rem;
    }

    .bases-sections-stack.hidden {
      display: none !important;
    }

    .bases-section-label {
      font-size: 0.68rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: #78716c;
      margin-bottom: 0.55rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    /* Card em Cinza Queimado Glass (Estilo Unificado) */
    .base-card {
      background:
        radial-gradient(100% 90% at 100% 0%, rgba(214, 211, 209, 0.05) 0%, transparent 55%),
        linear-gradient(165deg, rgba(38, 35, 33, 0.86) 0%, rgba(21, 20, 19, 0.94) 100%);
      border: 1px solid rgba(214, 211, 209, 0.13);
      border-radius: 20px;
      padding: 1.25rem 1.25rem 1.1rem;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 1.1rem;
      box-shadow:
        0 20px 45px -18px rgba(0, 0, 0, 0.82),
        inset 0 1px 0 rgba(255, 255, 255, 0.09);
      backdrop-filter: blur(22px);
      -webkit-backdrop-filter: blur(22px);
      transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.22s ease, box-shadow 0.22s ease;
    }

    .base-card:hover {
      transform: translateY(-3px);
      border-color: rgba(214, 211, 209, 0.3);
      box-shadow:
        0 26px 54px -16px rgba(0, 0, 0, 0.9),
        inset 0 1px 0 rgba(255, 255, 255, 0.14);
    }

    /* Card Exclusivo da Matriz (Horizontal em destaque acima das 3 filiais) */
    .base-card.is-matriz {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 1rem 1.5rem;
      padding: 1.35rem 1.5rem;
      background:
        radial-gradient(85% 120% at 0% 0%, rgba(214, 211, 209, 0.11) 0%, transparent 60%),
        linear-gradient(165deg, rgba(46, 42, 39, 0.9) 0%, rgba(22, 20, 19, 0.96) 100%);
      border-color: rgba(214, 211, 209, 0.24);
    }

    .base-card.is-matriz .base-matriz-left {
      display: flex;
      align-items: center;
      gap: 1rem;
      flex: 1 1 280px;
      min-width: 0;
    }

    .base-card.is-matriz .base-matriz-right {
      display: flex;
      align-items: center;
      gap: 1rem;
      flex-wrap: wrap;
    }

    body.theme-light .base-card {
      background: #ffffff;
      border-color: #e2e8f0;
      box-shadow: 0 12px 28px rgba(15, 23, 42, 0.06);
    }

    body.theme-light .base-card.is-matriz {
      background: linear-gradient(135deg, #ffffff 0%, #f8fafc 100%);
      border-color: #cbd5e1;
    }

    /* Grid simétrico de 3 colunas para as Unidades Regionais */
    .bases-grid {
      width: 100%;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1.05rem;
    }

    @media (max-width: 880px) {
      .bases-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    @media (max-width: 600px) {
      .bases-grid {
        grid-template-columns: 1fr;
      }
    }

    .bases-grid.hidden {
      display: none !important;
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

    .base-icon-box {
      width: 44px;
      height: 44px;
      border-radius: 13px;
      background: linear-gradient(145deg, #3f3b38, #1c1917);
      border: 1px solid rgba(214, 211, 209, 0.2);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #e7e5e4;
      flex-shrink: 0;
      box-shadow: 0 8px 18px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.14);
    }

    .base-card.is-matriz .base-icon-box {
      width: 50px;
      height: 50px;
      border-radius: 15px;
      background: linear-gradient(145deg, #57534e, #292524);
      border-color: rgba(231, 229, 228, 0.34);
      color: #fafaf9;
    }

    body.theme-light .base-icon-box {
      background: #f1f5f9;
      border-color: #cbd5e1;
      color: #0f172a;
      box-shadow: none;
    }

    .base-title-wrap {
      min-width: 0;
    }

    .base-title {
      font-family: 'Outfit', sans-serif;
      font-size: 1.05rem;
      font-weight: 800;
      letter-spacing: -0.015em;
      color: #fafaf9;
      margin: 0 0 0.28rem;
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
      gap: 0.45rem;
      flex-wrap: wrap;
    }

    .base-status-inline {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 0.72rem;
      font-weight: 600;
      color: #a8a29e;
    }

    .base-status-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #34d399;
      box-shadow: 0 0 8px rgba(52, 211, 153, 0.6);
    }

    .base-admin-pill {
      font-size: 0.62rem;
      font-weight: 800;
      color: #f5f5f4;
      background: rgba(214, 211, 209, 0.14);
      border: 1px solid rgba(214, 211, 209, 0.32);
      border-radius: 999px;
      padding: 2px 8px;
      letter-spacing: 0.06em;
    }

    body.theme-light .base-admin-pill {
      color: #0f172a;
      background: #e2e8f0;
      border-color: #cbd5e1;
    }

    .base-genres-pills {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      flex-wrap: wrap;
    }

    .base-genre-chip {
      font-size: 0.73rem;
      font-weight: 600;
      color: #d6d3d1;
      background: rgba(214, 211, 209, 0.07);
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
      color: #d6d3d1;
      font-weight: 700;
    }

    .base-btn-enter {
      height: 36px;
      padding: 0 1.05rem;
      border-radius: 999px;
      background: linear-gradient(135deg, #d6d3d1, #a8a29e);
      border: 1px solid rgba(255, 255, 255, 0.2);
      color: #141312;
      font-family: inherit;
      font-size: 0.8rem;
      font-weight: 800;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.32rem;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.45);
      transition: all 0.2s ease;
    }

    .base-btn-enter:hover {
      background: linear-gradient(135deg, #f5f5f4, #d6d3d1);
      transform: translateX(2px);
    }

    .base-card.is-matriz .base-btn-enter {
      height: 40px;
      padding: 0 1.3rem;
      background: linear-gradient(135deg, #e7e5e4, #a8a29e);
    }

    body.theme-light .base-btn-enter {
      background: #0f172a;
      border-color: #0f172a;
      color: #ffffff;
      box-shadow: 0 6px 16px rgba(15, 23, 42, 0.16);
    }

    .bases-footer-note {
      margin-top: 1.75rem;
      font-size: 0.76rem;
      color: #78716c;
      text-align: center;
    }

    .bases-empty {
      grid-column: 1 / -1;
      text-align: center;
      padding: 2.5rem 1rem;
      color: #a8a29e;
      background: rgba(28, 25, 23, 0.65);
      border: 1px dashed rgba(214, 211, 209, 0.16);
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
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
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
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#a8a29e" stroke-width="2.2"><circle cx="12" cy="12" r="10"></circle><polyline points="9 12 11 14 15 10"></polyline></svg>
    <span id="bases-toast-text">3 unidade(s) disponível(is)</span>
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
        <a href="#/admin" class="bases-tab-btn hidden" id="tab-btn-superadmin" style="text-decoration: none; border-color: rgba(251, 191, 36, 0.28); color: #fde68a;">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 17l2-10 5 4 3-6 3 6 5-4 2 10H2z"></path><line x1="2" y1="20" x2="22" y2="20"></line></svg>
          <span id="tab-btn-superadmin-label">Super Admin</span>
        </a>
      </div>

      <div class="bases-search-wrap" id="bases-search-wrap">
        <svg class="bases-search-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <input type="search" id="bases-search-input" class="bases-search-input" placeholder="Buscar unidade ou gênero...">
      </div>
    </div>

    <!-- Stack de Unidades (Matriz separada no topo para Super Admin + Grid 3x1 simétrico) -->
    <div class="bases-sections-stack" id="bases-sections-stack">
      <div id="bases-matriz-container"></div>
      <div id="bases-branches-container">
        <div class="bases-section-label" id="bases-branches-heading">Unidades Regionais</div>
        <section class="bases-grid" id="bases-cards-grid"></section>
      </div>
    </div>

    <!-- Grid de Acesso Rápido -->
    <section class="bases-grid hidden" id="atalhos-cards-grid"></section>

    <div class="bases-footer-note" id="bases-footer-note">3 unidades disponíveis</div>
  </main>
`;

const UNIT_VISUALS = {
  devcine: {
    pills: ['Todos os Gêneros', 'Gestão Global'],
    icon: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18h20v2H2zM3 15l2-9 5 4 2-6 2 6 5-4 2 9z"/></svg>`
  },
  'devcine-iraja': {
    pills: ['Ação', 'Terror'],
    icon: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`
  },
  'devcine-olaria': {
    pills: ['Comédia', 'Drama'],
    icon: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>`
  },
  'devcine-ramos': {
    pills: ['Suspense', 'Super-Heróis'],
    icon: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`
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

  let isSuper = hasSuperAdminAccess(sessionUser);
  let currentActive = getActiveTenant(sessionUser);
  let accessibleUnits = Object.values(TENANT_UNITS).filter((u) => canAccessTenant(u.slug, sessionUser));

  const subtitleEl = document.getElementById('bases-subtitle');
  const userAvatarEl = document.getElementById('bases-user-avatar');
  const userNameEl = document.getElementById('bases-user-name');
  const sectionsStack = document.getElementById('bases-sections-stack');
  const matrizContainer = document.getElementById('bases-matriz-container');
  const branchesHeading = document.getElementById('bases-branches-heading');
  const basesGrid = document.getElementById('bases-cards-grid');
  const atalhosGrid = document.getElementById('atalhos-cards-grid');
  const searchInput = document.getElementById('bases-search-input');
  const searchWrap = document.getElementById('bases-search-wrap');
  const countBadge = document.getElementById('bases-count-badge');
  const footerNote = document.getElementById('bases-footer-note');
  const toastPill = document.getElementById('bases-toast-pill');
  const toastText = document.getElementById('bases-toast-text');
  const toastClose = document.getElementById('bases-toast-close');

  function syncSubtitle() {
    if (!subtitleEl) return;
    if (isSuper) {
      subtitleEl.textContent = 'Você tem acesso exclusivo à DevCine Matriz (Super Admin) e às unidades regionais.';
    } else if (accessibleUnits.length === 0) {
      subtitleEl.textContent = 'Sua conta ainda não possui nenhuma base vinculada. Solicite ao Super Admin a liberação de uma unidade.';
    } else {
      subtitleEl.textContent = 'Selecione uma unidade regional vinculada ao seu perfil para acessar o catálogo.';
    }
  }
  syncSubtitle();

  const cleanHandle = String(sessionUser.username || '').replace(/^@/, '');
  if (userNameEl) userNameEl.textContent = sessionUser.displayName || `@${cleanHandle}`;
  if (userAvatarEl) {
    userAvatarEl.textContent = (cleanHandle.charAt(0) || 'U').toUpperCase();
  }

  function refreshAccessibleState() {
    isSuper = hasSuperAdminAccess(sessionUser);
    currentActive = getActiveTenant(sessionUser);
    accessibleUnits = Object.values(TENANT_UNITS).filter((u) => canAccessTenant(u.slug, sessionUser));
    const tabSuperAdmin = document.getElementById('tab-btn-superadmin');
    const tabSuperAdminLabel = document.getElementById('tab-btn-superadmin-label');
    if (tabSuperAdmin) {
      const hasAdmin = isSuper || hasAnyAdminAccess(sessionUser);
      tabSuperAdmin.classList.toggle('hidden', !hasAdmin);
      if (tabSuperAdminLabel) {
        tabSuperAdminLabel.textContent = isSuper ? 'Super Admin' : 'Painel Admin';
      }
    }
    syncSubtitle();
    if (countBadge) countBadge.textContent = accessibleUnits.length;
    if (toastText) {
      toastText.textContent = accessibleUnits.length === 0
        ? `Nenhuma unidade vinculada para @${cleanHandle} • Aguardando Super Admin`
        : `${accessibleUnits.length} unidade(s) liberada(s) para @${cleanHandle}`;
    }
    renderBases(searchInput ? searchInput.value : '');
    renderShortcuts();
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

    const backendRole = profile.role === 'super_admin' ? 'super_admin' : 'user';
    const nextIsSuperFlag = backendRole === 'super_admin';
    if (sessionUser.role !== backendRole || Boolean(sessionUser.isSuperAdmin) !== nextIsSuperFlag) {
      sessionUser.role = backendRole;
      sessionUser.isSuperAdmin = nextIsSuperFlag;
      try {
        const serialized = JSON.stringify(sessionUser);
        if (localStorage.getItem('devcine_user')) localStorage.setItem('devcine_user', serialized);
        if (sessionStorage.getItem('devcine_user')) sessionStorage.setItem('devcine_user', serialized);
        if (localStorage.getItem('lexcine_user')) localStorage.setItem('lexcine_user', serialized);
        if (sessionStorage.getItem('lexcine_user')) sessionStorage.setItem('lexcine_user', serialized);
      } catch (_) {}
      refreshAccessibleState();
    }
  }).catch(() => {});

  fetchUserAllowedTenants(sessionUser).then(() => {
    if (sessionUser.accountStatus === 'inactive' || sessionUser.accountStatus === 'deleted') {
      localStorage.removeItem('devcine_user');
      sessionStorage.removeItem('devcine_user');
      localStorage.removeItem('lexcine_user');
      sessionStorage.removeItem('lexcine_user');
      localStorage.removeItem('devcine_active_tenant');
      window.location.hash = '#/login';
      return;
    }
    refreshAccessibleState();
  }).catch(() => {});

  let lastBasesSyncAt = Date.now();
  const handleTabFocusRefresh = () => {
    if (document.hidden || window.location.hash !== '#/bases') return;
    if (Date.now() - lastBasesSyncAt < 3500) return;
    lastBasesSyncAt = Date.now();
    fetchUserAllowedTenants(sessionUser).then(() => {
      refreshAccessibleState();
    }).catch(() => {});
  };
  window.addEventListener('focus', handleTabFocusRefresh);
  document.addEventListener('visibilitychange', handleTabFocusRefresh);

  const pollTimer = setInterval(() => {
    if (window.location.hash !== '#/bases') {
      clearInterval(pollTimer);
      return;
    }
    if (document.hidden || isSuper || accessibleUnits.length > 0) return;
    fetchUserAllowedTenants(sessionUser).then((slugs) => {
      if (Array.isArray(slugs) && slugs.length > 0) {
        refreshAccessibleState();
      }
    }).catch(() => {});
  }, 5500);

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

  if (countBadge) countBadge.textContent = accessibleUnits.length;
  if (toastPill && toastText) {
    toastText.textContent = accessibleUnits.length === 0
      ? `Nenhuma unidade vinculada para @${cleanHandle} • Aguardando Super Admin`
      : `${accessibleUnits.length} unidade(s) liberada(s) para @${cleanHandle}`;
    toastPill.classList.remove('hidden');
    const hideTimer = setTimeout(() => toastPill.classList.add('hidden'), 4200);
    if (toastClose) {
      toastClose.addEventListener('click', () => {
        clearTimeout(hideTimer);
        toastPill.classList.add('hidden');
      });
    }
  }

  function bindAccessClicks(container) {
    if (!container) return;
    container.querySelectorAll('[data-access-slug]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slug = btn.getAttribute('data-access-slug');
        if (!canAccessTenant(slug, sessionUser)) {
          if (toastPill && toastText) {
            toastText.textContent = 'Acesso restrito: apenas Super Admin pode acessar a DevCine Matriz.';
            toastPill.classList.remove('hidden');
          }
          return;
        }
        const res = setActiveTenant(slug, sessionUser);
        if (res.accessDenied) return;
        window.location.hash = '#/dashboard';
      });
    });
  }

  function renderBases(query = '') {
    if (!basesGrid || !matrizContainer) return;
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

    const matrizUnit = list.find((u) => u.isMatriz);
    const branchUnits = list.filter((u) => !u.isMatriz);

    if (footerNote) {
      footerNote.textContent = `${list.length} unidade${list.length === 1 ? '' : 's'} disponível${list.length === 1 ? '' : 'is'} • Rede DevCine`;
    }

    if (matrizUnit) {
      const vis = UNIT_VISUALS[matrizUnit.slug];
      const isCurrent = currentActive.slug === matrizUnit.slug;
      matrizContainer.innerHTML = `
        <div class="bases-section-label">Sede Administrativa (Exclusivo Super Admin)</div>
        <article class="base-card is-matriz" data-slug="${matrizUnit.slug}">
          <div class="base-matriz-left">
            <div class="base-icon-box">${vis.icon}</div>
            <div class="base-title-wrap">
              <h2 class="base-title">${matrizUnit.name}</h2>
              <div class="base-meta-row">
                <span class="base-status-inline"><span class="base-status-dot"></span>Online</span>
                <span class="base-admin-pill">SUPER ADMIN</span>
                <span class="base-db-tag ${isCurrent ? 'is-current' : ''}">• ${matrizUnit.dbName}${isCurrent ? ' (atual)' : ''}</span>
              </div>
            </div>
          </div>
          <div class="base-matriz-right">
            <div class="base-genres-pills">
              ${vis.pills.map((p) => `<span class="base-genre-chip">${p}</span>`).join('')}
            </div>
            <button type="button" class="base-btn-enter" data-access-slug="${matrizUnit.slug}">
              <span>Entrar</span>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"></polyline></svg>
            </button>
          </div>
        </article>
      `;
      bindAccessClicks(matrizContainer);
    } else {
      matrizContainer.innerHTML = '';
    }

    if (branchesHeading) {
      branchesHeading.style.display = branchUnits.length > 0 && (isSuper || matrizUnit) ? 'flex' : 'none';
    }

    if (accessibleUnits.length === 0) {
      basesGrid.innerHTML = `
        <div class="bases-empty" style="grid-column: 1 / -1; text-align: center; padding: 3rem 1.5rem;">
          <div style="font-size: 2rem; margin-bottom: 0.75rem;">🔒</div>
          <strong style="display: block; color: #f5f5f4; font-size: 1.05rem; margin-bottom: 0.45rem;">Nenhuma base vinculada ao seu perfil</strong>
          <span style="color: #a8a29e; font-size: 0.88rem; display: inline-block; max-width: 480px;">
            Contas recém-criadas não possuem unidades ativas. Peça ao Super Admin para vincular <strong>@${cleanHandle}</strong> a uma unidade no Painel Admin.
          </span>
          <div style="margin-top: 1.2rem;">
            <button type="button" id="btn-bases-recheck" class="base-btn-enter" style="display: inline-flex; margin: 0 auto;">
              <span>↻ Verificar liberação agora</span>
            </button>
          </div>
        </div>
      `;
      const recheckBtn = document.getElementById('btn-bases-recheck');
      if (recheckBtn) {
        recheckBtn.addEventListener('click', async () => {
          recheckBtn.disabled = true;
          recheckBtn.style.opacity = '0.6';
          await fetchUserAllowedTenants(sessionUser).catch(() => {});
          refreshAccessibleState();
        });
      }
      return;
    }

    if (list.length === 0) {
      basesGrid.innerHTML = `<div class="bases-empty">Nenhuma unidade encontrada para "${query}".</div>`;
      return;
    }

    basesGrid.innerHTML = branchUnits.map((u) => {
      const vis = UNIT_VISUALS[u.slug] || UNIT_VISUALS['devcine-iraja'];
      const isCurrent = currentActive.slug === u.slug;
      const isUnitAdmin = !isSuper && hasBaseAdminAccess(u.slug, sessionUser);
      return `
        <article class="base-card" data-slug="${u.slug}">
          <div class="base-card-top">
            <div class="base-card-ident">
              <div class="base-icon-box">${vis.icon}</div>
              <div class="base-title-wrap">
                <h2 class="base-title">${u.name}</h2>
                <div class="base-meta-row">
                  <span class="base-status-inline">
                    <span class="base-status-dot"></span>
                    Online
                  </span>
                  ${isUnitAdmin ? '<span class="base-admin-pill">ADMIN DA BASE</span>' : ''}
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

    bindAccessClicks(basesGrid);
  }

  function renderShortcuts() {
    if (!atalhosGrid) return;
    const shortcuts = [
      {
        title: 'Meu Perfil',
        tag: 'Personalização',
        desc: 'Avatar, cor da capa e carteirinha 3D',
        icon: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
        route: '#/perfil'
      },
      {
        title: 'BlogFilm',
        tag: 'Comunidade',
        desc: 'Críticas, debates e notícias de cinema',
        icon: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
        route: '#/blogfilm'
      },
      {
        title: 'Terminal SISLOC',
        tag: 'Modo Retrô',
        desc: 'Locadora clássica MS-DOS dos anos 90',
        icon: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>`,
        route: '#/terminal'
      },
      ...(currentActive && !currentActive.noAccess && accessibleUnits.length > 0 ? [{
        title: 'Catálogo Atual',
        tag: currentActive.name,
        desc: `Voltar direto para ${currentActive.subtitle}`,
        icon: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>`,
        route: '#/dashboard'
      }] : [])
    ];

    atalhosGrid.innerHTML = shortcuts.map((s) => `
      <article class="base-card">
        <div class="base-card-top">
          <div class="base-card-ident">
            <div class="base-icon-box">${s.icon}</div>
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
      sectionsStack?.classList.remove('hidden');
      atalhosGrid?.classList.add('hidden');
      searchWrap?.classList.remove('hidden');
      renderBases(searchInput ? searchInput.value : '');
    });

    tabAtalhos.addEventListener('click', () => {
      tabAtalhos.classList.add('active');
      tabBases.classList.remove('active');
      atalhosGrid?.classList.remove('hidden');
      sectionsStack?.classList.add('hidden');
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
