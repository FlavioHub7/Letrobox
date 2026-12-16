import '../../css/styles.css';
import '../../css/dashboard.css';
import {
  TENANT_UNITS,
  getCurrentSessionUser,
  hasSuperAdminAccess,
  hasBaseAdminAccess,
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
  registerManagedUserAccount,
  registerRecurringPayment,
  adminResetUserPassword,
  buildMovieStockCatalog,
  updateMovieStockRule,
  addCustomMovieToStock,
  addCatalogMoviesToInventoryCache
} from '../db.js';

export const title = 'DevCine — Painel do Superadmin';
export const bodyClass = 'bases-body admin-workspace-body';

export const template = `
  <div class="bases-bg-ambient" aria-hidden="true"></div>

  <style>
    body.admin-workspace-body {
      min-height: 100vh;
      margin: 0;
      background: #121110;
      color: #f5f5f4;
      font-family: 'Plus Jakarta Sans', 'Outfit', sans-serif;
      scrollbar-width: thin;
      scrollbar-color: rgba(255, 255, 255, 0.14) #121110;
    }

    body.admin-workspace-body ::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }

    body.admin-workspace-body ::-webkit-scrollbar-track {
      background: #121110;
    }

    body.admin-workspace-body ::-webkit-scrollbar-thumb {
      background: rgba(255, 255, 255, 0.14);
      border-radius: 999px;
    }

    body.admin-workspace-body ::-webkit-scrollbar-thumb:hover {
      background: rgba(255, 255, 255, 0.25);
    }

    .sa-shell {
      position: relative;
      z-index: 2;
      min-height: 100vh;
      display: grid;
      grid-template-columns: 262px minmax(0, 1fr);
      transition: grid-template-columns 0.22s ease;
    }

    .sa-shell.is-collapsed {
      grid-template-columns: 76px minmax(0, 1fr);
    }

    /* Sidebar fixa estilo SaaS moderno em Cinza Queimado */
    .sa-sidebar {
      position: sticky;
      top: 0;
      height: 100vh;
      display: flex;
      flex-direction: column;
      background: linear-gradient(180deg, rgba(22, 20, 19, 0.98) 0%, rgba(15, 14, 13, 0.99) 100%);
      border-right: 1px solid rgba(255, 255, 255, 0.08);
      padding: 1rem 0.85rem;
      box-sizing: border-box;
      overflow-y: auto;
      z-index: 20;
    }

    .sa-sidebar-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 0.25rem 0.35rem 0.9rem;
    }

    .sa-brand {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      text-decoration: none;
      color: #fafaf9;
      font-family: 'Outfit', sans-serif;
      font-weight: 800;
      font-size: 1.08rem;
      letter-spacing: 0.05em;
      overflow: hidden;
      white-space: nowrap;
    }

    .sa-brand-mark {
      width: 32px;
      height: 32px;
      border-radius: 9px;
      background: linear-gradient(135deg, rgba(255, 255, 255, 0.11), rgba(168, 162, 158, 0.08));
      border: 1px solid rgba(255, 255, 255, 0.16);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #e7e5e4;
      flex-shrink: 0;
    }

    .sa-pin-btn {
      width: 30px;
      height: 30px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.09);
      background: rgba(255, 255, 255, 0.03);
      color: #a8a29e;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.16s ease;
      flex-shrink: 0;
    }

    .sa-pin-btn:hover {
      color: #fafaf9;
      background: rgba(255, 255, 255, 0.08);
    }

    .sa-shell.is-collapsed .sa-brand-text,
    .sa-shell.is-collapsed .sa-search-box,
    .sa-shell.is-collapsed .sa-nav-group-label,
    .sa-shell.is-collapsed .sa-nav-item-text,
    .sa-shell.is-collapsed .sa-user-meta {
      display: none;
    }

    .sa-search-box {
      position: relative;
      margin-bottom: 0.85rem;
    }

    .sa-search-box svg {
      position: absolute;
      left: 11px;
      top: 50%;
      transform: translateY(-50%);
      color: #78716c;
      pointer-events: none;
    }

    .sa-search-input {
      width: 100%;
      box-sizing: border-box;
      padding: 0.56rem 0.75rem 0.56rem 2.15rem;
      border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.08);
      background: rgba(10, 9, 9, 0.65);
      color: #f5f5f4;
      font-size: 0.8rem;
      font-family: inherit;
      outline: none;
      transition: border-color 0.16s ease;
    }

    .sa-search-input:focus {
      border-color: rgba(214, 211, 209, 0.45);
    }

    .sa-search-input::placeholder {
      color: #78716c;
    }

    .sa-nav {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      flex: 1;
    }

    .sa-nav-primary {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      padding: 0.65rem 0.8rem;
      border: none;
      border-bottom: 2px solid transparent;
      border-radius: 10px;
      background: transparent;
      color: #d6d3d1;
      font-size: 0.86rem;
      font-weight: 700;
      font-family: inherit;
      cursor: pointer;
      text-align: left;
      transition: all 0.16s ease;
    }

    .sa-nav-primary:hover {
      background: rgba(255, 255, 255, 0.05);
      color: #fafaf9;
    }

    .sa-nav-primary.active {
      background: linear-gradient(90deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.02));
      color: #fafaf9;
      border-bottom-color: #d6d3d1;
    }

    .sa-nav-group {
      margin-top: 0.55rem;
      border-top: 1px solid rgba(255, 255, 255, 0.055);
      padding-top: 0.6rem;
    }

    .sa-nav-group-btn {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.35rem 0.6rem;
      background: transparent;
      border: none;
      color: #78716c;
      font-size: 0.68rem;
      font-weight: 800;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      cursor: pointer;
      font-family: inherit;
    }

    .sa-nav-group-btn:hover {
      color: #d6d3d1;
    }

    .sa-nav-group-list {
      display: flex;
      flex-direction: column;
      gap: 2px;
      margin-top: 4px;
    }

    .sa-nav-group.is-closed .sa-nav-group-list {
      display: none;
    }

    .sa-nav-group.is-closed .sa-group-chevron {
      transform: rotate(-90deg);
    }

    .sa-group-chevron {
      transition: transform 0.18s ease;
    }

    .sa-nav-btn,
    .sa-nav-anchor {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      box-sizing: border-box;
      padding: 0.52rem 0.78rem;
      border-radius: 9px;
      border: 1px solid transparent;
      background: transparent;
      color: #a8a29e;
      font-size: 0.81rem;
      font-weight: 600;
      font-family: inherit;
      text-decoration: none;
      cursor: pointer;
      text-align: left;
      transition: all 0.15s ease;
    }

    .sa-nav-btn:hover,
    .sa-nav-anchor:hover {
      background: rgba(255, 255, 255, 0.05);
      color: #fafaf9;
    }

    .sa-nav-btn.active {
      background: rgba(255, 255, 255, 0.09);
      border-color: rgba(214, 211, 209, 0.28);
      color: #fafaf9;
      font-weight: 700;
    }

    .sa-nav-btn.is-hidden-search,
    .sa-nav-anchor.is-hidden-search {
      display: none;
    }

    .sa-sidebar-footer {
      margin-top: 1rem;
      padding-top: 0.85rem;
      border-top: 1px solid rgba(255, 255, 255, 0.07);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .sa-user-card {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .sa-user-avatar {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: linear-gradient(135deg, #d6d3d1, #78716c);
      color: #141312;
      font-weight: 800;
      font-size: 0.82rem;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      flex-shrink: 0;
    }

    .sa-user-avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .sa-user-meta {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .sa-user-name {
      font-size: 0.81rem;
      font-weight: 700;
      color: #fafaf9;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .sa-user-role {
      font-size: 0.7rem;
      color: #a8a29e;
    }

    .sa-logout-icon-btn {
      width: 30px;
      height: 30px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.04);
      color: #d6d3d1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
      transition: all 0.16s ease;
    }

    .sa-logout-icon-btn:hover {
      background: rgba(255, 255, 255, 0.12);
      color: #fff;
    }

    /* Main Workspace */
    .sa-main {
      min-width: 0;
      padding: 1.25rem 1.65rem 3rem;
      display: flex;
      flex-direction: column;
      gap: 1.15rem;
    }

    .sa-header-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
      padding: 1.25rem 1.45rem;
      border-radius: 16px;
      background: linear-gradient(145deg, rgba(28, 26, 24, 0.96), rgba(18, 17, 16, 0.98));
      border: 1px solid rgba(255, 255, 255, 0.085);
      box-shadow: 0 18px 46px rgba(0, 0, 0, 0.42);
    }

    .sa-header-left {
      display: flex;
      align-items: center;
      gap: 0.95rem;
      min-width: 0;
    }

    .sa-header-icon {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #e7e5e4;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .sa-header-title {
      margin: 0;
      font-family: 'Outfit', sans-serif;
      font-size: 1.42rem;
      font-weight: 800;
      color: #fafaf9;
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .sa-header-sub {
      margin: 0.25rem 0 0;
      font-size: 0.82rem;
      color: #a8a29e;
      line-height: 1.45;
    }

    .sa-header-actions {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      flex-wrap: wrap;
    }

    .sa-unit-chip {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.72rem;
      font-weight: 700;
      padding: 6px 11px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: #e7e5e4;
    }

    .sa-mobile-menu-btn {
      display: none;
      width: 36px;
      height: 36px;
      border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.04);
      color: #fafaf9;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }

    /* 3 Big Hero KPI Cards */
    .sa-hero-kpis {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1rem;
    }

    .sa-hero-kpi-card {
      text-align: left;
      padding: 1.2rem 1.35rem;
      border-radius: 16px;
      background: linear-gradient(155deg, rgba(28, 26, 24, 0.94), rgba(18, 17, 16, 0.97));
      border: 1px solid rgba(255, 255, 255, 0.08);
      box-shadow: 0 14px 35px rgba(0, 0, 0, 0.34);
      cursor: pointer;
      transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
      display: flex;
      flex-direction: column;
      gap: 1rem;
      font-family: inherit;
    }

    .sa-hero-kpi-card:hover {
      transform: translateY(-2px);
      border-color: rgba(255, 255, 255, 0.18);
      box-shadow: 0 18px 42px rgba(0, 0, 0, 0.45);
    }

    .sa-kpi-head {
      display: flex;
      align-items: center;
      gap: 0.8rem;
    }

    .sa-kpi-icon-box {
      width: 42px;
      height: 42px;
      border-radius: 11px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .sa-kpi-icon-box.is-blue,
    .sa-kpi-icon-box.is-green {
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: #e7e5e4;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
    }

    .sa-kpi-icon-box.is-amber {
      background: linear-gradient(135deg, #10b981, #059669);
      color: #ecfdf5;
      box-shadow: 0 8px 18px rgba(16, 185, 129, 0.28);
    }

    .sa-kpi-title {
      display: block;
      font-size: 0.94rem;
      font-weight: 700;
      color: #fafaf9;
    }

    .sa-kpi-subtitle {
      display: block;
      font-size: 0.74rem;
      color: #a8a29e;
      margin-top: 1px;
    }

    .sa-kpi-number {
      font-family: 'Outfit', sans-serif;
      font-size: 2rem;
      font-weight: 800;
      color: #fafaf9;
      line-height: 1.05;
      letter-spacing: -0.02em;
    }

    .sa-kpi-foot {
      font-size: 0.76rem;
      color: #78716c;
      font-weight: 600;
    }

    /* Donut & Distribution Card */
    .sa-panel {
      padding: 1.3rem 1.45rem;
      border-radius: 16px;
      background: linear-gradient(155deg, rgba(26, 24, 23, 0.94), rgba(16, 15, 14, 0.97));
      border: 1px solid rgba(255, 255, 255, 0.08);
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.36);
    }

    .sa-dist-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
      padding-bottom: 1.1rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
    }

    .sa-dist-title-wrap {
      display: flex;
      align-items: flex-start;
      gap: 0.85rem;
      max-width: 680px;
    }

    .sa-dist-badge-icon {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: #e7e5e4;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .sa-dist-title {
      margin: 0;
      font-size: 1rem;
      font-weight: 700;
      color: #fafaf9;
    }

    .sa-dist-desc {
      margin: 0.25rem 0 0;
      font-size: 0.78rem;
      color: #a8a29e;
      line-height: 1.45;
    }

    .sa-total-pill-box {
      padding: 0.6rem 1.05rem;
      border-radius: 12px;
      background: rgba(12, 11, 10, 0.65);
      border: 1px solid rgba(255, 255, 255, 0.08);
      text-align: right;
    }

    .sa-total-pill-label {
      display: block;
      font-size: 0.65rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: #78716c;
      text-transform: uppercase;
    }

    .sa-total-pill-val {
      display: block;
      font-family: 'Outfit', sans-serif;
      font-size: 1.35rem;
      font-weight: 800;
      color: #fafaf9;
      margin-top: 2px;
    }

    .sa-dist-grid {
      display: grid;
      grid-template-columns: 240px minmax(0, 1fr);
      gap: 1.5rem;
      align-items: center;
      padding-top: 1.15rem;
    }

    .sa-donut-col {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.75rem;
    }

    .sa-col-overline {
      font-size: 0.68rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #78716c;
    }

    .sa-donut-wrap {
      width: 196px;
      height: 196px;
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto;
    }

    .sa-donut-svg {
      width: 100%;
      height: 100%;
      transform: rotate(-90deg);
      overflow: visible;
    }

    .sa-donut-slice {
      cursor: pointer;
      transition: opacity 0.16s ease, stroke-width 0.16s ease;
    }

    .sa-donut-slice:hover,
    .sa-donut-slice.is-active {
      opacity: 0.92;
      stroke-width: 25;
    }

    .sa-donut-center {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      pointer-events: none;
      text-align: center;
    }

    .sa-donut-center strong {
      font-family: 'Outfit', sans-serif;
      font-size: 1.35rem;
      font-weight: 800;
      color: #fafaf9;
      line-height: 1;
    }

    .sa-donut-center span {
      font-size: 0.68rem;
      color: #a8a29e;
      margin-top: 3px;
    }

    .sa-dist-table-wrap {
      min-width: 0;
    }

    .sa-dist-hint {
      font-size: 0.74rem;
      color: #78716c;
      margin-bottom: 0.65rem;
    }

    .sa-dist-table-head,
    .sa-dist-row {
      display: grid;
      grid-template-columns: minmax(150px, 1.3fr) minmax(130px, 1.5fr) 72px 80px;
      gap: 0.75rem;
      align-items: center;
    }

    .sa-dist-table-head {
      padding: 0.45rem 0.6rem;
      font-size: 0.67rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #78716c;
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
    }

    .sa-dist-rows {
      display: flex;
      flex-direction: column;
      gap: 2px;
      margin-top: 4px;
    }

    .sa-dist-row {
      width: 100%;
      padding: 0.62rem 0.6rem;
      border-radius: 10px;
      border: 1px solid transparent;
      background: transparent;
      color: #e7e5e4;
      font-family: inherit;
      font-size: 0.82rem;
      cursor: pointer;
      text-align: left;
      transition: background 0.15s ease, border-color 0.15s ease;
    }

    .sa-dist-row:hover {
      background: rgba(255, 255, 255, 0.04);
    }

    .sa-dist-row.is-active {
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(255, 255, 255, 0.22);
    }

    .sa-dist-name {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 600;
      min-width: 0;
    }

    .sa-dist-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .sa-dist-bar-track {
      width: 100%;
      height: 7px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.07);
      overflow: hidden;
    }

    .sa-dist-bar-fill {
      height: 100%;
      border-radius: 999px;
      transition: width 0.35s ease;
    }

    .sa-dist-num {
      text-align: right;
      font-weight: 700;
      color: #fafaf9;
      font-variant-numeric: tabular-nums;
    }

    .sa-dist-pct {
      text-align: right;
      font-weight: 600;
      color: #a8a29e;
      font-variant-numeric: tabular-nums;
    }

    /* Extra Financial / Operations Grid */
    .sa-mini-kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 0.75rem;
      margin-bottom: 1.1rem;
    }

    .sa-analytics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 1.25rem;
    }

    .sa-panel-subtitle {
      margin: 0 0 10px;
      font-size: 0.84rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #d6d3d1;
    }

    .sa-list-scroll {
      max-height: 360px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 7px;
      padding-right: 3px;
    }

    .sa-page-profiles-list {
      max-height: 620px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      padding-right: 4px;
    }

    /* Barra moderna de busca e filtros de contas */
    .sa-accounts-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
      margin-bottom: 0.9rem;
    }

    .sa-accounts-title-group {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .sa-accounts-title-row {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .sa-accounts-badge-count {
      font-size: 0.71rem;
      font-weight: 700;
      padding: 3px 9px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: #d6d3d1;
    }

    .sa-accounts-search-wrap {
      position: relative;
      width: 320px;
      max-width: 100%;
    }

    .sa-accounts-search-wrap svg {
      position: absolute;
      left: 12px;
      top: 50%;
      transform: translateY(-50%);
      color: #78716c;
      pointer-events: none;
    }

    .sa-accounts-search-input {
      width: 100%;
      box-sizing: border-box;
      height: 39px;
      padding: 0 0.85rem 0 2.3rem;
      border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(10, 9, 9, 0.72);
      color: #fafaf9;
      font-size: 0.82rem;
      font-family: inherit;
      outline: none;
      transition: border-color 0.16s ease, box-shadow 0.16s ease;
    }

    .sa-accounts-search-input:focus {
      border-color: rgba(214, 211, 209, 0.45);
      box-shadow: 0 0 0 3px rgba(214, 211, 209, 0.1);
    }

    .sa-accounts-search-input::placeholder {
      color: #78716c;
    }

    .sa-quick-filters {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      margin-bottom: 0.95rem;
    }

    .sa-quick-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 30px;
      padding: 0 11px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.08);
      background: rgba(255, 255, 255, 0.03);
      color: #a8a29e;
      font-size: 0.75rem;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .sa-quick-pill:hover {
      background: rgba(255, 255, 255, 0.07);
      color: #fafaf9;
    }

    .sa-quick-pill.active {
      background: rgba(255, 255, 255, 0.12);
      border-color: rgba(255, 255, 255, 0.28);
      color: #fafaf9;
    }

    .sa-quick-pill-num {
      font-size: 0.68rem;
      font-weight: 700;
      padding: 1px 6px;
      border-radius: 999px;
      background: rgba(0, 0, 0, 0.35);
      color: inherit;
    }

    /* Card de Usuário SaaS Premium */
    .sa-acc-card {
      padding: 0.95rem 1.1rem;
      border-radius: 14px;
      background: linear-gradient(160deg, rgba(30, 28, 26, 0.72), rgba(19, 18, 17, 0.88));
      border: 1px solid rgba(255, 255, 255, 0.075);
      display: flex;
      flex-direction: column;
      gap: 0.8rem;
      transition: border-color 0.16s ease, background 0.16s ease, transform 0.16s ease;
    }

    .sa-acc-card:hover {
      border-color: rgba(255, 255, 255, 0.14);
      background: linear-gradient(160deg, rgba(34, 31, 29, 0.82), rgba(21, 19, 18, 0.92));
    }

    .sa-acc-card.is-inactive {
      opacity: 0.65;
      border-color: rgba(255, 255, 255, 0.1);
    }

    .sa-acc-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .sa-acc-ident {
      display: flex;
      align-items: center;
      gap: 0.8rem;
      min-width: 0;
    }

    .sa-acc-avatar-wrap {
      position: relative;
      width: 40px;
      height: 40px;
      flex-shrink: 0;
    }

    .sa-acc-avatar {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      background: linear-gradient(135deg, #2e2a27, #1c1917);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #fafaf9;
      font-weight: 800;
      font-size: 0.92rem;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }

    .sa-acc-avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .sa-acc-status-dot {
      position: absolute;
      right: -2px;
      bottom: -2px;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      border: 2px solid #171614;
      background: #e7e5e4;
    }

    .sa-acc-status-dot.is-inactive {
      background: #78716c;
    }

    .sa-acc-name-row {
      display: flex;
      align-items: center;
      gap: 7px;
      flex-wrap: wrap;
    }

    .sa-acc-name {
      color: #fafaf9;
      font-size: 0.91rem;
      font-weight: 700;
    }

    .sa-acc-handle {
      color: #78716c;
      font-size: 0.76rem;
      font-weight: 600;
    }

    .sa-role-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 0.66rem;
      font-weight: 700;
      letter-spacing: 0.03em;
      padding: 2px 8px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.08);
      background: rgba(255, 255, 255, 0.04);
      color: #a8a29e;
    }

    .sa-role-chip.is-super {
      background: rgba(255, 255, 255, 0.12);
      border-color: rgba(255, 255, 255, 0.28);
      color: #fafaf9;
    }

    .sa-role-chip.is-admin {
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(255, 255, 255, 0.2);
      color: #e7e5e4;
    }

    .sa-role-chip.is-inactive {
      background: rgba(255, 255, 255, 0.04);
      border-color: rgba(255, 255, 255, 0.12);
      color: #a8a29e;
    }

    .sa-acc-meta {
      color: #78716c;
      font-size: 0.75rem;
      margin-top: 3px;
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .sa-acc-metrics {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      flex-wrap: wrap;
    }

    .sa-metric-tag {
      font-size: 0.73rem;
      font-weight: 600;
      padding: 4px 9px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.035);
      border: 1px solid rgba(255, 255, 255, 0.06);
      color: #a8a29e;
    }

    .sa-metric-tag.is-wallet {
      background: rgba(16, 185, 129, 0.1);
      border-color: rgba(52, 211, 153, 0.24);
      color: #34d399;
      font-weight: 700;
    }

    .sa-metric-tag.is-plan {
      background: rgba(255, 255, 255, 0.05);
      border-color: rgba(255, 255, 255, 0.14);
      color: #d6d3d1;
      font-weight: 700;
    }

    .sa-acc-bottom {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      flex-wrap: wrap;
      padding-top: 0.72rem;
      border-top: 1px solid rgba(255, 255, 255, 0.055);
    }

    .sa-acc-access-label {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.74rem;
      font-weight: 600;
      color: #a8a29e;
    }

    .sa-acc-access-label.is-empty {
      color: #a8a29e;
    }

    .sa-acc-access-label.is-ok {
      color: #e7e5e4;
    }

    .sa-acc-controls {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      flex-wrap: wrap;
    }

    .sa-unit-pair {
      display: inline-flex;
      align-items: center;
      border-radius: 9px;
      background: rgba(12, 11, 10, 0.65);
      border: 1px solid rgba(255, 255, 255, 0.09);
      overflow: hidden;
    }

    .sa-unit-pair .admin-tenant-link-btn {
      border: none;
      border-radius: 0;
      background: transparent;
      padding: 5px 10px;
      font-size: 0.74rem;
      font-weight: 600;
      color: #d6d3d1;
      cursor: pointer;
      transition: background 0.14s ease, color 0.14s ease;
    }

    .sa-unit-pair .admin-tenant-link-btn:hover {
      background: rgba(255, 255, 255, 0.06);
      color: #fff;
    }

    .sa-unit-pair .admin-tenant-link-btn.is-linked {
      background: rgba(255, 255, 255, 0.12);
      color: #fafaf9;
      font-weight: 700;
    }

    .sa-unit-pair .admin-base-crown-btn {
      border: none;
      border-left: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 0;
      background: transparent;
      padding: 5px 8px;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 0.71rem;
      font-weight: 700;
      color: #78716c;
      cursor: pointer;
      transition: all 0.14s ease;
    }

    .sa-unit-pair .admin-base-crown-btn:hover {
      background: rgba(255, 255, 255, 0.08);
      color: #fafaf9;
    }

    .sa-unit-pair .admin-base-crown-btn.is-base-admin {
      background: rgba(255, 255, 255, 0.14);
      color: #fafaf9;
    }

    .sa-single-unit-btn {
      border-radius: 9px;
      padding: 5px 12px;
      font-size: 0.74rem;
      font-weight: 700;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.04);
      color: #d6d3d1;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .sa-single-unit-btn.is-linked {
      background: rgba(255, 255, 255, 0.12);
      border-color: rgba(255, 255, 255, 0.28);
      color: #fafaf9;
    }

    .sa-lifecycle-group {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding-left: 6px;
      border-left: 1px solid rgba(255, 255, 255, 0.08);
    }

    .sa-life-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 10px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.09);
      background: rgba(255, 255, 255, 0.03);
      color: #d6d3d1;
      font-size: 0.73rem;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .sa-life-btn.is-status:hover {
      background: rgba(255, 255, 255, 0.1);
      border-color: rgba(255, 255, 255, 0.25);
      color: #fafaf9;
    }

    /* Financeiro por Base */
    .sa-finance-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: 0.9rem;
      margin-bottom: 1.25rem;
    }

    .sa-finance-base-card {
      text-align: left;
      padding: 1rem 1.1rem;
      border-radius: 14px;
      background: linear-gradient(155deg, rgba(28, 26, 24, 0.88), rgba(17, 16, 15, 0.95));
      border: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      cursor: pointer;
      font-family: inherit;
      transition: all 0.16s ease;
    }

    .sa-finance-base-card:hover {
      border-color: rgba(255, 255, 255, 0.18);
      transform: translateY(-2px);
    }

    .sa-finance-base-card.active {
      border-color: rgba(16, 185, 129, 0.48);
      background: linear-gradient(155deg, rgba(16, 185, 129, 0.1), rgba(18, 17, 16, 0.96));
    }

    .sa-finance-base-card.is-matriz.active {
      border-color: rgba(16, 185, 129, 0.48);
      background: linear-gradient(155deg, rgba(16, 185, 129, 0.1), rgba(18, 17, 16, 0.96));
    }

    .sa-finance-val {
      font-family: 'Outfit', sans-serif;
      font-size: 1.42rem;
      font-weight: 800;
      color: #34d399;
      line-height: 1.1;
    }

    .sa-finance-breakdown {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 6px;
      font-size: 0.7rem;
      color: #a8a29e;
      padding-top: 6px;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
    }

    .sa-finance-last {
      font-size: 0.72rem;
      color: #d6d3d1;
      padding: 6px 8px;
      border-radius: 8px;
      background: rgba(0, 0, 0, 0.28);
      border: 1px solid rgba(255, 255, 255, 0.05);
      line-height: 1.38;
    }

    .sa-finance-row {
      display: grid;
      grid-template-columns: 138px 135px minmax(120px, 1fr) 120px 100px;
      gap: 0.75rem;
      align-items: center;
      padding: 0.72rem 0.9rem;
      border-radius: 12px;
      background: rgba(24, 22, 21, 0.75);
      border: 1px solid rgba(255, 255, 255, 0.065);
      font-size: 0.8rem;
    }

    .sa-finance-table-head {
      display: grid;
      grid-template-columns: 138px 135px minmax(120px, 1fr) 120px 100px;
      gap: 0.75rem;
      padding: 0.45rem 0.9rem;
      font-size: 0.68rem;
      font-weight: 800;
      letter-spacing: 0.07em;
      text-transform: uppercase;
      color: #78716c;
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
      margin-bottom: 6px;
    }

    /* Cobranças Recorrentes */
    .sa-rec-box {
      padding: 1.05rem 1.15rem;
      border-radius: 14px;
      background: rgba(14, 13, 12, 0.66);
      border: 1px solid rgba(255, 255, 255, 0.08);
      margin-bottom: 1.25rem;
    }

    .sa-rec-kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 0.65rem;
      margin: 0.85rem 0 0.9rem;
    }

    .sa-rec-kpi {
      padding: 0.7rem 0.85rem;
      border-radius: 11px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.06);
    }

    .sa-rec-kpi-label {
      display: block;
      font-size: 0.68rem;
      font-weight: 700;
      color: #78716c;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .sa-rec-kpi-val {
      display: block;
      font-family: 'Outfit', sans-serif;
      font-size: 1.25rem;
      font-weight: 800;
      color: #fafaf9;
      margin-top: 2px;
    }

    .sa-rec-row {
      display: grid;
      grid-template-columns: minmax(150px, 1.3fr) 120px 135px 135px 150px 138px;
      gap: 0.7rem;
      align-items: center;
      padding: 0.75rem 0.9rem;
      border-radius: 12px;
      background: rgba(25, 23, 22, 0.85);
      border: 1px solid rgba(255, 255, 255, 0.07);
      font-size: 0.79rem;
    }

    .sa-rec-row.is-overdue {
      border-color: rgba(248, 113, 113, 0.35);
      background: linear-gradient(145deg, rgba(239, 68, 68, 0.08), rgba(24, 22, 21, 0.9));
    }

    .sa-rec-status {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 9px;
      border-radius: 8px;
      font-size: 0.71rem;
      font-weight: 800;
      width: fit-content;
    }

    .sa-rec-status.is-ok {
      background: rgba(16, 185, 129, 0.14);
      border: 1px solid rgba(52, 211, 153, 0.32);
      color: #6ee7b7;
    }

    .sa-rec-status.is-overdue {
      background: rgba(239, 68, 68, 0.16);
      border: 1px solid rgba(248, 113, 113, 0.4);
      color: #fca5a5;
    }

    .sa-rec-status.is-cancelled {
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #a8a29e;
    }

    .sa-rec-renew-btn {
      padding: 6px 10px;
      border-radius: 8px;
      border: 1px solid rgba(52, 211, 153, 0.35);
      background: rgba(16, 185, 129, 0.14);
      color: #6ee7b7;
      font-size: 0.72rem;
      font-weight: 700;
      font-family: inherit;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .sa-rec-renew-btn:hover {
      background: rgba(16, 185, 129, 0.25);
      color: #ecfdf5;
    }

    @media (max-width: 1080px) {
      .sa-rec-row {
        grid-template-columns: 1fr;
        gap: 0.45rem;
      }
    }

    @media (max-width: 900px) {
      .sa-finance-table-head {
        display: none;
      }
      .sa-finance-row {
        grid-template-columns: 1fr;
        gap: 0.4rem;
      }
    }

    .sa-life-btn.is-reactivate {
      background: rgba(255, 255, 255, 0.1);
      border-color: rgba(255, 255, 255, 0.22);
      color: #fafaf9;
    }

    .sa-life-btn.is-delete {
      color: #d6d3d1;
      border-color: rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.04);
    }

    .sa-life-btn.is-delete:hover,
    .sa-life-btn.is-delete.is-confirming {
      background: rgba(255, 255, 255, 0.14);
      border-color: rgba(255, 255, 255, 0.3);
      color: #fafaf9;
    }

    .sa-life-btn.is-pass {
      color: #e7e5e4;
      border-color: rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.05);
    }

    .sa-life-btn.is-pass:hover {
      background: rgba(255, 255, 255, 0.14);
      border-color: rgba(255, 255, 255, 0.28);
      color: #fafaf9;
    }

    /* Modal Redefinir Senha Admin */
    .sa-pass-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 10000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1.25rem;
      background: rgba(8, 7, 7, 0.72);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
    }

    .sa-pass-modal-backdrop.hidden {
      display: none !important;
    }

    .sa-pass-modal-card {
      position: relative;
      width: 100%;
      max-width: 410px;
      border-radius: 22px;
      padding: 1.6rem 1.55rem 1.45rem;
      background: linear-gradient(155deg, rgba(32, 30, 28, 0.96), rgba(16, 15, 14, 0.99));
      border: 1px solid rgba(255, 255, 255, 0.12);
      box-shadow: 0 30px 72px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.1);
      color: #f5f5f4;
    }

    .sa-pass-modal-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin-bottom: 1rem;
    }

    .sa-pass-input-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }

    .sa-pass-input {
      width: 100%;
      height: 42px;
      border-radius: 12px;
      border: 1px solid rgba(255, 255, 255, 0.13);
      background: rgba(16, 15, 14, 0.85);
      color: #fafaf9;
      padding: 0 2.5rem 0 0.85rem;
      font-size: 0.85rem;
      font-family: inherit;
      outline: none;
    }

    .sa-pass-input:focus {
      border-color: rgba(214, 211, 209, 0.55);
    }

    .sa-pass-eye-btn {
      position: absolute;
      right: 0.65rem;
      background: transparent;
      border: none;
      color: #a8a29e;
      cursor: pointer;
      display: inline-flex;
      padding: 4px;
    }

    .sa-pass-eye-btn:hover {
      color: #fafaf9;
    }

    .sa-filter-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 0.5rem 0.75rem;
      margin-bottom: 0.75rem;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.14);
      font-size: 0.78rem;
      color: #e7e5e4;
    }

    .sa-filter-banner.hidden {
      display: none !important;
    }

    .sa-units-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(265px, 1fr));
      gap: 1rem;
    }

    .sa-unit-op-card {
      position: relative;
      overflow: hidden;
      padding: 1.2rem 1.25rem;
      border-radius: 18px;
      background: linear-gradient(155deg, rgba(30, 28, 26, 0.92) 0%, rgba(16, 15, 14, 0.97) 100%);
      border: 1px solid rgba(255, 255, 255, 0.09);
      box-shadow: 0 18px 40px -16px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.07);
      display: flex;
      flex-direction: column;
      gap: 0.95rem;
      transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
    }

    .sa-unit-op-card::before {
      content: '';
      position: absolute;
      inset: 0 0 auto 0;
      height: 2px;
      background: linear-gradient(90deg, var(--unit-accent, #a8a29e), transparent 85%);
      opacity: 0.85;
    }

    .sa-unit-op-card::after {
      content: '';
      position: absolute;
      top: -42px;
      right: -42px;
      width: 130px;
      height: 130px;
      border-radius: 50%;
      background: radial-gradient(circle, var(--unit-glow, rgba(168, 162, 158, 0.14)), transparent 70%);
      pointer-events: none;
    }

    .sa-unit-op-card:hover {
      transform: translateY(-2px);
      border-color: rgba(255, 255, 255, 0.16);
      box-shadow: 0 24px 48px -16px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.1);
    }

    .sa-unit-op-card.is-matriz {
      border-color: rgba(255, 255, 255, 0.2);
    }

    .sa-unit-card-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.75rem;
      position: relative;
      z-index: 1;
    }

    .sa-unit-brand {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-width: 0;
    }

    .sa-unit-icon-box {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: var(--unit-accent, #e7e5e4);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
    }

    .sa-unit-name {
      display: block;
      font-family: 'Outfit', sans-serif;
      font-size: 1.02rem;
      font-weight: 800;
      color: #fafaf9;
      letter-spacing: -0.01em;
    }

    .sa-unit-sub {
      display: block;
      font-size: 0.74rem;
      color: #a8a29e;
      margin-top: 2px;
    }

    .sa-unit-online-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.68rem;
      font-weight: 800;
      padding: 4px 9px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.07);
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: #e7e5e4;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .sa-pulse-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #e7e5e4;
      box-shadow: 0 0 8px rgba(231, 229, 228, 0.65);
      display: inline-block;
    }

    .sa-unit-meta-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      flex-wrap: wrap;
      font-size: 0.71rem;
      position: relative;
      z-index: 1;
    }

    .sa-unit-db-tag {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      color: #d6d3d1;
      background: rgba(255, 255, 255, 0.045);
      border: 1px solid rgba(255, 255, 255, 0.08);
      padding: 3px 8px;
      border-radius: 7px;
    }

    .sa-unit-tier-tag {
      font-weight: 700;
      color: #a8a29e;
    }

    .sa-unit-stats-pair {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.6rem;
      position: relative;
      z-index: 1;
    }

    .sa-unit-stat-tile {
      padding: 0.65rem 0.75rem;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.06);
    }

    .sa-unit-stat-label {
      display: block;
      font-size: 0.67rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #78716c;
    }

    .sa-unit-stat-val {
      display: block;
      font-family: 'Outfit', sans-serif;
      font-size: 1.3rem;
      font-weight: 800;
      color: #fafaf9;
      margin-top: 2px;
    }

    .sa-unit-admins-box {
      display: flex;
      flex-direction: column;
      gap: 0.42rem;
      position: relative;
      z-index: 1;
    }

    .sa-unit-admins-label {
      font-size: 0.68rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #78716c;
    }

    .sa-unit-admins-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
      min-height: 26px;
    }

    .sa-unit-admin-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 9px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: #e7e5e4;
      font-size: 0.72rem;
      font-weight: 700;
    }

    .sa-unit-admin-empty {
      font-size: 0.74rem;
      color: #78716c;
      font-style: italic;
    }

    .sa-unit-card-foot {
      margin-top: auto;
      padding-top: 0.75rem;
      border-top: 1px solid rgba(255, 255, 255, 0.07);
      display: flex;
      align-items: center;
      justify-content: space-between;
      position: relative;
      z-index: 1;
    }

    .sa-unit-manage-btn {
      width: 100%;
      display: inline-flex;
      align-items: center;
      justify-content: space-between;
      padding: 7px 11px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.045);
      border: 1px solid rgba(255, 255, 255, 0.09);
      color: #e7e5e4;
      font-size: 0.75rem;
      font-weight: 700;
      font-family: inherit;
      cursor: pointer;
      transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
    }

    .sa-unit-manage-btn:hover {
      background: rgba(255, 255, 255, 0.1);
      border-color: rgba(255, 255, 255, 0.2);
      color: #ffffff;
    }

    /* Criação de Contas Moderna — Cinza Queimado Glass */
    .sa-create-shell {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }

    .sa-create-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
      padding-bottom: 1rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
    }

    .sa-create-brand {
      display: flex;
      align-items: center;
      gap: 0.85rem;
    }

    .sa-create-icon-box {
      width: 44px;
      height: 44px;
      border-radius: 13px;
      background: linear-gradient(145deg, rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0.02));
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: #e7e5e4;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
    }

    .sa-create-title-row {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      flex-wrap: wrap;
    }

    .sa-create-badge {
      font-size: 0.67rem;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #d6d3d1;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.14);
      padding: 2px 9px;
      border-radius: 999px;
    }

    .sa-create-fields-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.9rem;
    }

    .sa-create-field {
      display: flex;
      flex-direction: column;
      gap: 0.42rem;
    }

    .sa-create-label-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
    }

    .sa-create-label {
      font-size: 0.76rem;
      font-weight: 700;
      color: #d6d3d1;
    }

    .sa-create-gen-btn {
      background: transparent;
      border: none;
      padding: 0;
      color: #d6d3d1;
      font-size: 0.71rem;
      font-weight: 700;
      cursor: pointer;
      font-family: inherit;
      transition: opacity 0.15s ease;
    }

    .sa-create-gen-btn:hover {
      opacity: 0.85;
      text-decoration: underline;
    }

    .sa-create-input-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }

    .sa-create-input-icon {
      position: absolute;
      left: 0.85rem;
      color: #78716c;
      display: inline-flex;
      align-items: center;
      pointer-events: none;
      transition: color 0.18s ease;
    }

    .sa-create-input-wrap:focus-within .sa-create-input-icon {
      color: #e7e5e4;
    }

    .sa-create-input {
      width: 100%;
      height: 44px;
      border-radius: 13px;
      border: 1px solid rgba(214, 211, 209, 0.14);
      background: rgba(16, 15, 14, 0.86);
      color: #fafaf9;
      padding: 0 2.5rem 0 2.55rem;
      font-size: 0.85rem;
      font-family: inherit;
      outline: none;
      transition: border-color 0.18s ease, box-shadow 0.18s ease, background 0.18s ease;
    }

    .sa-create-input::placeholder {
      color: rgba(168, 162, 158, 0.52);
    }

    .sa-create-input:hover {
      border-color: rgba(214, 211, 209, 0.26);
    }

    .sa-create-input:focus {
      background: rgba(22, 20, 19, 0.96);
      border-color: rgba(214, 211, 209, 0.55);
      box-shadow: 0 0 0 3px rgba(214, 211, 209, 0.14);
    }

    .sa-create-input:-webkit-autofill,
    .sa-create-input:-webkit-autofill:hover,
    .sa-create-input:-webkit-autofill:focus {
      -webkit-box-shadow: 0 0 0 1000px #161514 inset !important;
      -webkit-text-fill-color: #fafaf9 !important;
      caret-color: #fafaf9;
      transition: background-color 5000s ease-in-out 0s;
    }

    .sa-create-bases-box {
      padding: 0.95rem 1.05rem;
      border-radius: 14px;
      background: rgba(14, 13, 12, 0.62);
      border: 1px solid rgba(255, 255, 255, 0.07);
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }

    .sa-create-bases-title {
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #a8a29e;
    }

    .sa-create-bases-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(185px, 1fr));
      gap: 0.65rem;
    }

    .sa-base-pick-card {
      position: relative;
      cursor: pointer;
      display: block;
    }

    .sa-base-pick-card input {
      position: absolute;
      opacity: 0;
      pointer-events: none;
    }

    .sa-base-pick-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.65rem;
      padding: 0.68rem 0.85rem;
      border-radius: 12px;
      background: rgba(26, 24, 23, 0.82);
      border: 1px solid rgba(255, 255, 255, 0.09);
      transition: all 0.18s ease;
    }

    .sa-base-pick-card:hover .sa-base-pick-inner {
      border-color: rgba(255, 255, 255, 0.2);
      background: rgba(34, 31, 29, 0.92);
    }

    .sa-base-pick-card input:checked + .sa-base-pick-inner {
      background: rgba(255, 255, 255, 0.1);
      border-color: rgba(255, 255, 255, 0.34);
      box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.14);
    }

    .sa-base-pick-check {
      width: 20px;
      height: 20px;
      border-radius: 6px;
      border: 1.5px solid rgba(255, 255, 255, 0.2);
      background: rgba(255, 255, 255, 0.04);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 0.72rem;
      font-weight: 900;
      color: transparent;
      flex-shrink: 0;
      transition: all 0.16s ease;
    }

    .sa-base-pick-card input:checked + .sa-base-pick-inner .sa-base-pick-check {
      background: #e7e5e4;
      border-color: #fafaf9;
      color: #141312;
    }

    .sa-create-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
      padding-top: 0.25rem;
    }

    .sa-create-hint {
      font-size: 0.75rem;
      color: #78716c;
    }

    .sa-create-cta-btn {
      position: relative;
      overflow: hidden;
      height: 44px;
      padding: 0 1.35rem;
      border-radius: 13px;
      border: none;
      background: linear-gradient(135deg, #e7e5e4 0%, #c7c2be 52%, #a8a29e 100%);
      color: #141312;
      font-family: 'Outfit', sans-serif;
      font-weight: 800;
      font-size: 0.88rem;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      cursor: pointer;
      box-shadow: 0 12px 28px -8px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.65);
      transition: transform 0.18s ease, filter 0.18s ease, box-shadow 0.18s ease;
    }

    .sa-create-cta-btn:hover:not(:disabled) {
      transform: translateY(-1.5px);
      filter: brightness(1.06);
      box-shadow: 0 16px 34px -8px rgba(0, 0, 0, 0.78), inset 0 1px 0 rgba(255, 255, 255, 0.8);
    }

    .sa-create-cta-btn:disabled {
      opacity: 0.6;
      cursor: wait;
    }

    @media (max-width: 960px) {
      .sa-create-fields-grid {
        grid-template-columns: 1fr;
      }
    }

    .sa-toast-fixed {
      position: fixed;
      bottom: 22px;
      right: 22px;
      z-index: 9999;
      display: flex;
      flex-direction: column;
      gap: 8px;
      pointer-events: none;
    }

    .sa-toast-item {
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

    .sa-toast-item.is-success {
      border-color: rgba(52, 211, 153, 0.45);
      color: #a7f3d0;
    }

    .sa-toast-item.is-error {
      border-color: rgba(248, 113, 113, 0.45);
      color: #fecaca;
    }

    /* Estoque de Filmes no Superadmin */
    .sa-inv-add-card {
      padding: 0.95rem 1.05rem;
      border-radius: 14px;
      background: rgba(16, 15, 14, 0.78);
      border: 1px solid rgba(255, 255, 255, 0.08);
      margin-bottom: 0.9rem;
    }

    .sa-inv-add-grid {
      display: grid;
      grid-template-columns: minmax(180px, 1.5fr) minmax(130px, 1fr) 85px 95px 140px;
      gap: 0.6rem;
      align-items: end;
    }

    .sa-inv-input {
      width: 100%;
      height: 36px;
      border-radius: 9px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(25, 23, 22, 0.9);
      color: #fafaf9;
      padding: 0 0.7rem;
      font-size: 0.78rem;
      font-family: inherit;
      outline: none;
    }

    .sa-inv-input:focus {
      border-color: rgba(214, 211, 209, 0.5);
    }

    .sa-inv-row {
      display: grid;
      grid-template-columns: 44px minmax(180px, 1.5fr) 150px 125px 150px 142px;
      gap: 0.75rem;
      align-items: center;
      padding: 0.7rem 0.9rem;
      border-radius: 13px;
      background: rgba(25, 23, 22, 0.85);
      border: 1px solid rgba(255, 255, 255, 0.07);
      font-size: 0.79rem;
    }

    .sa-inv-row.is-unavailable {
      border-color: rgba(255, 255, 255, 0.14);
      background: linear-gradient(145deg, rgba(255, 255, 255, 0.03), rgba(20, 19, 18, 0.92));
    }

    .sa-inv-poster {
      width: 44px;
      height: 62px;
      border-radius: 8px;
      object-fit: cover;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .sa-inv-stepper {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 9px;
      padding: 3px 6px;
    }

    .sa-inv-step-btn {
      width: 24px;
      height: 24px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.06);
      color: #f5f5f4;
      font-weight: 800;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: background 0.14s ease;
    }

    .sa-inv-step-btn:hover {
      background: rgba(255, 255, 255, 0.16);
    }

    .sa-inv-toggle-btn {
      padding: 6px 10px;
      border-radius: 9px;
      font-size: 0.72rem;
      font-weight: 700;
      font-family: inherit;
      cursor: pointer;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.06);
      color: #d6d3d1;
      transition: all 0.15s ease;
    }

    .sa-inv-toggle-btn:hover {
      background: rgba(255, 255, 255, 0.14);
      color: #fafaf9;
    }

    .sa-inv-toggle-btn.is-release {
      border-color: rgba(255, 255, 255, 0.28);
      background: rgba(255, 255, 255, 0.12);
      color: #fafaf9;
    }

    .sa-inv-toggle-btn.is-release:hover {
      background: rgba(255, 255, 255, 0.2);
      color: #ffffff;
    }

    @media (max-width: 1080px) {
      .sa-inv-row,
      .sa-inv-add-grid {
        grid-template-columns: 1fr;
        gap: 0.45rem;
      }
      .sa-inv-poster {
        display: none;
      }
    }

    @media (max-width: 980px) {
      .sa-shell,
      .sa-shell.is-collapsed {
        grid-template-columns: 1fr;
      }
      .sa-sidebar {
        display: none;
        position: fixed;
        inset: 0 auto 0 0;
        width: 268px;
        z-index: 100;
      }
      .sa-sidebar.is-mobile-open {
        display: flex;
      }
      .sa-mobile-menu-btn {
        display: inline-flex;
      }
      .sa-hero-kpis {
        grid-template-columns: 1fr;
      }
      .sa-dist-grid {
        grid-template-columns: 1fr;
      }
    }
  </style>

  <div class="sa-shell" id="sa-shell">
    <!-- Sidebar Lateral Moderna -->
    <aside class="sa-sidebar" id="sa-sidebar" aria-label="Menu do Superadmin">
      <div class="sa-sidebar-top">
        <a href="#/dashboard" class="sa-brand">
          <span class="sa-brand-mark">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M2 17l2-10 5 4 3-6 3 6 5-4 2 10H2z"></path>
              <line x1="2" y1="20" x2="22" y2="20"></line>
            </svg>
          </span>
          <span class="sa-brand-text">DEVCINE</span>
        </a>
        <button type="button" class="sa-pin-btn" id="sa-sidebar-toggle" title="Recolher / Expandir barra lateral">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"></rect><line x1="9" y1="3" x2="9" y2="21"></line></svg>
        </button>
      </div>

      <div class="sa-search-box">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
        <input type="search" id="sa-menu-search" class="sa-search-input" placeholder="Buscar página..." autocomplete="off">
      </div>

      <nav class="sa-nav" id="sa-nav">
        <button type="button" class="sa-nav-primary active" data-sa-view="dashboard">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="14" width="7" height="7" rx="1"></rect><rect x="3" y="14" width="7" height="7" rx="1"></rect></svg>
          <span class="sa-nav-item-text">Dashboard</span>
        </button>

        <div class="sa-nav-group" data-sa-group="cadastros">
          <button type="button" class="sa-nav-group-btn">
            <span class="sa-nav-group-label">Cadastros</span>
            <svg class="sa-group-chevron" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="6 9 12 15 18 9"></polyline></svg>
          </button>
          <div class="sa-nav-group-list">
            <button type="button" class="sa-nav-btn" data-sa-view="accounts" data-search-terms="contas perfis usuarios vincular excluir inativar">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
              <span class="sa-nav-item-text">Contas &amp; Perfis</span>
            </button>
            <button type="button" class="sa-nav-btn" data-sa-view="create" data-search-terms="criar login novo usuario cadastrar vincular">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="8.5" cy="7" r="4"></circle><line x1="20" y1="8" x2="20" y2="14"></line><line x1="23" y1="11" x2="17" y2="11"></line></svg>
              <span class="sa-nav-item-text">Criar Login</span>
            </button>
            <button type="button" class="sa-nav-btn" id="sa-nav-pending" data-sa-view="pending" data-search-terms="inativas bloqueadas sem vinculo pendentes">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line></svg>
              <span class="sa-nav-item-text">Inativas &amp; Sem Vínculo</span>
            </button>
            <button type="button" class="sa-nav-btn" id="sa-nav-base-finance" data-sa-view="base-finance" data-search-terms="financeiro faturamento assinaturas base unidade">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
              <span class="sa-nav-item-text">Financeiro da Base</span>
            </button>
          </div>
        </div>

        <div class="sa-nav-group" data-sa-group="comercial">
          <button type="button" class="sa-nav-group-btn">
            <span class="sa-nav-group-label">Comercial</span>
            <svg class="sa-group-chevron" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="6 9 12 15 18 9"></polyline></svg>
          </button>
          <div class="sa-nav-group-list">
            <button type="button" class="sa-nav-btn" data-sa-view="commercial" data-search-terms="comercial faturamento receita locacoes planos reembolsos">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
              <span class="sa-nav-item-text">Receita &amp; Locações</span>
            </button>
            <button type="button" class="sa-nav-btn" data-sa-view="finance" data-search-terms="financeiro pagamentos bases pix cartao recargas extrato">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg>
              <span class="sa-nav-item-text">Financeiro por Base</span>
            </button>
            <button type="button" class="sa-nav-btn" data-sa-view="recurring" data-search-terms="cobrancas recorrentes mensalidade em dia devendo vencimento planos">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
              <span class="sa-nav-item-text">Cobranças Recorrentes</span>
            </button>
          </div>
        </div>

        <div class="sa-nav-group" data-sa-group="operacao">
          <button type="button" class="sa-nav-group-btn">
            <span class="sa-nav-group-label">Operação</span>
            <svg class="sa-group-chevron" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="6 9 12 15 18 9"></polyline></svg>
          </button>
          <div class="sa-nav-group-list">
            <button type="button" class="sa-nav-btn" data-sa-view="units" data-search-terms="unidades bases matriz iraja olaria ramos admins coroa">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path></svg>
              <span class="sa-nav-item-text">Unidades &amp; Admins</span>
            </button>
            <button type="button" class="sa-nav-btn" data-sa-view="inventory" data-search-terms="estoque filmes disponiveis indisponiveis copias locacoes catalogo">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
              <span class="sa-nav-item-text">Estoque de Filmes</span>
            </button>
          </div>
        </div>

        <div class="sa-nav-group" data-sa-group="plataforma">
          <button type="button" class="sa-nav-group-btn">
            <span class="sa-nav-group-label">Plataforma</span>
            <svg class="sa-group-chevron" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="6 9 12 15 18 9"></polyline></svg>
          </button>
          <div class="sa-nav-group-list">
            <a href="#/bases" class="sa-nav-anchor" data-search-terms="trocar base unidades">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6"></path><path d="M10 14L21 3"></path><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path></svg>
              <span class="sa-nav-item-text">Escolher Unidade</span>
            </a>
            <a href="#/dashboard" class="sa-nav-anchor" id="admin-nav-catalogo" data-search-terms="catalogo filmes inicio">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="4"></rect><path d="M7 2v20"></path><path d="M17 2v20"></path><path d="M2 12h20"></path></svg>
              <span class="sa-nav-item-text">Catálogo de Filmes</span>
            </a>
            <a href="#/blogfilm" class="sa-nav-anchor" data-search-terms="blogfilm forum comunidade">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
              <span class="sa-nav-item-text">BlogFilm</span>
            </a>
          </div>
        </div>
      </nav>

      <div class="sa-sidebar-footer">
        <div class="sa-user-card">
          <span class="sa-user-avatar" id="admin-page-user-avatar">A</span>
          <div class="sa-user-meta">
            <span class="sa-user-name" id="admin-page-user-handle">@flaviohub7</span>
            <span class="sa-user-role" id="admin-nav-tab-self">Superadmin</span>
          </div>
        </div>
        <button type="button" class="sa-logout-icon-btn" id="admin-page-logout-btn" title="Sair da Conta">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
        </button>
      </div>
    </aside>

    <!-- Conteúdo Principal -->
    <main class="sa-main">
      <!-- Header Banner estilo SaaS -->
      <header class="sa-header-card">
        <div class="sa-header-left">
          <button type="button" class="sa-mobile-menu-btn" id="sa-mobile-menu-btn" aria-label="Abrir menu">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
          </button>
          <span class="sa-header-icon">
            <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
          </span>
          <div>
            <h1 class="sa-header-title" id="admin-page-title">Painel do Superadmin</h1>
            <p class="sa-header-sub" id="admin-page-subtitle">
              Controle total da plataforma DevCine. Gerencie usuários, unidades regionais, administradores e locações com poder administrativo completo.
            </p>
          </div>
        </div>

        <div class="sa-header-actions">
          <span class="sa-unit-chip" id="admin-page-unit-chip">devcine</span>
          <button type="button" class="admin-refresh-btn" id="btn-admin-refresh-stats" title="Recarregar dados do MySQL">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>
            <span>Atualizar</span>
          </button>
        </div>
      </header>

      <div id="admin-api-sync-banner" class="admin-api-warning-banner hidden">
        <span>⚠️</span>
        <div>
          <strong>Sem conexão com o banco MySQL online:</strong> os vínculos e alterações feitas agora ficaram apenas neste navegador e serão sincronizados quando a API responder.
        </div>
      </div>

      <!-- 3 Cards Hero KPI -->
      <section class="sa-hero-kpis" id="admin-section-hero-kpis">
        <button type="button" class="sa-hero-kpi-card" data-sa-jump="accounts">
          <div class="sa-kpi-head">
            <span class="sa-kpi-icon-box is-blue">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            </span>
            <div>
              <span class="sa-kpi-title">Usuários Ativos</span>
              <span class="sa-kpi-subtitle">Gerenciar contas</span>
            </div>
          </div>
          <div class="sa-kpi-number" id="admin-stat-total-profiles">0</div>
          <span class="sa-kpi-foot" id="sa-kpi-users-foot">Total de usuários cadastrados</span>
        </button>

        <button type="button" class="sa-hero-kpi-card" data-sa-jump="units">
          <div class="sa-kpi-head">
            <span class="sa-kpi-icon-box is-green">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18"></path><path d="M5 21V7l8-4v18"></path><path d="M19 21V11l-6-4"></path><path d="M9 9h.01"></path><path d="M9 12h.01"></path><path d="M9 15h.01"></path></svg>
            </span>
            <div>
              <span class="sa-kpi-title">Unidades / Bases</span>
              <span class="sa-kpi-subtitle">Organizações ativas</span>
            </div>
          </div>
          <div class="sa-kpi-number" id="admin-stat-units-count">4</div>
          <span class="sa-kpi-foot" id="sa-kpi-units-foot">Bases conectadas na rede DevCine</span>
        </button>

        <button type="button" class="sa-hero-kpi-card" data-sa-jump="commercial">
          <div class="sa-kpi-head">
            <span class="sa-kpi-icon-box is-amber">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20"></path><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
            </span>
            <div>
              <span class="sa-kpi-title">Faturamento &amp; Locações</span>
              <span class="sa-kpi-subtitle">Receita disponível</span>
            </div>
          </div>
          <div class="sa-kpi-number" id="admin-stat-total-revenue" style="color: #6ee7b7;">R$ 0,00</div>
          <span class="sa-kpi-foot" id="sa-kpi-revenue-foot">0 locações computadas na rede</span>
        </button>
      </section>

      <!-- Card Donut & Distribuição por Unidade -->
      <section class="sa-panel" id="admin-section-distribution">
        <div class="sa-dist-header">
          <div class="sa-dist-title-wrap">
            <span class="sa-dist-badge-icon">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"></circle><path d="M20 21a8 8 0 1 0-16 0"></path></svg>
            </span>
            <div>
              <h3 class="sa-dist-title" id="sa-dist-title">Contas vinculadas por unidade da rede</h3>
              <p class="sa-dist-desc" id="sa-dist-desc">
                Distribuição de acessos entre Matriz, Irajá, Olaria, Ramos e contas pendentes. Percentuais calculados sobre o total de perfis cadastrados.
              </p>
            </div>
          </div>
          <div class="sa-total-pill-box">
            <span class="sa-total-pill-label">Total de Perfis</span>
            <span class="sa-total-pill-val" id="admin-donut-total">0</span>
          </div>
        </div>

        <div class="sa-dist-grid">
          <div class="sa-donut-col">
            <span class="sa-col-overline">Distribuição</span>
            <div class="sa-donut-wrap">
              <svg class="sa-donut-svg" viewBox="0 0 180 180" id="admin-donut-chart" role="img" aria-label="Gráfico de distribuição por unidade"></svg>
              <div class="sa-donut-center">
                <strong id="admin-donut-center-val">0</strong>
                <span>perfis</span>
              </div>
            </div>
          </div>

          <div class="sa-dist-table-wrap">
            <div class="sa-dist-hint">Clique em uma fatia do gráfico ou linha abaixo para filtrar as contas.</div>
            <div class="sa-dist-table-head">
              <span>Unidade / Status</span>
              <span>Participação</span>
              <span style="text-align: right;">Perfis</span>
              <span style="text-align: right;">% do Total</span>
            </div>
            <div class="sa-dist-rows" id="admin-dist-rows"></div>
          </div>
        </div>
      </section>

      <!-- Seção: Operação de Unidades & Admins de Base -->
      <section class="sa-panel hidden" id="admin-section-units">
        <div class="sa-accounts-head">
          <div class="sa-accounts-title-group">
            <div class="sa-accounts-title-row">
              <h4 class="admin-section-title" style="margin: 0;">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 17l2-10 5 4 3-6 3 6 5-4 2 10H2z"></path><line x1="2" y1="20" x2="22" y2="20"></line></svg>
                <span>Unidades Operacionais &amp; Admins Regionais</span>
              </h4>
              <span class="sa-accounts-badge-count" id="sa-units-summary-chip">4 bases online</span>
            </div>
            <p class="admin-section-sub" style="margin: 0;">Visão das bases DevCine, schemas isolados, contas vinculadas e administradores responsáveis.</p>
          </div>
        </div>
        <div class="sa-units-grid" id="admin-units-op-grid"></div>
      </section>

      <!-- Seção: Criar Novo Login -->
      <section class="sa-panel hidden" id="admin-section-create">
        <div id="admin-create-login-card" class="sa-create-shell">
          <div class="sa-create-head">
            <div class="sa-create-brand">
              <span class="sa-create-icon-box" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="8.5" cy="7" r="4"></circle><line x1="20" y1="8" x2="20" y2="14"></line><line x1="23" y1="11" x2="17" y2="11"></line></svg>
              </span>
              <div>
                <div class="sa-create-title-row">
                  <h4 class="admin-section-title admin-create-title" style="margin: 0;">Criar Novo Login &amp; Vincular</h4>
                  <span class="sa-create-badge">Cadastro Rápido</span>
                </div>
                <p class="admin-section-sub" id="admin-create-sub" style="margin: 3px 0 0;">Crie uma conta e já libere o acesso às unidades desejadas.</p>
              </div>
            </div>
          </div>

          <form id="admin-create-login-form" class="sa-create-shell" autocomplete="off">
            <div class="sa-create-fields-grid">
              <div class="sa-create-field">
                <label class="sa-create-label" for="admin-new-username">Usuário da conta</label>
                <div class="sa-create-input-wrap">
                  <span class="sa-create-input-icon">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                  </span>
                  <input type="text" id="admin-new-username" name="new_devcine_user" class="sa-create-input" placeholder="Ex: @maria" autocomplete="off" required>
                </div>
              </div>

              <div class="sa-create-field">
                <label class="sa-create-label" for="admin-new-email">E-mail de acesso</label>
                <div class="sa-create-input-wrap">
                  <span class="sa-create-input-icon">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
                  </span>
                  <input type="email" id="admin-new-email" name="new_devcine_email" class="sa-create-input" placeholder="e-mail@exemplo.com" autocomplete="off" required>
                </div>
              </div>

              <div class="sa-create-field">
                <div class="sa-create-label-row">
                  <label class="sa-create-label" for="admin-new-password">Senha inicial</label>
                  <button type="button" id="btn-admin-create-gen-pass" class="sa-create-gen-btn">🎲 Gerar senha</button>
                </div>
                <div class="sa-create-input-wrap">
                  <span class="sa-create-input-icon">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                  </span>
                  <input type="password" id="admin-new-password" name="new_devcine_pass" class="sa-create-input" placeholder="Mínimo 6 caracteres" minlength="6" autocomplete="new-password" required>
                  <button type="button" id="btn-toggle-admin-create-pass" class="sa-pass-eye-btn" aria-label="Mostrar senha">👁</button>
                </div>
              </div>
            </div>

            <div class="sa-create-bases-box">
              <span class="sa-create-bases-title" id="admin-create-bases-label">Unidades com Acesso Inicial (opcional)</span>
              <div id="admin-create-target-bases" class="sa-create-bases-grid"></div>
            </div>

            <div class="sa-create-footer">
              <span class="sa-create-hint">A conta já fica ativa imediatamente após a criação.</span>
              <button type="submit" id="btn-admin-create-login" class="sa-create-cta-btn">
                <span>Criar &amp; Vincular</span>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
              </button>
            </div>
          </form>
        </div>
      </section>

      <!-- Seção: Contas, Bases & Controle de Acesso -->
      <section class="sa-panel hidden" id="admin-section-accounts">
        <div class="sa-accounts-head">
          <div class="sa-accounts-title-group">
            <div class="sa-accounts-title-row">
              <h4 class="admin-section-title" style="margin: 0;">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
                <span>Contas, Bases &amp; Controle de Acesso</span>
              </h4>
              <span class="sa-accounts-badge-count" id="sa-accounts-count-chip">0 contas</span>
            </div>
            <p class="admin-section-sub" style="margin: 0;">Vincule unidades, promova Admins regionais, inative ou exclua contas não utilizadas.</p>
          </div>
          <div class="sa-accounts-search-wrap">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <input type="search" id="admin-profiles-search" class="sa-accounts-search-input" placeholder="Buscar por nome, @usuário ou e-mail..." autocomplete="off">
          </div>
        </div>

        <div id="sa-accounts-quick-filters" class="sa-quick-filters"></div>

        <div id="sa-active-filter-bar" class="sa-filter-banner hidden">
          <span id="sa-active-filter-label">Filtro ativo</span>
          <button type="button" id="sa-clear-base-filter" style="background: transparent; border: 1px solid rgba(255, 255, 255, 0.22); color: #e7e5e4; border-radius: 7px; padding: 3px 9px; font-size: 0.74rem; font-weight: 700; cursor: pointer;">Mostrar Todos ×</button>
        </div>
        <div id="admin-profiles-list" class="sa-page-profiles-list"></div>
      </section>

      <!-- Seção: Comercial, Receita, Top Filmes & Locações -->
      <section class="sa-panel hidden" id="admin-section-analytics">
        <div class="sa-mini-kpis" id="admin-section-kpis">
          <div class="kpi-card">
            <span class="kpi-card-label">Faturamento Avulso</span>
            <span class="kpi-card-val" id="admin-stat-rental-revenue" style="color: #6ee7b7;">R$ 0,00</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-card-label">Faturamento Planos</span>
            <span class="kpi-card-val" id="admin-stat-sub-revenue" style="color: #6ee7b7;">R$ 0,00</span>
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
            <span class="kpi-card-val" id="admin-stat-refunded-rentals" style="color: #fca5a5;">0</span>
          </div>
        </div>

        <div class="sa-analytics-grid">
          <div>
            <h4 class="sa-panel-subtitle">🏆 Filmes Mais Alugados</h4>
            <div id="admin-top-movies-list" class="sa-list-scroll"></div>
          </div>
          <div>
            <h4 class="sa-panel-subtitle">🕒 Locações Recentes</h4>
            <div id="admin-recent-rentals-list" class="sa-list-scroll"></div>
          </div>
        </div>
      </section>

      <!-- Seção: Financeiro por Base (Pagamentos efetuados por unidade) -->
      <section class="sa-panel hidden" id="admin-section-finance">
        <div class="sa-accounts-head">
          <div class="sa-accounts-title-group">
            <div class="sa-accounts-title-row">
              <h4 class="admin-section-title" style="margin: 0;">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg>
                <span>Financeiro &amp; Pagamentos por Base</span>
              </h4>
              <span class="sa-accounts-badge-count" id="sa-finance-total-chip">0 pagamentos</span>
            </div>
            <p class="admin-section-sub" style="margin: 0;">Veja exatamente quando cada base efetuou pagamentos (Pix, Cartão, Assinaturas e Locações).</p>
          </div>
          <div class="sa-accounts-search-wrap">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <input type="search" id="admin-finance-search" class="sa-accounts-search-input" placeholder="Buscar por @usuário, base ou método..." autocomplete="off">
          </div>
        </div>

        <div class="sa-finance-grid" id="admin-finance-bases-grid"></div>

        <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 0.75rem;">
          <div id="admin-finance-type-filters" class="sa-quick-filters" style="margin-bottom: 0;">
            <button type="button" class="sa-quick-pill active" data-fin-type="all">Todos</button>
            <button type="button" class="sa-quick-pill" data-fin-type="recharge">Recargas Pix/Cartão</button>
            <button type="button" class="sa-quick-pill" data-fin-type="subscription">Assinaturas</button>
            <button type="button" class="sa-quick-pill" data-fin-type="rental">Aluguéis</button>
          </div>
          <button type="button" id="admin-finance-clear-base" class="sa-quick-pill hidden">Mostrar todas as bases ×</button>
        </div>

        <div class="sa-finance-table-head">
          <span>Data &amp; Hora</span>
          <span>Base</span>
          <span>Pagamento / Usuário</span>
          <span>Método</span>
          <span style="text-align: right;">Valor</span>
        </div>
        <div id="admin-finance-payments-list" class="sa-page-profiles-list"></div>
      </section>

      <!-- Seção separada: Cobranças Recorrentes Mensais -->
      <section class="sa-panel hidden" id="admin-section-recurring">
        <div class="sa-accounts-head">
          <div class="sa-accounts-title-group">
            <div class="sa-accounts-title-row">
              <h4 class="admin-section-title" style="margin: 0;">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                <span>Cobranças Recorrentes Mensais (Em dia vs Devendo)</span>
              </h4>
              <span class="sa-accounts-badge-count" id="sa-rec-total-chip">0 assinaturas</span>
            </div>
            <p class="admin-section-sub" style="margin: 0;">Vencimento no mesmo dia do mês seguinte à assinatura. Passou do dia sem renovar, entra em <strong>Devendo</strong>.</p>
          </div>
          <div class="sa-accounts-search-wrap">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <input type="search" id="admin-rec-search" class="sa-accounts-search-input" placeholder="Buscar por @usuário, plano ou base..." autocomplete="off">
          </div>
        </div>

        <div class="sa-rec-kpis" style="margin-top: 0;">
          <div class="sa-rec-kpi">
            <span class="sa-rec-kpi-label">Em dia</span>
            <span class="sa-rec-kpi-val" id="sa-rec-up-count" style="color: #6ee7b7;">0</span>
          </div>
          <div class="sa-rec-kpi">
            <span class="sa-rec-kpi-label">Devendo</span>
            <span class="sa-rec-kpi-val" id="sa-rec-overdue-count" style="color: #fca5a5;">0</span>
          </div>
          <div class="sa-rec-kpi">
            <span class="sa-rec-kpi-label">Mensalidade Ativa (MRR)</span>
            <span class="sa-rec-kpi-val" id="sa-rec-mrr-val" style="color: #6ee7b7;">R$ 0,00</span>
          </div>
          <div class="sa-rec-kpi">
            <span class="sa-rec-kpi-label">Total em Atraso</span>
            <span class="sa-rec-kpi-val" id="sa-rec-overdue-val" style="color: #fca5a5;">R$ 0,00</span>
          </div>
        </div>

        <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 0.85rem;">
          <div id="admin-rec-status-filters" class="sa-quick-filters" style="margin-bottom: 0;">
            <button type="button" class="sa-quick-pill active" data-rec-filter="all">Todos</button>
            <button type="button" class="sa-quick-pill" data-rec-filter="overdue">⚠️ Devendo</button>
            <button type="button" class="sa-quick-pill" data-rec-filter="up_to_date">✅ Em dia</button>
          </div>
          <div id="admin-rec-base-filters" class="sa-quick-filters" style="margin-bottom: 0;"></div>
        </div>

        <div id="admin-finance-recurring-list" class="sa-page-profiles-list"></div>
      </section>

      <!-- Seção exclusiva para Admin da Base: Resumo Financeiro e Assinaturas da própria unidade -->
      <section class="sa-panel hidden" id="admin-section-base-finance">
        <div class="sa-accounts-head">
          <div class="sa-accounts-title-group">
            <div class="sa-accounts-title-row">
              <h4 class="admin-section-title" style="margin: 0;">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
                <span id="sa-bf-title">Financeiro da Unidade</span>
              </h4>
              <span class="sa-accounts-badge-count" id="sa-bf-unit-chip">Exclusivo da Base</span>
            </div>
            <p class="admin-section-sub" id="sa-bf-sub" style="margin: 0;">Resumo de faturamento, assinaturas ativas e movimentações financeiras desta base.</p>
          </div>
        </div>

        <div class="sa-rec-kpis" style="margin-top: 0;">
          <div class="sa-rec-kpi">
            <span class="sa-rec-kpi-label">Faturamento da Base</span>
            <span class="sa-rec-kpi-val" id="sa-bf-total-rev" style="color: #6ee7b7;">R$ 0,00</span>
          </div>
          <div class="sa-rec-kpi">
            <span class="sa-rec-kpi-label">Assinaturas na Base</span>
            <span class="sa-rec-kpi-val" id="sa-bf-subs-count" style="color: #e7e5e4;">0</span>
            <span id="sa-bf-subs-sub" style="display:block;font-size:0.69rem;color:#78716c;margin-top:2px;">0 em dia • 0 devendo</span>
          </div>
          <div class="sa-rec-kpi">
            <span class="sa-rec-kpi-label">Receita em Planos</span>
            <span class="sa-rec-kpi-val" id="sa-bf-subs-rev" style="color: #6ee7b7;">R$ 0,00</span>
          </div>
          <div class="sa-rec-kpi">
            <span class="sa-rec-kpi-label">Locações &amp; Recargas</span>
            <span class="sa-rec-kpi-val" id="sa-bf-rentals-rev" style="color: #6ee7b7;">R$ 0,00</span>
            <span id="sa-bf-rentals-sub" style="display:block;font-size:0.69rem;color:#78716c;margin-top:2px;">0 locação(ões) • 0 pgto(s)</span>
          </div>
        </div>

        <div class="sa-analytics-grid">
          <div>
            <h4 class="sa-panel-subtitle">👑 Assinantes desta Base</h4>
            <div id="admin-base-subscribers-list" class="sa-list-scroll"></div>
          </div>
          <div>
            <h4 class="sa-panel-subtitle">💳 Pagamentos Recentes na Base</h4>
            <div id="admin-base-payments-list" class="sa-list-scroll"></div>
          </div>
        </div>
      </section>

      <!-- Seção: Estoque de Filmes da Locadora -->
      <section class="sa-panel hidden" id="admin-section-inventory">
        <div class="sa-accounts-head">
          <div class="sa-accounts-title-group">
            <div class="sa-accounts-title-row">
              <h4 class="admin-section-title" style="margin: 0;">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
                <span>Estoque de Filmes &amp; Disponibilidade para Aluguel</span>
              </h4>
              <span class="sa-accounts-badge-count" id="sa-inv-total-chip">0 filmes</span>
            </div>
            <p class="admin-section-sub" style="margin: 0;">Controle quantos filmes estão no catálogo, quantas cópias estão disponíveis, em locação ativa ou indisponíveis para aluguel.</p>
          </div>
          <div class="sa-accounts-search-wrap">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <input type="search" id="admin-inv-search" class="sa-accounts-search-input" placeholder="Buscar por título, gênero ou IMDb ID..." autocomplete="off">
          </div>
        </div>

        <div class="sa-rec-kpis" style="margin-top: 0;">
          <div class="sa-rec-kpi">
            <span class="sa-rec-kpi-label">Total no Sistema</span>
            <span class="sa-rec-kpi-val" id="sa-inv-total-titles">0</span>
          </div>
          <div class="sa-rec-kpi">
            <span class="sa-rec-kpi-label">Disponíveis p/ Aluguel</span>
            <span class="sa-rec-kpi-val" id="sa-inv-available-titles" style="color: #e7e5e4;">0</span>
          </div>
          <div class="sa-rec-kpi">
            <span class="sa-rec-kpi-label">Indisponíveis p/ Aluguel</span>
            <span class="sa-rec-kpi-val" id="sa-inv-unavailable-titles" style="color: #a8a29e;">0</span>
          </div>
          <div class="sa-rec-kpi">
            <span class="sa-rec-kpi-label">Cópias Alugadas Agora</span>
            <span class="sa-rec-kpi-val" id="sa-inv-rented-copies" style="color: #d6d3d1;">0</span>
          </div>
        </div>

        <form id="admin-inv-add-form" class="sa-inv-add-card">
          <div style="font-size: 0.74rem; font-weight: 700; color: #d6d3d1; margin-bottom: 0.55rem;">+ Cadastrar Novo Filme no Estoque</div>
          <div class="sa-inv-add-grid">
            <div>
              <label style="display:block;font-size:0.68rem;color:#78716c;margin-bottom:3px;">Título do Filme</label>
              <input type="text" id="admin-inv-new-title" class="sa-inv-input" placeholder="Ex: Matrix Resurrections" required>
            </div>
            <div>
              <label style="display:block;font-size:0.68rem;color:#78716c;margin-bottom:3px;">Gênero</label>
              <input type="text" id="admin-inv-new-genre" class="sa-inv-input" placeholder="Ex: Ação • Ficção">
            </div>
            <div>
              <label style="display:block;font-size:0.68rem;color:#78716c;margin-bottom:3px;">Ano</label>
              <input type="text" id="admin-inv-new-year" class="sa-inv-input" placeholder="2024" maxlength="4">
            </div>
            <div>
              <label style="display:block;font-size:0.68rem;color:#78716c;margin-bottom:3px;">Cópias</label>
              <input type="number" id="admin-inv-new-copies" class="sa-inv-input" value="5" min="0" max="999">
            </div>
            <button type="submit" id="btn-admin-inv-add" class="sa-life-btn is-release" style="height: 36px; width: 100%; justify-content: center; border-color: rgba(255, 255, 255, 0.22); background: rgba(255, 255, 255, 0.1); color: #fafaf9;">Adicionar Filme</button>
          </div>
        </form>

        <div id="admin-inv-filters" class="sa-quick-filters" style="margin-bottom: 0.85rem;">
          <button type="button" class="sa-quick-pill active" data-inv-filter="all">Todos</button>
          <button type="button" class="sa-quick-pill" data-inv-filter="available">✅ Disponíveis</button>
          <button type="button" class="sa-quick-pill" data-inv-filter="unavailable">🚫 Indisponíveis</button>
          <button type="button" class="sa-quick-pill" data-inv-filter="rented">📀 Com Locações Ativas</button>
        </div>

        <div id="admin-inventory-list" class="sa-page-profiles-list"></div>
      </section>
    </main>
  </div>

  <div class="sa-pass-modal-backdrop hidden" id="admin-reset-pass-modal" role="dialog" aria-modal="true" aria-labelledby="sa-reset-pass-title">
    <div class="sa-pass-modal-card">
      <div class="sa-pass-modal-head">
        <div>
          <span style="display:inline-flex;align-items:center;gap:5px;font-size:0.68rem;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#d6d3d1;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.14);padding:3px 9px;border-radius:999px;margin-bottom:6px;">🔑 Controle de Acesso</span>
          <h4 id="sa-reset-pass-title" style="margin:0;font-family:'Outfit',sans-serif;font-size:1.18rem;color:#fafaf9;">Redefinir Senha</h4>
          <p id="admin-reset-pass-target-label" style="margin:3px 0 0;font-size:0.77rem;color:#a8a29e;">Defina uma nova senha para @usuario</p>
        </div>
        <button type="button" id="btn-close-admin-reset-modal" class="sa-life-btn" aria-label="Fechar" style="width:30px;height:30px;justify-content:center;border-radius:50%;padding:0;">✕</button>
      </div>

      <form id="admin-reset-pass-form" style="display:flex;flex-direction:column;gap:0.85rem;" novalidate>
        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:5px;">
            <label for="admin-reset-new-pass" style="font-size:0.75rem;font-weight:600;color:#d6d3d1;">Nova Senha</label>
            <button type="button" id="btn-admin-gen-pass" style="background:transparent;border:none;color:#d6d3d1;font-size:0.71rem;font-weight:700;cursor:pointer;font-family:inherit;">🎲 Gerar senha aleatória</button>
          </div>
          <div class="sa-pass-input-wrap">
            <input type="password" id="admin-reset-new-pass" class="sa-pass-input" placeholder="Mínimo 6 caracteres" minlength="6" autocomplete="new-password" required>
            <button type="button" id="btn-toggle-admin-reset-pass" class="sa-pass-eye-btn" aria-label="Mostrar senha">👁</button>
          </div>
        </div>

        <div>
          <label for="admin-reset-confirm-pass" style="display:block;font-size:0.75rem;font-weight:600;color:#d6d3d1;margin-bottom:5px;">Confirmar Nova Senha</label>
          <input type="password" id="admin-reset-confirm-pass" class="sa-pass-input" placeholder="Repita a nova senha" minlength="6" autocomplete="new-password" style="padding-right:0.85rem;" required>
        </div>

        <div id="admin-reset-pass-error" style="font-size:0.76rem;color:#fca5a5;min-height:16px;"></div>

        <div style="display:flex;gap:0.6rem;justify-content:flex-end;margin-top:2px;">
          <button type="button" id="btn-cancel-admin-reset-pass" class="sa-life-btn" style="padding:8px 14px;font-size:0.78rem;">Cancelar</button>
          <button type="submit" id="btn-admin-save-pass" class="sa-life-btn" style="padding:8px 16px;font-size:0.78rem;border-color:rgba(255,255,255,0.24);background:rgba(255,255,255,0.12);color:#fafaf9;">Salvar Nova Senha</button>
        </div>
      </form>
    </div>
  </div>

  <div class="sa-toast-fixed" id="admin-toast-stack" aria-live="polite"></div>
`;

const DONUT_PALETTE = {
  devcine: '#e7e5e4',
  'devcine-iraja': '#a8a29e',
  'devcine-olaria': '#78716c',
  'devcine-ramos': '#57534e',
  none: '#d6d3d1',
  inactive: '#44403c'
};

const DISTRIBUTION_CHART_PALETTE = {
  devcine: '#fbbf24',
  'devcine-iraja': '#38bdf8',
  'devcine-olaria': '#34d399',
  'devcine-ramos': '#a78bfa',
  none: '#fb7185',
  inactive: '#64748b'
};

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
    item.className = `sa-toast-item ${type === 'success' ? 'is-success' : (type === 'error' ? 'is-error' : '')}`;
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

  // Admin de Base só pode gerenciar estando dentro de uma base onde possui permissão específica de Admin
  if (!isSuper && (!activeTenant || activeTenant.noAccess || !hasBaseAdminAccess(activeTenant.slug, currentUser))) {
    window.location.hash = '#/bases';
    return;
  }

  const activeSlug = activeTenant?.slug;
  const pageTitleEl = document.getElementById('admin-page-title');
  const pageSubEl = document.getElementById('admin-page-subtitle');
  const navSelfEl = document.getElementById('admin-nav-tab-self');
  const unitChipEl = document.getElementById('admin-page-unit-chip');
  const userHandleEl = document.getElementById('admin-page-user-handle');
  const userAvatarEl = document.getElementById('admin-page-user-avatar');
  const catalogoLinkEl = document.getElementById('admin-nav-catalogo');
  const navPendingBtn = document.getElementById('sa-nav-pending');
  const navBaseFinanceBtn = document.getElementById('sa-nav-base-finance');

  if (catalogoLinkEl && (!activeTenant || activeTenant.noAccess)) {
    catalogoLinkEl.style.display = 'none';
  }
  if (navPendingBtn && !isSuper) {
    navPendingBtn.style.display = 'none';
  }
  if (navBaseFinanceBtn && isSuper) {
    navBaseFinanceBtn.style.display = 'none';
  }
  if (unitChipEl) {
    unitChipEl.textContent = activeTenant?.dbName || activeTenant?.slug || 'devcine';
  }
  const cleanHandle = String(currentUser.username || '').replace(/^@/, '');
  if (userHandleEl) userHandleEl.textContent = `@${cleanHandle}`;
  if (userAvatarEl) userAvatarEl.textContent = (cleanHandle.charAt(0) || 'A').toUpperCase();

  if (!isSuper && activeTenant) {
    const shortUnit = activeTenant.name.replace('DevCine ', '');
    if (pageTitleEl) pageTitleEl.innerHTML = `<span>🛡️</span> Usuários da Base — ${activeTenant.name}`;
    if (pageSubEl) pageSubEl.textContent = `Acesso exclusivo à unidade ${activeTenant.name}. Crie novos usuários apenas para esta base e gerencie os membros dela.`;
    if (navSelfEl) navSelfEl.textContent = `Admin ${shortUnit}`;

    // Oculta completamente funções globais do Superadmin do sistema
    const dashNavBtn = document.querySelector('[data-sa-view="dashboard"]');
    if (dashNavBtn) dashNavBtn.style.display = 'none';
    const comercialGrp = document.querySelector('[data-sa-group="comercial"]');
    if (comercialGrp) comercialGrp.style.display = 'none';
    const operacaoGrp = document.querySelector('[data-sa-group="operacao"]');
    if (operacaoGrp) operacaoGrp.style.display = 'none';
    const cadLabel = document.querySelector('[data-sa-group="cadastros"] .sa-nav-group-label');
    if (cadLabel) cadLabel.textContent = `Base ${shortUnit}`;
    const createTitle = document.querySelector('#admin-section-create .admin-create-title');
    if (createTitle) createTitle.textContent = `Criar Usuário para ${activeTenant.name}`;
    const submitCreateBtnLabel = document.querySelector('#btn-admin-create-login span');
    if (submitCreateBtnLabel) submitCreateBtnLabel.textContent = `Criar em ${shortUnit}`;
    const accountsTitleSpan = document.querySelector('#admin-section-accounts .admin-section-title span');
    if (accountsTitleSpan) accountsTitleSpan.textContent = `Usuários da ${activeTenant.name}`;
    const accountsSub = document.querySelector('#admin-section-accounts .admin-section-sub');
    if (accountsSub) accountsSub.textContent = `Lista restrita aos usuários desta unidade. Admins regionais não visualizam ou criam contas em outras bases.`;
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

  // Sidebar collapse & mobile drawer
  const shellEl = document.getElementById('sa-shell');
  const sidebarEl = document.getElementById('sa-sidebar');
  const sidebarToggleBtn = document.getElementById('sa-sidebar-toggle');
  const mobileMenuBtn = document.getElementById('sa-mobile-menu-btn');
  if (sidebarToggleBtn && shellEl) {
    sidebarToggleBtn.addEventListener('click', () => {
      shellEl.classList.toggle('is-collapsed');
    });
  }
  if (mobileMenuBtn && sidebarEl) {
    mobileMenuBtn.addEventListener('click', () => {
      sidebarEl.classList.toggle('is-mobile-open');
    });
  }

  // Sidebar collapsible groups
  document.querySelectorAll('.sa-nav-group-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const grp = btn.closest('.sa-nav-group');
      if (grp) grp.classList.toggle('is-closed');
    });
  });

  // Sidebar search filter
  const menuSearchInput = document.getElementById('sa-menu-search');
  if (menuSearchInput) {
    menuSearchInput.addEventListener('input', (e) => {
      const q = (e.target.value || '').trim().toLowerCase();
      document.querySelectorAll('#sa-nav .sa-nav-btn, #sa-nav .sa-nav-anchor').forEach((item) => {
        const text = (item.textContent || '').toLowerCase();
        const terms = (item.getAttribute('data-search-terms') || '').toLowerCase();
        item.classList.toggle('is-hidden-search', Boolean(q && !text.includes(q) && !terms.includes(q)));
      });
    });
  }

  let cachedAdminProfiles = [];
  let activeAdminBaseFilter = 'all';
  let lastAdminMutationAt = 0;

  const adminProfilesListEl = document.getElementById('admin-profiles-list');
  const adminProfilesSearchInput = document.getElementById('admin-profiles-search');

  const sectionHeroKpis = document.getElementById('admin-section-hero-kpis');
  const sectionDistribution = document.getElementById('admin-section-distribution');
  const sectionUnits = document.getElementById('admin-section-units');
  const sectionCreate = document.getElementById('admin-section-create');
  const sectionAccounts = document.getElementById('admin-section-accounts');
  const sectionAnalytics = document.getElementById('admin-section-analytics');
  const sectionFinance = document.getElementById('admin-section-finance');
  const sectionRecurring = document.getElementById('admin-section-recurring');
  const sectionInventory = document.getElementById('admin-section-inventory');
  const sectionBaseFinance = document.getElementById('admin-section-base-finance');

  function setActiveSidebarView(view) {
    const safeView = (!isSuper && !['accounts', 'create', 'base-home', 'base-finance'].includes(view)) ? 'base-home' : view;
    document.querySelectorAll('[data-sa-view]').forEach((el) => {
      el.classList.toggle('active', el.getAttribute('data-sa-view') === (safeView === 'base-home' ? 'accounts' : safeView));
    });
    if (sidebarEl) sidebarEl.classList.remove('is-mobile-open');

    if (safeView === 'pending' && isSuper) {
      activeAdminBaseFilter = 'inactive';
      renderAdminBasesOverview();
      renderAdminProfilesList(adminProfilesSearchInput ? adminProfilesSearchInput.value : '');
    }

    const isDash = isSuper && safeView === 'dashboard';
    const isBaseHome = !isSuper && safeView === 'base-home';
    if (sectionHeroKpis) sectionHeroKpis.classList.toggle('hidden', !isDash && (!isSuper || safeView !== 'commercial'));
    if (sectionDistribution) sectionDistribution.classList.toggle('hidden', !isDash);
    if (sectionUnits) sectionUnits.classList.toggle('hidden', !isSuper || safeView !== 'units');
    if (sectionCreate) sectionCreate.classList.toggle('hidden', !isBaseHome && safeView !== 'create');
    if (sectionAccounts) sectionAccounts.classList.toggle('hidden', !isBaseHome && safeView !== 'accounts' && (!isSuper || safeView !== 'pending'));
    if (sectionAnalytics) sectionAnalytics.classList.toggle('hidden', !isSuper || (safeView !== 'commercial' && safeView !== 'analytics'));
    if (sectionFinance) sectionFinance.classList.toggle('hidden', !isSuper || safeView !== 'finance');
    if (sectionRecurring) sectionRecurring.classList.toggle('hidden', !isSuper || safeView !== 'recurring');
    if (sectionInventory) sectionInventory.classList.toggle('hidden', !isSuper || safeView !== 'inventory');
    if (sectionBaseFinance) sectionBaseFinance.classList.toggle('hidden', isSuper || safeView !== 'base-finance');
  }

  if (!isSuper) {
    setActiveSidebarView('base-home');
  }

  document.querySelectorAll('[data-sa-view]').forEach((navBtn) => {
    navBtn.addEventListener('click', () => {
      const view = navBtn.getAttribute('data-sa-view') || 'dashboard';
      if (view === 'accounts' && activeAdminBaseFilter === 'inactive') {
        activeAdminBaseFilter = 'all';
        renderAdminBasesOverview();
        renderAdminProfilesList(adminProfilesSearchInput ? adminProfilesSearchInput.value : '');
      }
      setActiveSidebarView(view);
    });
  });

  document.querySelectorAll('[data-sa-jump]').forEach((cardBtn) => {
    cardBtn.addEventListener('click', () => {
      const targetView = cardBtn.getAttribute('data-sa-jump');
      if (targetView) setActiveSidebarView(targetView);
    });
  });

  function renderAdminCreateLoginControls() {
    const targetsWrap = document.getElementById('admin-create-target-bases');
    const createSubEl = document.getElementById('admin-create-sub');
    const basesLabelEl = document.getElementById('admin-create-bases-label');
    if (createSubEl) {
      createSubEl.textContent = isSuper
        ? 'Crie um novo login e selecione as bases iniciais (ou deixe sem vínculo).'
        : `Este usuário será criado com acesso exclusivo à ${activeTenant?.name || 'sua base'} (não pode acessar outras bases).`;
    }
    if (basesLabelEl) {
      basesLabelEl.textContent = isSuper
        ? 'Unidades com Acesso Inicial (opcional)'
        : 'Vínculo da Unidade';
    }
    if (!targetsWrap) return;
    if (isSuper) {
      const regionalUnits = Object.values(TENANT_UNITS).filter((u) => !u.requiresSuperAdmin);
      targetsWrap.innerHTML = regionalUnits.map((u) => {
        const dotColor = DONUT_PALETTE[u.slug] || '#a8a29e';
        return `
          <label class="sa-base-pick-card">
            <input type="checkbox" value="${u.slug}" name="admin-create-base-opt">
            <div class="sa-base-pick-inner">
              <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                <span style="width:8px;height:8px;border-radius:50%;background:${dotColor};flex-shrink:0;"></span>
                <div style="min-width:0;">
                  <div style="font-size:0.8rem;font-weight:700;color:#fafaf9;">${u.name.replace('DevCine ', '')}</div>
                  <div style="font-size:0.68rem;color:#78716c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${u.subtitle}</div>
                </div>
              </div>
              <span class="sa-base-pick-check">✓</span>
            </div>
          </label>
        `;
      }).join('');
    } else if (activeSlug && TENANT_UNITS[activeSlug]) {
      targetsWrap.innerHTML = `<span class="admin-create-locked-pill">🔒 Exclusivo: ${TENANT_UNITS[activeSlug].name}</span>`;
    } else {
      targetsWrap.innerHTML = '';
    }
  }

  function renderDonutAndDistribution(segments, totalProfiles) {
    const donutSvg = document.getElementById('admin-donut-chart');
    const distRowsEl = document.getElementById('admin-dist-rows');
    const totalEl = document.getElementById('admin-donut-total');
    const centerEl = document.getElementById('admin-donut-center-val');

    if (totalEl) totalEl.textContent = totalProfiles;
    if (centerEl) centerEl.textContent = totalProfiles;

    const sumSlices = segments.reduce((acc, s) => acc + s.count, 0);

    if (donutSvg) {
      const radius = 64;
      const circumference = 2 * Math.PI * radius;
      if (sumSlices === 0) {
        donutSvg.innerHTML = `
          <circle cx="90" cy="90" r="${radius}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="22"></circle>
        `;
      } else {
        let offset = 0;
        const baseRing = `<circle cx="90" cy="90" r="${radius}" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="22"></circle>`;
        const arcs = segments
          .filter((s) => s.count > 0)
          .map((s) => {
            const len = (s.count / sumSlices) * circumference;
            const gap = sumSlices > s.count ? 2.5 : 0;
            const dash = Math.max(0, len - gap);
            const activeClass = activeAdminBaseFilter === s.key ? 'is-active' : '';
            const arc = `<circle class="sa-donut-slice ${activeClass}" data-donut-filter="${s.key}" cx="90" cy="90" r="${radius}" fill="none" stroke="${s.color}" stroke-width="22" stroke-dasharray="${dash.toFixed(2)} ${(circumference - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"><title>${s.name}: ${s.count}</title></circle>`;
            offset += len;
            return arc;
          })
          .join('');
        donutSvg.innerHTML = baseRing + arcs;

        donutSvg.querySelectorAll('[data-donut-filter]').forEach((sliceEl) => {
          sliceEl.addEventListener('click', () => {
            const picked = sliceEl.getAttribute('data-donut-filter') || 'all';
            activeAdminBaseFilter = picked;
            renderAdminBasesOverview();
            renderAdminProfilesList(adminProfilesSearchInput ? adminProfilesSearchInput.value : '');
            setActiveSidebarView('accounts');
          });
        });
      }
    }

    if (distRowsEl) {
      const denom = Math.max(1, totalProfiles);
      distRowsEl.innerHTML = segments.map((s) => {
        const pct = Math.min(100, (s.count / denom) * 100);
        const pctStr = `${pct.toFixed(1).replace('.', ',')}%`;
        const isActive = activeAdminBaseFilter === s.key ? 'is-active' : '';
        return `
          <button type="button" class="sa-dist-row ${isActive}" data-dist-filter="${s.key}">
            <span class="sa-dist-name">
              <span class="sa-dist-dot" style="background: ${s.color};"></span>
              <span>${s.name}</span>
            </span>
            <span class="sa-dist-bar-track">
              <span class="sa-dist-bar-fill" style="width: ${pct}%; background: ${s.color};"></span>
            </span>
            <span class="sa-dist-num">${s.count}</span>
            <span class="sa-dist-pct">${pctStr}</span>
          </button>
        `;
      }).join('');

      distRowsEl.querySelectorAll('[data-dist-filter]').forEach((rowBtn) => {
        rowBtn.addEventListener('click', () => {
          const picked = rowBtn.getAttribute('data-dist-filter') || 'all';
          activeAdminBaseFilter = picked;
          renderAdminBasesOverview();
          renderAdminProfilesList(adminProfilesSearchInput ? adminProfilesSearchInput.value : '');
          setActiveSidebarView('accounts');
        });
      });
    }
  }

  function renderOperationalUnitsGrid(visibleProfiles) {
    const gridEl = document.getElementById('admin-units-op-grid');
    if (!gridEl) return;

    const units = isSuper
      ? Object.values(TENANT_UNITS)
      : Object.values(TENANT_UNITS).filter((u) => !u.requiresSuperAdmin && u.slug === activeSlug);

    const summaryChip = document.getElementById('sa-units-summary-chip');
    if (summaryChip) {
      summaryChip.textContent = `${units.length} ${units.length === 1 ? 'base online' : 'bases online'}`;
    }

    const unitIconSvg = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18"></path><path d="M5 21V7l8-4v18"></path><path d="M19 21V11l-6-4"></path><path d="M9 9h.01"></path><path d="M9 12h.01"></path><path d="M9 15h.01"></path></svg>`;
    const crownIconSvg = `<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M2 17l2-10 5 4 3-6 3 6 5-4 2 10H2z"></path><line x1="2" y1="20" x2="22" y2="20"></line></svg>`;

    gridEl.innerHTML = units.map((u) => {
      const linkedCount = visibleProfiles.filter((p) =>
        p.status !== 'inactive' && (
          u.isMatriz
            ? p.role === 'super_admin'
            : (p.role === 'super_admin' || (Array.isArray(p.linkedTenants) && p.linkedTenants.includes(u.slug)))
        )
      ).length;
      const admins = u.isMatriz
        ? visibleProfiles.filter((p) => p.role === 'super_admin').map((p) => p.username)
        : visibleProfiles.filter((p) => Array.isArray(p.adminTenants) && p.adminTenants.includes(u.slug)).map((p) => p.username);

      const accent = DONUT_PALETTE[u.slug] || '#a8a29e';
      const adminChipsHtml = admins.length > 0
        ? admins.map((handle) => `<span class="sa-unit-admin-chip">${crownIconSvg}<span>${handle}</span></span>`).join('')
        : `<span class="sa-unit-admin-empty">Sem admin regional designado</span>`;

      return `
        <div class="sa-unit-op-card ${u.isMatriz ? 'is-matriz' : ''}" style="--unit-accent: ${accent}; --unit-glow: ${accent}26;">
          <div class="sa-unit-card-head">
            <div class="sa-unit-brand">
              <span class="sa-unit-icon-box">${unitIconSvg}</span>
              <div style="min-width: 0;">
                <strong class="sa-unit-name">${u.name}</strong>
                <span class="sa-unit-sub">${u.subtitle}</span>
              </div>
            </div>
            <span class="sa-unit-online-pill"><span class="sa-pulse-dot"></span> Online</span>
          </div>

          <div class="sa-unit-meta-row">
            <span class="sa-unit-db-tag">DB: ${u.dbName}</span>
            <span class="sa-unit-tier-tag">${u.isMatriz ? 'Matriz • Superadmin' : 'Unidade Regional'}</span>
          </div>

          <div class="sa-unit-stats-pair">
            <div class="sa-unit-stat-tile">
              <span class="sa-unit-stat-label">Contas Vinculadas</span>
              <span class="sa-unit-stat-val">${linkedCount}</span>
            </div>
            <div class="sa-unit-stat-tile">
              <span class="sa-unit-stat-label">Admins</span>
              <span class="sa-unit-stat-val" style="color: ${admins.length > 0 ? '#e7e5e4' : '#78716c'};">${admins.length}</span>
            </div>
          </div>

          <div class="sa-unit-admins-box">
            <span class="sa-unit-admins-label">Responsáveis</span>
            <div class="sa-unit-admins-chips">${adminChipsHtml}</div>
          </div>

          <div class="sa-unit-card-foot">
            <button type="button" class="sa-unit-manage-btn" data-unit-manage="${u.slug}">
              <span>Ver contas desta base</span>
              <span>→</span>
            </button>
          </div>
        </div>
      `;
    }).join('');

    gridEl.querySelectorAll('[data-unit-manage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slug = btn.getAttribute('data-unit-manage') || 'all';
        activeAdminBaseFilter = slug;
        renderAdminBasesOverview();
        renderAdminProfilesList(adminProfilesSearchInput ? adminProfilesSearchInput.value : '');
        setActiveSidebarView('accounts');
      });
    });
  }

  function renderAdminBasesOverview() {
    const filterBarEl = document.getElementById('sa-active-filter-bar');
    const filterLabelEl = document.getElementById('sa-active-filter-label');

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

    const unitSegments = managedUnits.map((u) => {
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
        isMatriz: Boolean(u.isMatriz),
        color: DISTRIBUTION_CHART_PALETTE[u.slug] || '#38bdf8'
      };
    });

    const donutSegments = [
      ...unitSegments,
      ...(isSuper ? [
        { key: 'none', name: 'Sem Vínculo', meta: 'aguardando', count: noBaseCount, isMatriz: false, color: DISTRIBUTION_CHART_PALETTE.none },
        { key: 'inactive', name: 'Inativas', meta: 'bloqueadas', count: inactiveCount, isMatriz: false, color: DISTRIBUTION_CHART_PALETTE.inactive }
      ] : [])
    ];

    if (!isSuper && activeAdminBaseFilter !== 'all' && activeAdminBaseFilter !== activeSlug) {
      activeAdminBaseFilter = 'all';
    }

    const unitsCountEl = document.getElementById('admin-stat-units-count');
    if (unitsCountEl) unitsCountEl.textContent = managedUnits.length;

    const usersFootEl = document.getElementById('sa-kpi-users-foot');
    if (usersFootEl) {
      const activeCnt = visibleProfiles.filter((p) => p.status !== 'inactive').length;
      usersFootEl.textContent = isSuper
        ? `${activeCnt} ativa(s) • ${noBaseCount} sem base • ${inactiveCount} inativa(s)`
        : `${activeCnt} conta(s) visíveis nesta unidade`;
    }

    renderDonutAndDistribution(donutSegments, visibleProfiles.length);
    renderOperationalUnitsGrid(visibleProfiles);

    const quickFiltersEl = document.getElementById('sa-accounts-quick-filters');
    if (quickFiltersEl) {
      if (!isSuper) {
        quickFiltersEl.style.display = 'none';
      } else {
        quickFiltersEl.style.display = 'flex';
        const pillItems = [
          { key: 'all', name: 'Todas', count: visibleProfiles.length },
          ...donutSegments.map((s) => ({ key: s.key, name: s.name.replace('DevCine ', ''), count: s.count }))
        ];
        quickFiltersEl.innerHTML = pillItems.map((item) => `
          <button type="button" class="sa-quick-pill ${activeAdminBaseFilter === item.key ? 'active' : ''}" data-quick-filter="${item.key}">
            <span>${item.name}</span>
            <span class="sa-quick-pill-num">${item.count}</span>
          </button>
        `).join('');
        quickFiltersEl.querySelectorAll('[data-quick-filter]').forEach((pBtn) => {
          pBtn.addEventListener('click', () => {
            activeAdminBaseFilter = pBtn.getAttribute('data-quick-filter') || 'all';
            renderAdminBasesOverview();
            renderAdminProfilesList(adminProfilesSearchInput ? adminProfilesSearchInput.value : '');
          });
        });
      }
    }

    if (filterBarEl) {
      const activeSeg = donutSegments.find((s) => s.key === activeAdminBaseFilter);
      const isFiltered = activeAdminBaseFilter !== 'all' && Boolean(activeSeg);
      filterBarEl.classList.toggle('hidden', !isFiltered);
      if (isFiltered && filterLabelEl) {
        filterLabelEl.textContent = `Filtrando por: ${activeSeg.name} (${activeSeg.count})`;
      }
    }
  }

  const clearBaseFilterBtn = document.getElementById('sa-clear-base-filter');
  if (clearBaseFilterBtn) {
    clearBaseFilterBtn.addEventListener('click', () => {
      activeAdminBaseFilter = 'all';
      renderAdminBasesOverview();
      renderAdminProfilesList(adminProfilesSearchInput ? adminProfilesSearchInput.value : '');
    });
  }

  function renderAdminProfilesList(query = '') {
    if (!adminProfilesListEl) return;

    const q = query.trim().toLowerCase();
    const filtered = cachedAdminProfiles.filter((p) => {
      if (!isSuper) {
        if (p.role === 'super_admin' || p.status === 'inactive') return false;
        // Admin de base só visualiza e gerencia usuários vinculados à própria base
        if (!activeSlug || !Array.isArray(p.linkedTenants) || !p.linkedTenants.includes(activeSlug)) {
          return false;
        }
      }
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

    const countChipEl = document.getElementById('sa-accounts-count-chip');
    if (countChipEl) {
      countChipEl.textContent = `${filtered.length} ${filtered.length === 1 ? 'conta' : 'contas'}`;
    }

    if (filtered.length === 0) {
      adminProfilesListEl.innerHTML = `<div style="color: #a8a29e; font-size: 0.85rem; padding: 18px 8px; text-align: center;">${!isSuper ? `Nenhum usuário vinculado à ${activeTenant?.name || 'esta base'} ainda. Crie um novo usuário acima.` : 'Nenhum perfil encontrado para este filtro.'}</div>`;
      return;
    }

    const manageableUnits = isSuper
      ? Object.values(TENANT_UNITS).filter((u) => !u.requiresSuperAdmin)
      : Object.values(TENANT_UNITS).filter((u) => !u.requiresSuperAdmin && u.slug === activeSlug && canManageTenantUsers(u.slug, currentUser));

    const crownSvg = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M2 17l2-10 5 4 3-6 3 6 5-4 2 10H2z"></path><line x1="2" y1="20" x2="22" y2="20"></line></svg>`;
    const pauseSvg = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>`;
    const playSvg = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`;
    const trashSvg = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>`;
    const keySvg = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"></path></svg>`;

    adminProfilesListEl.innerHTML = filtered.map((p) => {
      const cleanHandleStr = String(p.username || '').replace(/^@/, '');
      const cleanDisplayStr = String(p.displayName || '').replace(/^@/, '').trim();
      const showSeparateHandle = Boolean(cleanDisplayStr && cleanDisplayStr.toLowerCase() !== cleanHandleStr.toLowerCase());
      const primaryTitle = showSeparateHandle ? cleanDisplayStr : `@${cleanHandleStr}`;

      const initial = (cleanDisplayStr || cleanHandleStr || 'U').charAt(0).toUpperCase();
      const isInactive = p.status === 'inactive';
      const avatarCore = p.avatarUrl && (p.avatarUrl.startsWith('http') || p.avatarUrl.startsWith('data:image'))
        ? `<img src="${p.avatarUrl}" alt="${primaryTitle}">`
        : `${initial}`;
      const avatarHtml = `
        <div class="sa-acc-avatar-wrap">
          <div class="sa-acc-avatar">${avatarCore}</div>
          <span class="sa-acc-status-dot ${isInactive ? 'is-inactive' : ''}" title="${isInactive ? 'Inativo' : 'Ativo'}"></span>
        </div>
      `;

      const linkedList = Array.isArray(p.linkedTenants) ? p.linkedTenants : [];
      const adminList = Array.isArray(p.adminTenants) ? p.adminTenants : [];
      const linkedToCurrentUnit = activeSlug ? linkedList.includes(activeSlug) : false;
      const isAdminOfCurrentUnit = activeSlug ? adminList.includes(activeSlug) : false;

      const roleBadge = p.role === 'super_admin'
        ? `<span class="sa-role-chip is-super">${crownSvg} SUPER ADMIN</span>`
        : ((isSuper ? adminList.length > 0 : isAdminOfCurrentUnit)
          ? `<span class="sa-role-chip is-admin">${crownSvg} ${isSuper ? 'ADMIN DA BASE' : `ADMIN ${activeTenant?.name?.replace('DevCine ', '').toUpperCase() || 'BASE'}`}</span>`
          : `<span class="sa-role-chip">MEMBRO</span>`);

      const statusBadge = isInactive ? `<span class="sa-role-chip is-inactive">INATIVO</span>` : '';
      const planBadge = p.planName
        ? `<span class="sa-metric-tag is-plan">${p.planName}</span>`
        : `<span class="sa-metric-tag">Avulso</span>`;
      const billingBadge = isSuper && p.billing
        ? (() => {
            const nextShort = p.billing.nextBillingDate
              ? new Date(p.billing.nextBillingDate).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
              : '';
            if (p.billing.billingStatus === 'overdue') {
              return `<span class="sa-rec-status is-overdue">⚠️ Devendo (${nextShort})</span>`;
            }
            if (p.billing.billingStatus === 'cancelled') {
              return `<span class="sa-rec-status is-cancelled">Cancelada</span>`;
            }
            return `<span class="sa-rec-status is-ok">✅ Em dia (Próx ${nextShort})</span>`;
          })()
        : '';

      const createdStr = p.createdAt ? new Date(p.createdAt).toLocaleDateString('pt-BR') : '';
      const walletStr = isSuper && p.walletBalance !== null && p.walletBalance !== undefined
        ? `R$ ${Number(p.walletBalance).toFixed(2).replace('.', ',')}`
        : '';

      const accountLifecycleHtml = (p.role !== 'super_admin' && (isSuper || linkedToCurrentUnit))
        ? `<div class="sa-lifecycle-group">
             <button type="button" class="sa-life-btn is-pass admin-account-reset-pass-btn" data-user="${p.username}" data-email="${p.email || ''}" title="Redefinir senha deste usuário">${keySvg} Senha</button>
             ${isSuper ? `<button type="button" class="sa-life-btn is-status admin-account-status-btn ${isInactive ? 'is-reactivate' : ''}" data-user="${p.username}" data-next-status="${isInactive ? 'active' : 'inactive'}" title="${isInactive ? 'Reativar conta' : 'Inativar conta'}">${isInactive ? `${playSvg} Reativar` : `${pauseSvg} Inativar`}</button>` : ''}
             ${isSuper ? `<button type="button" class="sa-life-btn is-delete admin-account-delete-btn" data-user="${p.username}" title="Excluir conta permanentemente">${trashSvg} Excluir</button>` : ''}
           </div>`
        : '';

      const baseAccessStatusText = isSuper
        ? (isInactive ? 'Conta bloqueada (inativa)' : (linkedList.length === 0 ? 'Sem bases vinculadas' : `${linkedList.length} base(s) ativa(s)`))
        : (linkedToCurrentUnit ? `Acesso liberado em ${activeTenant?.name || 'esta base'}` : `Sem vínculo em ${activeTenant?.name || 'esta base'}`);
      const accessToneClass = isInactive || (isSuper ? linkedList.length === 0 : !linkedToCurrentUnit) ? 'is-empty' : 'is-ok';

      const baseControlsHtml = p.role === 'super_admin'
        ? `<div class="sa-acc-bottom">
             <span class="sa-acc-access-label" style="color: #e7e5e4;">${crownSvg} Acesso total à DevCine Matriz e todas as unidades</span>
           </div>`
        : `<div class="sa-acc-bottom">
             <span class="sa-acc-access-label ${accessToneClass}">
               <span style="width: 6px; height: 6px; border-radius: 50%; background: currentColor;"></span>
               <span>${baseAccessStatusText}</span>
             </span>
             <div class="sa-acc-controls">
               ${manageableUnits.map((u) => {
                 const isLinked = linkedList.includes(u.slug);
                 const isBaseAdm = adminList.includes(u.slug);
                 const shortName = u.name.replace('DevCine ', '');
                 if (isSuper) {
                   return `<div class="sa-unit-pair">
                     <button type="button" class="admin-tenant-link-btn ${isLinked ? 'is-linked' : ''}" data-user="${p.username}" data-slug="${u.slug}" data-linked="${isLinked ? '1' : '0'}">${isLinked ? '✓ ' : '+ '}${shortName}</button>
                     <button type="button" class="admin-base-crown-btn ${isBaseAdm ? 'is-base-admin' : ''}" data-user="${p.username}" data-slug="${u.slug}" data-base-admin="${isBaseAdm ? '1' : '0'}" title="${isBaseAdm ? `Remover Admin de ${u.name}` : `Tornar Admin da base ${u.name}`}">${crownSvg}${isBaseAdm ? ' Admin' : ''}</button>
                   </div>`;
                 }
                 return `<button type="button" class="sa-single-unit-btn admin-tenant-link-btn ${isLinked ? 'is-linked' : ''}" data-user="${p.username}" data-slug="${u.slug}" data-linked="${isLinked ? '1' : '0'}">${isLinked ? '✓ ' : '+ '}${shortName}</button>`;
               }).join('')}
               ${accountLifecycleHtml}
             </div>
           </div>`;

      return `
        <div class="sa-acc-card ${isInactive ? 'is-inactive' : ''}">
          <div class="sa-acc-top">
            <div class="sa-acc-ident">
              ${avatarHtml}
              <div style="min-width: 0;">
                <div class="sa-acc-name-row">
                  <strong class="sa-acc-name">${primaryTitle}</strong>
                  ${showSeparateHandle ? `<span class="sa-acc-handle">@${cleanHandleStr}</span>` : ''}
                  ${roleBadge}
                  ${statusBadge}
                </div>
                <div class="sa-acc-meta">
                  <span>${p.email || 'Sem e-mail'}</span>
                  ${createdStr ? `<span>•</span><span>Criado em ${createdStr}</span>` : ''}
                </div>
              </div>
            </div>
            ${isSuper ? `<div class="sa-acc-metrics">
              ${planBadge}
              ${billingBadge}
              <span class="sa-metric-tag">${p.rentalsCount || 0} locação(ões)</span>
              ${walletStr ? `<span class="sa-metric-tag is-wallet">${walletStr}</span>` : ''}
            </div>` : ''}
          </div>
          ${baseControlsHtml}
        </div>
      `;
    }).join('');
  }

  let cachedPaymentsLog = [];
  let cachedBaseFinanceSummary = [];
  let cachedRecurringBillings = [];
  let cachedRecurringSummary = { totalCount: 0, overdueCount: 0, upToDateCount: 0, cancelledCount: 0, overdueTotal: 0, mrrTotal: 0 };
  let activeFinanceBaseFilter = 'all';
  let activeFinanceTypeFilter = 'all';
  let activeRecurringFilter = 'all';
  let activeRecurringBaseFilter = 'all';
  const adminFinanceSearchInput = document.getElementById('admin-finance-search');
  const adminRecSearchInput = document.getElementById('admin-rec-search');

  function renderRecurringBillingsSection() {
    if (!isSuper) return;
    const fmtBRL = (val) => `R$ ${(Number(val) || 0).toFixed(2).replace('.', ',')}`;
    const fmtShortDate = (iso) => {
      if (!iso) return '-';
      const d = new Date(iso);
      return Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString('pt-BR');
    };

    const upEl = document.getElementById('sa-rec-up-count');
    const ovEl = document.getElementById('sa-rec-overdue-count');
    const mrrEl = document.getElementById('sa-rec-mrr-val');
    const ovValEl = document.getElementById('sa-rec-overdue-val');
    if (upEl) upEl.textContent = cachedRecurringSummary.upToDateCount || 0;
    if (ovEl) ovEl.textContent = cachedRecurringSummary.overdueCount || 0;
    if (mrrEl) mrrEl.textContent = fmtBRL(cachedRecurringSummary.mrrTotal);
    if (ovValEl) ovValEl.textContent = fmtBRL(cachedRecurringSummary.overdueTotal);

    const recBaseFiltersEl = document.getElementById('admin-rec-base-filters');
    if (recBaseFiltersEl) {
      const units = [{ slug: 'all', label: 'Todas Bases' }, ...Object.values(TENANT_UNITS).map((u) => ({ slug: u.slug, label: u.name.replace('DevCine ', '') }))];
      recBaseFiltersEl.innerHTML = units.map((u) => `
        <button type="button" class="sa-quick-pill ${activeRecurringBaseFilter === u.slug ? 'active' : ''}" data-rec-base="${u.slug}">${u.label}</button>
      `).join('');
      recBaseFiltersEl.querySelectorAll('[data-rec-base]').forEach((b) => {
        b.addEventListener('click', () => {
          activeRecurringBaseFilter = b.getAttribute('data-rec-base') || 'all';
          renderRecurringBillingsSection();
        });
      });
    }

    const listEl = document.getElementById('admin-finance-recurring-list');
    if (!listEl) return;

    const q = (adminRecSearchInput?.value || '').trim().toLowerCase();
    const filtered = cachedRecurringBillings.filter((r) => {
      if (activeRecurringBaseFilter !== 'all' && r.tenantSlug !== activeRecurringBaseFilter) return false;
      if (activeRecurringFilter !== 'all' && r.billingStatus !== activeRecurringFilter) return false;
      if (!q) return true;
      return (
        (r.userHandle || '').toLowerCase().includes(q) ||
        (r.tenantName || '').toLowerCase().includes(q) ||
        (r.planName || '').toLowerCase().includes(q)
      );
    });

    const totalChip = document.getElementById('sa-rec-total-chip');
    if (totalChip) {
      totalChip.textContent = `${filtered.length} ${filtered.length === 1 ? 'assinatura' : 'assinaturas'}`;
    }

    if (filtered.length === 0) {
      listEl.innerHTML = `<div style="color: #a8a29e; font-size: 0.82rem; padding: 14px 6px; text-align: center;">Nenhuma cobrança recorrente encontrada para este filtro.</div>`;
      return;
    }

    listEl.innerHTML = filtered.map((r) => {
      const baseColor = DONUT_PALETTE[r.tenantSlug] || '#a8a29e';
      const statusHtml = r.billingStatus === 'overdue'
        ? `<div>
             <span class="sa-rec-status is-overdue">⚠️ Devendo</span>
             <div style="color: #fca5a5; font-size: 0.7rem; margin-top: 3px;">Atraso de ${r.daysOverdue} dia(s)</div>
           </div>`
        : (r.billingStatus === 'cancelled'
          ? `<div><span class="sa-rec-status is-cancelled">Cancelada</span></div>`
          : `<div>
               <span class="sa-rec-status is-ok">✅ Em dia</span>
               <div style="color: #a8a29e; font-size: 0.7rem; margin-top: 3px;">${r.daysRemaining === 0 ? 'Vence hoje' : `Vence em ${r.daysRemaining} dia(s)`}</div>
             </div>`);

      return `
        <div class="sa-rec-row ${r.billingStatus === 'overdue' ? 'is-overdue' : ''}">
          <div>
            <strong style="color: #fafaf9;">${r.userHandle}</strong>
            <div style="color: #a8a29e; font-size: 0.72rem; margin-top: 2px;">Plano ${r.planName} • <strong style="color:#fafaf9;">${fmtBRL(r.amount)}/mês</strong></div>
          </div>
          <div>
            <span style="display: inline-flex; align-items: center; gap: 6px; font-size: 0.73rem; font-weight: 700; padding: 3px 8px; border-radius: 8px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.09); color: #fafaf9;">
              <span style="width: 7px; height: 7px; border-radius: 50%; background: ${baseColor};"></span>
              <span>${r.tenantName.replace('DevCine ', '')}</span>
            </span>
          </div>
          <div>
            <span style="display:block; color:#78716c; font-size:0.68rem;">Último pagamento</span>
            <strong style="color:#e7e5e4;">${fmtShortDate(r.lastPaidAt)}</strong>
            <span style="display:block; color:#78716c; font-size:0.69rem;">Todo dia ${r.billingDay}</span>
          </div>
          <div>
            <span style="display:block; color:#78716c; font-size:0.68rem;">Próxima cobrança</span>
            <strong style="color:${r.billingStatus === 'overdue' ? '#fca5a5' : '#6ee7b7'};">${fmtShortDate(r.nextBillingDate)}</strong>
          </div>
          ${statusHtml}
          <div style="text-align: right;">
            <button type="button" class="sa-rec-renew-btn" data-renew-user="${r.username}" data-renew-plan="${r.planId}" data-renew-plan-name="${r.planName}" data-renew-amount="${r.amount}" data-renew-tenant="${r.tenantSlug}">
              ${r.billingStatus === 'overdue' ? 'Quitar (+1 mês)' : 'Renovar (+1 mês)'}
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderFinanceSection() {
    if (!isSuper) return;
    const fmtBRL = (val) => `R$ ${(Number(val) || 0).toFixed(2).replace('.', ',')}`;
    const fmtDateTime = (iso) => {
      if (!iso) return 'Data indisponível';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return 'Data indisponível';
      return `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
    };

    const gridEl = document.getElementById('admin-finance-bases-grid');
    const clearBaseBtn = document.getElementById('admin-finance-clear-base');
    if (clearBaseBtn) {
      clearBaseBtn.classList.toggle('hidden', activeFinanceBaseFilter === 'all');
    }

    if (gridEl) {
      gridEl.innerHTML = cachedBaseFinanceSummary.map((b) => {
        const isActive = activeFinanceBaseFilter === b.slug;
        const color = DONUT_PALETTE[b.slug] || '#a8a29e';
        const lastInfo = b.lastPaymentAt
          ? `<strong>Último pagamento:</strong> ${fmtDateTime(b.lastPaymentAt)}<br>${b.lastPaymentUser} • ${fmtBRL(b.lastPaymentAmount)} (${b.lastPaymentMethod || 'Pix'})`
          : 'Nenhum pagamento registrado ainda nesta base.';
        return `
          <button type="button" class="sa-finance-base-card ${isActive ? 'active' : ''} ${b.isMatriz ? 'is-matriz' : ''}" data-fin-base="${b.slug}">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%;">
              <span style="display: inline-flex; align-items: center; gap: 7px; font-weight: 700; color: #fafaf9; font-size: 0.9rem;">
                <span style="width: 9px; height: 9px; border-radius: 50%; background: ${color};"></span>
                <span>${b.name}</span>
              </span>
              <span style="font-size: 0.68rem; font-weight: 700; padding: 2px 7px; border-radius: 999px; background: rgba(255,255,255,0.06); color: #d6d3d1;">${b.paymentsCount} pgto(s)</span>
            </div>
            <div>
              <span style="display: block; font-size: 0.68rem; color: #78716c; text-transform: uppercase; letter-spacing: 0.06em; font-weight: 700;">Entradas (Pix / Cartão / Planos)</span>
              <span class="sa-finance-val">${fmtBRL(b.totalCashIn)}</span>
            </div>
            <div class="sa-finance-breakdown">
              <div><span style="display:block;color:#78716c;">Recargas</span><strong style="color:#6ee7b7;">${fmtBRL(b.rechargesTotal)}</strong></div>
              <div><span style="display:block;color:#78716c;">Planos</span><strong style="color:#6ee7b7;">${fmtBRL(b.subscriptionsTotal)}</strong></div>
              <div><span style="display:block;color:#78716c;">Aluguéis</span><strong style="color:#6ee7b7;">${fmtBRL(b.rentalsTotal)}</strong></div>
            </div>
            <div class="sa-finance-last">${lastInfo}</div>
          </button>
        `;
      }).join('');

      gridEl.querySelectorAll('[data-fin-base]').forEach((cardBtn) => {
        cardBtn.addEventListener('click', () => {
          const picked = cardBtn.getAttribute('data-fin-base') || 'all';
          activeFinanceBaseFilter = activeFinanceBaseFilter === picked ? 'all' : picked;
          renderFinanceSection();
        });
      });
    }

    const q = (adminFinanceSearchInput?.value || '').trim().toLowerCase();
    const filtered = cachedPaymentsLog.filter((p) => {
      if (activeFinanceBaseFilter !== 'all' && p.tenantSlug !== activeFinanceBaseFilter) return false;
      if (activeFinanceTypeFilter !== 'all' && p.category !== activeFinanceTypeFilter) return false;
      if (!q) return true;
      return (
        (p.userHandle || '').toLowerCase().includes(q) ||
        (p.tenantName || '').toLowerCase().includes(q) ||
        (p.method || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
      );
    });

    const totalChip = document.getElementById('sa-finance-total-chip');
    if (totalChip) {
      totalChip.textContent = `${filtered.length} ${filtered.length === 1 ? 'pagamento' : 'pagamentos'}`;
    }

    const listEl = document.getElementById('admin-finance-payments-list');
    if (!listEl) return;

    if (filtered.length === 0) {
      listEl.innerHTML = `<div style="color: #a8a29e; font-size: 0.85rem; padding: 18px 8px; text-align: center;">Nenhum pagamento encontrado para os filtros selecionados.</div>`;
      return;
    }

    const catMap = {
      recharge: { label: 'Recarga', cls: 'background: rgba(16,185,129,0.14); color: #6ee7b7; border: 1px solid rgba(52,211,153,0.28);' },
      subscription: { label: 'Plano Pass', cls: 'background: rgba(16,185,129,0.14); color: #6ee7b7; border: 1px solid rgba(52,211,153,0.28);' },
      rental: { label: 'Locação', cls: 'background: rgba(16,185,129,0.14); color: #6ee7b7; border: 1px solid rgba(52,211,153,0.28);' },
      refund: { label: 'Reembolso', cls: 'background: rgba(239,68,68,0.14); color: #fca5a5; border: 1px solid rgba(248,113,113,0.28);' },
      payment: { label: 'Pagamento', cls: 'background: rgba(16,185,129,0.12); color: #6ee7b7; border: 1px solid rgba(52,211,153,0.24);' }
    };

    listEl.innerHTML = filtered.map((p) => {
      const cat = catMap[p.category] || catMap.payment;
      const baseColor = DONUT_PALETTE[p.tenantSlug] || '#a8a29e';
      const valColor = p.category === 'refund' ? '#fca5a5' : (p.isExternalCashIn ? '#34d399' : '#fafaf9');
      const valPrefix = p.category === 'refund' ? '- ' : (p.isExternalCashIn ? '+ ' : '');
      return `
        <div class="sa-finance-row">
          <div style="color: #d6d3d1; font-size: 0.76rem; font-variant-numeric: tabular-nums;">${fmtDateTime(p.date)}</div>
          <div>
            <span style="display: inline-flex; align-items: center; gap: 6px; font-size: 0.74rem; font-weight: 700; padding: 3px 8px; border-radius: 8px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.09); color: #fafaf9;">
              <span style="width: 7px; height: 7px; border-radius: 50%; background: ${baseColor};"></span>
              <span>${p.tenantName.replace('DevCine ', '')}</span>
            </span>
          </div>
          <div style="min-width: 0;">
            <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
              <strong style="color: #fafaf9;">${p.userHandle}</strong>
              <span style="font-size: 0.65rem; font-weight: 700; padding: 2px 7px; border-radius: 6px; ${cat.cls}">${cat.label}</span>
            </div>
            <div style="color: #78716c; font-size: 0.72rem; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${p.description}</div>
          </div>
          <div style="color: #a8a29e; font-size: 0.75rem; font-weight: 600;">${p.method}</div>
          <div style="text-align: right; font-weight: 800; font-variant-numeric: tabular-nums; color: ${valColor};">${valPrefix}${fmtBRL(p.amount)}</div>
        </div>
      `;
    }).join('');
  }

  document.querySelectorAll('[data-fin-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFinanceTypeFilter = btn.getAttribute('data-fin-type') || 'all';
      document.querySelectorAll('[data-fin-type]').forEach((b) => b.classList.toggle('active', b === btn));
      renderFinanceSection();
    });
  });

  const clearFinBaseBtn = document.getElementById('admin-finance-clear-base');
  if (clearFinBaseBtn) {
    clearFinBaseBtn.addEventListener('click', () => {
      activeFinanceBaseFilter = 'all';
      renderFinanceSection();
    });
  }

  if (adminFinanceSearchInput) {
    adminFinanceSearchInput.addEventListener('input', () => {
      renderFinanceSection();
    });
  }

  if (adminRecSearchInput) {
    adminRecSearchInput.addEventListener('input', () => {
      renderRecurringBillingsSection();
    });
  }

  document.querySelectorAll('[data-rec-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeRecurringFilter = btn.getAttribute('data-rec-filter') || 'all';
      document.querySelectorAll('[data-rec-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderRecurringBillingsSection();
    });
  });

  const recurringListEl = document.getElementById('admin-finance-recurring-list');
  if (recurringListEl) {
    recurringListEl.addEventListener('click', async (event) => {
      const renewBtn = event.target.closest('.sa-rec-renew-btn');
      if (!renewBtn || renewBtn.disabled || !isSuper) return;
      const targetUser = renewBtn.getAttribute('data-renew-user');
      if (!targetUser) return;

      renewBtn.disabled = true;
      renewBtn.style.opacity = '0.6';
      const res = await registerRecurringPayment(targetUser, {
        adminUser: currentUser,
        planId: renewBtn.getAttribute('data-renew-plan') || undefined,
        planName: renewBtn.getAttribute('data-renew-plan-name') || undefined,
        amount: renewBtn.getAttribute('data-renew-amount') ? Number(renewBtn.getAttribute('data-renew-amount')) : undefined,
        tenantSlug: renewBtn.getAttribute('data-renew-tenant') || undefined
      });
      if (!res.success) {
        renewBtn.disabled = false;
        renewBtn.style.opacity = '1';
        showAdminToast(res.message || 'Erro ao registrar pagamento recorrente.', 'error');
        return;
      }
      showAdminToast(
        `Pagamento de @${targetUser} registrado! Próxima cobrança em ${new Date(res.nextBillingDate).toLocaleDateString('pt-BR')}.`,
        'success'
      );
      lastAdminMutationAt = Date.now();
      const liveStats = await getLocadoraAdminStatsAsync();
      renderAdminStatsUI(liveStats);
    });
  }

  let cachedInventoryRentals = null;
  let activeInventoryFilter = 'all';
  const adminInvSearchInput = document.getElementById('admin-inv-search');
  const inventoryListEl = document.getElementById('admin-inventory-list');
  const invAddForm = document.getElementById('admin-inv-add-form');
  const attemptedPosterLookups = new Set();

  async function hydrateMissingInventoryPosters(items) {
    const missing = (items || []).filter((m) => {
      if (!m || attemptedPosterLookups.has(m.key)) return false;
      return !m.poster || m.poster.includes('popcorn_soda');
    }).slice(0, 16);
    if (missing.length === 0) return;

    const KEYS = ['b9bd48a6', 'cecdc6eb', 'e9e80209', 'trilogy'];
    const resolved = [];
    await Promise.all(missing.map(async (m, idx) => {
      attemptedPosterLookups.add(m.key);
      const q = /^tt\d+$/i.test(m.imdbID)
        ? `i=${encodeURIComponent(m.imdbID)}`
        : `t=${encodeURIComponent(String(m.title || '').replace(/\s*\([^)]*\)\s*$/, ''))}`;
      for (let a = 0; a < KEYS.length; a++) {
        try {
          const resp = await fetch(`https://www.omdbapi.com/?apikey=${KEYS[(idx + a) % KEYS.length]}&${q}`);
          if (!resp.ok) continue;
          const data = await resp.json();
          if (data?.Response === 'True' && data.Poster && data.Poster !== 'N/A' && data.Poster.startsWith('http')) {
            resolved.push({ imdbID: m.imdbID, Title: m.title, Year: m.year, Genre: m.genre, Poster: data.Poster });
            if (inventoryListEl) {
              const rowEl = Array.from(inventoryListEl.querySelectorAll('.sa-inv-row'))
                .find((el) => el.getAttribute('data-inv-key') === m.key);
              const imgEl = rowEl?.querySelector('.sa-inv-poster');
              if (imgEl) imgEl.src = data.Poster;
              if (rowEl) rowEl.setAttribute('data-inv-poster', data.Poster);
            }
            break;
          }
        } catch (_) {}
      }
    }));

    if (resolved.length > 0) {
      addCatalogMoviesToInventoryCache(resolved);
    }
  }

  function escapeInvHtml(v) {
    return String(v || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderInventorySection() {
    if (!isSuper) return;
    const { items, summary } = buildMovieStockCatalog(cachedInventoryRentals);
    const el = (id) => document.getElementById(id);

    if (el('sa-inv-total-titles')) el('sa-inv-total-titles').textContent = summary.totalTitles;
    if (el('sa-inv-available-titles')) el('sa-inv-available-titles').textContent = summary.availableTitles;
    if (el('sa-inv-unavailable-titles')) el('sa-inv-unavailable-titles').textContent = summary.unavailableTitles;
    if (el('sa-inv-rented-copies')) el('sa-inv-rented-copies').textContent = `${summary.rentedCopies} / ${summary.totalCopies}`;

    const q = (adminInvSearchInput?.value || '').trim().toLowerCase();
    const filtered = items.filter((item) => {
      if (activeInventoryFilter === 'available' && !item.isAvailable) return false;
      if (activeInventoryFilter === 'unavailable' && item.isAvailable) return false;
      if (activeInventoryFilter === 'rented' && item.rentedCount <= 0) return false;
      if (!q) return true;
      return (
        (item.title || '').toLowerCase().includes(q) ||
        (item.genre || '').toLowerCase().includes(q) ||
        (item.imdbID || '').toLowerCase().includes(q)
      );
    });

    if (el('sa-inv-total-chip')) {
      el('sa-inv-total-chip').textContent = `${filtered.length} ${filtered.length === 1 ? 'filme' : 'filmes'}`;
    }

    if (!inventoryListEl) return;
    if (filtered.length === 0) {
      inventoryListEl.innerHTML = `<div style="color: #a8a29e; font-size: 0.85rem; padding: 18px 8px; text-align: center;">Nenhum filme encontrado no estoque para este filtro.</div>`;
      return;
    }

    inventoryListEl.innerHTML = filtered.map((m) => {
      const safeId = escapeInvHtml(m.imdbID);
      const safeTitle = escapeInvHtml(m.title);
      const safeGenre = escapeInvHtml(m.genre);
      const safePoster = escapeInvHtml(m.poster || 'assets/images/popcorn_soda.jpg');
      const statusHtml = m.paused || m.totalCopies === 0
        ? `<span class="sa-rec-status" style="background: rgba(255,255,255,0.05); color: #a8a29e; border: 1px solid rgba(255,255,255,0.1);">🚫 Indisponível</span>`
        : (m.availableCount > 0
          ? `<span class="sa-rec-status" style="background: rgba(255,255,255,0.09); color: #e7e5e4; border: 1px solid rgba(255,255,255,0.16);">✅ ${m.availableCount} disponível(is)</span>`
          : `<span class="sa-rec-status" style="background: rgba(255,255,255,0.05); color: #a8a29e; border: 1px solid rgba(255,255,255,0.1);">⚠️ Esgotado (0/${m.totalCopies})</span>`);

      return `
        <div class="sa-inv-row ${m.isAvailable ? '' : 'is-unavailable'}" data-inv-key="${escapeInvHtml(m.key)}" data-inv-id="${safeId}" data-inv-title="${safeTitle}" data-inv-year="${escapeInvHtml(m.year)}" data-inv-genre="${safeGenre}" data-inv-poster="${safePoster}" data-inv-copies="${m.totalCopies}" data-inv-paused="${m.paused ? '1' : '0'}">
          <img class="sa-inv-poster" src="${safePoster}" alt="${safeTitle}" loading="lazy" onerror="this.onerror=null; this.src='assets/images/popcorn_soda.jpg';">
          <div style="min-width: 0;">
            <div style="font-weight: 700; color: #fafaf9; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${safeTitle}</div>
            <div style="color: #a8a29e; font-size: 0.72rem; margin-top: 2px;">${m.year ? `${escapeInvHtml(m.year)} • ` : ''}${safeGenre} • <code style="color:#78716c;">${safeId}</code></div>
          </div>
          <div>${statusHtml}</div>
          <div style="font-size: 0.76rem; color: #d6d3d1;">
            <span style="display:block;color:#78716c;font-size:0.68rem;">Em locação agora</span>
            <strong style="color: ${m.rentedCount > 0 ? '#e7e5e4' : '#a8a29e'};">${m.rentedCount} alugada(s)</strong>
          </div>
          <div class="sa-inv-stepper" title="Ajustar total de cópias no estoque">
            <button type="button" class="sa-inv-step-btn" data-inv-step="-1" aria-label="Diminuir cópias">−</button>
            <span style="min-width: 58px; text-align: center; font-weight: 700; font-size: 0.76rem; color: #fafaf9;">${m.totalCopies} cópia(s)</span>
            <button type="button" class="sa-inv-step-btn" data-inv-step="1" aria-label="Aumentar cópias">+</button>
          </div>
          <div style="text-align: right;">
            <button type="button" class="sa-inv-toggle-btn ${m.paused ? 'is-release' : ''}" data-inv-toggle="1">
              ${m.paused ? 'Liberar Aluguel' : 'Pausar Aluguel'}
            </button>
          </div>
        </div>
      `;
    }).join('');

    hydrateMissingInventoryPosters(filtered);
  }

  if (adminInvSearchInput) {
    adminInvSearchInput.addEventListener('input', () => renderInventorySection());
  }

  document.querySelectorAll('[data-inv-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeInventoryFilter = btn.getAttribute('data-inv-filter') || 'all';
      document.querySelectorAll('[data-inv-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderInventorySection();
    });
  });

  if (inventoryListEl) {
    inventoryListEl.addEventListener('click', async (event) => {
      const stepBtn = event.target.closest('[data-inv-step]');
      const toggleBtn = event.target.closest('[data-inv-toggle]');
      if (!stepBtn && !toggleBtn) return;

      const row = event.target.closest('.sa-inv-row');
      if (!row || !isSuper) return;

      const movieMeta = {
        imdbID: row.getAttribute('data-inv-id') || '',
        title: row.getAttribute('data-inv-title') || '',
        year: row.getAttribute('data-inv-year') || '',
        genre: row.getAttribute('data-inv-genre') || '',
        poster: row.getAttribute('data-inv-poster') || ''
      };
      const curCopies = Number(row.getAttribute('data-inv-copies') || 0);
      const curPaused = row.getAttribute('data-inv-paused') === '1';

      const patch = { adminUser: currentUser };
      if (stepBtn) {
        const delta = Number(stepBtn.getAttribute('data-inv-step') || 0);
        patch.totalCopies = Math.max(0, curCopies + delta);
      } else if (toggleBtn) {
        patch.paused = !curPaused;
      }

      const res = await updateMovieStockRule(movieMeta, patch, cachedInventoryRentals);
      if (!res.success) {
        showAdminToast(res.message || 'Erro ao atualizar estoque.', 'error');
        return;
      }
      renderInventorySection();
      showAdminToast(
        stepBtn
          ? `Estoque de "${movieMeta.title}" ajustado para ${res.item.totalCopies} cópia(s).`
          : (res.item.paused
            ? `"${movieMeta.title}" marcado como indisponível para aluguel.`
            : `"${movieMeta.title}" liberado para aluguel no catálogo!`),
        res.item.isAvailable ? 'success' : 'info'
      );
    });
  }

  if (invAddForm) {
    invAddForm.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!isSuper) return;
      const titleEl = document.getElementById('admin-inv-new-title');
      const genreEl = document.getElementById('admin-inv-new-genre');
      const yearEl = document.getElementById('admin-inv-new-year');
      const copiesEl = document.getElementById('admin-inv-new-copies');
      const titleVal = (titleEl?.value || '').trim();
      if (!titleVal) {
        showAdminToast('Informe o título do filme.', 'error');
        return;
      }
      const res = await addCustomMovieToStock(
        {
          title: titleVal,
          genre: (genreEl?.value || '').trim() || 'Catálogo DevCine',
          year: (yearEl?.value || '').trim(),
          totalCopies: Number(copiesEl?.value ?? 5)
        },
        currentUser
      );
      if (!res.success) {
        showAdminToast(res.message || 'Erro ao adicionar filme.', 'error');
        return;
      }
      if (titleEl) titleEl.value = '';
      if (genreEl) genreEl.value = '';
      if (yearEl) yearEl.value = '';
      if (copiesEl) copiesEl.value = '5';
      renderInventorySection();
      showAdminToast(`"${titleVal}" adicionado ao estoque (${res.item.totalCopies} cópias)!`, 'success');
    });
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

    if (el('sa-kpi-revenue-foot')) {
      el('sa-kpi-revenue-foot').textContent = `${stats.totalRentals || 0} locação(ões) • ${stats.activeRentals || 0} ativa(s)`;
    }

    const syncBanner = el('admin-api-sync-banner');
    if (syncBanner && typeof stats.cloudApiSynced === 'boolean') {
      syncBanner.classList.toggle('hidden', stats.cloudApiSynced);
    }

    if (Array.isArray(stats.profiles)) {
      cachedAdminProfiles = stats.profiles;
      renderAdminBasesOverview();
      renderAdminProfilesList(adminProfilesSearchInput ? adminProfilesSearchInput.value : '');
    }

    cachedPaymentsLog = Array.isArray(stats.paymentsLog) ? stats.paymentsLog : [];
    cachedBaseFinanceSummary = Array.isArray(stats.baseFinanceSummary) ? stats.baseFinanceSummary : [];
    cachedRecurringBillings = Array.isArray(stats.recurringBillings) ? stats.recurringBillings : [];
    cachedRecurringSummary = stats.recurringSummary || { totalCount: 0, overdueCount: 0, upToDateCount: 0, cancelledCount: 0, overdueTotal: 0, mrrTotal: 0 };

    function renderBaseFinanceSection(unitStats) {
      if (isSuper || !activeSlug) return;
      const unitName = activeTenant?.name || activeSlug;
      if (el('sa-bf-title')) el('sa-bf-title').textContent = `Financeiro — ${unitName}`;
      if (el('sa-bf-unit-chip')) el('sa-bf-unit-chip').textContent = unitName;
      if (el('sa-bf-sub')) el('sa-bf-sub').textContent = `Resumo financeiro, assinaturas e pagamentos registrados exclusivamente na ${unitName}.`;

      const unitSummary = cachedBaseFinanceSummary.find((b) => b.slug === activeSlug) || null;
      const unitProfiles = cachedAdminProfiles.filter(
        (p) => p.role !== 'super_admin' && p.status !== 'inactive' && Array.isArray(p.linkedTenants) && p.linkedTenants.includes(activeSlug)
      );
      const unitBillingsFromCache = cachedRecurringBillings.filter((r) => r.tenantSlug === activeSlug);
      const unitBillings = unitBillingsFromCache.length > 0
        ? unitBillingsFromCache
        : unitProfiles
            .filter((p) => p.billing || p.planName)
            .map((p) => p.billing || {
              userHandle: p.username,
              planName: p.planName,
              amount: 0,
              billingStatus: 'up_to_date'
            });

      const activeSubs = unitBillings.filter((b) => b.billingStatus !== 'cancelled');
      const upToDateSubs = activeSubs.filter((b) => b.billingStatus === 'up_to_date').length;
      const overdueSubs = activeSubs.filter((b) => b.billingStatus === 'overdue').length;
      const mrrSum = activeSubs.reduce((acc, b) => acc + (Number(b.amount) || 0), 0);

      const unitPayments = cachedPaymentsLog.filter((p) => p.tenantSlug === activeSlug);
      const subsCount = Math.max(activeSubs.length, Number(unitStats?.activeSubscribers) || 0);
      const subsRevenue = unitSummary?.subscriptionsTotal || mrrSum || Number(unitStats?.subscriptionRevenue) || 0;
      const rentalsAndRecharges = (unitSummary ? ((unitSummary.rentalsTotal || 0) + (unitSummary.rechargesTotal || 0)) : 0) || Number(unitStats?.rentalRevenue) || 0;
      const totalBaseRevenue = (unitSummary?.totalCashIn && unitSummary.totalCashIn > 0)
        ? unitSummary.totalCashIn
        : (subsRevenue + rentalsAndRecharges || Number(unitStats?.totalRevenue) || 0);
      const unitRentalsCount = unitProfiles.reduce((acc, p) => acc + (Number(p.rentalsCount) || 0), 0) || Number(unitStats?.totalRentals) || 0;

      if (el('sa-bf-total-rev')) el('sa-bf-total-rev').textContent = fmtBRL(totalBaseRevenue);
      if (el('sa-bf-subs-count')) el('sa-bf-subs-count').textContent = subsCount;
      if (el('sa-bf-subs-sub')) el('sa-bf-subs-sub').textContent = `${upToDateSubs} em dia • ${overdueSubs} devendo`;
      if (el('sa-bf-subs-rev')) el('sa-bf-subs-rev').textContent = fmtBRL(subsRevenue);
      if (el('sa-bf-rentals-rev')) el('sa-bf-rentals-rev').textContent = fmtBRL(rentalsAndRecharges);
      if (el('sa-bf-rentals-sub')) el('sa-bf-rentals-sub').textContent = `${unitRentalsCount} locação(ões) • ${unitPayments.length} pgto(s)`;

      const subsListEl = el('admin-base-subscribers-list');
      if (subsListEl) {
        if (unitBillings.length === 0) {
          subsListEl.innerHTML = `<div style="color: #78716c; font-size: 0.84rem; padding: 12px 4px;">Nenhuma assinatura registrada nesta base ainda.</div>`;
        } else {
          subsListEl.innerHTML = unitBillings.map((r) => {
            const stBadge = r.billingStatus === 'overdue'
              ? `<span class="sa-rec-status is-overdue">⚠️ Devendo</span>`
              : (r.billingStatus === 'cancelled'
                ? `<span class="sa-rec-status is-cancelled">Cancelada</span>`
                : `<span class="sa-rec-status is-ok">✅ Em dia</span>`);
            return `
              <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 9px 12px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06); border-radius: 10px; font-size: 0.81rem;">
                <div style="min-width: 0;">
                  <strong style="color: #fafaf9;">${r.userHandle || '@' + r.username}</strong>
                  <div style="color: #a8a29e; font-size: 0.72rem; margin-top: 2px;">Plano ${r.planName || 'DevCine Pass'} • ${fmtBRL(r.amount)}/mês</div>
                </div>
                ${stBadge}
              </div>
            `;
          }).join('');
        }
      }

      const payListEl = el('admin-base-payments-list');
      if (payListEl) {
        if (unitPayments.length === 0) {
          payListEl.innerHTML = `<div style="color: #78716c; font-size: 0.84rem; padding: 12px 4px;">Nenhum pagamento registrado nesta base ainda.</div>`;
        } else {
          payListEl.innerHTML = unitPayments.slice(0, 30).map((p) => {
            const dStr = p.date ? new Date(p.date).toLocaleDateString('pt-BR') : '-';
            const valColor = p.category === 'refund' ? '#fca5a5' : (p.isExternalCashIn ? '#34d399' : '#fafaf9');
            return `
              <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 9px 12px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06); border-radius: 10px; font-size: 0.81rem;">
                <div style="min-width: 0;">
                  <strong style="color: #fafaf9;">${p.userHandle || '@usuario'}</strong>
                  <div style="color: #78716c; font-size: 0.71rem; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${dStr} • ${p.method || 'Pix'} • ${p.description || ''}</div>
                </div>
                <strong style="color: ${valColor}; white-space: nowrap;">${fmtBRL(p.amount)}</strong>
              </div>
            `;
          }).join('');
        }
      }
    }

    if (isSuper) {
      cachedInventoryRentals = Array.isArray(stats.allRentalsForInventory) ? stats.allRentalsForInventory : (Array.isArray(stats.recentRentals) ? stats.recentRentals : null);
      renderRecurringBillingsSection();
      renderFinanceSection();
      renderInventorySection();
    } else {
      renderBaseFinanceSection(stats);
    }

    const topList = el('admin-top-movies-list');
    if (topList) {
      if (!stats.topMovies || stats.topMovies.length === 0) {
        topList.innerHTML = `<div style="color: #78716c; font-size: 0.85rem;">Nenhum aluguel computado ainda.</div>`;
      } else {
        topList.innerHTML = stats.topMovies.map((m, idx) => `
          <div style="display: flex; justify-content: space-between; padding: 8px 12px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06); border-radius: 10px; font-size: 0.84rem;">
            <span>${idx + 1}. <strong>${m.title}</strong></span>
            <span style="color: #e7e5e4; font-weight: 700;">${m.count}x</span>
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
            ? 'background: rgba(255,255,255,0.09); color: #e7e5e4;'
            : (r.status === 'refunded'
              ? 'background: rgba(239,68,68,0.14); color: #fca5a5;'
              : 'background: rgba(255,255,255,0.08); color: #a8a29e;');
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

  const resetPassModalEl = document.getElementById('admin-reset-pass-modal');
  const resetPassTargetLabelEl = document.getElementById('admin-reset-pass-target-label');
  const resetPassFormEl = document.getElementById('admin-reset-pass-form');
  const resetNewPassInputEl = document.getElementById('admin-reset-new-pass');
  const resetConfirmPassInputEl = document.getElementById('admin-reset-confirm-pass');
  const resetPassErrorEl = document.getElementById('admin-reset-pass-error');
  const btnSaveAdminPassEl = document.getElementById('btn-admin-save-pass');
  const btnCloseAdminResetEl = document.getElementById('btn-close-admin-reset-modal');
  const btnCancelAdminResetEl = document.getElementById('btn-cancel-admin-reset-pass');
  const btnGenAdminPassEl = document.getElementById('btn-admin-gen-pass');
  const btnToggleAdminPassEl = document.getElementById('btn-toggle-admin-reset-pass');

  let resetTargetUsername = '';
  let resetTargetEmail = '';

  function openAdminResetPassModal(username, email = '') {
    resetTargetUsername = username;
    resetTargetEmail = email;
    if (resetPassTargetLabelEl) resetPassTargetLabelEl.textContent = `Defina uma nova senha para ${username}`;
    if (resetNewPassInputEl) {
      resetNewPassInputEl.type = 'password';
      resetNewPassInputEl.value = '';
    }
    if (resetConfirmPassInputEl) {
      resetConfirmPassInputEl.type = 'password';
      resetConfirmPassInputEl.value = '';
    }
    if (resetPassErrorEl) resetPassErrorEl.textContent = '';
    if (resetPassModalEl) resetPassModalEl.classList.remove('hidden');
    setTimeout(() => resetNewPassInputEl?.focus(), 50);
  }

  function closeAdminResetPassModal() {
    if (resetPassModalEl) resetPassModalEl.classList.add('hidden');
    resetTargetUsername = '';
    resetTargetEmail = '';
  }

  if (btnCloseAdminResetEl) btnCloseAdminResetEl.addEventListener('click', closeAdminResetPassModal);
  if (btnCancelAdminResetEl) btnCancelAdminResetEl.addEventListener('click', closeAdminResetPassModal);
  if (resetPassModalEl) {
    resetPassModalEl.addEventListener('click', (ev) => {
      if (ev.target === resetPassModalEl) closeAdminResetPassModal();
    });
  }
  if (btnToggleAdminPassEl && resetNewPassInputEl) {
    btnToggleAdminPassEl.addEventListener('click', () => {
      const next = resetNewPassInputEl.type === 'password' ? 'text' : 'password';
      resetNewPassInputEl.type = next;
      if (resetConfirmPassInputEl) resetConfirmPassInputEl.type = next;
    });
  }
  if (btnGenAdminPassEl && resetNewPassInputEl) {
    btnGenAdminPassEl.addEventListener('click', () => {
      const randomPass = `Dev${Math.floor(100000 + Math.random() * 900000)}`;
      resetNewPassInputEl.type = 'text';
      resetNewPassInputEl.value = randomPass;
      if (resetConfirmPassInputEl) {
        resetConfirmPassInputEl.type = 'text';
        resetConfirmPassInputEl.value = randomPass;
      }
      if (resetPassErrorEl) resetPassErrorEl.textContent = '';
    });
  }
  if (resetPassFormEl) {
    resetPassFormEl.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!resetTargetUsername) return;
      if (resetPassErrorEl) resetPassErrorEl.textContent = '';

      const nextPass = resetNewPassInputEl?.value || '';
      const confPass = resetConfirmPassInputEl?.value || '';
      if (nextPass.length < 6) {
        if (resetPassErrorEl) resetPassErrorEl.textContent = 'A nova senha deve ter no mínimo 6 caracteres.';
        return;
      }
      if (nextPass !== confPass) {
        if (resetPassErrorEl) resetPassErrorEl.textContent = 'As senhas digitadas não conferem.';
        return;
      }

      if (btnSaveAdminPassEl) {
        btnSaveAdminPassEl.disabled = true;
        btnSaveAdminPassEl.textContent = 'Salvando...';
      }

      const res = await adminResetUserPassword(resetTargetUsername, nextPass, {
        adminUser: currentUser,
        restrictedUnitSlug: isSuper ? null : activeSlug,
        email: resetTargetEmail
      });

      if (btnSaveAdminPassEl) {
        btnSaveAdminPassEl.disabled = false;
        btnSaveAdminPassEl.textContent = 'Salvar Nova Senha';
      }

      if (!res.success) {
        if (resetPassErrorEl) resetPassErrorEl.textContent = res.message || 'Erro ao redefinir senha.';
        return;
      }

      closeAdminResetPassModal();
      showAdminToast(`🔑 Senha de ${res.username} atualizada com sucesso!`, 'success');
    });
  }

  if (adminProfilesListEl) {
    adminProfilesListEl.addEventListener('click', async (event) => {
      const resetPassBtn = event.target.closest('.admin-account-reset-pass-btn');
      if (resetPassBtn) {
        const targetUser = resetPassBtn.getAttribute('data-user');
        const targetEmail = resetPassBtn.getAttribute('data-email') || '';
        if (targetUser) openAdminResetPassModal(targetUser, targetEmail);
        return;
      }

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
              deleteBtn.textContent = 'Excluir';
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
  const btnToggleCreatePass = document.getElementById('btn-toggle-admin-create-pass');
  const btnGenCreatePass = document.getElementById('btn-admin-create-gen-pass');
  const createPassInputEl = document.getElementById('admin-new-password');

  if (btnToggleCreatePass && createPassInputEl) {
    btnToggleCreatePass.addEventListener('click', () => {
      createPassInputEl.type = createPassInputEl.type === 'password' ? 'text' : 'password';
    });
  }

  if (btnGenCreatePass && createPassInputEl) {
    btnGenCreatePass.addEventListener('click', () => {
      createPassInputEl.type = 'text';
      createPassInputEl.value = `Dev${Math.floor(100000 + Math.random() * 900000)}`;
    });
  }

  if (createForm) {
    createForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const userEl = document.getElementById('admin-new-username');
      const emailEl = document.getElementById('admin-new-email');
      const passEl = document.getElementById('admin-new-password');
      const submitBtn = document.getElementById('btn-admin-create-login');
      const submitLabelEl = submitBtn?.querySelector('span');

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
        if (submitLabelEl) submitLabelEl.textContent = 'Criando...';
      }

      const res = await registerManagedUserAccount({
        username,
        email,
        password,
        targetSlugs,
        restrictedUnitSlug: isSuper ? null : activeSlug,
        adminUser: currentUser
      });

      if (submitBtn) {
        submitBtn.disabled = false;
        if (submitLabelEl) {
          submitLabelEl.textContent = isSuper ? 'Criar & Vincular' : `Criar em ${activeTenant?.name?.replace('DevCine ', '') || 'Base'}`;
        }
      }

      if (!res.success) {
        showAdminToast(res.message || 'Erro ao criar login.', 'error');
        return;
      }

      if (userEl) userEl.value = '';
      if (emailEl) emailEl.value = '';
      if (passEl) {
        passEl.value = '';
        passEl.type = 'password';
      }
      document.querySelectorAll('input[name="admin-create-base-opt"]:checked').forEach((el) => {
        el.checked = false;
      });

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
