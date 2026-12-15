/**
 * LEXCINE - Dashboard & Catalog Logic (OMDb API Integration)
 * API Key: cecdc6eb
 */
import { 
  getUserProfile, 
  updateUserProfile,
  upsertUserProfile, 
  getMovieReviews, 
  saveReview, 
  getUserFavorites, 
  addFavorite, 
  removeFavorite, 
  getChatMessages, 
  sendChatMessage, 
  isSuperAdmin,
  SUPER_ADMIN_CONFIG,
  getUserWallet,
  addWalletBalance,
  deductWalletBalance,
  getUserRentals,
  getActiveUserRentals,
  isMovieCurrentlyRented,
  rentMovie,
  returnRentedMovie,
  refundRentedMovie,
  isRentalEligibleForRefund,
  REFUND_TIME_LIMIT_MINUTES,
  getLocadoraAdminStats,
  getLocadoraAdminStatsAsync,
  DEFAULT_RENTAL_PRICE,
  DEFAULT_RENTAL_DURATION_HOURS,
  SUBSCRIPTION_PLANS,
  getUserSubscription,
  getRentalPlanBenefits,
  subscribeUserPlan,
  cancelUserSubscription,
  TENANT_UNITS,
  getActiveTenant,
  setActiveTenant,
  canAccessTenant,
  hasSuperAdminAccess,
  hasBaseAdminAccess,
  getUserAdminTenants,
  canManageTenantUsers,
  fetchUserAllowedTenants,
  getUserAllowedTenants,
  setUserTenantLink,
  setUserBaseAdmin,
  setUserAccountStatus,
  deleteUserAccountPermanently,
  registerManagedUserAccount
} from './db.js';
import sounds from './sound-effects.js';
import { RECOMMENDER_MOVIES } from './recommender-movies.js';
import QRCode from 'qrcode';


document.addEventListener('DOMContentLoaded', () => {
  const OMDB_API_KEYS = ['trilogy', 'b9bd48a6', 'cecdc6eb', 'e9e80209'];
  let currentKeyIndex = 0;
  const OMDB_BASE_URL = 'https://www.omdbapi.com/';

  async function fetchOmdbWithFallback(queryParams) {
    for (let attempts = 0; attempts < OMDB_API_KEYS.length; attempts++) {
      const apiKey = OMDB_API_KEYS[currentKeyIndex];
      try {
        const url = `${OMDB_BASE_URL}?apikey=${apiKey}&${queryParams}`;
        const res = await fetch(url);
        if (res.status === 401 || res.status === 403 || res.status === 429) {
          currentKeyIndex = (currentKeyIndex + 1) % OMDB_API_KEYS.length;
          continue;
        }
        const data = await res.json();
        if (data.Response === 'True') {
          return data;
        }
        // Se a chave atual bateu no limite (limit) ou é inválida, rotaciona para a próxima chave
        if (data.Error && (data.Error.includes('limit') || data.Error.includes('Invalid') || data.Error.includes('key'))) {
          currentKeyIndex = (currentKeyIndex + 1) % OMDB_API_KEYS.length;
          continue;
        }
        return null;
      } catch (err) {
        currentKeyIndex = (currentKeyIndex + 1) % OMDB_API_KEYS.length;
      }
    }
    return null;
  }

  // --------------------------------------------------------------------------
  // Sessão do Usuário & Controle de Acesso (Exige Autenticação)
  // --------------------------------------------------------------------------
  let currentUser = null;
  try {
    const savedUser = JSON.parse(
      sessionStorage.getItem('devcine_user') || 
      localStorage.getItem('devcine_user') || 
      sessionStorage.getItem('lexcine_user') || 
      localStorage.getItem('lexcine_user')
    );
    if (savedUser && (savedUser.username || savedUser.email) && savedUser.isLoggedIn) {
      currentUser = savedUser;
    }
  } catch (err) {
    console.warn('Erro ao carregar sessão do usuário:', err);
  }

  // Se não estiver logado, bloqueia acesso e redireciona para o login
  if (!currentUser) {
    window.location.hash = '#/login';
    return;
  }

  // Verifica e aplica privilégios de Super Admin se aplicável (mantendo apenas na sessão atual)
  if (isSuperAdmin(currentUser.username) || isSuperAdmin(currentUser.email) || currentUser.role === 'super_admin') {
    currentUser.role = 'super_admin';
    currentUser.isSuperAdmin = true;
    currentUser.badge = '👑 SUPER ADMIN';
    try {
      sessionStorage.setItem('devcine_user', JSON.stringify(currentUser));
      sessionStorage.setItem('lexcine_user', JSON.stringify(currentUser));
    } catch (_) {}
  }

  // Atualiza nome, badge de admin e avatar no cabeçalho
  const dashUsernameEl = document.getElementById('dash-username');
  const dropdownUsernameEl = document.getElementById('dropdown-username');
  const userAvatarBadgeEl = document.getElementById('user-avatar-badge');

  function syncHeaderRoleBadges() {
    const activeT = getActiveTenant(currentUser);
    const isSuper = hasSuperAdminAccess(currentUser);
    const isBaseAdm = !isSuper && activeT && !activeT.noAccess && hasBaseAdminAccess(activeT.slug, currentUser);
    const badgeHtml = isSuper
      ? ` <span class="super-admin-badge">ADMIN</span>`
      : (isBaseAdm ? ` <span class="super-admin-badge" style="background: rgba(251,191,36,0.18); color: #fbbf24; border-color: rgba(251,191,36,0.45);">ADMIN ${activeT.name.replace('DevCine ', '').toUpperCase()}</span>` : '');

    if (dashUsernameEl) {
      dashUsernameEl.innerHTML = `${currentUser.username}${badgeHtml}`;
    }
    if (dropdownUsernameEl) {
      dropdownUsernameEl.innerHTML = `${currentUser.username}${badgeHtml}`;
    }

    const adminBtnEl = document.getElementById('btn-dropdown-admin-locadora');
    if (adminBtnEl) {
      const canOpen = isSuper || isBaseAdm;
      adminBtnEl.classList.toggle('hidden', !canOpen);
      const labelSpan = adminBtnEl.querySelector('span');
      if (labelSpan) {
        labelSpan.textContent = isSuper
          ? 'Painel Admin'
          : (isBaseAdm ? `Admin • ${activeT.name.replace('DevCine ', '')}` : 'Painel Admin');
      }
    }
  }
  syncHeaderRoleBadges();

  async function renderHeaderUserAvatar() {
    if (!userAvatarBadgeEl) return;
    try {
      const prof = await getUserProfile(currentUser.username) || {};
      const avatarSrc = currentUser.avatarUrl || prof.avatarUrl || prof.avatar || '';

      if (avatarSrc && (avatarSrc.startsWith('http') || avatarSrc.startsWith('data:image'))) {
        userAvatarBadgeEl.innerHTML = `<img src="${avatarSrc}" alt="Avatar" class="header-avatar-img">`;
      } else if (avatarSrc) {
        userAvatarBadgeEl.textContent = avatarSrc;
      } else {
        const initial = (prof.displayName || currentUser.username).replace('@', '').charAt(0).toUpperCase() || 'F';
        userAvatarBadgeEl.textContent = initial;
      }
    } catch (e) {
      if (userAvatarBadgeEl) {
        userAvatarBadgeEl.textContent = currentUser.username.replace('@', '').charAt(0).toUpperCase() || 'F';
      }
    }
  }
  function renderMiniMembershipCard() {
    const cardUser = document.getElementById('mini-card-username');
    const cardMatr = document.getElementById('mini-card-matr');
    const cardTier = document.getElementById('mini-card-tier');
    const cardElem = document.getElementById('mini-member-card');

    const cleanUser = cleanUserHandle((currentUser && currentUser.username) ? currentUser.username : 'cinefilo');
    let hash = 0;
    for (let i = 0; i < cleanUser.length; i++) {
      hash = (hash << 5) - hash + cleanUser.charCodeAt(i);
      hash |= 0;
    }
    const memberNum = Math.abs(hash % 90000) + 10000;

    if (cardUser) cardUser.textContent = currentUser.username.startsWith('@') ? currentUser.username : `@${currentUser.username}`;
    if (cardMatr) cardMatr.textContent = `DEV-2026-${memberNum}`;

    const sub = typeof getUserSubscription === 'function' ? getUserSubscription(currentUser.username) : null;
    const isSubActive = sub && sub.status === 'active';

    if (cardTier) {
      if (currentUser.isSuperAdmin || isSuperAdmin(currentUser.username)) {
        cardTier.textContent = '👑 SUPER ADMIN';
        cardTier.className = 'mini-card-tier-badge tier-admin';
        if (cardElem) cardElem.className = 'mini-member-card card-admin';
      } else if (isSubActive && sub.planId === 'premium') {
        cardTier.textContent = '💎 VIP DIAMANTE';
        cardTier.className = 'mini-card-tier-badge tier-diamond';
        if (cardElem) cardElem.className = 'mini-member-card card-diamond';
      } else if (isSubActive && sub.planId === 'padrao') {
        cardTier.textContent = '⭐ SÓCIO OURO';
        cardTier.className = 'mini-card-tier-badge tier-gold';
        if (cardElem) cardElem.className = 'mini-member-card card-gold';
      } else if (isSubActive && sub.planId === 'basico') {
        cardTier.textContent = '🎟️ SÓCIO PRATA';
        cardTier.className = 'mini-card-tier-badge tier-silver';
        if (cardElem) cardElem.className = 'mini-member-card card-silver';
      } else {
        cardTier.textContent = '🎞️ MEMBRO CLUBE';
        cardTier.className = 'mini-card-tier-badge tier-bronze';
        if (cardElem) cardElem.className = 'mini-member-card card-bronze';
      }
    }
  }

  renderHeaderUserAvatar();
  renderMiniMembershipCard();

  // Logout
  const btnLogoutDash = document.getElementById('btn-logout-dash');
  if (btnLogoutDash) {
    btnLogoutDash.addEventListener('click', () => {
      localStorage.removeItem('devcine_user');
      sessionStorage.removeItem('devcine_user');
      localStorage.removeItem('lexcine_user');
      sessionStorage.removeItem('lexcine_user');
      localStorage.removeItem('devcine_active_tenant');
      showToast('Sessão encerrada. Voltando ao início...', 'info');
      setTimeout(() => {
        window.location.hash = '#/login';
      }, 700);
    });
  }

  // Lightbox para visualizar foto de perfil ampliada ao clicar no avatar
  function openUserAvatarLightbox() {
    const existing = document.getElementById('avatar-lightbox-modal');
    if (existing) existing.remove();

    const imgEl = userAvatarBadgeEl?.querySelector('img');
    const imgSrc = imgEl?.getAttribute('src') || '';
    const fallbackText = (userAvatarBadgeEl?.textContent || currentUser.username.replace('@', '').charAt(0) || 'F').trim();
    const displayHandle = currentUser.username.startsWith('@') ? currentUser.username : `@${currentUser.username}`;

    const overlay = document.createElement('div');
    overlay.id = 'avatar-lightbox-modal';
    overlay.className = 'avatar-lightbox-backdrop';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', `Foto de perfil de ${displayHandle}`);

    overlay.innerHTML = `
      <div class="avatar-lightbox-dialog">
        <button type="button" class="avatar-lightbox-close" aria-label="Fechar visualização">&times;</button>
        <div class="avatar-lightbox-frame">
          ${imgSrc
            ? `<img src="${imgSrc}" alt="Foto de perfil de ${displayHandle}">`
            : `<span class="avatar-lightbox-initial">${fallbackText}</span>`}
        </div>
        <h3 class="avatar-lightbox-user">${displayHandle}</h3>
        <div class="avatar-lightbox-actions">
          <a href="#/perfil" class="avatar-lightbox-btn">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
            <span>${imgSrc ? 'Alterar Foto' : 'Adicionar Foto'}</span>
          </a>
          <button type="button" class="avatar-lightbox-btn" data-close-lightbox>Fechar</button>
        </div>
      </div>
    `;

    const closeModal = () => {
      overlay.remove();
      document.removeEventListener('keydown', onEsc);
    };

    const onEsc = (ev) => {
      if (ev.key === 'Escape') closeModal();
    };

    overlay.addEventListener('click', (ev) => {
      if (ev.target === overlay || ev.target.closest('.avatar-lightbox-close') || ev.target.closest('[data-close-lightbox]')) {
        closeModal();
      }
    });

    document.addEventListener('keydown', onEsc);
    document.body.appendChild(overlay);
  }

  if (userAvatarBadgeEl) {
    userAvatarBadgeEl.classList.add('avatar-clickable');
    userAvatarBadgeEl.setAttribute('title', 'Clique para abrir a foto de perfil');
    userAvatarBadgeEl.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      profileDropdown?.classList.add('hidden');
      openUserAvatarLightbox();
    });
  }

  // Dropdown de Perfil
  const profileBtn = document.getElementById('profile-btn');
  const profileDropdown = document.getElementById('profile-dropdown');
  if (profileBtn && profileDropdown) {
    profileBtn.addEventListener('click', (e) => {
      if (userAvatarBadgeEl && userAvatarBadgeEl.contains(e.target)) return;
      e.stopPropagation();
      profileDropdown.classList.toggle('hidden');
    });

    document.addEventListener('click', (e) => {
      if (!profileDropdown.contains(e.target) && !profileBtn.contains(e.target)) {
        profileDropdown.classList.add('hidden');
      }
    });
  }

  // --------------------------------------------------------------------------
  // Tema: Modo Claro / Modo Escuro
  // --------------------------------------------------------------------------
  const btnToggleTheme = document.getElementById('btn-toggle-theme');
  const themeToggleText = document.getElementById('theme-toggle-text');
  const themeToggleIcon = document.getElementById('theme-toggle-icon');

  const SUN_ICON = `
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
      <circle cx="12" cy="12" r="5"></circle>
      <line x1="12" y1="1" x2="12" y2="3"></line>
      <line x1="12" y1="21" x2="12" y2="23"></line>
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
      <line x1="1" y1="12" x2="3" y2="12"></line>
      <line x1="21" y1="12" x2="23" y2="12"></line>
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
    </svg>
  `;

  const MOON_ICON = `
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
    </svg>
  `;

  function applyTheme(theme) {
    if (theme === 'light') {
      document.body.classList.add('theme-light');
      document.documentElement.setAttribute('data-theme', 'light');
      if (themeToggleText) themeToggleText.textContent = 'Escuro';
      if (themeToggleIcon) themeToggleIcon.innerHTML = MOON_ICON;
      if (btnToggleTheme) btnToggleTheme.title = 'Mudar para Modo Escuro';
    } else {
      document.body.classList.remove('theme-light');
      document.documentElement.setAttribute('data-theme', 'dark');
      if (themeToggleText) themeToggleText.textContent = 'Claro';
      if (themeToggleIcon) themeToggleIcon.innerHTML = SUN_ICON;
      if (btnToggleTheme) btnToggleTheme.title = 'Mudar para Modo Claro';
    }
  }

  // Carrega tema salvo
  const savedTheme = localStorage.getItem('lexcine_theme') || 'dark';
  applyTheme(savedTheme);

  if (btnToggleTheme) {
    btnToggleTheme.addEventListener('click', (e) => {
      e.stopPropagation();
      const isCurrentlyLight = document.body.classList.contains('theme-light');
      const nextTheme = isCurrentlyLight ? 'dark' : 'light';
      applyTheme(nextTheme);
      localStorage.setItem('lexcine_theme', nextTheme);
      showToast(nextTheme === 'light' ? '☀️ Modo Claro ativado' : '🌙 Modo Escuro ativado', 'info');
      if (profileDropdown) profileDropdown.classList.add('hidden');
    });
  }

  // --------------------------------------------------------------------------
  // Modal de Opções & Preferências (Resolução, Som, Legendas)
  // --------------------------------------------------------------------------
  const btnOpenOptions = document.getElementById('btn-open-options');
  const optionsBackdrop = document.getElementById('options-modal-backdrop');
  const optionsCloseBtn = document.getElementById('options-modal-close-btn');
  const optTabBtns = document.querySelectorAll('.opt-tab-btn');
  const optTabPanels = {
    profile: document.getElementById('tab-panel-profile'),
    resolution: document.getElementById('tab-panel-resolution'),
    sound: document.getElementById('tab-panel-sound'),
    subtitles: document.getElementById('tab-panel-subtitles')
  };

  // Inputs Perfil
  const optProfileDisplayName = document.getElementById('opt-profile-display-name');
  const optProfileAge = document.getElementById('opt-profile-age');
  const optProfileBio = document.getElementById('opt-profile-bio');
  const optProfileFavMovies = document.getElementById('opt-profile-fav-movies');

  // Inputs Tela/Som/Legendas
  const optFps = document.getElementById('opt-fps');
  const optAspect = document.getElementById('opt-aspect');
  const btnToggleFullscreen = document.getElementById('btn-toggle-fullscreen');

  const optVolumeSlider = document.getElementById('opt-volume-slider');
  const optVolumeVal = document.getElementById('opt-volume-val');
  const btnTestSound = document.getElementById('btn-test-sound');
  const optAudioLang = document.getElementById('opt-audio-lang');
  const optAudioBoost = document.getElementById('opt-audio-boost');

  const optSubsEnabled = document.getElementById('opt-subs-enabled');
  const optSubsLang = document.getElementById('opt-subs-lang');
  const optSubsSize = document.getElementById('opt-subs-size');
  const optSubsStyle = document.getElementById('opt-subs-style');
  const subsTextDisplay = document.getElementById('subs-text-display');
  const subsPreviewTag = document.getElementById('subs-preview-tag');

  const btnResetOptions = document.getElementById('btn-reset-options');
  const btnSaveOptions = document.getElementById('btn-save-options');

  const DEFAULT_OPTIONS = {
    resolution: 'auto',
    fps: '24',
    aspect: '16:9',
    volume: 80,
    audioProfile: 'stereo',
    audioLang: 'pt-BR',
    audioBoost: true,
    subsEnabled: true,
    subsLang: 'pt-BR',
    subsSize: 'medium',
    subsStyle: 'yellow-black'
  };

  function playCinematicTestSound(volumePercent = 80) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const masterVol = (volumePercent / 100) * 0.35;
      const now = ctx.currentTime;
      const frequencies = [261.63, 329.63, 392.00, 523.25]; // Acorde Dó Maior harmônico

      frequencies.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(masterVol / frequencies.length, now + 0.08 + idx * 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8 + idx * 0.1);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + idx * 0.03);
        osc.stop(now + 2.2);
      });
    } catch (err) {
      console.warn('Audio playback error:', err);
    }
  }

  function loadSavedOptions() {
    try {
      const stored = localStorage.getItem('lexcine_settings');
      return stored ? { ...DEFAULT_OPTIONS, ...JSON.parse(stored) } : { ...DEFAULT_OPTIONS };
    } catch {
      return { ...DEFAULT_OPTIONS };
    }
  }

  function applyOptionsToForm(opts) {
    // Resolução
    const resRadio = document.querySelector(`input[name="opt-resolution"][value="${opts.resolution}"]`);
    if (resRadio) resRadio.checked = true;
    if (optFps) optFps.value = opts.fps;
    if (optAspect) optAspect.value = opts.aspect;

    // Som
    if (optVolumeSlider) {
      optVolumeSlider.value = opts.volume;
      if (optVolumeVal) optVolumeVal.textContent = `${opts.volume}%`;
    }
    const audioRadio = document.querySelector(`input[name="opt-audio-profile"][value="${opts.audioProfile}"]`);
    if (audioRadio) audioRadio.checked = true;
    if (optAudioLang) optAudioLang.value = opts.audioLang;
    if (optAudioBoost) optAudioBoost.checked = opts.audioBoost;

    // Legendas
    if (optSubsEnabled) optSubsEnabled.checked = opts.subsEnabled;
    if (optSubsLang) optSubsLang.value = opts.subsLang;
    if (optSubsSize) optSubsSize.value = opts.subsSize;
    if (optSubsStyle) optSubsStyle.value = opts.subsStyle;

    updateSubtitlePreview();
  }

  function updateSubtitlePreview() {
    if (!subsTextDisplay) return;
    const isEnabled = optSubsEnabled ? optSubsEnabled.checked : true;
    const size = optSubsSize ? optSubsSize.value : 'medium';
    const style = optSubsStyle ? optSubsStyle.value : 'yellow-black';
    const lang = optSubsLang && optSubsLang.selectedIndex >= 0 ? optSubsLang.options[optSubsLang.selectedIndex].text : 'Português';

    const selectedResInput = document.querySelector('input[name="opt-resolution"]:checked');
    const resVal = selectedResInput ? selectedResInput.value.toUpperCase() : 'AUTO';

    if (subsPreviewTag) {
      subsPreviewTag.textContent = `${resVal} • ${lang}`;
    }

    if (!isEnabled) {
      subsTextDisplay.style.opacity = '0.25';
      subsTextDisplay.textContent = '(Legendas desativadas)';
      subsTextDisplay.className = 'subs-text-display';
      return;
    }

    subsTextDisplay.style.opacity = '1';
    subsTextDisplay.textContent = '"O cinema é a escrita moderna cujos caracteres são os homens vivos."';
    subsTextDisplay.className = `subs-text-display sub-${style} sub-size-${size}`;
  }

  async function loadProfileIntoOptions() {
    if (!currentUser || !currentUser.username) return;
    const prof = await getUserProfile(currentUser.username) || {};
    if (optProfileDisplayName) optProfileDisplayName.value = prof.displayName || prof.name || currentUser.username.replace('@', '');
    if (optProfileAge) optProfileAge.value = prof.age || '';
    if (optProfileBio) optProfileBio.value = prof.bio || '';
    if (optProfileFavMovies) optProfileFavMovies.value = prof.favoriteMovies || prof.favoriteMovie || '';
  }

  async function openOptionsModal() {
    const opts = loadSavedOptions();
    applyOptionsToForm(opts);
    await loadProfileIntoOptions();
    if (optionsBackdrop) {
      optionsBackdrop.classList.remove('hidden');
      optionsBackdrop.setAttribute('aria-hidden', 'false');
    }
    if (profileDropdown) profileDropdown.classList.add('hidden');
  }

  function closeOptionsModal() {
    if (optionsBackdrop) {
      optionsBackdrop.classList.add('hidden');
      optionsBackdrop.setAttribute('aria-hidden', 'true');
    }
  }

  if (btnOpenOptions) {
    btnOpenOptions.addEventListener('click', (e) => {
      e.stopPropagation();
      openOptionsModal();
    });
  }

  if (optionsCloseBtn) {
    optionsCloseBtn.addEventListener('click', closeOptionsModal);
  }

  if (optionsBackdrop) {
    optionsBackdrop.addEventListener('click', (e) => {
      if (e.target === optionsBackdrop) closeOptionsModal();
    });
  }

  // Navegação entre Abas
  optTabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      optTabBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');

      const targetTab = btn.getAttribute('data-tab');
      Object.entries(optTabPanels).forEach(([tabKey, panelEl]) => {
        if (!panelEl) return;
        if (tabKey === targetTab) {
          panelEl.classList.remove('hidden');
        } else {
          panelEl.classList.add('hidden');
        }
      });
    });
  });

  // Slider de Volume em tempo real
  if (optVolumeSlider) {
    optVolumeSlider.addEventListener('input', () => {
      if (optVolumeVal) optVolumeVal.textContent = `${optVolumeSlider.value}%`;
    });
  }

  // Teste de som com acorde cinematográfico
  if (btnTestSound) {
    btnTestSound.addEventListener('click', () => {
      const vol = optVolumeSlider ? parseInt(optVolumeSlider.value, 10) : 80;
      playCinematicTestSound(vol);
      const hint = document.getElementById('opt-audio-hint');
      if (hint) {
        hint.textContent = '🔊 Reproduzindo som cinematográfico...';
        setTimeout(() => {
          if (hint) hint.textContent = 'Clique para testar o som nos seus alto-falantes';
        }, 2200);
      }
    });
  }

  // Alternar Tela Cheia
  if (btnToggleFullscreen) {
    btnToggleFullscreen.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
        btnToggleFullscreen.textContent = '⛶ Sair de Tela Cheia';
      } else {
        if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
        btnToggleFullscreen.textContent = '⛶ Alternar Tela Cheia';
      }
    });
  }

  // Eventos de Legenda / Resolução para atualizar preview ao vivo
  [optSubsEnabled, optSubsLang, optSubsSize, optSubsStyle].forEach((el) => {
    if (el) el.addEventListener('change', updateSubtitlePreview);
  });
  document.querySelectorAll('input[name="opt-resolution"]').forEach((radio) => {
    radio.addEventListener('change', updateSubtitlePreview);
  });

  // Salvar opções
  if (btnSaveOptions) {
    btnSaveOptions.addEventListener('click', async () => {
      const selectedRes = document.querySelector('input[name="opt-resolution"]:checked')?.value || 'auto';
      const selectedAudioProfile = document.querySelector('input[name="opt-audio-profile"]:checked')?.value || 'stereo';

      const newSettings = {
        resolution: selectedRes,
        fps: optFps ? optFps.value : '24',
        aspect: optAspect ? optAspect.value : '16:9',
        volume: optVolumeSlider ? parseInt(optVolumeSlider.value, 10) : 80,
        audioProfile: selectedAudioProfile,
        audioLang: optAudioLang ? optAudioLang.value : 'pt-BR',
        audioBoost: optAudioBoost ? optAudioBoost.checked : true,
        subsEnabled: optSubsEnabled ? optSubsEnabled.checked : true,
        subsLang: optSubsLang ? optSubsLang.value : 'pt-BR',
        subsSize: optSubsSize ? optSubsSize.value : 'medium',
        subsStyle: optSubsStyle ? optSubsStyle.value : 'yellow-black'
      };

      localStorage.setItem('lexcine_settings', JSON.stringify(newSettings));

      if (optProfileDisplayName && currentUser && currentUser.username) {
        await updateUserProfile(currentUser.username, {
          displayName: optProfileDisplayName.value.trim(),
          age: optProfileAge ? optProfileAge.value.trim() : null,
          bio: optProfileBio ? optProfileBio.value.trim() : '',
          favoriteMovies: optProfileFavMovies ? optProfileFavMovies.value.trim() : ''
        });
      }

      showToast('⚙️ Preferências e perfil salvos com sucesso!', 'success');
      closeOptionsModal();
    });
  }

  // Restaurar opções padrão
  if (btnResetOptions) {
    btnResetOptions.addEventListener('click', () => {
      applyOptionsToForm(DEFAULT_OPTIONS);
      showToast('Configurações restauradas para o padrão', 'info');
    });
  }

  // Inicializa preview com preferências salvas
  applyOptionsToForm(loadSavedOptions());


  function getFavorites() {
    try {
      const userKey = `lexcine_favorites_${cleanUserHandle(currentUser ? currentUser.username : '')}`;
      let favs = JSON.parse(localStorage.getItem(userKey)) || [];
      let changed = false;
      favs = favs.map((f) => {
        if (f.imdbID === 'tt5883564' || (f.Title && f.Title.toLowerCase() === 'se7en')) {
          changed = true;
          return {
            ...f,
            imdbID: 'tt0114369',
            Title: 'Se7en',
            Year: '1995',
            Poster: 'assets/images/seven.jpg'
          };
        }
        return f;
      });
      if (changed) {
        localStorage.setItem(userKey, JSON.stringify(favs));
      }
      return favs;
    } catch {
      return [];
    }
  }

  function setFavorites(favs) {
    const userKey = `lexcine_favorites_${cleanUserHandle(currentUser ? currentUser.username : '')}`;
    localStorage.setItem(userKey, JSON.stringify(favs));
    updateFavoritesBadge();
  }

  function toggleFavorite(movie) {
    let favs = getFavorites();
    const idx = favs.findIndex((f) => f.imdbID === movie.imdbID);

    if (idx >= 0) {
      favs.splice(idx, 1);
      setFavorites(favs);
      showToast(`Removido dos favoritos: ${movie.Title}`, 'info');
      return false;
    } else {
      favs.push({
        imdbID: movie.imdbID,
        Title: movie.Title,
        Year: movie.Year,
        Type: movie.Type || 'movie',
        Poster: getMoviePoster(movie)
      });
      setFavorites(favs);
      showToast(`⭐ Adicionado aos favoritos: ${movie.Title}`, 'success');
      return true;
    }
  }

  function isFavorite(imdbID) {
    return getFavorites().some((f) => f.imdbID === imdbID);
  }

  function updateFavoritesBadge() {
    const badge = document.getElementById('fav-count');
    if (badge) {
      badge.textContent = getFavorites().length;
    }
  }
  updateFavoritesBadge();

  // Avaliações dos Usuários
  function getReviews(imdbID) {
    try {
      const all = JSON.parse(localStorage.getItem('lexcine_reviews')) || {};
      return all[imdbID] || [];
    } catch {
      return [];
    }
  }

  function saveReview(imdbID, movieTitle, score, comment) {
    try {
      const all = JSON.parse(localStorage.getItem('lexcine_reviews')) || {};
      if (!all[imdbID]) all[imdbID] = [];

      const newReview = {
        user: currentUser.username,
        score,
        comment,
        date: new Date().toLocaleDateString('pt-BR'),
        movieTitle
      };

      all[imdbID].unshift(newReview);
      localStorage.setItem('lexcine_reviews', JSON.stringify(all));
      return newReview;
    } catch (e) {
      console.error('Erro ao salvar review:', e);
      return null;
    }
  }

  function getUserRating(imdbID) {
    try {
      const ratings = JSON.parse(localStorage.getItem('lexcine_user_ratings')) || {};
      if (imdbID === 'tt0114369' && !ratings[imdbID] && ratings['tt5883564']) {
        return ratings['tt5883564'];
      }
      return ratings[imdbID] || 0;
    } catch {
      return 0;
    }
  }

  function setUserRating(imdbID, score) {
    try {
      const ratings = JSON.parse(localStorage.getItem('lexcine_user_ratings')) || {};
      ratings[imdbID] = score;
      localStorage.setItem('lexcine_user_ratings', JSON.stringify(ratings));
    } catch (e) {
      console.error(e);
    }
  }

  // --------------------------------------------------------------------------
  // Catálogo & Busca OMDb API
  // --------------------------------------------------------------------------
  const moviesGrid = document.getElementById('movies-grid');
  const loadingState = document.getElementById('loading-state');
  const emptyState = document.getElementById('empty-state');
  const catalogHeading = document.getElementById('catalog-heading');
  const catalogSubheading = document.getElementById('catalog-subheading');

  const searchInput = document.getElementById('search-input');
  const searchForm = document.getElementById('search-form');
  const searchClearBtn = document.getElementById('search-clear-btn');
  const filterPills = document.querySelectorAll('.filter-pill');

  // Atalho global de teclado Ctrl+K ou / para focar a barra de busca
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (searchInput) {
        searchInput.focus();
        searchInput.select();
      }
    }
  });

  let currentFilter = 'all'; // 'all' | 'movie' | 'series' | 'favorites'
  let currentSearchQuery = '';
  let activeMoviesList = [];
  let currentModalMovie = null;

  // Filmes e Séries Populares Padrão para Carregamento Inicial (158 obras consagradas)
  const DEFAULT_TITLES = [
    'Interstellar',
    'Inception',
    'The Dark Knight',
    'Oppenheimer',
    'Dune: Part Two',
    'Gladiator',
    'Fight Club',
    'Se7en',
    'Harry Potter and the Sorcerer\'s Stone',
    'Star Wars: Episode IV - A New Hope',
    'Pulp Fiction',
    'The Matrix',
    'Avatar: The Way of Water',
    'Spider-Man: No Way Home',
    'Avengers: Endgame',
    'The Godfather',
    'The Shawshank Redemption',
    'Forrest Gump',
    'Titanic',
    'The Lord of the Rings: The Fellowship of the Ring',
    'Parasite',
    'Whiplash',
    'Joker',
    'Blade Runner 2049',
    'Spirited Away',
    'Django Unchained',
    'The Batman',
    'Inglourious Basterds',
    'The Prestige',
    'Shutter Island',
    'Goodfellas',
    'Back to the Future',
    'Jurassic Park',
    'The Wolf of Wall Street',
    'The Silence of the Lambs',
    'Leon: The Professional',
    'Top Gun: Maverick',
    'John Wick: Chapter 4',
    'Spider-Man: Into the Spider-Verse',
    'Coco',
    'WALL-E',
    'Alien',
    'The Shining',
    'Get Out',
    'Hereditary',
    'Breaking Bad',
    'Game of Thrones',
    'Stranger Things',
    'The Last of Us',
    'Severance',
    'Chernobyl',
    'Better Call Saul',
    'House of the Dragon',
    'The Boys',
    'Peaky Blinders',
    'Dark',
    'Squid Game',
    'The Bear',
    'Succession',
    'Arcane',
    'The Mandalorian',
    'Fallout',
    'The Sopranos',
    'The Wire',
    'True Detective',
    'Narcos',
    'Black Mirror',
    'Sherlock',
    'Money Heist',
    'Wednesday',
    'The Penguin',
    'Shogun',
    'Loki',
    'Andor',
    'Ted Lasso',
    'Ozark',
    'Mr. Robot',
    'The White Lotus',
    'Vikings',
    'Attack on Titan',
    'Death Note',
    'Invincible',
    'The Witcher',
    'Daredevil',
    'Silo',
    'Everything Everywhere All at Once',
    'La La Land',
    'Schindler\'s List',
    'Saving Private Ryan',
    'The Departed',
    'Memento',
    'The Truman Show',
    'Mad Max: Fury Road',
    'The Green Mile',
    'City of God',
    'Your Name.',
    'Princess Mononoke',
    'No Country for Old Men',
    'Catch Me If You Can',
    'Deadpool & Wolverine',
    'Guardians of the Galaxy',
    'Iron Man',
    'The Grand Budapest Hotel',
    'Amélie',
    'Kill Bill: Vol. 1',
    'Terminator 2: Judgment Day',
    'Dune',
    'Barbie',
    'Spider-Man: Across the Spider-Verse',
    'Inside Out 2',
    'Poor Things',
    'The Substance',
    'Alien: Romulus',
    'The Godfather Part II',
    'The Lord of the Rings: The Return of the King',
    '12 Angry Men',
    'Good Will Hunting',
    'Taxi Driver',
    'The Social Network',
    'Arrival',
    'Her',
    'Blade Runner',
    'Zodiac',
    'Drive',
    'Nightcrawler',
    'American Psycho',
    'Oldboy',
    'Cinema Paradiso',
    'Central Station',
    'Elite Squad',
    'The Dark Knight Rises',
    'The Matrix Reloaded',
    'A Quiet Place',
    'Midsommar',
    'Transformers',
    'Transformers: Revenge of the Fallen',
    'Transformers: Dark of the Moon',
    'Transformers: Age of Extinction',
    'Transformers: The Last Knight',
    'Bumblebee',
    'Transformers: Rise of the Beasts',
    'Transformers One',
    'The Lord of the Rings: The Two Towers',
    'Avengers: Infinity War',
    'Logan',
    'Batman Begins',
    'Spider-Man 2',
    'Pirates of the Caribbean: The Curse of the Black Pearl',
    'Raiders of the Lost Ark',
    'Mission: Impossible - Fallout',
    'Die Hard',
    'John Wick',
    'Kill Bill: Vol. 2',
    'The Terminator',
    'Fast Five',
    '2001: A Space Odyssey',
    'Ex Machina',
    'The Fifth Element',
    'District 9',
    'Children of Men',
    'The Martian',
    'Eternal Sunshine of the Spotless Mind',
    'Donnie Darko',
    'Psycho',
    'The Thing',
    'The Exorcist',
    'Prisoners',
    'Gone Girl',
    'The Usual Suspects',
    'Fargo',
    'Heat',
    'The Conjuring',
    'Black Swan',
    'Casablanca',
    'Apocalypse Now',
    'There Will Be Blood',
    'American Beauty',
    'Requiem for a Dream',
    'A Clockwork Orange',
    'The Pianist',
    'Full Metal Jacket',
    'The Revenant',
    'Braveheart',
    'Scarface',
    'Toy Story',
    'The Lion King',
    'Up',
    'Ratatouille',
    'Shrek',
    'How to Train Your Dragon',
    'O Auto da Compadecida',
    'Bacurau'
  ];

  // --------------------------------------------------------------------------
  // Dicionário Offline de Sinopses e Tradutor em Português (pt-BR)
  // --------------------------------------------------------------------------
  const TRANSLATED_PLOTS_CACHE = {};

  const OFFLINE_PORTUGUESE_PLOTS = {
    'interstellar': 'Quando a Terra se torna inabitável no futuro, um fazendeiro e ex-piloto da NASA, Joseph Cooper, é escalado para pilotar uma espaçonave com uma equipe de pesquisadores para encontrar um novo planeta para a humanidade.',
    'interestelar': 'Quando a Terra se torna inabitável no futuro, um fazendeiro e ex-piloto da NASA, Joseph Cooper, é escalado para pilotar uma espaçonave com uma equipe de pesquisadores para encontrar um novo planeta para a humanidade.',
    'inception': 'Um ladrão que rouba segredos corporativos através da tecnologia de compartilhamento de sonhos recebe a tarefa inversa de plantar uma ideia na mente de um grande executivo.',
    'a origem': 'Um ladrão que rouba segredos corporativos através da tecnologia de compartilhamento de sonhos recebe a tarefa inversa de plantar uma ideia na mente de um grande executivo.',
    'the dark knight': 'Quando a ameaça conhecida como Coringa causa estragos e caos no povo de Gotham, o Batman deve aceitar um dos maiores testes psicológicos e físicos de sua habilidade de combater a injustiça.',
    'batman: o cavaleiro das trevas': 'Quando a ameaça conhecida como Coringa causa estragos e caos no povo de Gotham, o Batman deve aceitar um dos maiores testes psicológicos e físicos de sua habilidade de combater a injustiça.',
    'oppenheimer': 'A história do físico americano J. Robert Oppenheimer, seu papel no Projeto Manhattan e o desenvolvimento da bomba atômica durante a Segunda Guerra Mundial.',
    'dune: part two': 'Paul Atreides se une a Chani e aos Fremen enquanto busca vingança contra os conspiradores que destruíram sua família, enfrentando uma escolha entre o amor de sua vida e o destino do universo.',
    'duna: parte 2': 'Paul Atreides se une a Chani e aos Fremen enquanto busca vingança contra os conspiradores que destruíram sua família, enfrentando uma escolha entre o amor de sua vida e o destino do universo.',
    'gladiator': 'Um ex-general romano busca vingança contra o imperador corrupto que assassinou sua família e o enviou para a escravidão.',
    'gladiador': 'Um ex-general romano busca vingança contra o imperador corrupto que assassinou sua família e o enviou para a escravidão.',
    'fight club': 'Um funcionário de escritório insonomíaco e um saboeiro descuidado formam um clube de luta subterrâneo que evolui para algo muito maior.',
    'clube da luta': 'Um funcionário de escritório insonomíaco e um saboeiro descuidado formam um clube de luta subterrâneo que evolui para algo muito maior.',
    'se7en': 'Dois detetives, um novato e um veterano, caçam um serial killer brutal que utiliza os sete pecados capitais como motivo para seus assassinatos.',
    'seven': 'Dois detetives, um novato e um veterano, caçam um serial killer brutal que utiliza os sete pecados capitais como motivo para seus assassinatos.',
    'se7en: os sete crimes capitais': 'Dois detetives, um novato e um veterano, caçam um serial killer brutal que utiliza os sete pecados capitais como motivo para seus assassinatos.',
    'seven: os sete crimes capitais': 'Dois detetives, um novato e um veterano, caçam um serial killer brutal que utiliza os sete pecados capitais como motivo para seus assassinatos.',
    "harry potter and the sorcerer's stone": 'Um menino órfão descobre no seu aniversário de 11 anos que é um bruxo e é convidado a estudar na Escola de Magia e Bruxaria de Hogwarts.',
    'harry potter e a pedra filosofal': 'Um menino órfão descobre no seu aniversário de 11 anos que é um bruxo e é convidado a estudar na Escola de Magia e Bruxaria de Hogwarts.',
    'star wars: episode iv - a new hope': 'Luke Skywalker une forças com um piloto Jedi, um wookiee e dois droids para salvar a galáxia da estação espacial destruidora de planetas do Império.',
    'star wars: uma nova esperança': 'Luke Skywalker une forças com um piloto Jedi, um wookiee e dois droids para salvar a galáxia da estação espacial destruidora de planetas do Império.',
    'pulp fiction': 'As vidas de dois assassinos da máfia, um pugilista, a esposa de um gângster e dois assaltantes se entrelaçam em quatro histórias de violência e redenção.',
    'the matrix': 'Um hacker descobre pela mão de rebeldes misteriosos a verdadeira natureza de sua realidade e seu papel na guerra contra os controladores.',
    'matrix': 'Um hacker descobre pela mão de rebeldes misteriosos a verdadeira natureza de sua realidade e seu papel na guerra contra os controladores.',
    'avatar: the way of water': 'Jake Sully vive com sua nova família no planeta Pandora. Quando uma ameaça familiar retorna para terminar o que começou, Jake deve trabalhar com Neytiri e o exército da raça Na\'vi para proteger seu planeta.',
    'avatar: o caminho da água': 'Jake Sully vive com sua nova família no planeta Pandora. Quando uma ameaça familiar retorna para terminar o que começou, Jake deve trabalhar com Neytiri e o exército da raça Na\'vi para proteger seu planeta.',
    'spider-man: no way home': 'Com a identidade do Homem-Aranha revelada, Peter pede ajuda ao Doutor Estranho. Quando um feitiço dá errado, inimigos perigosos de outros mundos começam a aparecer.',
    'homem-aranha: sem volta para casa': 'Com a identidade do Homem-Aranha revelada, Peter pede ajuda ao Doutor Estranho. Quando um feitiço dá errado, inimigos perigosos de outros mundos começam a aparecer.',
    'avengers: endgame': 'Após os eventos devastadores de Guerra Infinita, o universo está em ruínas. Com a ajuda dos aliados restantes, os Vingadores se reúnem para desfazer as ações de Thanos.',
    'vingadores: ultimato': 'Após os eventos devastadores de Guerra Infinita, o universo está em ruínas. Com a ajuda dos aliados restantes, os Vingadores se reúnem para desfazer as ações de Thanos.',
    'the godfather': 'O patriarca envelhecido de uma dinastia do crime organizado transfere o controle de seu império clandestino para seu filho relutante.',
    'o poderoso chefão': 'O patriarca envelhecido de uma dinastia do crime organizado transfere o controle de seu império clandestino para seu filho relutante.',
    'the shawshank redemption': 'Dois homens presos ao longo de vários anos encontram alívio e eventual redenção através de atos de decência comum.',
    'um sonho de liberdade': 'Dois homens presos ao longo de vários anos encontram alívio e eventual redenção através de atos de decência comum.',
    'forrest gump': 'As presidências de Kennedy e Johnson, os eventos do Vietnã e Watergate se desdobram da perspectiva de um homem do Alabama com um QI de 75.',
    'titanic': 'Uma aristocrata de dezessete anos se apaixona por um artista pobre e gentil a bordo do luxuoso e malfadado R.M.S. Titanic.',
    'the lord of the rings: the fellowship of the ring': 'Um manso Hobbit do Condado e oito companheiros partem em uma jornada para destruir o poderoso Um Anel e salvar a Terra-média do Senhor das Trevas Sauron.',
    'o senhor dos anéis: a sociedade do anel': 'Um manso Hobbit do Condado e oito companheiros partem em uma jornada para destruir o poderoso Um Anel e salvar a Terra-média do Senhor das Trevas Sauron.',
    'parasite': 'A ganância e a discriminação de classe ameaçam a relação simbiótica recém-formada entre a rica família Park e o clã Kim desempregado.',
    'parasita': 'A ganância e a discriminação de classe ameaçam a relação simbiótica recém-formada entre a rica família Park e o clã Kim desempregado.',
    'whiplash': 'Um jovem e promissor baterista se matricula em um conservatório de música de elite, onde seu instrutor não para por nada para realizar o potencial do estudante.',
    'joker': 'Em Gotham City, o comediante mentalmente perturbado Arthur Fleck é ignorado e maltratado pela sociedade, iniciando uma espiral descendente de revolução e crimes sanguinários.',
    'coringa': 'Em Gotham City, o comediante mentalmente perturbado Arthur Fleck é ignorado e maltratado pela sociedade, iniciando uma espiral descendente de revolução e crimes sanguinários.',
    'blade runner 2049': 'O jovem Blade Runner K descobre um segredo há muito enterrado que o leva a rastrear o ex-Blade Runner Rick Deckard, desaparecido há trinta anos.',
    'spirited away': 'Durante a mudança de sua família para o subúrbio, uma garota de 10 anos vagueia por um mundo governado por deuses, bruxas e espíritos.',
    'a viagem de chihiro': 'Durante a mudança de sua família para o subúrbio, uma garota de 10 anos vagueia por um mundo governado por deuses, bruxas e espíritos.',
    'django unchained': 'Com a ajuda de um caçador de recompensas alemão, um escravo liberto parte para resgatar sua esposa de um brutal proprietário de plantação no Mississippi.',
    'django livre': 'Com a ajuda de um caçador de recompensas alemão, um escravo liberto parte para resgatar sua esposa de um brutal proprietário de plantação no Mississippi.',
    'the batman': 'Quando o Charada, um assassino em série sadista, começa a assassinar figuras políticas importantes em Gotham, Batman é forçado a investigar a corrupção oculta da cidade.',
    'inglourious basterds': 'Na França ocupada pelos nazistas durante a Segunda Guerra Mundial, um plano para assassinar líderes nazistas por um grupo de soldados judeus americanos coincide com o plano de vingança de uma dona de cinema.',
    'bastardos inglórios': 'Na França ocupada pelos nazistas durante a Segunda Guerra Mundial, um plano para assassinar líderes nazistas por um grupo de soldados judeus americanos coincide com o plano de vingança de uma dona de cinema.',
    'the prestige': 'Após um trágico acidente, dois ilusionistas de palco na Londres do século XIX se envolvem em uma batalha para criar a ilusão final enquanto sacrificam tudo.',
    'o grande truque': 'Após um trágico acidente, dois ilusionistas de palco na Londres do século XIX se envolvem em uma batalha para criar a ilusão final enquanto sacrificam tudo.',
    'shutter island': 'Em 1954, um agente público americano investiga o desaparecimento de um assassino que escapou de um hospital para criminosos insanos.',
    'ilha do medo': 'Em 1954, um agente público americano investiga o desaparecimento de um assassino que escapou de um hospital para criminosos insanos.',
    'goodfellas': 'A história de Henry Hill e sua vida na máfia, cobrindo sua relação com sua esposa Karen Hill e seus parceiros da máfia Jimmy Conway e Tommy DeVito.',
    'os bons companheiros': 'A história de Henry Hill e sua vida na máfia, cobrindo sua relação com sua esposa Karen Hill e seus parceiros da máfia Jimmy Conway e Tommy DeVito.',
    'back to the future': 'Marty McFly, um estudante de 17 anos, é enviado acidentalmente trinta anos para o passado em um DeLorean movido a plutônio criado por seu amigo cientista Doc Brown.',
    'de volta para o futuro': 'Marty McFly, um estudante de 17 anos, é enviado acidentalmente trinta anos para o passado em um DeLorean movido a plutônio criado por seu amigo cientista Doc Brown.',
    'jurassic park': 'Um paleontólogo pragmático que visita um parque temático quase completo em uma ilha da América Central é encarregado de proteger duas crianças após um colapso de energia libertar dinossauros.',
    'the wolf of wall street': 'Baseado na história real de Jordan Belfort, desde sua ascensão a um corretor de ações rico que vive a vida alta até sua queda envolvendo crime e corrupção.',
    'o lobo de wall street': 'Baseado na história real de Jordan Belfort, desde sua ascensão a um corretor de ações rico que vive a vida alta até sua queda envolvendo crime e corrupção.',
    'the silence of the lambs': 'Uma jovem estagiária do FBI deve receber a ajuda de um assassino canibal encarcerado para capturar outro serial killer que tira a pele de suas vítimas.',
    'o silêncio dos inocentes': 'Uma jovem estagiária do FBI deve receber a ajuda de um assassino canibal encarcerado para capturar outro serial killer que tira a pele de suas vítimas.',
    'leon: the professional': 'Mathilda, uma garota de 12 anos, é relutantemente acolhida por Léon, um assassino profissional, depois que sua família é assassinada.',
    'top gun: maverick': 'Após mais de trinta anos de serviço como um dos principais aviadores da Marinha, Pete Mitchell está onde pertence, ultrapassando os limites como um piloto de testes corajoso.',
    'john wick: chapter 4': 'John Wick descobre um caminho para derrotar a Alta Cúpula. Mas antes que possa ganhar sua liberdade, Wick deve enfrentar um novo inimigo com alianças poderosas em todo o mundo.',
    'spider-man: into the spider-verse': 'O jovem Miles Morales se torna o Homem-Aranha de seu universo e deve se juntar a cinco indivíduos com poderes de aranha de outras dimensões para parar uma ameaça.',
    'homem-aranha: no aranhaverso': 'O jovem Miles Morales se torna o Homem-Aranha de seu universo e deve se juntar a cinco indivíduos com poderes de aranha de outras dimensões para parar uma ameaça.',
    'coco': 'O jovem aspirante a músico Miguel, enfrentando a proibição ancestral da música em sua família, entra na Terra dos Mortos para encontrar seu trisavô, um lendário cantor.',
    'viva - a vida é uma festa': 'O jovem aspirante a músico Miguel, enfrentando a proibição ancestral da música em sua família, entra na Terra dos Mortos para encontrar seu trisavô, um lendário cantor.',
    'wall-e': 'No futuro distante, um pequeno robô coletor de lixo embarca inadvertidamente em uma viagem espacial que ultimamente decidirá o destino da humanidade.',
    'alien': 'Após uma nave espacial comercial receber uma transmissão desconhecida como um sinal de socorro, sua busca por sobreviventes é interrompida por um organismo mortal.',
    'the shining': 'Uma família vai para um hotel isolado durante o inverno, onde uma presença sinistra influencia o pai à violência, enquanto seu filho vidente tem visões do passado e futuro.',
    'o iluminado': 'Uma família vai para um hotel isolado durante o inverno, onde uma presença sinistra influencia o pai à violência, enquanto seu filho vidente tem visões do passado e futuro.',
    'get out': 'Um jovem afro-americano visita a propriedade da família de sua namorada branca, onde descobre um segredo perturbador sobre os moradores.',
    'corra!': 'Um jovem afro-americano visita a propriedade da família de sua namorada branca, onde descobre um segredo perturbador sobre os moradores.',
    'hereditary': 'Uma família enlutada é assombrada por coisas trágicas e perturbadoras após a morte de sua avó reclusa.',
    'hereditário': 'Uma família enlutada é assombrada por coisas trágicas e perturbadoras após a morte de sua avó reclusa.',
    'breaking bad': 'Um professor de química do ensino médio diagnosticado com câncer de pulmão inoperável recorre à fabricação e venda de metanfetamina com um ex-aluno.',
    'game of thrones': 'Nove famílias nobres lutam pelo controle sobre as terras de Westeros, enquanto um antigo inimigo retorna após estar adormecido por milênios.',
    'stranger things': 'Quando um garoto desaparece, uma pequena cidade descobre um mistério envolvendo experimentos secretos, forças sobrenaturais aterrorizantes e uma garotinha estranha.',
    'the last of us': 'Após uma pandemia global destruir a civilização, um sobrevivente endurecido assume a responsabilidade por uma garota de 14 anos que pode ser a última esperança da humanidade.',
    'severance': 'Mark lidera uma equipe de funcionários de escritório cujas memórias foram divididas cirurgicamente entre suas vidas profissionais e pessoais.',
    'chernobyl': 'Em abril de 1986, uma explosão na usina nuclear de Chernobyl, na União Soviética, torna-se uma das piores catástrofes causadas pelo homem na história.',
    'everything everywhere all at once': 'Uma imigrante chinesa idosa é levada para uma aventura insana, onde só ela pode salvar o mundo explorando outros universos conectados com as vidas que ela poderia ter vivido.',
    'tudo em todo o lugar ao mesmo tempo': 'Uma imigrante chinesa idosa é levada para uma aventura insana, onde só ela pode salvar o mundo explorando outros universos conectados com as vidas que ela poderia ter vivido.',
    'la la land': 'Enquanto navegam por suas carreiras em Los Angeles, um pianista e uma aspirante a atriz se apaixonam enquanto tentam conciliar suas aspirações para o futuro.',
    "schindler's list": 'Na Polônia ocupada pelos alemães durante a Segunda Guerra Mundial, o industrial Oskar Schindler gradualmente se preocupa com sua força de trabalho judaica após testemunhar sua perseguição.',
    'a lista de schindler': 'Na Polônia ocupada pelos alemães durante a Segunda Guerra Mundial, o industrial Oskar Schindler gradualmente se preocupa com sua força de trabalho judaica após testemunhar sua perseguição.',
    'saving private ryan': 'Após o desembarque do Dia D, um grupo de soldados americanos vai atrás das linhas inimigas para resgatar um paraquedista cujos irmãos foram mortos em ação.',
    'o resgate do soldado ryan': 'Após o desembarque do Dia D, um grupo de soldados americanos vai atrás das linhas inimigas para resgatar um paraquedista cujos irmãos foram mortos em ação.',
    'the departed': 'Um policial disfarçado e um espião da máfia tentam se identificar enquanto se infiltram em uma gangue irlandesa no sul de Boston.',
    'os infiltrados': 'Um policial disfarçado e um espião da máfia tentam se identificar enquanto se infiltram em uma gangue irlandesa no sul de Boston.',
    'memento': 'Um homem com perda de memória de curto prazo tenta rastrear o assassino de sua esposa.',
    'amnesia': 'Um homem com perda de memória de curto prazo tenta rastrear o assassino de sua esposa.',
    'the truman show': 'Um vendedor de seguros descobre que toda a sua vida é na verdade um reality show de televisão.',
    'o show de truman': 'Um vendedor de seguros descobre que toda a sua vida é na verdade um reality show de televisão.',
    'mad max: fury road': 'Em uma terra pós-apocalíptica, uma mulher se rebela contra um governante tirânico em busca de sua terra natal com a ajuda de um grupo de prisioneiras e um drifter chamado Max.',
    'mad max: estrada da fúria': 'Em uma terra pós-apocalíptica, uma mulher se rebela contra um governante tirânico em busca de sua terra natal com a ajuda de um grupo de prisioneiras e um drifter chamado Max.',
    'the green mile': 'Um guarda de corredor da morte no sul dos Estados Unidos descobre que um dos seus prisioneiros possui um dom divino milagroso de cura.',
    'à espera de um milagre': 'Um guarda de corredor da morte no sul dos Estados Unidos descobre que um dos seus prisioneiros possui um dom divino milagroso de cura.',
    'city of god': 'Nas favelas do Rio de Janeiro, dois garotos seguem caminhos diferentes: um se torna fotógrafo e o outro um traficante perigoso.',
    'cidade de deus': 'Nas favelas do Rio de Janeiro, dois garotos seguem caminhos diferentes: um se torna fotógrafo e o outro um traficante perigoso.',
    'your name.': 'Dois estranhos descobrem que estão misteriosamente conectados. Quando um evento astronômico se aproxima, eles devem se encontrar para salvar um ao outro.',
    'princess mononoke': 'Em uma jornada para encontrar a cura para uma maldição de um demônio, um jovem príncipe se envolve em uma guerra entre os deuses da floresta e uma colônia de mineração.',
    'princesa mononoke': 'Em uma jornada para encontrar a cura para uma maldição de um demônio, um jovem príncipe se envolve em uma guerra entre os deuses da floresta e uma colônia de mineração.',
    'no country for old men': 'A violência e o caos se desencadeiam depois que um caçador se depara com um negócio de drogas que deu errado e mais de dois milhões de dólares perto do Rio Grande.',
    'onde os fracos não têm vez': 'A violência e o caos se desencadeiam depois que um caçador se depara com um negócio de drogas que deu errado e mais de dois milhões de dólares perto do Rio Grande.',
    'catch me if you can': 'Um agente do FBI assume como sua missão priorizada colocar o jovem vigarista Frank Abagnale Jr. atrás das grades.',
    'prenda-me se for capaz': 'Um agente do FBI assume como sua missão priorizada colocar o jovem vigarista Frank Abagnale Jr. atrás das grades.',
    'deadpool & wolverine': 'Deadpool é recrutado pela Autoridade de Variância Temporal para salvar seu universo e une forças com um Wolverine relutante.',
    'guardians of the galaxy': 'Um grupo de criminosos intergalácticos deve se unir para parar um guerreiro fanático que planeja purgar o universo.',
    'guardiões da galáxia': 'Um grupo de criminosos intergalácticos deve se unir para parar um guerreiro fanático que planeja purgar o universo.',
    'iron man': 'Depois de ser mantido em cativeiro em uma caverna afegã, o bilionário engenheiro Tony Stark cria uma armadura armada exclusiva para combater o crime.',
    'homem de ferro': 'Depois de ser mantido em cativeiro em uma caverna afegã, o bilionário engenheiro Tony Stark cria uma armadura armada exclusiva para combater o crime.',
    'the grand budapest hotel': 'Um escritor relata suas reuniões com o proprietário de um grande hotel europeu envelhecido.',
    'o grande hotel budapeste': 'Um escritor relata suas reuniões com o proprietário de um grande hotel europeu envelhecido.',
    'amélie': 'Amélie é uma garçonete inocente e ingênua em Paris com seu próprio senso de justiça. Ela decide ajudar aqueles ao seu redor e, ao longo do caminho, descobre o amor.',
    'o fabuloso destino de amélie poulain': 'Amélie é uma garçonete inocente e ingênua em Paris com seu próprio senso de justiça. Ela decide ajudar aqueles ao seu redor e, ao longo do caminho, descobre o amor.',
    'friday the 13th': 'Um grupo de monitores de acampamento no acampamento Crystal Lake é perseguido e assassinado um a um por um assassino desconhecido.',
    'sexta-feira 13': 'Um grupo de monitores de acampamento no acampamento Crystal Lake é perseguido e assassinado um a um por um assassino desconhecido.',
    'sexta feira 13': 'Um grupo de monitores de acampamento no acampamento Crystal Lake é perseguido e assassinado um a um por um assassino desconhecido.',
    'terminator 2: judgment day': 'Um ciborgue idêntico ao que tentou matar Sarah Connor deve agora proteger seu filho adolescente John Connor de um ciborgue mais avançado.',
    'exterminador do futuro 2': 'Um ciborgue idêntico ao que tentou matar Sarah Connor deve agora proteger seu filho adolescente John Connor de um ciborgue mais avançado.',
    'dune': 'Paul Atreides lidera os guerreiros nômades em uma batalha contra o imperador galáctico para vingar a morte de seu pai e salvar o planeta desértico Arrakis.',
    'duna': 'Paul Atreides lidera os guerreiros nômades em uma batalha contra o imperador galáctico para vingar a morte de seu pai e salvar o planeta desértico Arrakis.',
    'barbie': 'Barbie e Ken estão se divertindo no colorido e aparentemente perfeito mundo da Barbieland. No entanto, quando têm a chance de ir para o mundo real, descobrem as alegrias e os perigos de viver entre humanos.',
    'spider-man: across the spider-verse': 'Miles Morales é catapultado através do Multiverso, onde encontra uma equipe de Pessoas-Aranha encarregadas de proteger sua própria existência.',
    'homem-aranha: através do aranhaverso': 'Miles Morales é catapultado através do Multiverso, onde encontra uma equipe de Pessoas-Aranha encarregadas de proteger sua própria existência.',
    'inside out 2': 'Riley entra na adolescência e a sede das emoções passa por uma demolição repentina para dar lugar a sentimentos totalmente inesperados: Ansiedade, Vergonha, Inveja e Tédio.',
    'divertida mente 2': 'Riley entra na adolescência e a sede das emoções passa por uma demolição repentina para dar lugar a sentimentos totalmente inesperados: Ansiedade, Vergonha, Inveja e Tédio.',
    'poor things': 'A incrível história da evolução fantástica de Bella Baxter, uma jovem mulher trazida de volta à vida pelo brilhante e pouco ortodoxo cientista Dr. Godwin Baxter.',
    'pobres criaturas': 'A incrível história da evolução fantástica de Bella Baxter, uma jovem mulher trazida de volta à vida pelo brilhante e pouco ortodoxo cientista Dr. Godwin Baxter.',
    'the substance': 'Uma celebridade em decadência usa uma droga do mercado negro que replica células para criar temporariamente uma versão mais jovem e perfeita de si mesma.',
    'a substância': 'Uma celebridade em decadência usa uma droga do mercado negro que replica células para criar temporariamente uma versão mais jovem e perfeita de si mesma.',
    'alien: romulus': 'Enquanto vasculham as profundezas de uma estação espacial abandonada, um grupo de jovens colonizadores espaciais fica cara a cara com a forma de vida mais aterrorizante do universo.',
    'the godfather part ii': 'Os primeiros anos de vida e carreira de Vito Corleone na cidade de Nova York na década de 1920 são retratados, enquanto seu filho Michael expande o sindicato da família para Nevada e Cuba.',
    'o poderoso chefão parte ii': 'Os primeiros anos de vida e carreira de Vito Corleone na cidade de Nova York na década de 1920 são retratados, enquanto seu filho Michael expande o sindicato da família para Nevada e Cuba.',
    'the lord of the rings: the return of the king': 'Gandalf e Aragorn lideram o Mundo dos Homens contra o exército de Sauron para desviar o olhar dele de Frodo e Sam enquanto eles se aproximam da Montanha da Perdição com o Um Anel.',
    'o senhor dos anéis: o retorno do rei': 'Gandalf e Aragorn lideram o Mundo dos Homens contra o exército de Sauron para desviar o olhar dele de Frodo e Sam enquanto eles se aproximam da Montanha da Perdição com o Um Anel.',
    '12 angry men': 'O líder do júri tenta persuadir os outros 11 membros de que o caso não é tão claro quanto parece durante o julgamento por assassinato de um jovem de 18 anos.',
    '12 homens e uma sentença': 'O líder do júri tenta persuadir os outros 11 membros de que o caso não é tão claro quanto parece durante o julgamento por assassinato de um jovem de 18 anos.',
    'good will hunting': 'Will Hunting, um jovem gênio com problemas com a lei, trabalha como faxineiro no MIT. Ele recebe ajuda de um psicólogo compassivo para encontrar direção em sua vida.',
    'gênio indomável': 'Will Hunting, um jovem gênio com problemas com a lei, trabalha como faxineiro no MIT. Ele recebe ajuda de um psicólogo compassivo para encontrar direção em sua vida.',
    'taxi driver': 'Um veterano da Guerra do Vietnã mentalmente instável trabalha como motorista de táxi no turno da noite em Nova York, onde a decadência percebida alimenta seu impulso de ação violenta.',
    'the social network': 'Enquanto criava o revolucionário site de rede social que viria a ser o Facebook, o estudante de Harvard Mark Zuckerberg é processado por dois irmãos que alegavam que ele roubou sua ideia.',
    'a rede social': 'Enquanto criava o revolucionário site de rede social que viria a ser o Facebook, o estudante de Harvard Mark Zuckerberg é processado por dois irmãos que alegavam que ele roubou sua ideia.',
    'arrival': 'Uma linguista trabalha com o exército para se comunicar com formas de vida alienígenas após doze espaçonaves misteriosas pousarem ao redor da Terra.',
    'a chegada': 'Uma linguista trabalha com o exército para se comunicar com formas de vida alienígenas após doze espaçonaves misteriosas pousarem ao redor da Terra.',
    'her': 'Em um futuro próximo, um escritor solitário desenvolve um relacionamento improvável com um sistema operacional projetado para atender a todas as suas necessidades.',
    'ela': 'Em um futuro próximo, um escritor solitário desenvolve um relacionamento improvável com um sistema operacional projetado para atender a todas as suas necessidades.',
    'blade runner': 'Um caçador de andróides no século XXI futurista é designado para rastrear e eliminar quatro replicantes fugitivos que voltaram à Terra para prolongar suas vidas.',
    'zodiac': 'Entre 1968 e 1983, um cartunista de São Francisco fica obcecado em rastrear o Assassino do Zodíaco, um serial killer que aterroriza a região.',
    'zodíaco': 'Entre 1968 e 1983, um cartunista de São Francisco fica obcecado em rastrear o Assassino do Zodíaco, um serial killer que aterroriza a região.',
    'drive': 'Um piloto de dublês misterioso de Hollywood que trabalha como motorista de fuga à noite se envolve com criminosos perigosos após ajudar sua vizinha.',
    'nightcrawler': 'Quando Louis Bloom, um vigarista em busca de trabalho, entra no mundo do jornalismo criminal em Los Angeles, ele descobre uma linha tênue entre observar e participar.',
    'o abutre': 'Quando Louis Bloom, um vigarista em busca de trabalho, entra no mundo do jornalismo criminal em Los Angeles, ele descobre uma linha tênue entre observar e participar.',
    'american psycho': 'Um rico executivo bancário de investimentos de Nova York esconde seu alter ego psicopata de seus colegas de trabalho e amigos.',
    'psicopata americano': 'Um rico executivo bancário de investimentos de Nova York esconde seu alter ego psicopata de seus colegas de trabalho e amigos.',
    'oldboy': 'Depois de ser sequestrado e mantido preso por quinze anos sem explicação, Oh Dae-Su é libertado e tem apenas cinco dias para encontrar seu captor.',
    'cinema paradiso': 'Um cineasta recorda sua infância se apaixonando pelo cinema na vila de sua infância na Sicília e sua profunda amizade com o projecionista do cinema local.',
    'central station': 'Uma ex-professora escreve cartas para pessoas analfabetas na estação central do Rio de Janeiro e decide ajudar um menino cuja mãe morreu a encontrar seu pai no Nordeste.',
    'central do brasil': 'Uma ex-professora escreve cartas para pessoas analfabetas na estação central do Rio de Janeiro e decide ajudar um menino cuja mãe morreu a encontrar seu pai no Nordeste.',
    'elite squad': 'Em 1997, o Capitão Nascimento do BOPE procura um sucessor substituto enquanto combate o crime nas favelas do Rio de Janeiro antes da visita do Papa.',
    'tropa de elite': 'Em 1997, o Capitão Nascimento do BOPE procura um sucessor substituto enquanto combate o crime nas favelas do Rio de Janeiro antes da visita do Papa.',
    'the dark knight rises': 'Oito anos após o reinado de caos do Coringa, Batman é forçado a sair do exílio com a ajuda da ladra Selina Kyle para salvar Gotham do terrorista mascarado Bane.',
    'batman: o cavaleiro das trevas ressurge': 'Oito anos após o reinado de caos do Coringa, Batman é forçado a sair do exílio com a ajuda da ladra Selina Kyle para salvar Gotham do terrorista mascarado Bane.',
    'the matrix reloaded': 'Neo, Morpheus e Trinity lutam contra o exército de máquinas que ataca Zion, enquanto Neo aprende mais sobre a profecia do Escolhido.',
    'a quiet place': 'Em um mundo pós-apocalíptico, uma família é forçada a viver em silêncio absoluto para evitar monstros cegos com audição ultrassensível.',
    'um lugar silencioso': 'Em um mundo pós-apocalíptico, uma família é forçada a viver em silêncio absoluto para evitar monstros cegos com audição ultrassensível.',
    'midsommar': 'Um casal viaja para a Suécia rural para visitar o festival de verão de seus amigos, mas a celebração rapidamente se torna um pesadelo violento e bizarro.',
    'midsommar - o mal não espera a noite': 'Um casal viaja para a Suécia rural para visitar o festival de verão de seus amigos, mas a celebração rapidamente se torna um pesadelo violento e bizarro.',
    'transformers': 'Duas raças de alienígenas robóticos, os pacíficos Autobots e os destrutivos Decepticons, trazem sua guerra antiga para a Terra, e a chave para o destino da humanidade fica nas mãos do jovem Sam Witwicky.',
    'transformers: revenge of the fallen': 'Sam Witwicky tenta ter uma vida universitária normal, mas é puxado de volta para a guerra dos Autobots contra os Decepticons quando o ancestral Fallen retorna buscando vingança.',
    'transformers: a vingança dos derrotados': 'Sam Witwicky tenta ter uma vida universitária normal, mas é puxado de volta para a guerra dos Autobots contra os Decepticons quando o ancestral Fallen retorna buscando vingança.',
    'transformers: dark of the moon': 'Os Autobots descobrem que uma espaçonave de Cybertron caiu no lado oculto da Lua durante a Guerra Fria, iniciando uma corrida frenética contra os Decepticons.',
    'transformers: o lado oculto da lua': 'Os Autobots descobrem que uma espaçonave de Cybertron caiu no lado oculto da Lua durante a Guerra Fria, iniciando uma corrida frenética contra os Decepticons.',
    'transformers: age of extinction': 'Após a destruição de Chicago, os Transformers são caçados pelos humanos. Um mecânico do Texas e sua filha descobrem Optimus Prime e entram na mira de caçadores espaciais.',
    'transformers: a era da extinção': 'Após a destruição de Chicago, os Transformers são caçados pelos humanos. Um mecânico do Texas e sua filha descobrem Optimus Prime e entram na mira de caçadores espaciais.',
    'transformers: the last knight': 'Com Optimus Prime longe no cosmos, uma guerra entre humanos e robôs se intensifica. Apenas uma aliança improvável pode desvendar os segredos milenares dos Transformers na Terra.',
    'transformers: o último cavaleiro': 'Com Optimus Prime longe no cosmos, uma guerra entre humanos e robôs se intensifica. Apenas uma aliança improvável pode desvendar os segredos milenares dos Transformers na Terra.',
    'bumblebee': 'Em 1987, refugiado em um ferro-velho na Califórnia, o Autobot Bumblebee é acolhido pela jovem Charlie, descobrindo uma conexão transformadora antes de defender o planeta.',
    'transformers: rise of the beasts': 'Nos anos 1990, os Autobots se unem aos Maximals em uma jornada global pelo Peru e Nova York para impedir que a colossal entidade cósmica Unicron devore a Terra.',
    'transformers: o despertar das feras': 'Nos anos 1990, os Autobots se unem aos Maximals em uma jornada global pelo Peru e Nova York para impedir que a colossal entidade cósmica Unicron devore a Terra.',
    'transformers one': 'A espetacular história de origem jamais contada de Orion Pax e D-16 em Cybertron, revelando como grandes amigos e irmãos de armas se tornaram os lendários Optimus Prime e Megatron.',
    'transformers: o início': 'A espetacular história de origem jamais contada de Orion Pax e D-16 em Cybertron, revelando como grandes amigos e irmãos de armas se tornaram os lendários Optimus Prime e Megatron.',
    'the transformers: the movie': 'No ano de 2005, Autobots e Decepticons se enfrentam em sua batalha mais decisiva enquanto a monstruosa entidade planetária Unicron ameaça destruir Cybertron.',
    'the lord of the rings: the two towers': 'Enquanto Frodo e Sam se aproximam de Mordor com a ajuda do astuto Gollum, a comunidade dividida enfrenta novos aliados e se prepara para o ataque ao forte de Saruman.',
    'avengers: infinity war': 'Os Vingadores e seus aliados devem estar dispostos a sacrificar tudo em uma tentativa de derrotar o poderoso Thanos antes que sua explosão de devastação acabe com metade do universo.',
    'logan': 'Em um futuro próximo, um Logan cansado cuida de um Professor X doente em um esconderijo na fronteira mexicana. Mas suas tentativas de se esconder do mundo são viradas do avesso quando uma jovem mutante perseguida chega.',
    'batman begins': 'Depois de treinar com seu mentor, Bruce Wayne retorna para Gotham City e adota o manto do Batman para libertá-la do crime organizado e de uma conspiração criminosa terrível.',
    'spider-man 2': 'Peter Parker é atormentado por problemas em sua vida pessoal enquanto luta contra um cientista brilhante chamado Doutor Octopus, que se torna obcecado por vingança.',
    'pirates of the caribbean: the curse of the black pearl': 'O ferreiro Will Turner une forças com o pirata excêntrico Jack Sparrow para salvar seu amor dos antigos aliados piratas de Jack, que agora são amaldiçoados e mortos-vivos.',
    'raiders of the lost ark': 'Em 1936, o arqueólogo e aventureiro Indiana Jones é contratado pelo governo dos Estados Unidos para encontrar a Arca da Aliança antes que os nazistas possam obter seus poderes sobrenaturais.',
    'mission: impossible - fallout': 'Ethan Hunt e sua equipe do FMI unem forças com o assassino da CIA August Walker para evitar um desastre nuclear global após uma missão em Berlim dar errado.',
    'die hard': 'Um policial de Nova York tenta salvar sua esposa e vários outros que foram feitos reféns por terroristas alemães durante uma festa de Natal no Nakatomi Plaza em Los Angeles.',
    'john wick': 'Um ex-assassino profissional sai da aposentadoria para rastrear os gângsteres que mataram seu cachorro e tiraram tudo dele, desencadeando um rastro implacável de vingança em Nova York.',
    'kill bill: vol. 2': 'A Noiva continua sua busca por vingança contra seu ex-amante e mentor Bill, bem como os membros restantes de seu Esquadrão Assassino de Víboras Mortais.',
    'the terminator': 'Um assassino cibernético é enviado do futuro de 2029 para 1984 para matar Sarah Connor, cujo filho ainda não nascido liderará a humanidade em uma guerra contra máquinas inteligentes.',
    'fast five': 'Dominic Toretto e sua equipe de corredores de rua planejam um assalto massivo de cem milhões de dólares para comprar sua liberdade no Rio de Janeiro enquanto são caçados por um agente federal.',
    '2001: a space odyssey': 'Após descobrirem um misterioso monólito na Lua, astronautas são enviados em uma expedição para Júpiter acompanhados pelo supercomputador consciente HAL 9000.',
    'ex machina': 'Um jovem programador é selecionado para participar de um experimento inovador em inteligência sintética avaliando os traços humanos de uma inteligência artificial feminina deslumbrante.',
    'the fifth element': 'Em um futuro colorido e caótico do século XXIII, um motorista de táxi inadvertidamente se torna a figura central na busca por uma arma cósmica lendária para manter o Mal Supremo afastado.',
    'district 9': 'Em Joanesburgo, alienígenas refugiados são forçados a viver em condições miseráveis na Terra em um gueto segregado, até que um burocrata do governo é exposto à sua biotecnologia.',
    'children of men': 'Em 2027, em um mundo caótico onde as mulheres se tornaram inférteis por razões desconhecidas, um ex-ativista concorda em ajudar a transportar uma mulher milagrosamente grávida para um santuário no mar.',
    'the martian': 'Um astronauta fica preso em Marte depois que sua tripulação o presume morto e deve confiar em sua ingenuidade e conhecimento botânico para encontrar uma maneira de sinalizar para a Terra que está vivo.',
    'eternal sunshine of the spotless mind': 'Quando seu relacionamento azeda, um casal passa por um procedimento médico para apagar um ao outro de suas memórias, apenas para redescobrirem seu amor através dos fragmentos restantes.',
    'donnie darko': 'Após escapar por pouco de um bizarro acidente, um adolescente problemático é atormentado por visões de um homem em um terno de coelho grande que o manipula para cometer uma série de crimes.',
    'psycho': 'Uma secretária de Phoenix foge com o dinheiro de seu empregador e se hospeda em um motel remoto administrado por um jovem tímido dominado por sua mãe sinistra.',
    'the thing': 'Uma equipe de pesquisa na Antártica é caçada por um alienígena metamorfo que assume a aparência e os trejeitos de suas vítimas, espalhando uma paranoia incontrolável entre os cientistas.',
    'the exorcist': 'Quando uma garota de doze anos é possuída por uma entidade demoníaca misteriosa, sua mãe busca a ajuda de dois padres para salvar sua filha através de um exorcismo ritual.',
    'prisoners': 'Quando sua filha de seis anos e a amiga desaparecem e a polícia não tem pistas concretas, um pai desesperado decide fazer justiça com as próprias mãos para encontrar o culpado.',
    'gone girl': 'Com o desaparecimento de sua esposa se tornando o foco de um circo midiático intenso, um homem descobre que as suspeitas recaem sobre ele enquanto segredos sombrios de seu casamento vêm à tona.',
    'the usual suspects': 'Um único sobrevivente conta os eventos distorcidos que levaram a um tiroteio horrível em um barco, começando quando cinco criminosos se encontraram em uma fila de suspeitos aparentemente aleatória.',
    'fargo': 'Um vendedor de carros desesperado por dinheiro contrata dois criminosos ineptos para sequestrar sua própria esposa e extorquir um resgate de seu sogro rico em Minnesota.',
    'heat': 'Um grupo de ladrões de banco profissionais de alto escalão começa a sentir o peso da polícia de Los Angeles quando um detetive obsessivo assume sua trilha.',
    'the conjuring': 'Os investigadores paranormais Ed e Lorraine Warren trabalham para ajudar uma família aterrorizada por uma presença sombria e perigosa em sua fazenda isolada.',
    'black swan': 'Uma bailarina dedicada ganha o papel principal em uma produção de O Lago dos Cisnes, mas sua sanidade começa a se desgastar sob a imensa pressão psicológica da perfeição artística.',
    'casablanca': 'Durante a Segunda Guerra Mundial, um expatriado americano cínico que administra uma casa noturna em Casablanca é forçado a escolher entre o amor de sua vida e ajudar seu marido rebelde a escapar dos nazistas.',
    'apocalypse now': 'Durante a Guerra do Vietnã, um capitão do exército americano é enviado em uma missão secreta e perigosa rio acima para assassinar um coronel renegado que enlouqueceu no Camboja.',
    'there will be blood': 'Uma história impiedosa sobre família, religião, ódio e ganância centrada em um prospector do início do século XX durante o boom do petróleo na Califórnia.',
    'american beauty': 'Um executivo de publicidade com crise de meia-idade se apaixona pela melhor amiga atraente de sua filha adolescente enquanto sua vida nos subúrbios desmorona.',
    'requiem for a dream': 'As esperanças e ambições de quatro pessoas de Coney Island são devastadas quando suas respectivas dependências e vícios se aprofundam em um pesadelo de alucinações e perda.',
    'a clockwork orange': 'No futuro distópico da Grã-Bretanha, o jovem delinquente Alex DeLarge lidera uma gangue ultraviolenta antes de ser submetido a uma controversa terapia experimental de aversão à violência.',
    'the pianist': 'Um músico judeu-polonês luta para sobreviver à destruição sistemática do Gueto de Varsóvia durante a Segunda Guerra Mundial através da música e da resiliência humana.',
    'full metal jacket': 'Um fuzileiro naval americano pragmático observa os efeitos desumanizadores do brutal treinamento militar e os horrores sangrentos dos combates urbanos na Guerra do Vietnã.',
    'the revenant': 'Um explorador de fronteira nos anos 1820 sobrevive milagrosamente ao ataque selvagem de um urso pardo e embarca em uma odisseia de sobrevivência e vingança contra os homens que o abandonaram.',
    'braveheart': 'O guerreiro escocês William Wallace lidera seus compatriotas em uma rebelião épica para libertar a Escócia da tirania do cruel rei Eduardo I da Inglaterra.',
    'scarface': 'Em 1980 em Miami, um refugiado cubano determinado assume um poderoso cartel de drogas e sucumbe à sua própria paranoia, ganância e excessos.',
    'toy story': 'Um boneco caubói tradicional chamado Woody fica profundamente ameaçado e ciumento quando uma nova figura de ação espacial moderna, Buzz Lightyear, se torna o brinquedo favorito de seu dono.',
    'the lion king': 'O jovem leão Simba foge de seu reino após o assassinato trágico de seu pai pelo tio Scar, aprendendo o verdadeiro significado de responsabilidade e bravura para reivindicar seu trono.',
    'up': 'Um vendedor de balões viúvo de 78 anos amarra milhares de balões em sua casa para voar até a América do Sul, levando acidentalmente um jovem escoteiro animado em sua jornada mágica.',
    'ratatouille': 'Um rato gourmet com olfato e paladar refinados faz uma aliança incomum com um jovem ajudante de cozinha desajeitado em um prestigiado restaurante parisiense.',
    'shrek': 'Um ogro antissocial que preza sua solidão em um pântano é forçado a resgatar uma princesa destemida para um lorde pretensioso em troca de suas terras.',
    'how to train your dragon': 'Um jovem viking desajeitado que aspira caçar dragões se torna amigo improvável de um dos mais raros e temidos dragões, mudando a visão de toda a sua aldeia.',
    'o auto da compadecida': 'As aventuras cômicas e peripécias dos sertanejos João Grilo e Chicó no sertão da Paraíba, que enfrentam cangaceiros, coronéis e o próprio julgamento celestial com a intercessão da Virgem Maria.',
    'bacurau': 'Logo após a morte de sua matriarca centenária, os moradores de um pequeno povoado no sertão brasileiro descobrem que sua comunidade foi misteriosamente apagada dos mapas e atacada por mercenários.'
  };

  function translateGenre(genreStr) {
    if (!genreStr || genreStr === 'N/A') return 'Gênero não informado';
    const dict = {
      'action': 'Ação',
      'adventure': 'Aventura',
      'animation': 'Animação',
      'biography': 'Biografia',
      'comedy': 'Comédia',
      'crime': 'Policial',
      'documentary': 'Documentário',
      'drama': 'Drama',
      'family': 'Família',
      'fantasy': 'Fantasia',
      'film-noir': 'Noir',
      'history': 'História',
      'horror': 'Terror',
      'music': 'Música',
      'musical': 'Musical',
      'mystery': 'Mistério',
      'romance': 'Romance',
      'sci-fi': 'Ficção Científica',
      'sport': 'Esporte',
      'thriller': 'Suspense',
      'war': 'Guerra',
      'western': 'Faroeste'
    };
    return genreStr
      .split(/[,•]/)
      .map(g => {
        const clean = g.trim().toLowerCase();
        return dict[clean] || g.trim();
      })
      .join(' • ');
  }

  async function translatePlotToPortuguese(text, title = '') {
    if (!text || text === 'N/A') return 'Sinopse não disponível em português.';

    // 1. Dicionário Offline Nativo (sempre limpo, rápido e em português perfeito)
    if (title) {
      const normTitle = title.toLowerCase().trim();
      if (OFFLINE_PORTUGUESE_PLOTS[normTitle]) {
        return OFFLINE_PORTUGUESE_PLOTS[normTitle];
      }
      for (const [key, val] of Object.entries(OFFLINE_PORTUGUESE_PLOTS)) {
        if (normTitle.length >= 4 && (normTitle.includes(key) || key.includes(normTitle))) {
          return val;
        }
      }
    }

    if (TRANSLATED_PLOTS_CACHE[text]) {
      return TRANSLATED_PLOTS_CACHE[text];
    }

    // 2. Google Translate GTX API (Gratuita, rápida, sem avisos de cota)
    try {
      const gRes = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=pt&dt=t&q=${encodeURIComponent(text)}`);
      if (gRes.ok) {
        const gData = await gRes.json();
        if (gData && gData[0] && Array.isArray(gData[0])) {
          const translated = gData[0].map(item => item[0]).join(' ').trim();
          if (translated && !translated.toUpperCase().includes('WARNING') && !translated.toUpperCase().includes('TRANSLATED.NET')) {
            TRANSLATED_PLOTS_CACHE[text] = translated;
            return translated;
          }
        }
      }
    } catch (err) {}

    // 3. MyMemory API com filtro estrito de rejeição a avisos de limite/cota
    try {
      const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|pt-BR`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.responseData && data.responseData.translatedText) {
          const translated = data.responseData.translatedText;
          const isWarning = translated.toUpperCase().includes('MYMEMORY') || 
                            translated.toUpperCase().includes('WARNING') || 
                            translated.toUpperCase().includes('QUOTA') || 
                            translated.toUpperCase().includes('LIMIT') || 
                            translated.toUpperCase().includes('TRANSLATED.NET') ||
                            translated.toUpperCase().includes('VISIT HTTPS');
          if (!isWarning) {
            TRANSLATED_PLOTS_CACHE[text] = translated;
            return translated;
          }
        }
      }
    } catch (err) {}

    // 4. Se houver limite nas APIs, retorna o texto original limpo (sem mensagens de erro do tradutor)
    return text;
  }

  // --------------------------------------------------------------------------
  // Dicionário de Títulos em Português do Brasil (pt-BR)
  // --------------------------------------------------------------------------
  const PORTUGUESE_TITLES = {
    // Saga Transformers
    'transformers': 'Transformers',
    'transformers: dark of the moon': 'Transformers: O Lado Oculto da Lua',
    'transformers: revenge of the fallen': 'Transformers: A Vingança dos Derrotados',
    'transformers: age of extinction': 'Transformers: A Era da Extinção',
    'transformers: the last knight': 'Transformers: O Último Cavaleiro',
    'bumblebee': 'Bumblebee',
    'transformers: rise of the beasts': 'Transformers: O Despertar das Feras',
    'transformers one': 'Transformers: O Início',
    'the transformers: the movie': 'Transformers: O Filme',
    'transformers prime': 'Transformers Prime',
    'transformers: cyberverse': 'Transformers: Cyberverse',
    'transformers: robots in disguise': 'Transformers: Robôs Disfarçados',
    'transformers: war for cybertron': 'Transformers: Guerra por Cybertron',

    // Clássicos e Filmes Populares
    'interstellar': 'Interestelar',
    'inception': 'A Origem',
    'the dark knight': 'Batman: O Cavaleiro das Trevas',
    'the dark knight rises': 'Batman: O Cavaleiro das Trevas Ressurge',
    'batman begins': 'Batman Begins',
    'oppenheimer': 'Oppenheimer',
    'dune: part two': 'Duna: Parte 2',
    'dune': 'Duna',
    'gladiator': 'Gladiador',
    'fight club': 'Clube da Luta',
    'se7en': 'Se7en: Os Sete Crimes Capitais',
    'seven': 'Se7en: Os Sete Crimes Capitais',
    "harry potter and the sorcerer's stone": 'Harry Potter e a Pedra Filosofal',
    "harry potter and the philosopher's stone": 'Harry Potter e a Pedra Filosofal',
    'harry potter and the chamber of secrets': 'Harry Potter e a Câmara Secreta',
    'harry potter and the prisoner of azkaban': 'Harry Potter e o Prisioneiro de Azkaban',
    'harry potter and the goblet of fire': 'Harry Potter e o Cálice de Fogo',
    'harry potter and the order of the phoenix': 'Harry Potter e a Ordem da Fênix',
    'harry potter and the half-blood prince': 'Harry Potter e o Enigma do Príncipe',
    'harry potter and the deathly hallows: part 1': 'Harry Potter e as Relíquias da Morte: Parte 1',
    'harry potter and the deathly hallows: part 2': 'Harry Potter e as Relíquias da Morte: Parte 2',
    'star wars: episode iv - a new hope': 'Star Wars: Uma Nova Esperança',
    'star wars: episode v - the empire strikes back': 'Star Wars: O Império Contra-Ataca',
    'star wars: episode vi - return of the jedi': 'Star Wars: O Retorno de Jedi',
    'pulp fiction': 'Pulp Fiction: Tempo de Violência',
    'the matrix': 'Matrix',
    'the matrix reloaded': 'Matrix Reloaded',
    'the matrix revolutions': 'Matrix Revolutions',
    'avatar: the way of water': 'Avatar: O Caminho da Água',
    'avatar': 'Avatar',
    'spider-man: no way home': 'Homem-Aranha: Sem Volta para Casa',
    'spider-man: into the spider-verse': 'Homem-Aranha: No Aranhaverso',
    'spider-man: across the spider-verse': 'Homem-Aranha: Através do Aranhaverso',
    'spider-man': 'Homem-Aranha',
    'spider-man 2': 'Homem-Aranha 2',
    'spider-man 3': 'Homem-Aranha 3',
    'avengers: endgame': 'Vingadores: Ultimato',
    'avengers: infinity war': 'Vingadores: Guerra Infinita',
    'the avengers': 'Os Vingadores',
    'the godfather': 'O Poderoso Chefão',
    'the godfather part ii': 'O Poderoso Chefão Parte II',
    'the shawshank redemption': 'Um Sonho de Liberdade',
    'forrest gump': 'Forrest Gump: O Contador de Histórias',
    'titanic': 'Titanic',
    'the lord of the rings: the fellowship of the ring': 'O Senhor dos Anéis: A Sociedade do Anel',
    'the lord of the rings: the two towers': 'O Senhor dos Anéis: As Duas Torres',
    'the lord of the rings: the return of the king': 'O Senhor dos Anéis: O Retorno do Rei',
    'parasite': 'Parasita',
    'whiplash': 'Whiplash: Em Busca da Perfeição',
    'joker': 'Coringa',
    'blade runner 2049': 'Blade Runner 2049',
    'blade runner': 'Blade Runner: O Caçador de Andróides',
    'spirited away': 'A Viagem de Chihiro',
    'django unchained': 'Django Livre',
    'the batman': 'Batman',
    'inglourious basterds': 'Bastardos Inglórios',
    'the prestige': 'O Grande Truque',
    'shutter island': 'Ilha do Medo',
    'goodfellas': 'Os Bons Companheiros',
    'back to the future': 'De Volta para o Futuro',
    'jurassic park': 'Jurassic Park: O Parque dos Dinossauros',
    'the wolf of wall street': 'O Lobo de Wall Street',
    'the silence of the lambs': 'O Silêncio dos Inocentes',
    'leon: the professional': 'O Profissional',
    'top gun: maverick': 'Top Gun: Maverick',
    'john wick: chapter 4': 'John Wick 4: Baba Yaga',
    'coco': 'Viva: A Vida é uma Festa',
    'wall-e': 'WALL-E',
    'alien': 'Alien: O Oitavo Passageiro',
    'alien: romulus': 'Alien: Romulus',
    'the shining': 'O Iluminado',
    'get out': 'Corra!',
    'hereditary': 'Hereditário',
    'breaking bad': 'Breaking Bad: A Química do Mal',
    'game of thrones': 'Game of Thrones',
    'stranger things': 'Stranger Things',
    'the last of us': 'The Last of Us',
    'severance': 'Ruptura (Severance)',
    'chernobyl': 'Chernobyl',
    'everything everywhere all at once': 'Tudo em Todo o Lugar ao Mesmo Tempo',
    'la la land': 'La La Land: Cantando Estações',
    "schindler's list": 'A Lista de Schindler',
    'saving private ryan': 'O Resgate do Soldado Ryan',
    'the departed': 'Os Infiltrados',
    'memento': 'Amnésia',
    'the truman show': 'O Show de Truman',
    'mad max: fury road': 'Mad Max: Estrada da Fúria',
    'the green mile': 'À Espera de um Milagre',
    'city of god': 'Cidade de Deus',
    'your name.': 'Your Name',
    'princess mononoke': 'Princesa Mononoke',
    'no country for old men': 'Onde os Fracos Não Têm Vez',
    'catch me if you can': 'Prenda-me se For Capaz',
    'deadpool & wolverine': 'Deadpool & Wolverine',
    'guardians of the galaxy': 'Guardiões da Galáxia',
    'iron man': 'Homem de Ferro',
    'the grand budapest hotel': 'O Grande Hotel Budapeste',
    'amélie': 'O Fabuloso Destino de Amélie Poulain',
    'kill bill: vol. 1': 'Kill Bill: Volume 1',
    'terminator 2: judgment day': 'O Exterminador do Futuro 2',
    'barbie': 'Barbie',
    'inside out 2': 'Divertida Mente 2',
    'poor things': 'Pobres Criaturas',
    'the substance': 'A Substância',
    '12 angry men': '12 Homens e uma Sentença',
    'good will hunting': 'Gênio Indomável',
    'taxi driver': 'Taxi Driver: Motorista de Táxi',
    'the social network': 'A Rede Social',
    'arrival': 'A Chegada',
    'her': 'Ela',
    'zodiac': 'Zodíaco',
    'drive': 'Drive',
    'nightcrawler': 'O Abutre',
    'american psycho': 'Psicopata Americano',
    'oldboy': 'Oldboy',
    'cinema paradiso': 'Cinema Paradiso',
    'central station': 'Central do Brasil',
    'elite squad': 'Tropa de Elite',
    'a quiet place': 'Um Lugar Silencioso',
    'midsommar': 'Midsommar: O Mal Não Espera a Noite',
    'the lord of the rings: the two towers': 'O Senhor dos Anéis: As Duas Torres',
    'avengers: infinity war': 'Vingadores: Guerra Infinita',
    'logan': 'Logan',
    'batman begins': 'Batman Begins',
    'spider-man 2': 'Homem-Aranha 2',
    'pirates of the caribbean: the curse of the black pearl': 'Piratas do Caribe: A Maldição do Pérola Negra',
    'raiders of the lost ark': 'Os Caçadores da Arca Perdida',
    'mission: impossible - fallout': 'Missão: Impossível - Efeito Fallout',
    'die hard': 'Duro de Matar',
    'john wick': 'John Wick: De Volta ao Jogo',
    'kill bill: vol. 2': 'Kill Bill: Volume 2',
    'the terminator': 'O Exterminador do Futuro',
    'fast five': 'Velozes & Furiosos 5: Operação Rio',
    '2001: a space odyssey': '2001: Uma Odisseia no Espaço',
    'ex machina': 'Ex Machina: Instinto Artificial',
    'the fifth element': 'O Quinto Elemento',
    'district 9': 'Distrito 9',
    'children of men': 'Filhos da Esperança',
    'the martian': 'Perdido em Marte',
    'eternal sunshine of the spotless mind': 'Brilho Eterno de uma Mente sem Lembranças',
    'donnie darko': 'Donnie Darko',
    'psycho': 'Psicose',
    'the thing': 'O Enigma de Outro Mundo',
    'the exorcist': 'O Exorcista',
    'prisoners': 'Os Suspeitos',
    'gone girl': 'Garota Exemplar',
    'the usual suspects': 'Os Suspeitos',
    'fargo': 'Fargo',
    'heat': 'Fogo Contra Fogo',
    'the conjuring': 'Invocação do Mal',
    'black swan': 'Cisne Negro',
    'casablanca': 'Casablanca',
    'apocalypse now': 'Apocalypse Now',
    'there will be blood': 'Sangue Negro',
    'american beauty': 'Beleza Americana',
    'requiem for a dream': 'Réquiem para um Sonho',
    'a clockwork orange': 'Laranja Mecânica',
    'the pianist': 'O Pianista',
    'full metal jacket': 'Nascido para Matar',
    'the revenant': 'O Regresso',
    'braveheart': 'Coração Valente',
    'scarface': 'Scarface',
    'toy story': 'Toy Story: Um Mundo de Aventuras',
    'the lion king': 'O Rei Leão',
    'up': 'Up: Altas Aventuras',
    'ratatouille': 'Ratatouille',
    'shrek': 'Shrek',
    'how to train your dragon': 'Como Treinar o Seu Dragão',
    'o auto da compadecida': 'O Auto da Compadecida',
    'bacurau': 'Bacurau',
    'severance': 'Ruptura',
    'house of the dragon': 'A Casa do Dragão',
    'the bear': 'O Urso',
    'squid game': 'Round 6',
    'money heist': 'La Casa de Papel',
    'la casa de papel': 'La Casa de Papel',
    'wednesday': 'Wandinha',
    'the queen\'s gambit': 'O Gambito da Rainha',
    'the mandalorian': 'O Mandaloriano',
    'the penguin': 'O Pinguim',
    'the sopranos': 'Família Soprano',
    'band of brothers': 'Irmãos de Guerra',
    'attack on titan': 'Attack on Titan',
    'invincible': 'Invencível',
    'daredevil': 'Demolidor',
    'from': 'Origem (From)'
  };

  function getMovieTitlePortuguese(title) {
    if (!title) return '';
    const clean = title.toLowerCase().trim();
    if (PORTUGUESE_TITLES[clean]) return PORTUGUESE_TITLES[clean];
    // Correspondência exata ignorando apenas pontuação/acentos extras (nunca renomeia filmes parecidos ou paródias)
    const cleanNorm = clean
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[:\-–—.,!?']/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    for (const [en, pt] of Object.entries(PORTUGUESE_TITLES)) {
      const enNorm = en
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[:\-–—.,!?']/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (cleanNorm === enNorm) return pt;
    }
    return title;
  }

  function normalizeSearchText(str) {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s:-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Mapeamento de apelidos inteligentes para buscas em português
  const SEARCH_ALIASES = {
    'transform': 'Transformers',
    'transforme': 'Transformers',
    'transformes': 'Transformers',
    'transformers': 'Transformers',
    'transfomer': 'Transformers',
    'transfomers': 'Transformers',
    'homem aranha': 'Spider-Man',
    'homem-aranha': 'Spider-Man',
    'aranhaverso': 'Spider-Man: Into the Spider-Verse',
    'homem de ferro': 'Iron Man',
    'capitao america': 'Captain America',
    'pantera negra': 'Black Panther',
    'guardioes da galaxia': 'Guardians of the Galaxy',
    'vingadores': 'Avengers',
    'guerra infinita': 'Avengers: Infinity War',
    'ultimato': 'Avengers: Endgame',
    'cavaleiro das trevas': 'The Dark Knight',
    'mulher maravilha': 'Wonder Woman',
    'esquadrao suicida': 'Suicide Squad',
    'senhor dos aneis': 'The Lord of the Rings',
    'poderoso chefao': 'The Godfather',
    'o poderoso chefao': 'The Godfather',
    'guerra nas estrelas': 'Star Wars',
    'origem': 'Inception',
    'a origem': 'Inception',
    'interestelar': 'Interstellar',
    'clube da luta': 'Fight Club',
    'ilha do medo': 'Shutter Island',
    'de volta para o futuro': 'Back to the Future',
    'resgate do soldado ryan': 'Saving Private Ryan',
    'o resgate do soldado ryan': 'Saving Private Ryan',
    'divertida mente': 'Inside Out',
    'divertida mente 2': 'Inside Out 2',
    'coringa': 'Joker',
    'bastardos inglorios': 'Inglourious Basterds',
    'o iluminado': 'The Shining',
    'exterminador do futuro': 'Terminator',
    'o exterminador do futuro': 'Terminator',
    'tropa de elite': 'Elite Squad',
    'cidade de deus': 'City of God',
    'central do brasil': 'Central Station',
    'duna': 'Dune',
    'duna 2': 'Dune: Part Two',
    'duna parte 2': 'Dune: Part Two',
    'gladiador': 'Gladiator',
    'velozes e furiosos': 'Fast & Furious',
    'piratas do caribe': 'Pirates of the Caribbean',
    'jogos vorazes': 'The Hunger Games',
    'rei leao': 'The Lion King',
    'o rei leao': 'The Lion King',
    'procurando nemo': 'Finding Nemo',
    'os incriveis': 'The Incredibles',
    'meu malvado favorito': 'Despicable Me',
    'era do gelo': 'Ice Age',
    'a era do gelo': 'Ice Age',
    'gato de botas': 'Puss in Boots',
    'como treinar o seu dragao': 'How to Train Your Dragon',
    'invocacao do mal': 'The Conjuring',
    'a freira': 'The Nun',
    'it a coisa': 'It',
    'o exorcista': 'The Exorcist',
    'tubarao': 'Jaws',
    'a espera de um milagre': 'The Green Mile',
    'um sonho de liberdade': 'The Shawshank Redemption',
    'a lista de schindler': 'Schindler\'s List',
    'a viagem de chihiro': 'Spirited Away',
    'o castelo animado': 'Howl\'s Moving Castle',
    'meu amigo totoro': 'My Neighbor Totoro',
    'o lobo de wall street': 'The Wolf of Wall Street',
    'django livre': 'Django Unchained',
    'os infiltrados': 'The Departed',
    'o grande truque': 'The Prestige',
    'parasita': 'Parasite',
    'corra': 'Get Out',
    'hereditario': 'Hereditary',
    'o silencio dos inocentes': 'The Silence of the Lambs',
    'psicose': 'Psycho',
    'parque dos dinossauros': 'Jurassic Park',
    'animais fantasticos': 'Fantastic Beasts',
    'crepusculo': 'Twilight',
    'monstros sa': 'Monsters, Inc.',
    'viva a vida e uma festa': 'Coco',
    'enrolados': 'Tangled',
    'carros': 'Cars',
    'up altas aventuras': 'Up',
    'la casa de papel': 'Money Heist',
    'round 6': 'Squid Game',
    'wandinha': 'Wednesday',
    'ruptura': 'Severance',
    'a casa do dragao': 'House of the Dragon',
    'o urso': 'The Bear',
    'o gambito da rainha': 'The Queen\'s Gambit',
    'o mandaloriano': 'The Mandalorian',
    'o pinguim': 'The Penguin',
    'familia soprano': 'The Sopranos',
    'irmaos de guerra': 'Band of Brothers',
    'ataque dos titas': 'Attack on Titan',
    'invencivel': 'Invincible',
    'demolidor': 'Daredevil',
    'origem serie': 'From'
  };

  function resolvePortugueseSearchQueries(query) {
    const norm = normalizeSearchText(query);
    const candidates = [];
    const addCandidate = (term) => {
      if (!term) return;
      const clean = term.trim();
      if (clean && !candidates.some((c) => c.toLowerCase() === clean.toLowerCase())) {
        candidates.push(clean);
      }
    };

    if (SEARCH_ALIASES[norm]) {
      addCandidate(SEARCH_ALIASES[norm]);
    } else if (norm.includes('transform')) {
      addCandidate('Transformers');
    }

    // Busca reversa no dicionário PORTUGUESE_TITLES (exata e parcial)
    if (norm.length >= 3) {
      for (const [enTitle, ptTitle] of Object.entries(PORTUGUESE_TITLES)) {
        const normPt = normalizeSearchText(ptTitle);
        if (normPt === norm) {
          addCandidate(enTitle);
        }
      }
      if (candidates.length === 0) {
        for (const [enTitle, ptTitle] of Object.entries(PORTUGUESE_TITLES)) {
          const normPt = normalizeSearchText(ptTitle);
          if (normPt.includes(norm) || (norm.length >= 5 && norm.includes(normPt))) {
            addCandidate(enTitle);
            if (candidates.length >= 2) break;
          }
        }
      }
    }

    if (norm === 'se7en' || norm === 'seven') {
      addCandidate('Seven');
    }

    addCandidate(query.trim());
    return candidates;
  }

  // Posters oficiais de alta resolução garantidos
  const CUSTOM_POSTERS = {
    'tt0418279': 'https://m.media-amazon.com/images/M/MV5BZjM3ZDA2YmItMzhiMi00ZGI3LTg3ZGQtOTk3Nzk0MDY0ZDZhXkEyXkFqcGc@._V1_QL75_UY562_CR11,0,380,562_.jpg',
    'transformers': 'https://m.media-amazon.com/images/M/MV5BZjM3ZDA2YmItMzhiMi00ZGI3LTg3ZGQtOTk3Nzk0MDY0ZDZhXkEyXkFqcGc@._V1_QL75_UY562_CR11,0,380,562_.jpg',
    'tt1055369': 'https://m.media-amazon.com/images/M/MV5BNjk4OTczOTk0NF5BMl5BanBnXkFtZTcwNjQ0NzMzMw@@._V1_QL75_UX380_CR0,0,380,562_.jpg',
    'transformers: revenge of the fallen': 'https://m.media-amazon.com/images/M/MV5BNjk4OTczOTk0NF5BMl5BanBnXkFtZTcwNjQ0NzMzMw@@._V1_QL75_UX380_CR0,0,380,562_.jpg',
    'transformers: a vingança dos derrotados': 'https://m.media-amazon.com/images/M/MV5BNjk4OTczOTk0NF5BMl5BanBnXkFtZTcwNjQ0NzMzMw@@._V1_QL75_UX380_CR0,0,380,562_.jpg',
    'tt1399103': 'https://m.media-amazon.com/images/M/MV5BMTkwOTY0MTc1NV5BMl5BanBnXkFtZTcwMDQwNjA2NQ@@._V1_QL75_UX380_CR0,3,380,562_.jpg',
    'transformers: dark of the moon': 'https://m.media-amazon.com/images/M/MV5BMTkwOTY0MTc1NV5BMl5BanBnXkFtZTcwMDQwNjA2NQ@@._V1_QL75_UX380_CR0,3,380,562_.jpg',
    'transformers: o lado oculto da lua': 'https://m.media-amazon.com/images/M/MV5BMTkwOTY0MTc1NV5BMl5BanBnXkFtZTcwMDQwNjA2NQ@@._V1_QL75_UX380_CR0,3,380,562_.jpg',
    'tt2109248': 'https://m.media-amazon.com/images/M/MV5BMjEwNTg1MTA5Nl5BMl5BanBnXkFtZTgwOTg2OTM4MTE@._V1_QL75_UX380_CR0,16,380,562_.jpg',
    'transformers: age of extinction': 'https://m.media-amazon.com/images/M/MV5BMjEwNTg1MTA5Nl5BMl5BanBnXkFtZTgwOTg2OTM4MTE@._V1_QL75_UX380_CR0,16,380,562_.jpg',
    'transformers: a era da extinção': 'https://m.media-amazon.com/images/M/MV5BMjEwNTg1MTA5Nl5BMl5BanBnXkFtZTgwOTg2OTM4MTE@._V1_QL75_UX380_CR0,16,380,562_.jpg',
    'tt3371366': 'https://m.media-amazon.com/images/M/MV5BYWNlNjU3ZTItYTY3Mi00YTU1LTk4NjQtYjQ3MjFiNjcyODliXkEyXkFqcGc@._V1_QL75_UX380_CR0,0,380,562_.jpg',
    'transformers: the last knight': 'https://m.media-amazon.com/images/M/MV5BYWNlNjU3ZTItYTY3Mi00YTU1LTk4NjQtYjQ3MjFiNjcyODliXkEyXkFqcGc@._V1_QL75_UX380_CR0,0,380,562_.jpg',
    'transformers: o último cavaleiro': 'https://m.media-amazon.com/images/M/MV5BYWNlNjU3ZTItYTY3Mi00YTU1LTk4NjQtYjQ3MjFiNjcyODliXkEyXkFqcGc@._V1_QL75_UX380_CR0,0,380,562_.jpg',
    'tt4701182': 'https://m.media-amazon.com/images/M/MV5BMjUwNjU5NDMyNF5BMl5BanBnXkFtZTgwNzgxNjM2NzM@._V1_QL75_UX380_CR0,4,380,562_.jpg',
    'bumblebee': 'https://m.media-amazon.com/images/M/MV5BMjUwNjU5NDMyNF5BMl5BanBnXkFtZTgwNzgxNjM2NzM@._V1_QL75_UX380_CR0,4,380,562_.jpg',
    'tt5090568': 'https://m.media-amazon.com/images/M/MV5BZTVkZWY5MmItYjY3OS00OWY3LTg2NWEtOWE1NmQ4NGMwZGNlXkEyXkFqcGc@._V1_QL75_UX380_CR0,0,380,562_.jpg',
    'transformers: rise of the beasts': 'https://m.media-amazon.com/images/M/MV5BZTVkZWY5MmItYjY3OS00OWY3LTg2NWEtOWE1NmQ4NGMwZGNlXkEyXkFqcGc@._V1_QL75_UX380_CR0,0,380,562_.jpg',
    'transformers: o despertar das feras': 'https://m.media-amazon.com/images/M/MV5BZTVkZWY5MmItYjY3OS00OWY3LTg2NWEtOWE1NmQ4NGMwZGNlXkEyXkFqcGc@._V1_QL75_UX380_CR0,0,380,562_.jpg',
    'tt8864596': 'https://m.media-amazon.com/images/M/MV5BZWI1ZDY1YTQtMjRkNy00ZDZhLWE3OTItMTIwNzliY2Y1MTZhXkEyXkFqcGc@._V1_QL75_UX380_CR0,0,380,562_.jpg',
    'transformers one': 'https://m.media-amazon.com/images/M/MV5BZWI1ZDY1YTQtMjRkNy00ZDZhLWE3OTItMTIwNzliY2Y1MTZhXkEyXkFqcGc@._V1_QL75_UX380_CR0,0,380,562_.jpg',
    'transformers: o início': 'https://m.media-amazon.com/images/M/MV5BZWI1ZDY1YTQtMjRkNy00ZDZhLWE3OTItMTIwNzliY2Y1MTZhXkEyXkFqcGc@._V1_QL75_UX380_CR0,0,380,562_.jpg',
    'tt0092106': 'https://m.media-amazon.com/images/M/MV5BY2NlOGYxYmYtODVkYS00MzM0LTg3YjYtNjRkYTY0N2FhMzk4XkEyXkFqcGc@._V1_QL75_UX380_CR0,0,380,562_.jpg',
    'the transformers: the movie': 'https://m.media-amazon.com/images/M/MV5BY2NlOGYxYmYtODVkYS00MzM0LTg3YjYtNjRkYTY0N2FhMzk4XkEyXkFqcGc@._V1_QL75_UX380_CR0,0,380,562_.jpg',
    'transformers: o filme': 'https://m.media-amazon.com/images/M/MV5BY2NlOGYxYmYtODVkYS00MzM0LTg3YjYtNjRkYTY0N2FhMzk4XkEyXkFqcGc@._V1_QL75_UX380_CR0,0,380,562_.jpg',
    'se7en': 'assets/images/seven.jpg',
    'seven': 'assets/images/seven.jpg',
    'tt0114369': 'assets/images/seven.jpg'
  };

  async function enrichMoviePortuguese(movie) {
    if (!movie) return movie;
    const origTitle = movie.OriginalTitle || movie.Title || '';
    const norm = origTitle.toLowerCase().trim();

    if (movie.imdbID === 'tt0114369' || norm === 'seven' || norm === 'se7en' || norm.includes('se7en')) {
      if (movie.imdbID === 'tt5883564' || movie.Year === '2016') {
        const real = await fetchOmdbWithFallback('i=tt0114369&plot=short');
        if (real) Object.assign(movie, real);
      }
      movie.OriginalTitle = 'Se7en';
      movie.Title = 'Se7en: Os Sete Crimes Capitais';
      movie.Year = '1995';
      movie.Poster = 'assets/images/seven.jpg';
    } else {
      movie.OriginalTitle = origTitle;
      movie.Title = getMovieTitlePortuguese(origTitle);
      movie.Poster = getMoviePoster(movie);
    }

    if (movie.Plot && movie.Plot !== 'N/A') {
      movie.Plot = await translatePlotToPortuguese(movie.Plot, origTitle);
    }
    if (movie.Genre && movie.Genre !== 'N/A') {
      movie.Genre = translateGenre(movie.Genre);
    }
    return movie;
  }

  const KNOWN_SERIES_TITLES = new Set([
    'breaking bad', 'game of thrones', 'stranger things', 'the last of us', 'severance',
    'chernobyl', 'succession', 'better call saul', 'the sopranos', 'the wire',
    'dark', 'true detective', 'mindhunter', 'sherlock', 'black mirror',
    'peaky blinders', 'narcos', 'house of the dragon', 'the boys', 'shogun',
    'the bear', 'squid game', 'arcane', 'fleabag', 'the queen\'s gambit',
    'loki', 'andor', 'ted lasso', 'the mandalorian', 'money heist',
    'wednesday', 'fallout', 'the white lotus', 'euphoria', 'the crown',
    'ozark', 'mr. robot', 'prison break', 'lost', 'friends',
    'the office', 'brooklyn nine-nine', 'rick and morty', 'attack on titan', 'death note',
    'the walking dead', 'vikings', 'sons of anarchy', 'westworld', 'dexter',
    'hannibal', 'the penguin', 'invincible', 'cobra kai', 'bridgerton',
    'lupin', 'yellowjackets', 'the witcher', 'daredevil', 'twin peaks',
    'band of brothers', 'silo', 'from'
  ]);

  async function fetchMovieByTitle(title, preferredType = '') {
    if (!title) return null;
    const norm = title.toLowerCase().trim();
    let movie = null;
    if (norm === 'se7en' || norm === 'seven' || norm === 'se7en: os sete crimes capitais' || norm === 'seven: os sete crimes capitais') {
      movie = await fetchOmdbWithFallback('i=tt0114369&plot=short');
    } else {
      const isSeries = preferredType === 'series' || KNOWN_SERIES_TITLES.has(norm);
      const typeSuffix = isSeries ? '&type=series' : (preferredType ? `&type=${preferredType}` : '');
      movie = await fetchOmdbWithFallback(`t=${encodeURIComponent(title)}${typeSuffix}&plot=short`);
      if (!movie && typeSuffix) {
        movie = await fetchOmdbWithFallback(`t=${encodeURIComponent(title)}&plot=short`);
      }
    }
    return await enrichMoviePortuguese(movie);
  }

  async function fetchMovieById(id) {
    if (!id) return null;
    let queryId = id;
    if (queryId === 'tt5883564') {
      queryId = 'tt0114369';
    }
    const movie = await fetchOmdbWithFallback(`i=${queryId}&plot=full`);
    return await enrichMoviePortuguese(movie);
  }

  let catalogRequestToken = 0;
  let cachedShowcaseMovies = [];
  const catalogMoviePool = new Map();

  function registerMoviesInPool(movies) {
    if (!Array.isArray(movies)) return;
    movies.forEach((m) => {
      if (m && m.imdbID) {
        catalogMoviePool.set(m.imdbID, m);
      }
    });
  }

  function searchLocalCatalogPool(query, type = '') {
    const norm = normalizeSearchText(query);
    if (!norm || catalogMoviePool.size === 0) return [];
    const tokens = norm.split(' ').filter((t) => t.length >= 2);
    const matches = [];

    for (const movie of catalogMoviePool.values()) {
      if (type && type !== 'all' && type !== 'favorites' && movie.Type && movie.Type !== type) {
        continue;
      }
      const haystack = normalizeSearchText(
        `${movie.Title || ''} ${movie.OriginalTitle || ''} ${movie.Director || ''} ${movie.Actors || ''}`
      );
      if (haystack.includes(norm) || (tokens.length > 0 && tokens.every((t) => haystack.includes(t)))) {
        matches.push(movie);
      }
    }
    return matches;
  }

  async function translateQueryToEnglish(query) {
    try {
      const res = await fetch(
        `https://translate.googleapis.com/translate_a/single?client=gtx&sl=pt&tl=en&dt=t&q=${encodeURIComponent(query)}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data[0])) {
          const translated = data[0].map((item) => item[0]).join(' ').trim();
          if (translated && normalizeSearchText(translated) !== normalizeSearchText(query)) {
            return translated;
          }
        }
      }
    } catch (e) {}
    return null;
  }

  const SEARCH_NOISE_REGEX = /\b(lolita|xxx|porn|erotic|parody|spoof|making of|behind the scenes|science of|inside the|nolan'?s odyssey|featurette|deleted scenes|bonus|interview|fan film|fan-film|commence|insurgence|tribute|unboxing|explained|recap|blooper|soundtrack|gameplay|trailer|teasers|documentary|special edition)\b/i;

  function isTrashOrParodyResult(movie, queryNorm) {
    if (!movie) return true;
    const type = (movie.Type || 'movie').toLowerCase();
    if (type !== 'movie' && type !== 'series') return true;
    const rawTitle = `${movie.OriginalTitle || ''} ${movie.Title || ''}`;
    const noiseMatch = rawTitle.match(SEARCH_NOISE_REGEX);
    if (noiseMatch) {
      const matchedWord = normalizeSearchText(noiseMatch[0]);
      if (!queryNorm.includes(matchedWord)) {
        return true;
      }
    }
    return false;
  }

  function parseImdbVotes(votesStr) {
    if (!votesStr || votesStr === 'N/A') return 0;
    const n = parseInt(String(votesStr).replace(/[^0-9]/g, ''), 10);
    return Number.isNaN(n) ? 0 : n;
  }

  function isDocumentaryOrShort(movie, queryNorm) {
    if (!movie || !movie.Genre || movie.Genre === 'N/A') return false;
    if (queryNorm.includes('documentar') || queryNorm.includes('curta') || queryNorm.includes('short')) {
      return false;
    }
    const g = normalizeSearchText(movie.Genre);
    return g.includes('documentario') || g.includes('documentary') || g.includes('short');
  }

  function scoreSearchResult(movie, queryNorm, candidateNorms) {
    const ptNorm = normalizeSearchText(movie.Title || '');
    const origNorm = normalizeSearchText(movie.OriginalTitle || '');
    const targets = Array.from(new Set([queryNorm, ...candidateNorms].filter(Boolean)));
    let best = 0;

    for (const target of targets) {
      if (!target) continue;
      if (ptNorm === target || origNorm === target) {
        best = Math.max(best, 120);
      } else if (ptNorm.startsWith(target) || origNorm.startsWith(target)) {
        best = Math.max(best, 100);
      } else {
        const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const wordPrefixRegex = new RegExp(`(^|\\s|:|-)${escaped}`, 'i');
        if (wordPrefixRegex.test(ptNorm) || wordPrefixRegex.test(origNorm)) {
          best = Math.max(best, 85);
        } else if (target.length >= 4 && (ptNorm.includes(target) || origNorm.includes(target))) {
          best = Math.max(best, 60);
        }
      }
    }

    // Bônus para diretor/ator (como na Netflix: buscar "Christopher Nolan" ou "Leonardo DiCaprio")
    if (best === 0) {
      const peopleNorm = normalizeSearchText(`${movie.Director || ''} ${movie.Actors || ''}`);
      if (peopleNorm && queryNorm.length >= 4 && peopleNorm.includes(queryNorm)) {
        best = 65;
      }
    }

    // Bônus por popularidade (votos IMDb), nota real e pôster oficial
    if (best > 0) {
      const votes = parseImdbVotes(movie.imdbVotes);
      if (votes >= 100000) best += 18;
      else if (votes >= 20000) best += 12;
      else if (votes >= 5000) best += 6;

      const imdbVal = parseFloat(movie.imdbRating);
      if (!Number.isNaN(imdbVal) && imdbVal > 0) {
        best += Math.min(10, imdbVal);
      }
      if (movie.Poster && movie.Poster !== 'N/A' && !movie.Poster.includes('popcorn_soda.jpg')) {
        best += 4;
      }
    }
    return best;
  }

  function getCuratedTitleMatches(query) {
    const norm = normalizeSearchText(query);
    if (!norm || norm.length < 2) return [];
    const candidateNorms = resolvePortugueseSearchQueries(query).map(normalizeSearchText);
    const targets = Array.from(new Set([norm, ...candidateNorms].filter(Boolean)));

    const allTitles = new Set(DEFAULT_TITLES);
    if (typeof CATEGORY_TITLES === 'object' && CATEGORY_TITLES) {
      Object.values(CATEGORY_TITLES).forEach((arr) => {
        if (Array.isArray(arr)) arr.forEach((t) => allTitles.add(t));
      });
    }

    const scored = [];
    for (const enTitle of allTitles) {
      const ptTitle = getMovieTitlePortuguese(enTitle);
      const enNorm = normalizeSearchText(enTitle);
      const ptNorm = normalizeSearchText(ptTitle);
      let s = 0;

      for (const target of targets) {
        if (enNorm === target || ptNorm === target) {
          s = Math.max(s, 120);
        } else if (enNorm.startsWith(target) || ptNorm.startsWith(target)) {
          s = Math.max(s, 100);
        } else if (target.length >= 3) {
          const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const wordPrefixRegex = new RegExp(`(^|\\s|:|-)${escaped}`, 'i');
          if (wordPrefixRegex.test(enNorm) || wordPrefixRegex.test(ptNorm)) {
            s = Math.max(s, 85);
          } else if (target.length >= 4 && (enNorm.includes(target) || ptNorm.includes(target))) {
            s = Math.max(s, 60);
          }
        }
      }

      if (s > 0) {
        scored.push({ title: enTitle, score: s });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 12).map((item) => item.title);
  }

  async function enrichSearchResultsWithRatings(movies, maxCount = 10) {
    if (!Array.isArray(movies) || movies.length === 0) return movies;
    const toEnrich = movies
      .slice(0, maxCount)
      .filter((m) => m && m.imdbID && (!m.imdbRating || m.imdbRating === 'N/A' || !m.Genre || !m.imdbVotes));

    if (toEnrich.length === 0) return movies;

    const enrichedList = await Promise.all(
      toEnrich.map(async (m) => {
        const pooled = catalogMoviePool.get(m.imdbID);
        if (pooled && pooled.imdbRating && pooled.imdbRating !== 'N/A' && pooled.imdbVotes) {
          return pooled;
        }
        const detail = await fetchOmdbWithFallback(`i=${encodeURIComponent(m.imdbID)}&plot=short`);
        if (detail && detail.imdbID) {
          return await enrichMoviePortuguese(detail);
        }
        return m;
      })
    );

    const enrichedById = new Map();
    enrichedList.forEach((m) => {
      if (m && m.imdbID) enrichedById.set(m.imdbID, m);
    });

    return movies.map((m) => enrichedById.get(m.imdbID) || m);
  }

  async function searchMovies(query, type = '') {
    if (!query) return [];
    const norm = normalizeSearchText(query);
    const candidateQueries = resolvePortugueseSearchQueries(query);
    const candidateNorms = candidateQueries.map(normalizeSearchText);
    const primaryQuery = candidateQueries[0] || query.trim();

    // Se for sobre Transformers, carrega a franquia completa oficial com garantia de posters e dados
    if (primaryQuery === 'Transformers' || norm.includes('transform')) {
      const tfTitles = [
        'Transformers',
        'Transformers: Dark of the Moon',
        'Transformers: Revenge of the Fallen',
        'Transformers: Age of Extinction',
        'Transformers: The Last Knight',
        'Bumblebee',
        'Transformers: Rise of the Beasts',
        'Transformers One',
        'The Transformers: The Movie'
      ];
      const tfResults = (await Promise.all(tfTitles.map((t) => fetchMovieByTitle(t)))).filter(Boolean);
      registerMoviesInPool(tfResults);
      return tfResults;
    }

    const typeParam = type && type !== 'all' && type !== 'favorites' ? `&type=${type}` : '';
    const curatedMap = new Map();

    const addToMap = (targetMap, movie) => {
      if (!movie || !movie.imdbID) return;
      if (isTrashOrParodyResult(movie, norm)) return;
      if (type && type !== 'all' && type !== 'favorites' && movie.Type && movie.Type !== type) return;
      const existing = targetMap.get(movie.imdbID);
      if (!existing || (!existing.imdbRating && movie.imdbRating)) {
        targetMap.set(movie.imdbID, movie);
      }
    };

    const formatOmdbItem = (r) => {
      const orig = r.OriginalTitle || r.Title;
      const titlePt = getMovieTitlePortuguese(orig);
      return {
        ...r,
        OriginalTitle: orig,
        Title: titlePt,
        Poster: getMoviePoster(r)
      };
    };

    // 1. ESTILO NETFLIX / PRIME VIDEO: busca primeiro no catálogo curado DevCine (sem poluir com documentários/cópias da OMDb)
    const localMatches = searchLocalCatalogPool(query, type);
    localMatches.forEach((m) => addToMap(curatedMap, m));

    const curatedTitles = getCuratedTitleMatches(query);
    const missingCurated = curatedTitles.filter((enTitle) => {
      const enNorm = normalizeSearchText(enTitle);
      return !Array.from(curatedMap.values()).some(
        (m) => normalizeSearchText(m.OriginalTitle || m.Title) === enNorm
      );
    });
    if (missingCurated.length > 0) {
      const fetchedCurated = await Promise.all(missingCurated.slice(0, 8).map((t) => fetchMovieByTitle(t)));
      fetchedCurated.filter(Boolean).forEach((m) => addToMap(curatedMap, m));
    }

    let rawList = Array.from(curatedMap.values());
    let cameFromCurated = rawList.length > 0;

    // 2. Só consulta a OMDb aberta quando o filme NÃO foi encontrado no catálogo curado do DevCine
    if (!cameFromCurated) {
      const externalMap = new Map();

      for (const term of candidateQueries.slice(0, 2)) {
        const data = await fetchOmdbWithFallback(`s=${encodeURIComponent(term)}${typeParam}`);
        if (data && Array.isArray(data.Search) && data.Search.length > 0) {
          data.Search.map(formatOmdbItem).forEach((m) => addToMap(externalMap, m));
        }
      }

      // Fallback por título exato (t=) — resolve títulos curtos como "It", "Up", "Her", "300"
      if (externalMap.size === 0) {
        for (const term of candidateQueries) {
          const exact = await fetchOmdbWithFallback(`t=${encodeURIComponent(term)}${typeParam}&plot=short`);
          if (exact && exact.imdbID) {
            addToMap(externalMap, await enrichMoviePortuguese(exact));
            break;
          }
        }
      }

      // Fallback via tradução PT -> EN caso o título em português não esteja no dicionário
      if (externalMap.size === 0 && candidateQueries.length === 1) {
        const translatedEn = await translateQueryToEnglish(query.trim());
        if (translatedEn) {
          const tData = await fetchOmdbWithFallback(`s=${encodeURIComponent(translatedEn)}${typeParam}`);
          if (tData && Array.isArray(tData.Search) && tData.Search.length > 0) {
            tData.Search.map(formatOmdbItem).forEach((m) => addToMap(externalMap, m));
          } else {
            const tExact = await fetchOmdbWithFallback(`t=${encodeURIComponent(translatedEn)}${typeParam}&plot=short`);
            if (tExact && tExact.imdbID) {
              addToMap(externalMap, await enrichMoviePortuguese(tExact));
            }
          }
        }
      }

      // Enriquece candidatos externos para filtrar documentários, curtas e cópias com poucos votos
      rawList = await enrichSearchResultsWithRatings(Array.from(externalMap.values()), 10);
      rawList = rawList.filter((m) => !isDocumentaryOrShort(m, norm));

      // Se existe algum filme mainstream (>= 5.000 votos), descarta cópias obscuras (< 1.500 votos)
      const hasMainstream = rawList.some((m) => parseImdbVotes(m.imdbVotes) >= 5000);
      if (hasMainstream) {
        rawList = rawList.filter((m) => parseImdbVotes(m.imdbVotes) >= 1500);
      }
    }

    // 3. Pontuação de relevância, ordenação e deduplicação rigorosa (sem títulos repetidos!)
    let ranked = rawList
      .map((m) => ({ movie: m, score: scoreSearchResult(m, norm, candidateNorms) }))
      .filter((entry) => entry.score > 0);

    // Prioriza filmes com pôster oficial válido
    const rankedWithPosters = ranked.filter((entry) => {
      const p = getMoviePoster(entry.movie);
      return p && !p.includes('popcorn_soda.jpg');
    });
    if (rankedWithPosters.length > 0) {
      ranked = rankedWithPosters;
    }

    ranked.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return parseImdbVotes(b.movie.imdbVotes) - parseImdbVotes(a.movie.imdbVotes);
    });

    // Deduplicação por título normalizado (evita exibir dois "Oppenheimer" de anos diferentes, mantendo o principal/mais votado)
    const deduped = [];
    const seenTitleKeys = new Set();
    for (const entry of ranked) {
      const m = entry.movie;
      const titleKey = normalizeSearchText(m.Title || m.OriginalTitle);
      if (!titleKey || seenTitleKeys.has(titleKey)) continue;
      seenTitleKeys.add(titleKey);
      deduped.push(m);
    }

    let results = deduped.slice(0, 16);

    if (norm === 'se7en' || norm === 'seven') {
      const se7enCard = {
        Title: 'Se7en: Os Sete Crimes Capitais',
        OriginalTitle: 'Se7en',
        Year: '1995',
        imdbID: 'tt0114369',
        Type: 'movie',
        imdbRating: '8.6',
        imdbVotes: '1850000',
        Genre: 'Policial • Drama • Mistério',
        Director: 'David Fincher',
        Poster: 'assets/images/seven.jpg'
      };
      results = [se7enCard, ...results.filter((r) => r.imdbID !== 'tt5883564' && r.imdbID !== 'tt0114369')];
    }

    results = await enrichSearchResultsWithRatings(results, 8);
    registerMoviesInPool(results);
    return results;
  }

  function hideRelatedSearchSection() {
    const section = document.getElementById('related-search-section');
    const grid = document.getElementById('related-movies-grid');
    if (section) section.classList.add('hidden');
    if (grid) grid.innerHTML = '';
  }

  async function renderRelatedSearchMovies(primaryResults, query, requestToken) {
    const section = document.getElementById('related-search-section');
    const heading = document.getElementById('related-search-heading');
    const subheading = document.getElementById('related-search-subheading');
    const grid = document.getElementById('related-movies-grid');

    if (!section || !grid || !primaryResults || primaryResults.length === 0) {
      hideRelatedSearchSection();
      return;
    }

    const mainMovie = primaryResults[0];
    const mainIds = new Set(primaryResults.map((m) => m.imdbID));
    const mainTitleKeys = new Set(primaryResults.map((m) => normalizeSearchText(m.Title || m.OriginalTitle)));
    const mainGenres = (mainMovie.Genre || '')
      .split(/[•,]/)
      .map((g) => normalizeSearchText(g))
      .filter((g) => g && g !== 'genero nao informado' && g !== 'n a');
    const mainDirector = normalizeSearchText(mainMovie.Director || '');
    const targetCount = Math.max(4, getGridColumnCount());

    const collectRelatedFromPool = () => {
      const candidates = [];
      const seenTitles = new Set(mainTitleKeys);
      for (const movie of catalogMoviePool.values()) {
        if (!movie || !movie.imdbID || mainIds.has(movie.imdbID)) continue;
        if (isTrashOrParodyResult(movie, '') || isDocumentaryOrShort(movie, '')) continue;
        const tKey = normalizeSearchText(movie.Title || movie.OriginalTitle);
        if (!tKey || seenTitles.has(tKey)) continue;
        const p = getMoviePoster(movie);
        if (!p || p.includes('popcorn_soda.jpg')) continue;

        let relScore = 0;
        const mDir = normalizeSearchText(movie.Director || '');
        if (mainDirector && mainDirector !== 'n a' && mDir && mDir === mainDirector) {
          relScore += 50;
        }
        const mGenres = (movie.Genre || '')
          .split(/[•,]/)
          .map((g) => normalizeSearchText(g))
          .filter(Boolean);
        const sharedGenres = mGenres.filter((g) => mainGenres.includes(g)).length;
        relScore += sharedGenres * 20;

        const rating = parseFloat(movie.imdbRating);
        if (!Number.isNaN(rating)) relScore += rating;

        if (relScore > 0) {
          seenTitles.add(tKey);
          candidates.push({ movie, score: relScore });
        }
      }
      candidates.sort((a, b) => b.score - a.score);
      return candidates.slice(0, targetCount).map((c) => c.movie);
    };

    let related = collectRelatedFromPool();

    // Se o usuário pesquisou logo ao abrir a página (pool ainda pequeno), busca títulos curados para completar a fileira "Semelhantes"
    if (related.length < targetCount) {
      let fallbackTitles = DEFAULT_TITLES.slice(0, 16);
      if (typeof CATEGORY_TITLES === 'object' && CATEGORY_TITLES) {
        if (mainGenres.some((g) => g.includes('ficcao') || g.includes('sci'))) {
          fallbackTitles = [...(CATEGORY_TITLES.scifi || []), ...fallbackTitles];
        } else if (mainGenres.some((g) => g.includes('acao') || g.includes('action'))) {
          fallbackTitles = [...(CATEGORY_TITLES.action || []), ...fallbackTitles];
        } else if (mainGenres.some((g) => g.includes('terror') || g.includes('horror') || g.includes('suspense'))) {
          fallbackTitles = [...(CATEGORY_TITLES.horror || []), ...fallbackTitles];
        } else if (mainGenres.some((g) => g.includes('animacao') || g.includes('animation'))) {
          fallbackTitles = [...(CATEGORY_TITLES.animation || []), ...fallbackTitles];
        } else if (mainGenres.some((g) => g.includes('drama') || g.includes('biografia') || g.includes('historia'))) {
          fallbackTitles = [...(CATEGORY_TITLES.oscar || []), ...(CATEGORY_TITLES.drama || []), ...fallbackTitles];
        }
      }

      const toFetch = [];
      for (const title of fallbackTitles) {
        const tNorm = normalizeSearchText(title);
        const ptNorm = normalizeSearchText(getMovieTitlePortuguese(title));
        if (mainTitleKeys.has(tNorm) || mainTitleKeys.has(ptNorm)) continue;
        const alreadyInPool = Array.from(catalogMoviePool.values()).some(
          (m) => normalizeSearchText(m.OriginalTitle || m.Title) === tNorm
        );
        if (!alreadyInPool) {
          toFetch.push(title);
          if (toFetch.length >= targetCount) break;
        }
      }

      if (toFetch.length > 0) {
        const fetched = (await Promise.all(toFetch.map((t) => fetchMovieByTitle(t)))).filter(Boolean);
        if (requestToken !== undefined && requestToken !== catalogRequestToken) return;
        registerMoviesInPool(fetched);
        related = collectRelatedFromPool();
      }
    }

    if (requestToken !== undefined && requestToken !== catalogRequestToken) return;
    if (related.length === 0) {
      hideRelatedSearchSection();
      return;
    }

    const displayName = getMovieTitlePortuguese(mainMovie.Title || query);
    if (heading) heading.textContent = `Títulos semelhantes a ${displayName}`;
    if (subheading) {
      subheading.textContent =
        mainGenres.length > 0
          ? `Recomendações selecionadas do catálogo DevCine para quem gosta de ${displayName}`
          : 'Mais títulos em alta que combinam com a sua busca';
    }

    renderMoviesIntoGrid(related, grid);
    section.classList.remove('hidden');
  }

  // Carrega Catálogo Inicial com Paginação
  async function loadInitialShowcase() {
    const myToken = ++catalogRequestToken;
    currentSearchQuery = '';
    hideRelatedSearchSection();
    emptyState.classList.add('hidden');
    catalogHeading.textContent = 'Filmes & Séries em Alta';
    if (catalogSubheading) {
      catalogSubheading.textContent = '';
      catalogSubheading.classList.add('hidden');
    }

    // Reset sidebar active to 'all'
    document.querySelectorAll('.sidebar-item').forEach((i) => i.classList.remove('active'));
    const allBtn = document.getElementById('cat-all');
    if (allBtn) allBtn.classList.add('active');

    // Carrega Banner em Destaque Rotativo (Interestelar, Inception, Oppenheimer, etc.)
    loadSpotlightBanner(0);
    startSpotlightRotation();

    // Se o catálogo inicial já está em cache completo, exibe imediatamente sem recarregar tudo
    if (cachedShowcaseMovies.length > 0) {
      showLoading(false);
      fullMovieList = [...cachedShowcaseMovies];
      activeMoviesList = [...cachedShowcaseMovies];
      const badge = document.getElementById('cat-all-count');
      if (badge) badge.textContent = cachedShowcaseMovies.length;
      renderPage(1, false);
      return;
    }

    showLoading(true);

    const results = [];
    const BATCH = 8;
    for (let i = 0; i < DEFAULT_TITLES.length; i += BATCH) {
      if (myToken !== catalogRequestToken) return;
      const batch = DEFAULT_TITLES.slice(i, i + BATCH);
      const batchResults = await Promise.all(batch.map((t) => fetchMovieByTitle(t)));
      if (myToken !== catalogRequestToken) return;

      batchResults.forEach((m) => {
        if (m) results.push(m);
      });
      registerMoviesInPool(results);

      // Renderiza a primeira página assim que os primeiros lotes chegam (preenche as 2 fileiras rápido)
      if ((i === 0 || i === BATCH) && results.length > 0) {
        showLoading(false);
        fullMovieList = [...results];
        activeMoviesList = [...results];
        currentPage = 1;
        renderPage(1, false);
      }
    }

    if (myToken !== catalogRequestToken) return;

    cachedShowcaseMovies = [...results];
    fullMovieList = results;
    activeMoviesList = results;
    showLoading(false);

    // Atualiza contador na sidebar
    const badge = document.getElementById('cat-all-count');
    if (badge) badge.textContent = results.length;

    renderPage(currentPage, false);
  }

  // --------------------------------------------------------------------------
  // Carrossel Rotativo do Banner em Destaque (Spotlight Banner)
  // --------------------------------------------------------------------------
  const SPOTLIGHT_TITLES = [
    'Interstellar',
    'Inception',
    'The Dark Knight',
    'Oppenheimer',
    'Dune: Part Two',
    'Se7en',
    'Gladiator',
    'Fight Club',
    'Joker',
    'Avatar: The Way of Water'
  ];

  // Mapeamento de fotos de fundo cinematográficas em alta definição (16:9 Widescreen)
  const SPOTLIGHT_BACKDROPS = {
    'interstellar': 'assets/images/interstellar.jpg',
    'inception': 'assets/images/inception.jpg',
    'the dark knight': 'assets/images/darkknight.jpg',
    'dark knight': 'assets/images/darkknight.jpg',
    'oppenheimer': 'assets/images/oppenheimer.jpg',
    'dune: part two': 'assets/images/dune2.jpg',
    'dune 2': 'assets/images/dune2.jpg',
    'duna: parte 2': 'assets/images/dune2.jpg',
    'seven': 'assets/images/seven.jpg',
    'se7en': 'assets/images/seven.jpg',
    'gladiator': 'assets/images/gladiator.jpg',
    'gladiador': 'assets/images/gladiator.jpg',
    'fight club': 'assets/images/fightclub.jpg',
    'clube da luta': 'assets/images/fightclub.jpg',
    'joker': 'assets/images/joker.jpg',
    'coringa': 'assets/images/joker.jpg',
    'avatar: the way of water': 'assets/images/avatar2.jpg',
    'avatar 2': 'assets/images/avatar2.jpg',
    'avatar': 'assets/images/avatar2.jpg',
    'harry potter': 'assets/images/harrypotter.jpg',
    'star wars': 'assets/images/starwars.jpg'
  };

  // Enquadramento vertical ideal (focal point) para cada cena 16:9 no Hero Banner
  const SPOTLIGHT_FOCAL_POINTS = {
    'joker': 'center 14%',
    'coringa': 'center 14%',
    'the dark knight': 'center 18%',
    'dark knight': 'center 18%',
    'batman': 'center 18%',
    'oppenheimer': 'center 22%',
    'gladiator': 'center 24%',
    'gladiador': 'center 24%',
    'dune: part two': 'center 28%',
    'dune 2': 'center 28%',
    'duna: parte 2': 'center 28%',
    'fight club': 'center 35%',
    'clube da luta': 'center 35%',
    'seven': 'center 42%',
    'se7en': 'center 42%',
    'avatar: the way of water': 'center 48%',
    'avatar 2': 'center 48%',
    'avatar': 'center 48%',
    'interstellar': 'center 48%',
    'interestelar': 'center 48%',
    'inception': 'center 62%',
    'a origem': 'center 62%',
    'harry potter': 'center 25%',
    'star wars': 'center 30%'
  };

  function getMovieBackdropPosition(movie) {
    if (!movie) return 'center 20%';
    const normTitle = (movie.Title || movie.OriginalTitle || '').toLowerCase().trim();
    if (SPOTLIGHT_FOCAL_POINTS[normTitle]) {
      return SPOTLIGHT_FOCAL_POINTS[normTitle];
    }
    for (const [key, pos] of Object.entries(SPOTLIGHT_FOCAL_POINTS)) {
      if (normTitle.includes(key) || key.includes(normTitle)) {
        return pos;
      }
    }
    return 'center 20%';
  }

  function upgradePosterResolution(url) {
    if (!url || typeof url !== 'string') return url;
    if (url.includes('m.media-amazon.com') && url.includes('_SX300')) {
      return url.replace('_SX300', '_SX700');
    }
    return url;
  }

  // Lightbox para Ampliar Pôsteres e Cenas em Tela Cheia
  function openImageLightbox(imgSrc, title = 'Visualização Ampliada') {
    if (!imgSrc) return;
    let overlay = document.getElementById('poster-lightbox-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'poster-lightbox-overlay';
      overlay.className = 'poster-lightbox-overlay';
      overlay.innerHTML = `
        <button type="button" class="poster-lightbox-close" id="poster-lightbox-close" title="Fechar (ESC)">&times;</button>
        <div class="poster-lightbox-inner">
          <img src="" alt="" class="poster-lightbox-img" id="poster-lightbox-img" title="Clique para dar zoom extra">
          <div class="poster-lightbox-caption">
            <span id="poster-lightbox-title"></span>
            <span class="poster-lightbox-hint">• Clique na imagem para Zoom 1.4x</span>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);

      const closeBtn = overlay.querySelector('#poster-lightbox-close');
      const imgEl = overlay.querySelector('#poster-lightbox-img');

      const closeLightbox = () => {
        overlay.classList.remove('active');
        imgEl.classList.remove('zoomed');
      };

      closeBtn.addEventListener('click', closeLightbox);
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeLightbox();
      });
      imgEl.addEventListener('click', (e) => {
        e.stopPropagation();
        imgEl.classList.toggle('zoomed');
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && overlay.classList.contains('active')) {
          closeLightbox();
        }
      });
    }

    const imgEl = overlay.querySelector('#poster-lightbox-img');
    const titleEl = overlay.querySelector('#poster-lightbox-title');
    imgEl.classList.remove('zoomed');
    imgEl.src = upgradePosterResolution(imgSrc);
    imgEl.alt = title;
    titleEl.textContent = title;
    overlay.classList.add('active');
    if (typeof sounds !== 'undefined' && sounds.playClick) sounds.playClick();
  }

  function getMoviePoster(movie) {
    if (!movie) return 'assets/images/popcorn_soda.jpg';
    const imdbID = movie.imdbID || '';
    const normTitle = (movie.Title || movie.title || '').toLowerCase().trim();
    const origTitle = (movie.OriginalTitle || '').toLowerCase().trim();

    // 1. Posters oficiais em alta definição (apenas correspondência exata por ID ou título)
    if (CUSTOM_POSTERS[imdbID]) {
      return upgradePosterResolution(CUSTOM_POSTERS[imdbID]);
    }
    if (CUSTOM_POSTERS[normTitle]) {
      return upgradePosterResolution(CUSTOM_POSTERS[normTitle]);
    }
    if (origTitle && CUSTOM_POSTERS[origTitle]) {
      return upgradePosterResolution(CUSTOM_POSTERS[origTitle]);
    }

    // 2. Poster original da API (se válido e online) com upgrade para Alta Definição (SX700)
    if (movie.Poster && movie.Poster !== 'N/A' && movie.Poster.startsWith('http')) {
      return upgradePosterResolution(movie.Poster);
    }
    if (movie.poster && movie.poster !== 'N/A' && movie.poster.startsWith('http')) {
      return upgradePosterResolution(movie.poster);
    }

    return 'assets/images/popcorn_soda.jpg';
  }

  function getMovieBackdrop(movie) {
    if (!movie) return 'assets/images/interstellar.jpg';
    const normTitle = (movie.Title || '').toLowerCase().trim();

    if (SPOTLIGHT_BACKDROPS[normTitle]) {
      return SPOTLIGHT_BACKDROPS[normTitle];
    }
    for (const [key, path] of Object.entries(SPOTLIGHT_BACKDROPS)) {
      if (normTitle.includes(key) || key.includes(normTitle)) {
        return path;
      }
    }

    if (movie.Poster && movie.Poster !== 'N/A') {
      return movie.Poster;
    }

    return 'assets/images/interstellar.jpg';
  }

  let activeSpotlightMovie = null;
  let currentSpotlightIndex = 0;
  let spotlightTimer = null;
  const SPOTLIGHT_INTERVAL = 6500; // Troca automaticamente a cada 6.5s

  async function loadSpotlightBanner(titleOrIndex = 0) {
    const bannerEl = document.getElementById('spotlight-banner');
    if (!bannerEl || bannerEl.classList.contains('hidden')) return;

    let title = SPOTLIGHT_TITLES[0];
    if (typeof titleOrIndex === 'number') {
      currentSpotlightIndex = (titleOrIndex + SPOTLIGHT_TITLES.length) % SPOTLIGHT_TITLES.length;
      title = SPOTLIGHT_TITLES[currentSpotlightIndex];
    } else if (typeof titleOrIndex === 'string') {
      const idx = SPOTLIGHT_TITLES.indexOf(titleOrIndex);
      if (idx !== -1) currentSpotlightIndex = idx;
      title = titleOrIndex;
    }

    const movie = await fetchMovieByTitle(title);
    if (!movie) return;
    activeSpotlightMovie = movie;

    const contentEl = document.getElementById('spotlight-content');
    const backdropEl = document.getElementById('spotlight-backdrop');
    const titleEl = document.getElementById('spotlight-title');
    const yearEl = document.getElementById('spotlight-year');
    const runtimeEl = document.getElementById('spotlight-runtime');
    const imdbEl = document.getElementById('spotlight-imdb');
    const genreEl = document.getElementById('spotlight-genre');
    const plotEl = document.getElementById('spotlight-plot');
    const btnDetails = document.getElementById('spotlight-btn-details');
    const btnFav = document.getElementById('spotlight-btn-fav');
    const favLabel = document.getElementById('spotlight-fav-label');

    // Transição suave de fade out
    if (contentEl) contentEl.style.opacity = '0.2';
    if (backdropEl) backdropEl.style.opacity = '0.2';

    setTimeout(() => {
      // Atualiza a foto de fundo cinematográfica correspondente ao filme com enquadramento inteligente
      const backdropUrl = getMovieBackdrop(movie);
      const backdropPos = getMovieBackdropPosition(movie);
      if (backdropEl) {
        backdropEl.style.backgroundImage = `url('${backdropUrl}')`;
        backdropEl.style.backgroundPosition = backdropPos;
        backdropEl.style.opacity = '1';
      }

      const btnZoomSpotlight = document.getElementById('spotlight-btn-zoom');
      if (btnZoomSpotlight) {
        btnZoomSpotlight.onclick = () => openImageLightbox(backdropUrl, `${movie.Title} (${movie.Year}) — Cena Cinematográfica`);
      }

      if (titleEl) titleEl.textContent = movie.Title;
      if (yearEl) yearEl.textContent = movie.Year;
      if (runtimeEl) runtimeEl.textContent = movie.Runtime && movie.Runtime !== 'N/A' ? movie.Runtime : '-';
      if (imdbEl) imdbEl.textContent = `★ ${movie.imdbRating || '8.7'} IMDb`;
      if (genreEl) genreEl.textContent = movie.Genre;
      if (plotEl) plotEl.textContent = movie.Plot;

      if (btnDetails) {
        btnDetails.onclick = () => openMovieModal(movie.imdbID);
      }

      const updateSpotlightFavState = () => {
        const fav = isFavorite(movie.imdbID);
        favLabel.textContent = fav ? 'Salvo nos Favoritos' : 'Adicionar aos Favoritos';
        btnFav.classList.toggle('btn-primary', fav);
        btnFav.classList.toggle('btn-outline', !fav);
      };
      updateSpotlightFavState();

      if (btnFav) {
        btnFav.onclick = () => {
          toggleFavorite(movie);
          updateSpotlightFavState();
        };
      }

      if (contentEl) contentEl.style.opacity = '1';
      renderSpotlightDots();
    }, 220);
  }

  function renderSpotlightDots() {
    const dotsContainer = document.getElementById('spotlight-dots');
    if (!dotsContainer) return;
    dotsContainer.innerHTML = '';

    SPOTLIGHT_TITLES.forEach((t, i) => {
      const dot = document.createElement('button');
      dot.className = `spotlight-dot ${i === currentSpotlightIndex ? 'active' : ''}`;
      dot.title = `Ver ${t}`;
      dot.addEventListener('click', () => {
        stopSpotlightRotation();
        loadSpotlightBanner(i);
        startSpotlightRotation();
      });
      dotsContainer.appendChild(dot);
    });
  }

  function startSpotlightRotation() {
    stopSpotlightRotation();
    const bannerEl = document.getElementById('spotlight-banner');
    if (!bannerEl || bannerEl.classList.contains('hidden')) return;
    spotlightTimer = setInterval(() => {
      currentSpotlightIndex = (currentSpotlightIndex + 1) % SPOTLIGHT_TITLES.length;
      loadSpotlightBanner(currentSpotlightIndex);
    }, SPOTLIGHT_INTERVAL);
  }

  function stopSpotlightRotation() {
    if (spotlightTimer) {
      clearInterval(spotlightTimer);
      spotlightTimer = null;
    }
  }

  // Controles do Carrossel (Anterior / Próximo)
  const spotlightPrevBtn = document.getElementById('spotlight-prev-btn');
  const spotlightNextBtn = document.getElementById('spotlight-next-btn');
  const spotlightBannerSection = document.getElementById('spotlight-banner');

  if (spotlightPrevBtn) {
    spotlightPrevBtn.addEventListener('click', () => {
      stopSpotlightRotation();
      loadSpotlightBanner(currentSpotlightIndex - 1);
      startSpotlightRotation();
    });
  }

  if (spotlightNextBtn) {
    spotlightNextBtn.addEventListener('click', () => {
      stopSpotlightRotation();
      loadSpotlightBanner(currentSpotlightIndex + 1);
      startSpotlightRotation();
    });
  }

  if (spotlightBannerSection) {
    spotlightBannerSection.addEventListener('mouseenter', stopSpotlightRotation);
    spotlightBannerSection.addEventListener('mouseleave', startSpotlightRotation);
  }

  // Cria um card de filme reutilizável (catálogo principal e títulos semelhantes)
  function createMovieCardElement(m) {
    const displayTitle = getMovieTitlePortuguese(m.Title || m.title);
    const posterSrc = getMoviePoster(m);
    const hasPoster = posterSrc && posterSrc !== 'N/A';
    const posterHtml = hasPoster
      ? `<img src="${posterSrc}" alt="${displayTitle}" class="card-poster-img img-loading" loading="lazy" decoding="async" onload="this.classList.remove('img-loading'); this.classList.add('img-loaded');" onerror="this.onerror=null; this.src='assets/images/popcorn_soda.jpg'; this.classList.remove('img-loading'); this.classList.add('img-loaded');">`
      : `<div class="poster-fallback">
           <svg viewBox="0 0 24 24" width="36" height="36" fill="currentColor">
             <path d="M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4h-4z"/>
           </svg>
           <span>Sem poster disponível</span>
         </div>`;

    const favClass = isFavorite(m.imdbID) ? 'is-favorite' : '';
    const userRating = getUserRating(m.imdbID);

    const card = document.createElement('article');
    card.className = 'movie-item-card';
    card.setAttribute('data-id', m.imdbID);
    card.dataset.poster = posterSrc || '';
    card.dataset.title = displayTitle || '';
    card.dataset.rating = String(userRating || 0);

    card.innerHTML = `
      <div class="card-poster-wrap" data-action="details">
        ${posterHtml}
        <button class="card-fav-btn ${favClass}" data-action="fav" title="Favoritar ${displayTitle}">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
          </svg>
        </button>
        <div class="card-hover-overlay">
          <button type="button" class="btn-hover-trailer" data-action="trailer" title="Assistir Trailer Oficial">
            <span class="btn-trailer-play-dot" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor">
                <path d="M8 5v14l11-7z"/>
              </svg>
            </span>
            <span>Trailer</span>
          </button>
        </div>
      </div>
      <div class="card-content">
        <h3 class="card-title" data-action="details" title="${displayTitle}">${displayTitle}</h3>
        <div class="card-meta-row">
          <span class="card-year">${m.Year}</span>
          <div class="card-stars-picker" data-id="${m.imdbID}" title="Clique para avaliar com estrelas">
            ${[1, 2, 3, 4, 5]
              .map(
                (val) =>
                  `<button type="button" class="card-star-btn ${val <= userRating ? 'active' : ''}" data-score="${val}" aria-label="Avaliar ${displayTitle} com ${val} de 5 estrelas">★</button>`
              )
              .join('')}
          </div>
          <span class="card-rating-score ${userRating ? 'rated' : ''}">${userRating ? `★ ${userRating}.0` : (m.imdbRating && m.imdbRating !== 'N/A' ? `★ ${m.imdbRating}` : '★ —')}</span>
        </div>
      </div>
    `;

    // Pré-visualização das estrelas ao passar o mouse
    const starsPicker = card.querySelector('.card-stars-picker');
    if (starsPicker) {
      const starBtns = starsPicker.querySelectorAll('.card-star-btn');
      starBtns.forEach((btn, idx) => {
        btn.addEventListener('mouseenter', () => {
          starBtns.forEach((s, i) => s.classList.toggle('hovered', i <= idx));
        });
      });
      starsPicker.addEventListener('mouseleave', () => {
        starBtns.forEach((s) => s.classList.remove('hovered'));
      });
    }

    // Eventos de clique no card
    card.addEventListener('click', (e) => {
      const target = e.target.closest('[data-action]');
      const starBtn = e.target.closest('.card-star-btn');

      if (starBtn) {
        e.stopPropagation();
        const score = parseInt(starBtn.getAttribute('data-score'), 10);
        setUserRating(m.imdbID, score);
        card.dataset.rating = String(score);
        showToast(`⭐ Você avaliou "${displayTitle}" com ${score}/5 estrelas!`, 'success');
        const starsWrap = card.querySelector('.card-stars-picker');
        if (starsWrap) {
          starsWrap.querySelectorAll('.card-star-btn').forEach((s, idx) => {
            s.classList.toggle('active', idx < score);
          });
        }
        const scoreEl = card.querySelector('.card-rating-score');
        if (scoreEl) {
          scoreEl.textContent = `★ ${score}.0`;
          scoreEl.classList.add('rated');
        }
        return;
      }

      if (e.target.closest('.card-stars-picker')) {
        e.stopPropagation();
        return;
      }

      if (target) {
        const action = target.getAttribute('data-action');
        if (action === 'fav') {
          e.stopPropagation();
          const isNowFav = toggleFavorite(m);
          target.classList.toggle('is-favorite', isNowFav);
          if (currentFilter === 'favorites') {
            renderMovies(applyFilter(activeMoviesList));
          }
        } else if (action === 'zoom') {
          e.stopPropagation();
          openImageLightbox(posterSrc, `${displayTitle} (${m.Year})`);
        } else if (action === 'trailer') {
          e.stopPropagation();
          openTrailerModal(m.Title || m.title, m.Year);
        } else if (action === 'details') {
          openMovieModal(m.imdbID);
        }
      }
    });

    return card;
  }

  // Reaproveita os cards já renderizados (mesmo filme + mesmo pôster) para evitar
  // recarregar as imagens — sem isso a grade "pisca" preta ao abrir/fechar a sidebar.
  function reconcileMovieCards(movies, targetGrid) {
    const existing = new Map();
    targetGrid.querySelectorAll(':scope > .movie-item-card[data-id]').forEach((card) => {
      existing.set(card.getAttribute('data-id'), card);
    });

    const nextCards = movies.map((m) => {
      const reused = existing.get(m.imdbID);
      if (
        reused &&
        reused.dataset.poster === (getMoviePoster(m) || '') &&
        reused.dataset.title === (getMovieTitlePortuguese(m.Title || m.title) || '') &&
        reused.dataset.rating === String(getUserRating(m.imdbID) || 0)
      ) {
        existing.delete(m.imdbID);
        const favBtn = reused.querySelector('.card-fav-btn');
        if (favBtn) favBtn.classList.toggle('is-favorite', isFavorite(m.imdbID));
        return reused;
      }
      return createMovieCardElement(m);
    });

    targetGrid.replaceChildren(...nextCards);
  }

  function renderMoviesIntoGrid(movies, targetGrid) {
    if (!targetGrid) return;
    if (!movies || movies.length === 0) {
      targetGrid.innerHTML = '';
      return;
    }
    reconcileMovieCards(movies, targetGrid);
  }

  // Renderiza Grade de Filmes
  function renderMovies(movies) {
    if (!movies || movies.length === 0) {
      moviesGrid.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }

    emptyState.classList.add('hidden');
    reconcileMovieCards(movies, moviesGrid);
  }

  function applyFilter(movies) {
    if (currentFilter === 'favorites') {
      const favIds = new Set(getFavorites().map((f) => f.imdbID));
      return getFavorites();
    }
    if (currentFilter === 'movie') {
      return movies.filter((m) => m.Type === 'movie');
    }
    if (currentFilter === 'series') {
      return movies.filter((m) => m.Type === 'series');
    }
    return movies;
  }

  // Renderiza Esqueletos de Carregamento Suaves (Skeleton Loading Shimmer)
  function renderSkeletonCards(count = 10) {
    let html = '';
    for (let i = 0; i < count; i++) {
      html += `
        <article class="movie-skeleton-card" aria-hidden="true">
          <div class="skeleton-poster skeleton-shimmer">
            <div class="skeleton-badge"></div>
          </div>
          <div class="skeleton-content">
            <div class="skeleton-line skeleton-title skeleton-shimmer"></div>
            <div class="skeleton-line skeleton-subtitle skeleton-shimmer"></div>
            <div class="skeleton-meta-row">
              <div class="skeleton-line skeleton-pill skeleton-shimmer"></div>
              <div class="skeleton-line skeleton-rating skeleton-shimmer"></div>
            </div>
          </div>
        </article>
      `;
    }
    return html;
  }

  function showLoading(show) {
    if (loadingState) loadingState.classList.add('hidden');
    if (show) {
      emptyState.classList.add('hidden');
      moviesGrid.innerHTML = renderSkeletonCards(10);
    }
  }

  // Busca e Filtros
  let debounceTimeout = null;
  searchInput.addEventListener('input', (e) => {
    const query = e.target.value.trim();
    searchClearBtn.classList.toggle('hidden', !query);

    clearTimeout(debounceTimeout);
    debounceTimeout = setTimeout(() => {
      performSearch(query);
    }, 450);
  });

  searchClearBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchClearBtn.classList.add('hidden');
    currentSearchQuery = '';
    loadInitialShowcase();
  });

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(debounceTimeout);
    performSearch(searchInput.value.trim());
  });

  async function performSearch(query) {
    const cleanQuery = (query || '').trim();
    currentSearchQuery = cleanQuery;
    clearPagination();
    if (!cleanQuery) {
      loadInitialShowcase();
      return;
    }

    // Cancela qualquer carregamento em segundo plano (ex: showcase inicial ou categoria)
    const myToken = ++catalogRequestToken;

    // Se o usuário estiver na aba Favoritos ao pesquisar, volta automaticamente para "Todos"
    if (currentFilter === 'favorites') {
      currentFilter = 'all';
      filterPills.forEach((p) => p.classList.remove('active'));
      const allPill = document.getElementById('filter-all');
      if (allPill) allPill.classList.add('active');
    }

    showLoading(true);
    hideRelatedSearchSection();
    catalogHeading.textContent = `Resultados para: "${cleanQuery}"`;
    if (catalogSubheading) catalogSubheading.classList.remove('hidden');
    catalogSubheading.textContent = `Buscando "${cleanQuery}" no catálogo DevCine e OMDb...`;

    const results = await searchMovies(cleanQuery, currentFilter);
    if (myToken !== catalogRequestToken) return;

    activeMoviesList = results;
    const filtered = applyFilter(results);
    fullMovieList = filtered;
    showLoading(false);

    if (filtered.length === 0) {
      catalogSubheading.textContent = `Nenhum título encontrado para "${cleanQuery}"`;
      renderMovies([]);
      hideRelatedSearchSection();
    } else {
      const itemsPerPage = getItemsPerPage();
      const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
      catalogSubheading.textContent =
        totalPages > 1
          ? `${filtered.length} títulos encontrados para "${cleanQuery}" — Página 1 de ${totalPages}`
          : `${filtered.length} título${filtered.length === 1 ? '' : 's'} encontrado${filtered.length === 1 ? '' : 's'} para "${cleanQuery}"`;
      renderPage(1, false);
      renderRelatedSearchMovies(filtered, cleanQuery, myToken);
    }
  }

  // Filtros (Pills)
  filterPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      filterPills.forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      currentFilter = pill.getAttribute('data-filter');

      if (currentFilter === 'favorites') {
        catalogRequestToken++;
        hideRelatedSearchSection();
        catalogHeading.textContent = 'Seus Favoritos';
        if (catalogSubheading) catalogSubheading.classList.remove('hidden');
        catalogSubheading.textContent = 'Títulos que você salvou no DevCine';
        const favs = applyFilter(activeMoviesList);
        fullMovieList = favs;
        currentPage = 1;
        renderPage(1, false);
      } else {
        if (currentSearchQuery) {
          performSearch(currentSearchQuery);
        } else if (currentFilter === 'series') {
          loadFullSeriesCatalog();
        } else {
          if (activeSidebarCategory === 'all') {
            catalogHeading.textContent = 'Filmes & Séries em Alta';
            if (catalogSubheading) {
              catalogSubheading.textContent = '';
              catalogSubheading.classList.add('hidden');
            }
            if (cachedShowcaseMovies.length > 0) {
              activeMoviesList = [...cachedShowcaseMovies];
            }
          }
          catalogRequestToken++;
          hideRelatedSearchSection();
          const filtered = applyFilter(activeMoviesList);
          fullMovieList = filtered;
          currentPage = 1;
          renderPage(1, false);
        }
      }
    });
  });

  // Botão Favoritos (no menu de perfil)
  const btnShowFavorites = document.getElementById('btn-show-favorites');
  if (btnShowFavorites) {
    btnShowFavorites.addEventListener('click', () => {
      if (profileDropdown) profileDropdown.classList.add('hidden');
      document.getElementById('filter-favs').click();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Botão Minhas Avaliações no dropdown
  const btnFilterMyReviews = document.getElementById('btn-filter-my-reviews');
  if (btnFilterMyReviews) {
    btnFilterMyReviews.addEventListener('click', () => {
      profileDropdown.classList.add('hidden');
      const allReviews = JSON.parse(localStorage.getItem('lexcine_reviews')) || {};
      const reviewedIds = Object.keys(allReviews);

      if (reviewedIds.length === 0) {
        showToast('Você ainda não avaliou nenhum filme. Escolha um para avaliar!', 'info');
        return;
      }

      const myToken = ++catalogRequestToken;
      currentSearchQuery = '';
      clearPagination();
      hideRelatedSearchSection();
      catalogHeading.textContent = 'Minhas Avaliações';
      if (catalogSubheading) catalogSubheading.classList.remove('hidden');
      catalogSubheading.textContent = 'Filmes que receberam sua nota e opinião';

      // Fetch movies that were reviewed
      showLoading(true);
      Promise.all(reviewedIds.map((id) => fetchMovieById(id))).then((results) => {
        if (myToken !== catalogRequestToken) return;
        showLoading(false);
        const valid = results.filter(Boolean);
        activeMoviesList = valid;
        fullMovieList = valid;
        renderPage(1, false);
      });
    });
  }

  // Reset de Busca no estado vazio
  const btnResetSearch = document.getElementById('btn-reset-search');
  if (btnResetSearch) {
    btnResetSearch.addEventListener('click', () => {
      searchInput.value = '';
      searchClearBtn.classList.add('hidden');
      currentSearchQuery = '';
      currentFilter = 'all';
      filterPills.forEach((p) => p.classList.remove('active'));
      const allPill = document.getElementById('filter-all');
      if (allPill) allPill.classList.add('active');
      loadInitialShowcase();
    });
  }

  // --------------------------------------------------------------------------
  // Modal de Detalhes do Filme & Avaliação
  // --------------------------------------------------------------------------
  const modalBackdrop = document.getElementById('movie-modal-backdrop');
  const modalCloseBtn = document.getElementById('modal-close-btn');

  const modalPoster = document.getElementById('modal-poster');
  const modalTitle = document.getElementById('modal-title');
  const modalYear = document.getElementById('modal-year');
  const modalRated = document.getElementById('modal-rated');
  const modalRuntime = document.getElementById('modal-runtime');
  const modalType = document.getElementById('modal-type');
  const modalGenres = document.getElementById('modal-genres');
  const modalPlot = document.getElementById('modal-plot');
  const modalDirector = document.getElementById('modal-director');
  const modalActors = document.getElementById('modal-actors');
  const modalAwards = document.getElementById('modal-awards');
  const modalBoxoffice = document.getElementById('modal-boxoffice');
  const modalScoreImdb = document.getElementById('modal-score-imdb');
  const modalScoreMeta = document.getElementById('modal-score-meta');
  const modalBtnFav = document.getElementById('modal-btn-fav');
  const modalFavText = document.getElementById('modal-fav-text');

  // Review widgets inside modal
  const modalStarsWidget = document.getElementById('modal-stars-widget');
  const modalRatingText = document.getElementById('modal-selected-rating-text');
  const userReviewForm = document.getElementById('user-review-form');
  const userReviewText = document.getElementById('user-review-text');
  const reviewsContainer = document.getElementById('reviews-container');

  let currentModalRating = 0;

  async function openMovieModal(movieOrId) {
    modalBackdrop.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    // Placeholder temporário
    modalTitle.textContent = 'Carregando detalhes...';
    modalPlot.textContent = 'Buscando informações completas...';

    let movie = null;

    if (typeof movieOrId === 'object' && movieOrId !== null) {
      movie = movieOrId;
    }

    const imdbID = typeof movieOrId === 'string' ? movieOrId : (movie?.imdbID);

    // Se temos ID, tentamos buscar detalhes adicionais (plot=full)
    if (imdbID) {
      const fetched = await fetchMovieById(imdbID);
      if (fetched) movie = fetched;
    }

    // Se não obteve via API, busca na lista local ativa ou favoritos
    if (!movie && imdbID) {
      movie = activeMoviesList.find((m) => m.imdbID === imdbID) ||
              getFavorites().find((m) => m.imdbID === imdbID);
    }

    // Se ainda for apenas um nome de filme
    if (!movie && typeof movieOrId === 'string') {
      movie = await fetchMovieByTitle(movieOrId);
    }

    if (!movie) {
      showToast('Não foi possível carregar os detalhes do filme.', 'warning');
      closeMovieModal();
      return;
    }

    await enrichMoviePortuguese(movie);
    currentModalMovie = movie;

    // Preenche dados do modal com backdrop imersivo em glass blur 3D
    modalTitle.textContent = movie.Title || 'Filme';
    const posterSrc = getMoviePoster(movie);
    modalPoster.src = posterSrc;
    modalPoster.title = 'Clique para ampliar o pôster em tela cheia';
    modalPoster.onclick = () => openImageLightbox(posterSrc, `${movie.Title} (${movie.Year})`);
    modalPoster.onerror = function() {
      this.onerror = null;
      this.src = 'assets/images/popcorn_soda.jpg';
    };

    const modalDynamicBackdrop = document.getElementById('modal-dynamic-backdrop');
    if (modalDynamicBackdrop) {
      modalDynamicBackdrop.style.backgroundImage = `url('${posterSrc}')`;
    }
    sounds.playClick();

    modalYear.textContent = movie.Year || '-';
    modalRated.textContent = movie.Rated && movie.Rated !== 'N/A' ? movie.Rated : 'L';
    modalRuntime.textContent = movie.Runtime && movie.Runtime !== 'N/A' ? movie.Runtime : '-';
    modalType.textContent = movie.Type === 'series' ? 'Série' : 'Filme';
    modalPlot.textContent = movie.Plot && movie.Plot !== 'N/A' ? movie.Plot : 'Sem sinopse disponível.';
    modalDirector.textContent = movie.Director && movie.Director !== 'N/A' ? movie.Director : 'Não informado';
    modalActors.textContent = movie.Actors && movie.Actors !== 'N/A' ? movie.Actors : 'Não informado';
    modalAwards.textContent = movie.Awards && movie.Awards !== 'N/A' ? movie.Awards : 'N/A';
    modalBoxoffice.textContent = movie.BoxOffice && movie.BoxOffice !== 'N/A' ? movie.BoxOffice : 'N/A';
    modalScoreImdb.textContent = movie.imdbRating || '-';
    modalScoreMeta.textContent = movie.Metascore || '-';

    // Gêneros
    modalGenres.innerHTML = '';
    if (movie.Genre && movie.Genre !== 'N/A') {
      movie.Genre.split(/[,•]/).forEach((g) => {
        const tag = document.createElement('span');
        tag.className = 'genre-tag';
        tag.textContent = g.trim();
        modalGenres.appendChild(tag);
      });
    }

    // Botão Favorito dentro do modal (com animação e som cintilante)
    updateModalFavButton();
    modalBtnFav.onclick = () => {
      toggleFavorite(movie);
      updateModalFavButton();
      sounds.playFavorite();
      modalBtnFav.classList.remove('fav-pulse-anim');
      void modalBtnFav.offsetWidth; // Dispara reflow para reiniciar animação
      modalBtnFav.classList.add('fav-pulse-anim');
      // Atualiza também o card se estiver na tela
      renderMovies(applyFilter(activeMoviesList));
    };

    // Botão de Aluguel na Locadora
    updateModalRentButton();

    // Avaliação prévia do usuário
    const movieIdentifier = movie.imdbID || movie.Title;
    currentModalRating = getUserRating(movieIdentifier) || 0;
    renderModalStars(currentModalRating);

    // Carrega avaliações salvas
    loadModalReviews(movieIdentifier);
    userReviewText.value = '';
  }

  function updateModalFavButton() {
    if (!currentModalMovie) return;
    const fav = isFavorite(currentModalMovie.imdbID);
    modalFavText.textContent = fav ? 'Remover dos Favoritos' : 'Salvar nos Favoritos';
    modalBtnFav.classList.toggle('btn-primary', fav);
    modalBtnFav.classList.toggle('btn-outline', !fav);
  }

  const modalBtnRent = document.getElementById('modal-btn-rent');
  const modalRentText = document.getElementById('modal-rent-text');

  function updateModalRentButton() {
    if (!currentModalMovie || !modalBtnRent || !currentUser) return;
    const isRented = isMovieCurrentlyRented(currentUser.username, currentModalMovie.imdbID);

    // Remove aviso anterior de reembolso se houver
    const oldNotice = document.getElementById('modal-refund-notice-box');
    if (oldNotice) oldNotice.remove();

    if (isRented) {
      if (modalRentText) modalRentText.textContent = 'Assistir Filme Alugado';
      modalBtnRent.classList.add('already-rented');
      const rentedTitle = currentModalMovie.Title || isRented.title;
      const rentedYear = currentModalMovie.Year || isRented.year;
      modalBtnRent.onclick = () => {
        closeMovieModal();
        openTrailerModal(rentedTitle, rentedYear);
      };

      const refundInfo = isRentalEligibleForRefund(isRented);
      if (refundInfo.eligible) {
        const noticeBox = document.createElement('div');
        noticeBox.id = 'modal-refund-notice-box';
        noticeBox.className = 'modal-refund-notice';
        noticeBox.innerHTML = `
          <span style="font-size: 1.1rem;">⏱️</span>
          <div style="flex: 1;">
            <strong style="color: #fff; display: block; font-size: 0.82rem;">Garantia de 30 Minutos:</strong>
            <span>Reembolso integral disponível: <strong class="refund-timer-val" data-rented="${isRented.rented_at}" data-rental-id="${isRented.id}">${refundInfo.countdown}</strong></span>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="btn-modal-direct-refund" style="border-color: #38bdf8; color: #38bdf8; padding: 4px 10px; font-size: 0.76rem; border-radius: var(--radius-pill); white-space: nowrap;">
            💰 Reembolsar
          </button>
        `;
        if (modalBtnRent.parentElement) {
          modalBtnRent.parentElement.appendChild(noticeBox);
        }

        const btnDirRef = noticeBox.querySelector('#btn-modal-direct-refund');
        if (btnDirRef) {
          btnDirRef.addEventListener('click', (e) => {
            e.stopPropagation();
            if (confirm(`Deseja cancelar a locação e receber o reembolso de R$ ${Number(isRented.price || DEFAULT_RENTAL_PRICE).toFixed(2)} imediatamente na sua carteira digital?`)) {
              const res = refundRentedMovie(currentUser.username, isRented.id);
              if (res.success) {
                showToast(res.message, 'success');
                syncLocadoraUI();
                updateModalRentButton();
              } else {
                showToast(res.message, 'warning');
              }
            }
          });
        }
      }
    } else {
      const benefits = getRentalPlanBenefits(currentUser.username);
      if (benefits.isSubscriber) {
        if (modalRentText) modalRentText.textContent = `Alugar Grátis • ${benefits.shortPlanName} (${benefits.durationLabel})`;
        modalBtnRent.classList.add('sub-free-rent');
      } else {
        if (modalRentText) modalRentText.textContent = `Alugar por R$ ${DEFAULT_RENTAL_PRICE.toFixed(2).replace('.', ',')} (3 dias)`;
        modalBtnRent.classList.remove('sub-free-rent');
      }
      modalBtnRent.classList.remove('already-rented');
      modalBtnRent.onclick = () => {
        openRentConfirmModal(currentModalMovie);
      };
    }
  }

  function closeMovieModal() {
    modalBackdrop.classList.add('hidden');
    document.body.style.overflow = '';
    currentModalMovie = null;
  }

  if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeMovieModal);
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeMovieModal();
  });

  // --------------------------------------------------------------------------
  // Modal de Trailer Integrado com YouTube
  // --------------------------------------------------------------------------
  const modalBtnTrailer = document.getElementById('modal-btn-trailer');
  const trailerModalBackdrop = document.getElementById('trailer-modal-backdrop');
  const trailerModalClose = document.getElementById('trailer-modal-close');
  const trailerModalTitle = document.getElementById('trailer-modal-title');
  const trailerYoutubeIframe = document.getElementById('trailer-youtube-iframe');
  const trailerYoutubeExternalLink = document.getElementById('trailer-youtube-external-link');

  const TRAILER_MAP = {
    'interstellar': 'UpGFBQOrZmQ',
    'interestelar': 'UpGFBQOrZmQ',
    'inception': 'R_VX0e0PX90',
    'a origem': 'R_VX0e0PX90',
    'the dark knight': 'oFJ7Yry2p18',
    'batman: o cavaleiro das trevas': 'oFJ7Yry2p18',
    'oppenheimer': 'F3OxA9Cz17A',
    'dune: part two': 'RK1xTZi9wb4',
    'duna: parte 2': 'RK1xTZi9wb4',
    'dune': 'RK1xTZi9wb4',
    'gladiator': 'M0_pY2-48CQ',
    'gladiador': 'M0_pY2-48CQ',
    'fight club': 'Fs0-4NLSO2Y',
    'clube da luta': 'Fs0-4NLSO2Y',
    'se7en': 'dGzGUQ2CDzQ',
    'seven': 'dGzGUQ2CDzQ',
    'se7en: os sete crimes capitais': 'dGzGUQ2CDzQ',
    'seven: os sete crimes capitais': 'dGzGUQ2CDzQ',
    'seven - os sete crimes capitais': 'dGzGUQ2CDzQ',
    'os sete crimes capitais': 'dGzGUQ2CDzQ',
    "harry potter and the sorcerer's stone": 'o9Y03GaOCuo',
    'harry potter e a pedra filosofal': 'o9Y03GaOCuo',
    'harry potter': 'o9Y03GaOCuo',
    'star wars: episode iv - a new hope': 'DM_DSnkHza4',
    'star wars: uma nova esperança': 'DM_DSnkHza4',
    'star wars': 'DM_DSnkHza4',
    'pulp fiction': 'mLB0yWU2i90',
    'the matrix': 'mPYfd6PCmYY',
    'matrix': 'mPYfd6PCmYY',
    'avatar: the way of water': 'x5pZI-DmtrE',
    'avatar: o caminho da água': 'x5pZI-DmtrE',
    'spider-man: no way home': 'CyiiEJRZjSU',
    'homem-aranha: sem volta para casa': 'CyiiEJRZjSU',
    'avengers: endgame': 'TcBtFtkQFiU',
    'vingadores: ultimato': 'TcBtFtkQFiU',
    'the godfather': 'UaVTIH8mujA',
    'o poderoso chefão': 'UaVTIH8mujA',
    'the shawshank redemption': 'Y22NgkErOAk',
    'um sonho de liberdade': 'Y22NgkErOAk',
    'forrest gump': 'vDY_uZAaU7g',
    'titanic': 'w2p9UR9LE1Y',
    'the lord of the rings: the fellowship of the ring': '_nZdmwHrcnw',
    'o senhor dos anéis: a sociedade do anel': '_nZdmwHrcnw',
    'parasite': 'xFCrQy5IXI0',
    'parasita': 'xFCrQy5IXI0',
    'whiplash': 'iTgk3WbTErk',
    'joker': 'zAGVQLHvwOY',
    'coringa': 'zAGVQLHvwOY',
    'blade runner 2049': 'etyq4YA_oZ8',
    'spirited away': 'ByXuk9QqQkk',
    'a viagem de chihiro': 'ByXuk9QqQkk',
    'django unchained': 'tivv135aGbc',
    'django livre': 'tivv135aGbc',
    'the batman': 'IB4Tkgo8_Lc',
    'inglourious basterds': 'w1O5LThfp7w',
    'bastardos inglórios': 'w1O5LThfp7w',
    'the prestige': '7hn72YKKxt8',
    'o grande truque': '7hn72YKKxt8',
    'shutter island': 'gL4rP2prdfg',
    'ilha do medo': 'gL4rP2prdfg',
    'goodfellas': '2ilzidi_J8Q',
    'os bons companheiros': '2ilzidi_J8Q',
    'back to the future': 'R894dvwNo4w',
    'de volta para o futuro': 'R894dvwNo4w',
    'jurassic park': 'ccuMLmZRd5g',
    'the wolf of wall street': 'sSbxgk5IEMU',
    'o lobo de wall street': 'sSbxgk5IEMU',
    'the silence of the lambs': '8Qsq6DrYDxE',
    'o silêncio dos inocentes': '8Qsq6DrYDxE',
    'leon: the professional': 'aNQqoExfQsg',
    'top gun: maverick': '7aOCYTflp8o',
    'john wick: chapter 4': 'gZtmzT9Wgrw',
    'spider-man: into the spider-verse': 'SS6ABPkfmBE',
    'homem-aranha: no aranhaverso': 'SS6ABPkfmBE',
    'coco': 'iLmZZV-Nkuk',
    'viva - a vida é uma festa': 'iLmZZV-Nkuk',
    'wall-e': 'm5_lIuBXKWk',
    'alien': 'IPMxNH2sz7E',
    'the shining': 'FZQvIJxG9Xs',
    'o iluminado': 'FZQvIJxG9Xs',
    'get out': 'mDGV5UucTu8',
    'corra!': 'mDGV5UucTu8',
    'hereditary': 'Ui13PlmyZhQ',
    'hereditário': 'Ui13PlmyZhQ',
    'breaking bad': '2ir8eLkz2tQ',
    'game of thrones': 'KPLWWIOCOOQ',
    'stranger things': 'RMmGQNNl164',
    'the last of us': 'IcR-6y3Q9XI',
    'severance': 'ewAXa9LJxxw',
    'chernobyl': 'o2YGWLQELhE',
    'everything everywhere all at once': 'D6hD2bjEtSQ',
    'tudo em todo o lugar ao mesmo tempo': 'D6hD2bjEtSQ',
    'la la land': 'UD-Cb2yeAPA',
    "schindler's list": 'GAf0nGq_FXQ',
    'a lista de schindler': 'GAf0nGq_FXQ',
    'saving private ryan': 'WdHJ_nLRjIA',
    'o resgate do soldado ryan': 'WdHJ_nLRjIA',
    'the departed': 'iojhqm0JTW4',
    'os infiltrados': 'iojhqm0JTW4',
    'memento': 'sHRiMXd5fos',
    'amnesia': 'sHRiMXd5fos',
    'the truman show': 's5Jc-7MYGhY',
    'o show de truman': 's5Jc-7MYGhY',
    'mad max: fury road': 'cNQGfWtaKLI',
    'mad max: estrada da fúria': 'cNQGfWtaKLI',
    'the green mile': 'Ki4haFrqSrw',
    'à espera de um milagre': 'Ki4haFrqSrw',
    'city of god': 'S42Hl1V9lLw',
    'cidade de deus': 'S42Hl1V9lLw',
    'your name.': '8C9TyQSvuUo',
    'princess mononoke': '4OiMOHRDs14',
    'princesa mononoke': '4OiMOHRDs14',
    'no country for old men': '38A__WT3-o0',
    'onde os fracos não têm vez': '38A__WT3-o0',
    'catch me if you can': 's-7pyIxz8Qg',
    'prenda-me se for capaz': 's-7pyIxz8Qg',
    'deadpool & wolverine': 'dEbe0rS4Z2A',
    'guardians of the galaxy': '5UVaA6SGRZA',
    'guardiões da galáxia': '5UVaA6SGRZA',
    'iron man': 'Xn7_WXDftQg',
    'homem de ferro': 'Xn7_WXDftQg',
    'the grand budapest hotel': 'sF7hAbQR7kk',
    'o grande hotel budapeste': 'sF7hAbQR7kk',
    'amélie': 'clAWZ_3o5yo',
    'o fabuloso destino de amélie poulain': 'clAWZ_3o5yo',
    'kill bill: vol. 1': '_J4Ufh8K390',
    'terminator 2: judgment day': 'CRRlbK5w8AE',
    'exterminador do futuro 2': 'CRRlbK5w8AE',
    'transformers': '4UMxTqfZC-0',
    'transformers: revenge of the fallen': 'fnXzKwUgDhg',
    'transformers: a vingança dos derrotados': 'fnXzKwUgDhg',
    'transformers: dark of the moon': '3H8bnKdf654',
    'transformers: o lado oculto da lua': '3H8bnKdf654',
    'transformers: age of extinction': 'dYDGqmxMZFI',
    'transformers: a era da extinção': 'dYDGqmxMZFI',
    'transformers: the last knight': 'AntcyqJ6nxk',
    'transformers: o último cavaleiro': 'AntcyqJ6nxk',
    'bumblebee': 'lcwmDAYt22k',
    'transformers: rise of the beasts': 'itnqEauWQZM',
    'transformers: o despertar das feras': 'itnqEauWQZM',
    'transformers one': 'u2NuUWuwPCM',
    'transformers: o início': 'u2NuUWuwPCM'
  };

  const YOUTUBE_API_KEY = 'AIzaSyCYA1SFX8EF35mTU3Hsh_KCgIxgVs2Fkzc';
  const YOUTUBE_CACHE = {};

  const STRICT_OFFICIAL_CHANNELS = [
    'warner bros. pictures brasil', 'warner play', 'warner bros. brasil', 'universal pictures brasil',
    'walt disney studios br', 'paramount brasil', 'sony pictures brasil', 'ingresso.com', 'netflix brasil',
    'prime video brasil', '20th century studios brasil', 'paris filmes', 'diamond films brasil', 'max brasil',
    'hbo max brasil', 'apple tv brasil', 'marvel brasil', 'star+ brasil', 'filmier trailers', 'playarte pictures',
    'fã de cinema', 'imagem filmes'
  ];

  async function getYouTubeVideoId(title, year) {
    if (!title) return 'UpGFBQOrZmQ';

    const cacheKey = `${title.toLowerCase().trim()}_${year || ''}`;
    if (YOUTUBE_CACHE[cacheKey]) {
      return YOUTUBE_CACHE[cacheKey];
    }

    // 1. Procura no mapa verificado PT-BR por correspondência exata
    const norm = title.toLowerCase().trim();
    if (TRAILER_MAP[norm]) {
      YOUTUBE_CACHE[cacheKey] = TRAILER_MAP[norm];
      return TRAILER_MAP[norm];
    }

    // 2. Procura no mapa por correspondência segura (sub-string em ambas as direções)
    if (norm.length >= 3) {
      const cleanNorm = norm.replace(/[^a-z0-9]/g, '');
      for (const [key, id] of Object.entries(TRAILER_MAP)) {
        const cleanKey = key.replace(/[^a-z0-9]/g, '');
        if (cleanNorm === cleanKey || (cleanNorm.length >= 4 && cleanKey.length >= 4 && (cleanNorm.includes(cleanKey) || cleanKey.includes(cleanNorm)))) {
          YOUTUBE_CACHE[cacheKey] = id;
          return id;
        }
      }
    }

    // 3. Busca dinâmica em tempo real prioritariamente em versão dublada / legendada PT-BR oficial
    try {
      const query = `${title} ${year || ''} trailer oficial legendado dublado brasil`;
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(query)}&type=video&videoEmbeddable=true&relevanceLanguage=pt&regionCode=BR&maxResults=5&key=${YOUTUBE_API_KEY}`;
      const res = await fetch(url);
      const data = await res.json();

      if (data && data.items && data.items.length > 0) {
        const bestItem = data.items.find(item => {
          const ch = (item.snippet.channelTitle || '').toLowerCase();
          const t = (item.snippet.title || '').toLowerCase();
          const isOfficialChannel = STRICT_OFFICIAL_CHANNELS.some(soc => ch.includes(soc));
          const isPtBr = t.includes('legendado') || t.includes('dublado') || ch.includes('brasil') || ch.includes('ingresso');
          const isFan = t.includes('fan made') || t.includes('concept') || t.includes('fan edit') || t.includes('cover') || ch.includes('dublagem digital');
          return isOfficialChannel && isPtBr && !isFan;
        }) || data.items.find(item => {
          const ch = (item.snippet.channelTitle || '').toLowerCase();
          const t = (item.snippet.title || '').toLowerCase();
          const isPtBr = t.includes('legendado') || t.includes('dublado') || ch.includes('brasil') || ch.includes('ingresso');
          const isFan = t.includes('fan made') || t.includes('concept') || t.includes('fan edit') || t.includes('cover');
          return isPtBr && !isFan;
        }) || data.items[0];

        const videoId = bestItem.id.videoId;
        YOUTUBE_CACHE[cacheKey] = videoId;
        return videoId;
      }
    } catch (err) {
      console.warn('Erro ao consultar YouTube Data API v3:', err);
    }

    return null;
  }

  const trailerTogglePip = document.getElementById('trailer-toggle-pip');
  const pipBtnText = document.getElementById('pip-btn-text');
  const trailerLoader = document.getElementById('trailer-loader');
  const trailerBtnCopyLink = document.getElementById('trailer-btn-copy-link');
  const trailerBtnRentNow = document.getElementById('trailer-btn-rent-now');
  const spotlightBtnTrailer = document.getElementById('spotlight-btn-trailer');
  let currentTrailerMovie = null;

  async function openTrailerModal(title, year) {
    if (!title) return;

    currentTrailerMovie = { title, year };
    if (trailerModalTitle) trailerModalTitle.textContent = `${title} (${year || 'Trailer'})`;

    if (trailerModalBackdrop) {
      trailerModalBackdrop.classList.remove('hidden');
      trailerModalBackdrop.classList.remove('pip-mode');
      if (pipBtnText) pipBtnText.textContent = 'Minimizar';
      document.body.style.overflow = 'hidden';
    }

    if (trailerLoader) trailerLoader.classList.remove('hidden');

    const videoId = await getYouTubeVideoId(title, year);
    const searchQuery = `${title} ${year || ''} trailer oficial dublado brasil`;
    const externalUrl = videoId
      ? `https://www.youtube.com/watch?v=${videoId}`
      : `https://www.youtube.com/results?search_query=${encodeURIComponent(searchQuery)}`;

    if (trailerModalTitle) trailerModalTitle.textContent = `${title} (${year || 'Trailer Oficial'})`;
    if (trailerYoutubeExternalLink) trailerYoutubeExternalLink.href = externalUrl;

    const embedUrl = videoId 
      ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&vq=hd1080&hd=1&playsinline=1&enablejsapi=1`
      : `https://www.youtube-nocookie.com/embed?listType=search&list=${encodeURIComponent(searchQuery)}&autoplay=1&vq=hd1080&hd=1`;

    if (trailerYoutubeIframe) {
      trailerYoutubeIframe.onload = () => {
        if (trailerLoader) trailerLoader.classList.add('hidden');
      };
      trailerYoutubeIframe.src = embedUrl;
    }
  }

  function closeTrailerModal() {
    if (trailerModalBackdrop) {
      trailerModalBackdrop.classList.add('hidden');
      trailerModalBackdrop.classList.remove('pip-mode');
      if (pipBtnText) pipBtnText.textContent = 'Minimizar';
      if (trailerYoutubeIframe) trailerYoutubeIframe.src = '';
      const isMovieModalOpen = modalBackdrop && !modalBackdrop.classList.contains('hidden');
      if (!isMovieModalOpen) {
        document.body.style.overflow = '';
      }
    }
  }

  if (trailerTogglePip) {
    trailerTogglePip.addEventListener('click', () => {
      if (!trailerModalBackdrop) return;
      const isPip = trailerModalBackdrop.classList.toggle('pip-mode');
      if (pipBtnText) {
        pipBtnText.textContent = isPip ? 'Expandir' : 'Minimizar';
      }
      if (isPip) {
        const isMovieModalOpen = modalBackdrop && !modalBackdrop.classList.contains('hidden');
        if (!isMovieModalOpen) document.body.style.overflow = '';
        showToast('🗗 Modo Flutuante ativado! Continue explorando os filmes enquanto assiste.', 'info');
      } else {
        document.body.style.overflow = 'hidden';
      }
    });
  }

  if (trailerBtnCopyLink) {
    trailerBtnCopyLink.addEventListener('click', () => {
      const url = trailerYoutubeExternalLink?.href || window.location.href;
      navigator.clipboard?.writeText(url).then(() => {
        showToast('🔗 Link do trailer copiado para a área de transferência!', 'success');
      }).catch(() => {});
    });
  }

  if (trailerBtnRentNow) {
    trailerBtnRentNow.addEventListener('click', () => {
      closeTrailerModal();
      if (currentTrailerMovie) {
        const movieObj = (typeof fullMovieList !== 'undefined' ? fullMovieList : []).find(m => m.Title.toLowerCase() === currentTrailerMovie.title.toLowerCase()) || currentModalMovie;
        if (movieObj) {
          openMovieModal(movieObj.imdbID);
        } else {
          showToast(`🍿 Abrindo detalhes de "${currentTrailerMovie.title}" para locação...`, 'info');
        }
      }
    });
  }

  if (spotlightBtnTrailer) {
    spotlightBtnTrailer.addEventListener('click', () => {
      if (activeSpotlightMovie) {
        openTrailerModal(activeSpotlightMovie.Title, activeSpotlightMovie.Year);
      }
    });
  }

  if (modalBtnTrailer) {
    modalBtnTrailer.addEventListener('click', () => {
      if (currentModalMovie) {
        openTrailerModal(currentModalMovie.Title, currentModalMovie.Year);
      }
    });
  }

  if (trailerModalClose) trailerModalClose.addEventListener('click', closeTrailerModal);
  if (trailerModalBackdrop) {
    trailerModalBackdrop.addEventListener('click', (e) => {
      if (e.target === trailerModalBackdrop && !trailerModalBackdrop.classList.contains('pip-mode')) {
        closeTrailerModal();
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (rouletteModalBackdrop && !rouletteModalBackdrop.classList.contains('hidden')) {
        closeRouletteModal();
      } else if (trailerModalBackdrop && !trailerModalBackdrop.classList.contains('hidden')) {
        closeTrailerModal();
      } else if (modalBackdrop && !modalBackdrop.classList.contains('hidden')) {
        closeMovieModal();
      }
    }
  });

  // --------------------------------------------------------------------------
  // ROLETA CINÉFILA & RECOMENDADOR POR HUMOR ("O Que Assistir Hoje?")
  // Curadoria precisa por humor + controle anti-repetição (Shuffle Bag)
  // --------------------------------------------------------------------------
  // Catálogo curado agora vive em ./recommender-movies.js (compartilhado com a landing)

  const btnDashRoulette = document.getElementById('btn-dash-roulette');
  const rouletteModalBackdrop = document.getElementById('roulette-modal-backdrop');
  const rouletteModalClose = document.getElementById('roulette-modal-close');
  const tabRouletteMood = document.getElementById('tab-roulette-mood');
  const tabRouletteReel = document.getElementById('tab-roulette-reel');
  const panelRouletteMood = document.getElementById('panel-roulette-mood');
  const panelRouletteReel = document.getElementById('panel-roulette-reel');
  const btnTriggerMoodPick = document.getElementById('btn-trigger-mood-pick');
  const btnSpinRoulette = document.getElementById('btn-spin-roulette');
  const rouletteResultCard = document.getElementById('roulette-result-card');
  const rouletteReelStrip = document.getElementById('roulette-reel-strip');
  const confettiCanvas = document.getElementById('roulette-confetti-canvas');

  let selectedMood = 'mindfuck';
  let selectedTime = 'any';
  let currentResultMovie = null;
  const shownMoodHistory = new Map(); // `${mood}__${time}` -> Set(imdbID)
  const shownReelHistory = new Set();
  const recommenderPosterCache = new Map();

  async function resolveRecommenderPoster(movie) {
    if (!movie) return 'assets/images/popcorn_soda.jpg';
    if (movie.poster && movie.poster.trim()) return movie.poster;
    if (recommenderPosterCache.has(movie.imdbID)) return recommenderPosterCache.get(movie.imdbID);

    const pooled = catalogMoviePool.get(movie.imdbID);
    if (pooled) {
      const p = getMoviePoster(pooled);
      if (p && !p.includes('popcorn_soda.jpg')) {
        recommenderPosterCache.set(movie.imdbID, p);
        movie.poster = p;
        return p;
      }
    }

    try {
      const data = await fetchOmdbWithFallback(`i=${encodeURIComponent(movie.imdbID)}&plot=short`);
      if (data) {
        const enriched = await enrichMoviePortuguese(data);
        registerMoviesInPool([enriched]);
        const p = getMoviePoster(enriched);
        if (p && !p.includes('popcorn_soda.jpg')) {
          recommenderPosterCache.set(movie.imdbID, p);
          movie.poster = p;
          return p;
        }
      }
    } catch (e) {}
    return 'assets/images/popcorn_soda.jpg';
  }

  function openRouletteModal(defaultTab = 'mood') {
    if (!rouletteModalBackdrop) return;
    rouletteModalBackdrop.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    switchRouletteTab(defaultTab);
    buildReelStrip();
  }

  function closeRouletteModal() {
    if (!rouletteModalBackdrop) return;
    rouletteModalBackdrop.classList.add('hidden');
    const isMovieModalOpen = modalBackdrop && !modalBackdrop.classList.contains('hidden');
    if (!isMovieModalOpen) document.body.style.overflow = '';
  }

  function switchRouletteTab(tab) {
    if (tab === 'mood') {
      tabRouletteMood?.classList.add('active');
      tabRouletteReel?.classList.remove('active');
      panelRouletteMood?.classList.remove('hidden');
      panelRouletteReel?.classList.add('hidden');
    } else {
      tabRouletteMood?.classList.remove('active');
      tabRouletteReel?.classList.add('active');
      panelRouletteMood?.classList.add('hidden');
      panelRouletteReel?.classList.remove('hidden');
      buildReelStrip();
    }
  }

  document.querySelectorAll('.mood-card').forEach((card) => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.mood-card').forEach((c) => c.classList.remove('selected'));
      card.classList.add('selected');
      selectedMood = card.getAttribute('data-mood') || 'mindfuck';
    });
  });

  document.querySelectorAll('.time-pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.time-pill-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedTime = btn.getAttribute('data-time') || 'any';
    });
  });

  function pickMovieByMood() {
    // 1. Filtra estritamente pela categoria de humor escolhida
    let pool = RECOMMENDER_MOVIES.filter((m) => m.moods.includes(selectedMood));

    // 2. Filtra com precisão pela duração escolhida (Curto < 1h40 = <= 100 min, Épico > 2h = > 120 min)
    if (selectedTime === 'short') {
      const shortPool = pool.filter((m) => m.durationMinutes <= 100);
      if (shortPool.length > 0) {
        pool = shortPool;
      } else {
        const nearShortPool = pool.filter((m) => m.durationMinutes <= 110);
        if (nearShortPool.length > 0) pool = nearShortPool;
      }
    } else if (selectedTime === 'long') {
      const longPool = pool.filter((m) => m.durationMinutes > 120);
      if (longPool.length > 0) pool = longPool;
    }

    if (pool.length === 0) pool = RECOMMENDER_MOVIES;

    // 3. Shuffle Bag anti-repetição: não repete nenhum filme até passar por todos da categoria!
    const historyKey = `${selectedMood}__${selectedTime}`;
    if (!shownMoodHistory.has(historyKey)) {
      shownMoodHistory.set(historyKey, new Set());
    }
    const seenSet = shownMoodHistory.get(historyKey);
    let unseen = pool.filter((m) => !seenSet.has(m.imdbID));

    if (unseen.length === 0) {
      seenSet.clear();
      unseen = pool.filter((m) => !currentResultMovie || m.imdbID !== currentResultMovie.imdbID);
      if (unseen.length === 0) unseen = pool;
    }

    const chosen = unseen[Math.floor(Math.random() * unseen.length)];
    seenSet.add(chosen.imdbID);

    const matchScores = [96, 97, 98, 99];
    const matchScore = matchScores[Math.floor(Math.random() * matchScores.length)];
    displayRouletteResult(chosen, `${matchScore}% Match com seu Humor`);
    fireConfetti();
  }

  function displayRouletteResult(movie, badgeText = 'Recomendado para Você') {
    if (!rouletteResultCard) return;
    currentResultMovie = movie;

    const posterEl = document.getElementById('result-poster');
    const badgeEl = document.getElementById('result-match-badge');
    const titleEl = document.getElementById('result-title');
    const yearEl = document.getElementById('result-year');
    const runtimeEl = document.getElementById('result-runtime');
    const ratingEl = document.getElementById('result-rating');
    const genreEl = document.getElementById('result-genre');
    const blurbEl = document.getElementById('result-blurb');

    if (posterEl) {
      const initialPoster = movie.poster || recommenderPosterCache.get(movie.imdbID) || 'assets/images/popcorn_soda.jpg';
      posterEl.src = initialPoster;
      posterEl.alt = movie.title;
      if (!movie.poster) {
        const targetId = movie.imdbID;
        resolveRecommenderPoster(movie).then((resolvedUrl) => {
          if (currentResultMovie && currentResultMovie.imdbID === targetId && posterEl) {
            posterEl.src = resolvedUrl;
          }
        });
      }
    }
    const badgeTextEl = document.getElementById('result-match-text');
    if (badgeTextEl) {
      badgeTextEl.textContent = badgeText;
    } else if (badgeEl) {
      badgeEl.innerHTML = `
        <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
        </svg>
        <span id="result-match-text">${badgeText}</span>
      `;
    }
    if (titleEl) titleEl.textContent = movie.title;
    if (yearEl) yearEl.textContent = movie.year;
    if (runtimeEl) runtimeEl.textContent = movie.runtime;
    if (ratingEl) ratingEl.textContent = movie.rating;
    if (genreEl) genreEl.textContent = movie.genre;
    if (blurbEl) blurbEl.textContent = movie.blurb;

    rouletteResultCard.classList.remove('hidden');
    rouletteResultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // Filmes usados na fita visual da Roleta 3D (todos com pôsteres oficiais)
  let reelPool = [];
  let isSpinning = false;
  let reelPostersHydrated = false;

  function buildReelStrip() {
    if (!rouletteReelStrip) return;
    if (reelPool.length === 0) {
      // Seleciona 18 títulos variados (3 de cada humor) para a roleta 3D
      const moodsOrder = ['mindfuck', 'action', 'funny', 'cry', 'thriller', 'magic'];
      const pickedIds = new Set();
      moodsOrder.forEach((mood) => {
        const byMood = RECOMMENDER_MOVIES.filter((m) => m.moods.includes(mood) && !pickedIds.has(m.imdbID));
        byMood.slice(0, 3).forEach((m) => {
          pickedIds.add(m.imdbID);
          reelPool.push(m);
        });
      });
    }

    if (rouletteReelStrip.children.length === 0) {
      const fullReel = [];
      for (let r = 0; r < 5; r++) {
        fullReel.push(...reelPool);
      }

      rouletteReelStrip.innerHTML = fullReel
        .map(
          (m, idx) => `
        <div class="reel-item" data-index="${idx}" data-imdb="${m.imdbID}" data-title="${m.title}">
          <img src="${m.poster || recommenderPosterCache.get(m.imdbID) || 'assets/images/popcorn_soda.jpg'}" alt="${m.title}" loading="lazy">
          <span class="reel-item-title">${m.title}</span>
        </div>
      `
        )
        .join('');
    }

    // Carrega pôsteres HD reais da OMDb para os filmes da roleta sem imagem local
    if (!reelPostersHydrated) {
      reelPostersHydrated = true;
      reelPool.forEach((m) => {
        if (!m.poster) {
          resolveRecommenderPoster(m).then((url) => {
            if (!url || url.includes('popcorn_soda.jpg')) return;
            rouletteReelStrip.querySelectorAll(`.reel-item[data-imdb="${m.imdbID}"] img`).forEach((img) => {
              img.src = url;
            });
          });
        }
      });
    }
  }

  function spinReel() {
    if (isSpinning || !rouletteReelStrip) return;
    isSpinning = true;
    buildReelStrip();

    if (btnSpinRoulette) {
      btnSpinRoulette.disabled = true;
      btnSpinRoulette.style.opacity = '0.7';
      btnSpinRoulette.innerHTML = `
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" class="spin-icon-anim">
          <line x1="12" y1="2" x2="12" y2="6"></line>
          <line x1="12" y1="18" x2="12" y2="22"></line>
          <line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line>
          <line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line>
          <line x1="2" y1="12" x2="6" y2="12"></line>
          <line x1="18" y1="12" x2="22" y2="12"></line>
          <line x1="4.93" y1="19.07" x2="7.76" y2="16.24"></line>
          <line x1="16.24" y1="7.76" x2="19.07" y2="4.93"></line>
        </svg>
        <span>Sorteando Filme...</span>
      `;
    }

    // Anti-repetição na roleta 3D
    let unseenIndices = reelPool
      .map((m, idx) => ({ m, idx }))
      .filter(({ m }) => !shownReelHistory.has(m.imdbID));

    if (unseenIndices.length === 0) {
      shownReelHistory.clear();
      unseenIndices = reelPool
        .map((m, idx) => ({ m, idx }))
        .filter(({ m }) => !currentResultMovie || m.imdbID !== currentResultMovie.imdbID);
    }

    const picked = unseenIndices[Math.floor(Math.random() * unseenIndices.length)];
    const randomIndex = picked ? picked.idx : 0;
    const winner = reelPool[randomIndex];
    shownReelHistory.add(winner.imdbID);

    // Reseta a posição antes de girar novamente para a animação sempre fluir para frente
    rouletteReelStrip.style.transition = 'none';
    rouletteReelStrip.style.transform = 'translateX(0px)';
    void rouletteReelStrip.offsetWidth;

    const itemWidth = 132;
    const stopIndex = reelPool.length * 3 + randomIndex;
    const offset = stopIndex * itemWidth;

    rouletteReelStrip.style.transition = 'transform 4.5s cubic-bezier(0.12, 0.8, 0.2, 1)';
    rouletteReelStrip.style.transform = `translateX(-${offset}px)`;

    // Efeitos sonoros rítmicos de rotação da roleta
    let tickCount = 0;
    const spinInterval = setInterval(() => {
      tickCount++;
      sounds.playRouletteTick(1 + (tickCount % 5) * 0.12);
      if (tickCount >= 18) clearInterval(spinInterval);
    }, 180);

    setTimeout(() => {
      clearInterval(spinInterval);
      isSpinning = false;
      displayRouletteResult(winner, 'Sorteado pela Roleta Cinéfila!');
      sounds.playCelebration();
      fireConfetti();

      if (btnSpinRoulette) {
        btnSpinRoulette.disabled = false;
        btnSpinRoulette.style.opacity = '1';
        btnSpinRoulette.innerHTML = `
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/>
          </svg>
          <span>Girar Novamente</span>
        `;
      }
    }, 4600);
  }

  function fireConfetti() {
    if (!confettiCanvas) return;
    const ctx = confettiCanvas.getContext('2d');
    const width = (confettiCanvas.width = confettiCanvas.offsetWidth || 600);
    const height = (confettiCanvas.height = confettiCanvas.offsetHeight || 400);

    const particles = [];
    const colors = ['#f59e0b', '#ef4444', '#38bdf8', '#10b981', '#c084fc', '#ffffff'];

    for (let i = 0; i < 45; i++) {
      particles.push({
        x: width / 2,
        y: height / 2 - 40,
        vx: (Math.random() - 0.5) * 10,
        vy: (Math.random() - 0.8) * 12,
        size: Math.random() * 7 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * 360,
        vr: (Math.random() - 0.5) * 10,
        alpha: 1
      });
    }

    let frame = 0;
    function render() {
      ctx.clearRect(0, 0, width, height);
      let alive = false;
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.28;
        p.rotation += p.vr;
        p.alpha -= 0.015;

        if (p.alpha > 0) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate((p.rotation * Math.PI) / 180);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
          ctx.restore();
        }
      });

      frame++;
      if (alive && frame < 90) {
        requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    }
    render();
  }

  if (btnDashRoulette) btnDashRoulette.addEventListener('click', () => openRouletteModal('mood'));
  if (rouletteModalClose) rouletteModalClose.addEventListener('click', closeRouletteModal);
  if (tabRouletteMood) tabRouletteMood.addEventListener('click', () => switchRouletteTab('mood'));
  if (tabRouletteReel) tabRouletteReel.addEventListener('click', () => switchRouletteTab('reel'));
  if (btnTriggerMoodPick) btnTriggerMoodPick.addEventListener('click', pickMovieByMood);
  if (btnSpinRoulette) btnSpinRoulette.addEventListener('click', spinReel);

  const resultBtnTrailer = document.getElementById('result-btn-trailer');
  const resultBtnRent = document.getElementById('result-btn-rent');
  const resultBtnRetry = document.getElementById('result-btn-retry');

  if (resultBtnTrailer) {
    resultBtnTrailer.addEventListener('click', () => {
      if (currentResultMovie) {
        closeRouletteModal();
        openTrailerModal(currentResultMovie.originalTitle || currentResultMovie.title, currentResultMovie.year);
      }
    });
  }

  if (resultBtnRent) {
    resultBtnRent.addEventListener('click', () => {
      if (currentResultMovie) {
        closeRouletteModal();
        const movieObj = fullMovieList.find(m => m.Title.toLowerCase().includes(currentResultMovie.title.toLowerCase()) || currentResultMovie.title.toLowerCase().includes(m.Title.toLowerCase()));
        if (movieObj) {
          openMovieModal(movieObj.imdbID);
        } else if (currentResultMovie.imdbID) {
          openMovieModal(currentResultMovie.imdbID);
        } else {
          showToast(`🍿 Abrindo detalhes de "${currentResultMovie.title}" para locação...`, 'info');
        }
      }
    });
  }

  if (resultBtnRetry) {
    resultBtnRetry.addEventListener('click', () => {
      if (tabRouletteReel?.classList.contains('active')) {
        spinReel();
      } else {
        pickMovieByMood();
      }
    });
  }

  if (rouletteModalBackdrop) {
    rouletteModalBackdrop.addEventListener('click', (e) => {
      if (e.target === rouletteModalBackdrop) closeRouletteModal();
    });
  }

  // Estrelas Interativas no Modal
  const modalStarElements = modalStarsWidget.querySelectorAll('.star-interactive');
  modalStarElements.forEach((star) => {
    star.addEventListener('mouseenter', () => {
      const val = parseInt(star.getAttribute('data-rating'), 10);
      modalStarElements.forEach((s, idx) => {
        s.classList.toggle('hovered', idx < val);
      });
      sounds.playHover();
    });

    modalStarsWidget.addEventListener('mouseleave', () => {
      modalStarElements.forEach((s) => s.classList.remove('hovered'));
    });

    star.addEventListener('click', () => {
      const val = parseInt(star.getAttribute('data-rating'), 10);
      currentModalRating = val;
      renderModalStars(val);
      sounds.playFavorite();
      if (currentModalMovie) {
        setUserRating(currentModalMovie.imdbID, val);
        showToast(`⭐ Você deu nota ${val}/5 para "${currentModalMovie.Title}"`, 'success');
      }
    });
  });

  function renderModalStars(rating) {
    modalStarElements.forEach((s, idx) => {
      s.classList.toggle('selected', idx < rating);
    });
    modalRatingText.textContent = rating > 0 ? `${rating} de 5 estrelas` : 'Toque nas estrelas para avaliar';
  }

  // Envio de Crítica / Resenha no Modal
  if (userReviewForm) {
    userReviewForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!currentModalMovie) return;

      const comment = userReviewText.value.trim();
      if (!currentModalRating && !comment) {
        showToast('Por favor, selecione as estrelas ou escreva um comentário.', 'warning');
        return;
      }

      saveReview(currentModalMovie.imdbID, currentModalMovie.Title, currentModalRating || 5, comment || 'Gostei muito deste filme!');
      showToast('🎉 Sua avaliação foi publicada com sucesso no DevCine!', 'success');
      userReviewText.value = '';
      loadModalReviews(currentModalMovie.imdbID);

      // Atualiza nota nos cards
      renderMovies(applyFilter(activeMoviesList));
    });
  }

  function loadModalReviews(imdbID) {
    reviewsContainer.innerHTML = '';
    const reviews = getReviews(imdbID);

    if (reviews.length === 0) {
      reviewsContainer.innerHTML = '<p class="text-muted" style="font-size: 0.85rem; font-style: italic;">Seja o primeiro a avaliar este filme!</p>';
      return;
    }

    reviews.forEach((r) => {
      const item = document.createElement('div');
      item.className = 'review-card-item';
      item.innerHTML = `
        <div class="review-item-header">
          <span class="review-item-user">${r.user}</span>
          <span class="review-item-stars">${'★'.repeat(r.score)}</span>
        </div>
        <p class="review-item-comment">${r.comment}</p>
        <span class="text-muted" style="font-size: 0.72rem; align-self: flex-end;">${r.date}</span>
      `;
      reviewsContainer.appendChild(item);
    });
  }

  // --------------------------------------------------------------------------
  // Notificações Toast
  // --------------------------------------------------------------------------
  function showToast(message, type = 'info', duration = 3200) {
    const toastContainer = document.getElementById('toast-container');
    if (!toastContainer) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;

    toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px) scale(0.95)';
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 300);
    }, duration);
  }

  // --------------------------------------------------------------------------
  // Paginação Global (Adaptativa para preencher 100% das fileiras da grade)
  // --------------------------------------------------------------------------
  let currentPage = 1;
  let fullMovieList = []; // todos os filmes da categoria atual (cache)
  let lastGridCols = 0;

  function getGridColumnCount() {
    if (moviesGrid) {
      const style = window.getComputedStyle(moviesGrid);
      const cols = (style.gridTemplateColumns || '')
        .split(' ')
        .filter((v) => v && v !== 'none' && !v.startsWith('0px')).length;
      if (cols > 0) return cols;
    }
    const containerWidth = (moviesGrid && moviesGrid.parentElement && moviesGrid.parentElement.clientWidth) || window.innerWidth;
    return Math.max(1, Math.floor((containerWidth + 22) / (195 + 22)));
  }

  function getItemsPerPage() {
    const cols = getGridColumnCount();
    const rows = cols >= 6 ? 2 : (cols === 5 ? 3 : Math.ceil(12 / cols));
    return cols * rows;
  }

  // Filtro Multi-Bases por Unidade (Matriz exclusiva Super Admin + Irajá, Olaria, Ramos)
  function movieMatchesActiveTenant(movie) {
    const tenant = getActiveTenant(currentUser);
    if (!tenant || !Array.isArray(tenant.genreKeywords) || tenant.genreKeywords.length === 0) {
      return true;
    }
    const haystack = [
      movie?.Genre || '',
      movie?.Title || '',
      movie?.ptTitle || '',
      movie?.Plot || ''
    ].join(' ').toLowerCase();
    return tenant.genreKeywords.some((kw) => haystack.includes(kw));
  }

  function applyActiveTenantUI() {
    const isSuper = hasSuperAdminAccess(currentUser);
    const matrizSection = document.getElementById('dropdown-matriz-section');
    const branchesLabel = document.getElementById('dropdown-branches-label');
    if (matrizSection) {
      matrizSection.classList.toggle('hidden', !isSuper);
    }
    if (branchesLabel) {
      branchesLabel.classList.toggle('hidden', !isSuper);
    }

    const tenant = getActiveTenant(currentUser);
    if (!isSuper && (!tenant || tenant.noAccess || getUserAllowedTenants(currentUser).length === 0)) {
      if (window.location.hash !== '#/bases') {
        window.location.hash = '#/bases';
      }
      return;
    }

    const dbPill = document.getElementById('dropdown-tenant-db-pill');
    if (dbPill) dbPill.textContent = tenant.dbName || tenant.slug;

    document.querySelectorAll('.dropdown-tenant-btn[data-tenant]').forEach((btn) => {
      const btnSlug = btn.getAttribute('data-tenant');
      const allowed = canAccessTenant(btnSlug, currentUser);
      btn.classList.toggle('hidden', !allowed);
      btn.classList.toggle('active', allowed && btnSlug === tenant.slug);
    });

    // Filtra categorias da barra lateral conforme os gêneros da unidade
    document.querySelectorAll('.sidebar-item[data-category]').forEach((btn) => {
      const cat = btn.getAttribute('data-category');
      if (!tenant.allowedCategories) {
        btn.style.display = '';
      } else {
        btn.style.display = tenant.allowedCategories.includes(cat) ? '' : 'none';
      }
    });

    const activeCat = document.querySelector('.sidebar-item.active')?.getAttribute('data-category') || 'all';
    if (catalogHeading && activeCat === 'all') {
      catalogHeading.textContent = tenant.slug === 'devcine'
        ? 'Filmes & Séries em Alta'
        : `${tenant.name} — ${tenant.subtitle}`;
    }
  }

  document.querySelectorAll('.dropdown-tenant-btn[data-tenant]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const slug = btn.getAttribute('data-tenant');
      if (!canAccessTenant(slug, currentUser)) {
        showToast('Acesso restrito a esta unidade!', 'error');
        return;
      }
      const nextTenant = setActiveTenant(slug, currentUser);
      if (nextTenant.accessDenied) {
        showToast('Acesso restrito a esta unidade!', 'error');
        return;
      }
      applyActiveTenantUI();
      renderPage(1, false);
      if (profileDropdown) profileDropdown.classList.add('hidden');
      showToast(`Unidade alterada: ${nextTenant.name} (${nextTenant.dbName}) • ${nextTenant.subtitle}`, 'info');
    });
  });
  applyActiveTenantUI();
  fetchUserAllowedTenants(currentUser).then(() => {
    if (currentUser.accountStatus === 'inactive' || currentUser.accountStatus === 'deleted') {
      localStorage.removeItem('devcine_user');
      sessionStorage.removeItem('devcine_user');
      localStorage.removeItem('lexcine_user');
      sessionStorage.removeItem('lexcine_user');
      localStorage.removeItem('devcine_active_tenant');
      window.location.hash = '#/login';
      return;
    }
    applyActiveTenantUI();
    syncHeaderRoleBadges();
  }).catch(() => {});

  // Renderiza filmes da página atual
  function renderPage(page, shouldScroll = true) {
    const itemsPerPage = getItemsPerPage();
    lastGridCols = getGridColumnCount();
    const filteredList = fullMovieList.filter(movieMatchesActiveTenant);
    const activeList = filteredList.length > 0 ? filteredList : fullMovieList;
    const totalPages = Math.max(1, Math.ceil(activeList.length / itemsPerPage));
    currentPage = Math.min(Math.max(1, page), totalPages);

    const start = (currentPage - 1) * itemsPerPage;
    const end = start + itemsPerPage;
    const pageMovies = activeList.slice(start, end);
    renderMovies(pageMovies);
    renderPagination();

    if (catalogSubheading && /Página \d+ de \d+/.test(catalogSubheading.textContent)) {
      catalogSubheading.textContent = catalogSubheading.textContent.replace(
        /Página \d+ de \d+/,
        `Página ${currentPage} de ${totalPages}`
      );
    }

    if (shouldScroll) {
      // Scroll suave até o catálogo
      const catalogSection = document.querySelector('.catalog-header-bar');
      if (catalogSection) {
        catalogSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }

  // Reajusta a quantidade por página quando a largura da grade mudar (ex: abrir/fechar sidebar ou redimensionar tela)
  if (moviesGrid && typeof ResizeObserver !== 'undefined') {
    let resizeTimer = null;
    const gridResizeObserver = new ResizeObserver(() => {
      if (fullMovieList.length === 0) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const cols = getGridColumnCount();
        if (cols > 0 && cols !== lastGridCols) {
          lastGridCols = cols;
          renderPage(currentPage, false);
        }
      }, 320); // espera a animação da sidebar (280ms) terminar antes de reorganizar
    });
    gridResizeObserver.observe(moviesGrid);
  }

  // Cria / atualiza a barra de paginação
  function renderPagination() {
    let paginationEl = document.getElementById('pagination-bar');

    const itemsPerPage = getItemsPerPage();
    const totalPages = Math.ceil(fullMovieList.length / itemsPerPage);

    // Remove paginação se só há 1 página
    if (totalPages <= 1) {
      if (paginationEl) paginationEl.remove();
      return;
    }

    if (!paginationEl) {
      paginationEl = document.createElement('div');
      paginationEl.id = 'pagination-bar';
      paginationEl.className = 'pagination-bar';
      const catalogSection = document.querySelector('.movies-catalog-section');
      if (catalogSection) catalogSection.after(paginationEl);
    }

    paginationEl.innerHTML = '';

    // Botão Anterior
    const prevBtn = document.createElement('button');
    prevBtn.className = `pagination-btn ${currentPage === 1 ? 'disabled' : ''}`;
    prevBtn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg> Anterior`;
    prevBtn.disabled = currentPage === 1;
    prevBtn.addEventListener('click', () => { if (currentPage > 1) renderPage(currentPage - 1); });
    paginationEl.appendChild(prevBtn);

    // Números de páginas
    const pageNumbers = document.createElement('div');
    pageNumbers.className = 'pagination-numbers';

    // Lógica de janela: mostra máx 7 botões com reticências
    let pages = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages = [1];
      if (currentPage > 3) pages.push('...');
      for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) {
        pages.push(i);
      }
      if (currentPage < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }

    pages.forEach((p) => {
      if (p === '...') {
        const dots = document.createElement('span');
        dots.className = 'pagination-dots';
        dots.textContent = '…';
        pageNumbers.appendChild(dots);
      } else {
        const btn = document.createElement('button');
        btn.className = `pagination-num ${p === currentPage ? 'active' : ''}`;
        btn.textContent = p;
        btn.addEventListener('click', () => renderPage(p));
        pageNumbers.appendChild(btn);
      }
    });

    paginationEl.appendChild(pageNumbers);

    // Botão Próxima
    const nextBtn = document.createElement('button');
    nextBtn.className = `pagination-btn ${currentPage === totalPages ? 'disabled' : ''}`;
    nextBtn.innerHTML = `Próxima <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>`;
    nextBtn.disabled = currentPage === totalPages;
    nextBtn.addEventListener('click', () => { if (currentPage < totalPages) renderPage(currentPage + 1); });
    paginationEl.appendChild(nextBtn);
  }

  // Remove paginação (ex: ao buscar)
  function clearPagination() {
    const el = document.getElementById('pagination-bar');
    if (el) el.remove();
    fullMovieList = [];
    currentPage = 1;
  }

  // --------------------------------------------------------------------------
  // Sidebar: Categorias de Filmes
  // --------------------------------------------------------------------------

  // Listas expandidas — cada categoria tem ~60 títulos (5 páginas de 12)
  const CATEGORY_TITLES = {
    oscar: [
      'Parasite', 'Oppenheimer', 'Everything Everywhere All at Once', 'CODA', 'Nomadland',
      'Green Book', 'The Shape of Water', 'Moonlight', 'Spotlight', 'Birdman',
      'Argo', '12 Years a Slave', 'The Artist', 'The King\'s Speech', 'La La Land',
      'Manchester by the Sea', 'The Revenant', 'Mad Max: Fury Road', 'Whiplash', 'Boyhood',
      'Gravity', 'Her', 'American Hustle', 'Nebraska', 'The Grand Budapest Hotel',
      'Dallas Buyers Club', 'Blue Jasmine', 'Philomena', 'The Wolf of Wall Street', 'No Country for Old Men',
      'There Will Be Blood', 'The Departed', 'Crash', 'Million Dollar Baby', 'The Aviator',
      'Sideways', 'Mystic River', 'The Pianist', 'Chicago', 'A Beautiful Mind',
      'Gladiator', 'American Beauty', 'Titanic', 'Schindler\'s List', 'Silence of the Lambs',
      'Goodfellas', 'Rain Man', 'The Last Emperor', 'Platoon', 'Amadeus',
      'Gandhi', 'Lawrence of Arabia', 'Ben-Hur', 'Casablanca', 'Gone with the Wind',
      'Bohemian Rhapsody', 'Darkest Hour', 'The Favourite', 'Roma', 'Vice'
    ],
    high: [
      'The Shawshank Redemption', 'The Godfather', 'The Dark Knight', 'The Godfather Part II', 'Schindler\'s List',
      '12 Angry Men', 'The Lord of the Rings: The Return of the King', 'Pulp Fiction', 'Fight Club', 'Forrest Gump',
      'Inception', 'The Lord of the Rings: The Fellowship of the Ring', 'Goodfellas', 'Interstellar', 'The Matrix',
      'Casablanca', 'Parasite', 'City of God', 'The Silence of the Lambs', 'Saving Private Ryan',
      'Spirited Away', 'Rear Window', 'The Usual Suspects', 'The Lion King', 'American History X',
      'Once Upon a Time in the West', 'Alien', 'Psycho', 'The Prestige', 'The Departed',
      'Whiplash', 'Memento', 'Gladiator', 'The Green Mile', 'Apocalypse Now',
      'Full Metal Jacket', 'The Pianist', 'Cinema Paradiso', 'Oldboy', 'The Intouchables',
      'Avengers: Infinity War', 'Coco', 'WALL-E', 'Requiem for a Dream', 'Blade Runner',
      '2001: A Space Odyssey', 'Heat', 'Die Hard', 'Toy Story', 'Up',
      'Inside Out', 'A Clockwork Orange', 'How to Train Your Dragon', 'Spider-Man: Into the Spider-Verse', 'Shutter Island',
      'Life Is Beautiful', 'Grave of the Fireflies', 'Seven Samurai', 'Pan\'s Labyrinth', 'Das Boot'
    ],
    low: [
      'Manos: The Hands of Fate', 'Plan 9 from Outer Space', 'Troll 2', 'The Room', 'Birdemic',
      'Disaster Movie', 'Epic Movie', 'Sharknado', 'Batman & Robin', 'Jack and Jill',
      'Battlefield Earth', 'Catwoman', 'Gigli', 'From Justin to Kelly', 'Glitter',
      'Jaws 3-D', 'Speed 2: Cruise Control', 'Highlander II: The Quickening', 'Son of the Mask', 'Staying Alive',
      'Blues Brothers 2000', 'Superman IV: The Quest for Peace', 'Grease 2', 'Dirty Dancing: Havana Nights', 'Mortal Kombat: Annihilation',
      'Street Fighter', 'Double Dragon', 'Movie 43', 'Not Another Teen Movie', 'Date Movie',
      'Meet the Spartans', 'Scary Movie 5', 'A Haunted House', 'InAPPropriate Comedy', 'The Wicker Man',
      'The Happening', 'Swept Away', 'Bratz', 'Superbabies: Baby Geniuses 2', 'Norm of the North',
      'Gotti', 'Morbius', 'Alone in the Dark', 'Dragonball Evolution', 'The Last Airbender',
      'Transformers: The Last Knight', 'Dark Crimes', 'The Snowman', 'Slender Man', 'Paul Blart: Mall Cop 2',
      'Grown Ups 2', 'Boo 2! A Madea Halloween', 'A Madea Family Funeral', 'Little Italy', 'A Thousand Words',
      'Darkness Falls', 'House of the Dead', 'BloodRayne', 'In the Name of the King', 'Postal'
    ],
    action: [
      'Mad Max: Fury Road', 'The Dark Knight', 'Gladiator', 'The Matrix', 'Terminator 2: Judgment Day',
      'Die Hard', 'John Wick', 'Top Gun: Maverick', 'Mission: Impossible – Fallout', 'Casino Royale',
      'Transformers', 'Transformers: Dark of the Moon', 'Transformers: Revenge of the Fallen', 'Transformers: Age of Extinction', 'Transformers: Rise of the Beasts', 'Bumblebee',
      'Avengers: Endgame', 'Kill Bill: Volume 1', 'Kill Bill: Vol. 2', 'Speed', 'Heat', 'First Blood',
      'The Terminator', 'Fast Five', 'Raiders of the Lost Ark', 'Braveheart',
      'The Raid: Redemption', 'Nobody', 'Extraction', 'Atomic Blonde', 'Baby Driver',
      'Edge of Tomorrow', 'Upgrade', 'Sicario', 'Black Hawk Down', 'Collateral',
      'True Lies', 'The Rock', 'Face/Off', 'Con Air', 'Air Force One',
      'RoboCop', 'Total Recall', 'Lethal Weapon', 'Point Break', 'Under Siege',
      'Hard Boiled', 'The Professional', 'Desperado', 'Predator', 'Commando',
      'Beverly Hills Cop', 'Running Man', 'The Last Boy Scout', 'Mission: Impossible', 'Ghost Protocol',
      'Rogue Nation', 'John Wick: Chapter 2', 'John Wick: Chapter 3', 'John Wick: Chapter 4', 'The Equalizer',
      'Taken', 'The Expendables', 'Jack Reacher', 'Crouching Tiger Hidden Dragon', 'Ip Man',
      'Ong-Bak', 'The Man from Nowhere', 'I Saw the Devil', 'Dunkirk', 'Ambulance'
    ],
    drama: [
      'The Shawshank Redemption', 'The Godfather', 'Schindler\'s List', 'Forrest Gump', 'A Beautiful Mind',
      'Good Will Hunting', 'American Beauty', 'The Green Mile', 'The Truman Show', 'Cast Away',
      'Philadelphia', 'Rain Man', 'Ordinary People', 'Kramer vs. Kramer', '12 Angry Men',
      'Joker', 'Moonlight', 'Manchester by the Sea', 'Whiplash', 'La La Land',
      'Casablanca', 'Apocalypse Now', 'There Will Be Blood', 'The Pianist', 'Full Metal Jacket',
      'The Revenant', 'Scarface', 'Prisoners', 'Gone Girl', 'The Usual Suspects', 'Fargo',
      'O Auto da Compadecida', 'Bacurau', 'City of God', 'Central Station',
      'Brokeback Mountain', 'Requiem for a Dream', 'American History X', 'Crash', 'Million Dollar Baby',
      'The Pursuit of Happyness', 'Into the Wild', 'Boyhood',
      'Spotlight', 'The Big Short', 'Dallas Buyers Club', 'Milk', 'Hotel Rwanda',
      'The Elephant Man', 'Amadeus', 'Doubt', 'Atonement', 'Mystic River',
      'Zodiac', 'Capote', 'Pan\'s Labyrinth', 'Life is Beautiful',
      'Amour', 'A Separation', 'Incendies', 'In the Mood for Love', 'Yi Yi',
      'Raise the Red Lantern', 'Lincoln', 'Nixon', 'Gandhi', 'Lawrence of Arabia',
      'Network', 'All the President\'s Men', 'Serpico', 'Dog Day Afternoon', 'Chinatown'
    ],
    horror: [
      'The Shining', 'Psycho', 'The Exorcist', 'Halloween', 'A Nightmare on Elm Street',
      'Friday the 13th', 'The Texas Chain Saw Massacre', 'Rosemary\'s Baby', 'Alien', 'The Thing',
      'The Conjuring', 'Black Swan',
      'Jaws', 'Poltergeist', 'Carrie', 'The Amityville Horror', 'The Birds',
      'Get Out', 'Hereditary', 'Midsommar', 'A Quiet Place', 'It',
      'The Babadook', 'The Witch', 'It Follows', 'Annihilation', 'Us',
      'Sinister', 'Insidious', 'The Others', 'Doctor Sleep',
      'Paranormal Activity', 'The Purge', 'Don\'t Breathe', 'Lights Out', 'Hush',
      'The Autopsy of Jane Doe', 'Bone Tomahawk', 'The Strangers', 'Drag Me to Hell', '1408',
      'Pearl', 'X', 'Barbarian', 'Talk to Me', 'Smile',
      'M3GAN', 'Terrifier 2', 'The Black Phone', 'Longlegs', 'Possessor',
      'Nope', 'Men', 'Speak No Evil', 'Suspiria', 'Martyrs',
      'High Tension', 'Inside', 'Rec', 'The Wailing', 'A Tale of Two Sisters'
    ],
    kids: [
      'Toy Story', 'Toy Story 2', 'Toy Story 3', 'Toy Story 4', 'Finding Nemo',
      'Transformers One', 'The Transformers: The Movie', 'Bumblebee',
      'The Lion King', 'Up', 'Ratatouille', 'Shrek', 'How to Train Your Dragon',
      'Pirates of the Caribbean: The Curse of the Black Pearl',
      'Finding Dory', 'WALL-E', 'Inside Out', 'Coco',
      'Soul', 'The Incredibles', 'The Incredibles 2', 'Monsters Inc.',
      'Frozen', 'Frozen II', 'Moana', 'Encanto',
      'Zootopia', 'Tangled', 'Aladdin', 'The Little Mermaid', 'Beauty and the Beast',
      'Cinderella', 'Snow White', 'Sleeping Beauty', 'Mulan', 'Bambi',
      'My Neighbor Totoro', 'Spirited Away', 'Princess Mononoke', 'Castle in the Sky', 'Kiki\'s Delivery Service',
      'Howl\'s Moving Castle', 'Ponyo', 'The Secret World of Arrietty', 'Wolfwalkers', 'The Breadwinner',
      'Shrek 2', 'Madagascar', 'Ice Age', 'Kung Fu Panda',
      'How to Train Your Dragon 2', 'The Croods', 'Megamind', 'Despicable Me',
      'Hotel Transylvania', 'Puss in Boots', 'The Mitchells vs. the Machines', 'Turning Red', 'Brave',
      'E.T. the Extra-Terrestrial', 'Home Alone', 'Paddington', 'Paddington 2', 'Matilda'
    ],
    scifi: [
      'Interstellar', 'Inception', 'Blade Runner 2049', 'Dune: Part Two', 'The Matrix',
      'Transformers', 'Transformers: Dark of the Moon', 'Transformers: Revenge of the Fallen', 'Transformers: Age of Extinction', 'Transformers: The Last Knight', 'Transformers: Rise of the Beasts', 'Transformers One', 'Bumblebee',
      '2001: A Space Odyssey', 'Ex Machina', 'The Fifth Element', 'District 9', 'Children of Men', 'The Martian', 'Donnie Darko',
      'Arrival', 'Alien', 'Aliens', 'Terminator 2: Judgment Day',
      'Back to the Future', 'Edge of Tomorrow', 'Solaris', 'Minority Report', 'Looper',
      'Contact', 'Star Wars', 'Twelve Monkeys', 'Prey', 'Total Recall',
      'Avatar', 'Rogue One: A Star Wars Story', 'Annihilation', 'Everything Everywhere All at Once',
      'Nope', 'The Abyss', 'Tenet', 'Tron: Legacy', 'Gattaca',
      'Source Code', 'Her', 'E.T. the Extra-Terrestrial', 'The Truman Show', 'A Quiet Place'
    ],
    superheroes: [
      'The Dark Knight', 'Avengers: Endgame', 'Spider-Man: Across the Spider-Verse', 'Iron Man', 'Logan',
      'Avengers: Infinity War', 'Batman Begins', 'Spider-Man 2',
      'Transformers', 'Transformers: Rise of the Beasts',
      'The Batman', 'Guardians of the Galaxy', 'Deadpool', 'Captain America: The Winter Soldier',
      'Spider-Man: No Way Home', 'Black Panther', 'Thor: Ragnarok', 'X-Men: Days of Future Past', 'Zack Snyder\'s Justice League',
      'Wonder Woman', 'The Dark Knight Rises', 'Man of Steel',
      'Doctor Strange', 'The Suicide Squad', 'Watchmen', 'Shazam!', 'Hellboy',
      'Kick-Ass', 'The Incredibles', 'Deadpool 2', 'Aquaman', 'Superman'
    ],
    comedy: [
      'Superbad', 'The Hangover', 'The Grand Budapest Hotel', 'Groundhog Day', 'Mean Girls',
      'Step Brothers', 'Anchorman: The Legend of Ron Burgundy', 'Shaun of the Dead', 'Hot Fuzz', 'Tropic Thunder',
      'Dumb and Dumber', 'Borat', 'Crazy Rich Asians', 'Knives Out', 'Game Night',
      'The Big Lebowski', 'School of Rock', 'Ferris Bueller\'s Day Off', 'Monty Python and the Holy Grail', 'Airplane!',
      'Booksmart', 'Jojo Rabbit', 'Little Miss Sunshine', 'Legally Blonde', 'Zombieland',
      '21 Jump Street', 'Ted', 'Bruce Almighty', 'Yes Man', 'The Mask'
    ],
    anime: [
      'Spirited Away', 'Your Name.', 'Princess Mononoke', 'Howl\'s Moving Castle', 'Akira',
      'A Silent Voice', 'Demon Slayer: Kimetsu no Yaiba - The Movie: Mugen Train', 'Grave of the Fireflies', 'My Neighbor Totoro', 'Ghost in the Shell',
      'Perfect Blue', 'Weathering with You', 'Suzume', 'Paprika', 'The Boy and the Heron',
      'Nausicaä of the Valley of the Wind', 'Castle in the Sky', 'Kiki\'s Delivery Service', 'Ponyo', 'The Wind Rises',
      'The Tale of The Princess Kaguya', 'Wolf Children', 'The Girl Who Leapt Through Time', 'Redline', 'Tokyo Godfathers'
    ],
    series: [
      'Breaking Bad', 'Game of Thrones', 'Stranger Things', 'The Last of Us', 'Severance',
      'Chernobyl', 'Succession', 'Better Call Saul', 'The Sopranos', 'The Wire',
      'Dark', 'True Detective', 'Fargo', 'Mindhunter', 'Sherlock',
      'Black Mirror', 'Peaky Blinders', 'Narcos', 'House of the Dragon', 'The Boys',
      'Shogun', 'The Bear', 'Squid Game', 'Arcane', 'Fleabag',
      'The Queen\'s Gambit', 'Loki', 'Andor', 'Ted Lasso', 'The Mandalorian',
      'Money Heist', 'Wednesday', 'Fallout', 'The White Lotus', 'Euphoria',
      'The Crown', 'Ozark', 'Mr. Robot', 'Prison Break', 'Lost',
      'Friends', 'The Office', 'Brooklyn Nine-Nine', 'Rick and Morty', 'Attack on Titan',
      'Death Note', 'The Walking Dead', 'Vikings', 'Sons of Anarchy', 'Westworld',
      'Dexter', 'Hannibal', 'The Penguin', 'Invincible', 'Cobra Kai',
      'Bridgerton', 'Lupin', 'Yellowjackets', 'The Witcher', 'Daredevil',
      'Twin Peaks', 'Band of Brothers', 'Silo', 'From'
    ]
  };

  let cachedSeriesCatalog = [];

  async function loadFullSeriesCatalog() {
    const myToken = ++catalogRequestToken;
    hideRelatedSearchSection();
    emptyState.classList.add('hidden');
    catalogHeading.textContent = 'Séries em Alta';
    if (catalogSubheading) {
      catalogSubheading.textContent = '';
      catalogSubheading.classList.add('hidden');
    }

    if (cachedSeriesCatalog.length > 0) {
      showLoading(false);
      fullMovieList = [...cachedSeriesCatalog];
      activeMoviesList = [...cachedSeriesCatalog];
      currentPage = 1;
      renderPage(1, false);
      return;
    }

    // Mostra imediatamente as séries já carregadas no pool enquanto busca o catálogo completo de 64 séries
    const existingSeries = Array.from(catalogMoviePool.values()).filter((m) => m && m.Type === 'series');
    if (existingSeries.length > 0) {
      showLoading(false);
      fullMovieList = [...existingSeries];
      activeMoviesList = [...existingSeries];
      currentPage = 1;
      renderPage(1, false);
    } else {
      showLoading(true);
    }

    const titles = CATEGORY_TITLES.series;
    const results = [];
    const seenIds = new Set();
    const BATCH = 8;

    for (let i = 0; i < titles.length; i += BATCH) {
      if (myToken !== catalogRequestToken) return;
      const batch = titles.slice(i, i + BATCH);
      const fetched = await Promise.all(
        batch.map((t) => {
          const tNorm = normalizeSearchText(t);
          const pooled = Array.from(catalogMoviePool.values()).find(
            (m) => m && m.Type === 'series' && normalizeSearchText(m.OriginalTitle || m.Title) === tNorm
          );
          return pooled ? Promise.resolve(pooled) : fetchMovieByTitle(t, 'series');
        })
      );
      if (myToken !== catalogRequestToken) return;

      fetched.forEach((m) => {
        if (m && m.imdbID && !seenIds.has(m.imdbID)) {
          seenIds.add(m.imdbID);
          results.push(m);
        }
      });
      registerMoviesInPool(results);

      if ((i === 0 || i === BATCH) && results.length > 0) {
        showLoading(false);
        fullMovieList = [...results];
        activeMoviesList = [...results];
        currentPage = 1;
        renderPage(1, false);
      }
    }

    if (myToken !== catalogRequestToken) return;

    cachedSeriesCatalog = [...results];
    fullMovieList = results;
    activeMoviesList = results;
    showLoading(false);
    renderPage(currentPage, false);
  }

  const sidebarItems = document.querySelectorAll('.sidebar-item[data-category]');
  let activeSidebarCategory = 'all';

  // Desktop collapsible sidebar (estilo Onety: 3 pontos para abrir/fechar deixando apenas ícones)
  const dashLayout = document.getElementById('dash-layout');
  const btnCollapseSidebar = document.getElementById('btn-collapse-sidebar');
  const categoriesSidebar = document.getElementById('categories-sidebar');
  const SIDEBAR_STORAGE_KEY = 'devcine_sidebar_collapsed';

  function applySidebarCollapsedState(collapsed) {
    if (!categoriesSidebar || !dashLayout) return;
    categoriesSidebar.classList.toggle('is-collapsed', collapsed);
    dashLayout.classList.toggle('sidebar-collapsed', collapsed);
    if (btnCollapseSidebar) {
      btnCollapseSidebar.setAttribute('aria-expanded', String(!collapsed));
      btnCollapseSidebar.title = collapsed ? 'Expandir categorias' : 'Recolher categorias';
    }
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    } catch {
      // ignore storage errors
    }
  }

  // Inicia recolhida (apenas ícones) por padrão, respeitando preferência salva
  const savedSidebarState = localStorage.getItem(SIDEBAR_STORAGE_KEY);
  const initialCollapsed = savedSidebarState === null ? true : savedSidebarState === 'true';
  applySidebarCollapsedState(initialCollapsed);

  if (btnCollapseSidebar) {
    btnCollapseSidebar.addEventListener('click', () => {
      const isCurrentlyCollapsed = categoriesSidebar.classList.contains('is-collapsed');
      applySidebarCollapsedState(!isCurrentlyCollapsed);
      hideSidebarTooltip();
    });
  }

  // Tooltip flutuante para itens da sidebar quando recolhida (apenas ícones)
  const sidebarTooltip = document.createElement('div');
  sidebarTooltip.className = 'sidebar-floating-tooltip';
  sidebarTooltip.setAttribute('role', 'tooltip');
  document.body.appendChild(sidebarTooltip);

  function showSidebarTooltip(item) {
    if (!categoriesSidebar || !categoriesSidebar.classList.contains('is-collapsed')) return;
    if (window.innerWidth <= 900) return;

    const labelEl = item.querySelector('span:nth-child(2)');
    const label = labelEl ? labelEl.textContent.trim() : (item.dataset.label || '');
    if (!label) return;

    const badgeEl = item.querySelector('.sidebar-item-badge');
    const badgeText = badgeEl ? badgeEl.textContent.trim() : '';

    sidebarTooltip.textContent = '';
    const textNode = document.createElement('span');
    textNode.textContent = label;
    sidebarTooltip.appendChild(textNode);

    if (badgeText !== '') {
      const badgeSpan = document.createElement('span');
      badgeSpan.className = 'tooltip-badge';
      badgeSpan.textContent = badgeText;
      sidebarTooltip.appendChild(badgeSpan);
    }

    const rect = item.getBoundingClientRect();
    sidebarTooltip.style.top = `${rect.top + rect.height / 2}px`;
    sidebarTooltip.style.left = `${rect.right + 12}px`;
    sidebarTooltip.classList.add('visible');
  }

  function hideSidebarTooltip() {
    sidebarTooltip.classList.remove('visible');
  }

  sidebarItems.forEach((item) => {
    item.addEventListener('mouseenter', () => showSidebarTooltip(item));
    item.addEventListener('focus', () => showSidebarTooltip(item));
    item.addEventListener('mouseleave', hideSidebarTooltip);
    item.addEventListener('blur', hideSidebarTooltip);
    item.addEventListener('click', hideSidebarTooltip);
  });

  if (categoriesSidebar) {
    categoriesSidebar.addEventListener('scroll', hideSidebarTooltip, { passive: true });
  }

  // Mobile sidebar toggle
  const btnSidebarToggle = document.getElementById('btn-sidebar-toggle');
  let sidebarOverlay = null;

  function openSidebar() {
    categoriesSidebar.classList.add('sidebar-open');
    sidebarOverlay = document.createElement('div');
    sidebarOverlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:199;backdrop-filter:blur(4px);';
    sidebarOverlay.addEventListener('click', closeSidebar);
    document.body.appendChild(sidebarOverlay);
  }

  function closeSidebar() {
    categoriesSidebar.classList.remove('sidebar-open');
    if (sidebarOverlay) {
      sidebarOverlay.remove();
      sidebarOverlay = null;
    }
  }

  if (btnSidebarToggle) {
    btnSidebarToggle.addEventListener('click', () => {
      categoriesSidebar.classList.contains('sidebar-open') ? closeSidebar() : openSidebar();
    });
  }

  // Carrega categoria com paginação
  async function loadCategory(category) {
    // Permite recarregar 'all' sempre
    if (activeSidebarCategory === category && category !== 'all') return;

    activeSidebarCategory = category;

    // Atualiza visual da sidebar
    sidebarItems.forEach((item) => item.classList.remove('active'));
    const activeBtn = document.querySelector(`.sidebar-item[data-category="${category}"]`);
    if (activeBtn) activeBtn.classList.add('active', 'loading');

    if (window.innerWidth <= 900) closeSidebar();

    if (category === 'all') {
      clearPagination();
      filterPills.forEach((p) => p.classList.remove('active'));
      document.getElementById('filter-all').classList.add('active');
      currentFilter = 'all';
      if (activeBtn) activeBtn.classList.remove('loading');
      loadInitialShowcase();
      return;
    }

    const titles = CATEGORY_TITLES[category];
    const label = activeBtn ? activeBtn.querySelector('span:nth-child(2)').textContent : category;
    const totalTitles = titles.length;
    const myToken = ++catalogRequestToken;
    hideRelatedSearchSection();

    showLoading(true);
    catalogHeading.textContent = label;
    if (catalogSubheading) catalogSubheading.classList.remove('hidden');
    catalogSubheading.textContent = `Carregando ${totalTitles} ${category === 'series' ? 'séries' : 'filmes'} — via OMDb API...`;
    currentSearchQuery = '';
    if (searchInput) searchInput.value = '';
    if (searchClearBtn) searchClearBtn.classList.add('hidden');

    filterPills.forEach((p) => p.classList.remove('active'));
    if (category === 'series') {
      const seriesPill = document.getElementById('filter-series');
      if (seriesPill) seriesPill.classList.add('active');
      currentFilter = 'series';
    } else {
      document.getElementById('filter-all').classList.add('active');
      currentFilter = 'all';
    }
    clearPagination();

    // Busca títulos em paralelo (lotes de 8)
    const results = [];
    const BATCH = 8;
    const preferredType = category === 'series' ? 'series' : '';
    for (let i = 0; i < titles.length; i += BATCH) {
      if (myToken !== catalogRequestToken) {
        if (activeBtn) activeBtn.classList.remove('loading');
        return;
      }
      const batch = titles.slice(i, i + BATCH);
      const fetched = await Promise.all(batch.map((t) => fetchMovieByTitle(t, preferredType)));
      if (myToken !== catalogRequestToken) {
        if (activeBtn) activeBtn.classList.remove('loading');
        return;
      }
      fetched.forEach((m) => { if (m) results.push(m); });
      registerMoviesInPool(results);
      
      // Renderiza logo nos primeiros lotes para resposta imediata e 2 fileiras cheias
      if ((i === 0 || i === BATCH) && results.length > 0) {
        showLoading(false);
        fullMovieList = [...results];
        activeMoviesList = [...results];
        currentPage = 1;
        renderPage(1, false);
      }

      catalogSubheading.textContent = `Carregando... ${Math.min(i + BATCH, titles.length)} de ${titles.length} títulos`;
    }

    if (myToken !== catalogRequestToken) {
      if (activeBtn) activeBtn.classList.remove('loading');
      return;
    }

    if (category === 'series') {
      cachedSeriesCatalog = [...results];
    }
    fullMovieList = results;
    activeMoviesList = results;
    showLoading(false);
    const itemsPerPage = getItemsPerPage();
    catalogSubheading.textContent = `${results.length} ${category === 'series' ? 'séries encontradas' : 'filmes encontrados'} — Página ${1} de ${Math.max(1, Math.ceil(results.length / itemsPerPage))}`;
    currentPage = 1;
    renderPage(1, false);

    if (activeBtn) activeBtn.classList.remove('loading');

    // Atualiza badge
    const badge = document.getElementById('cat-all-count');
    if (badge) badge.textContent = results.length;
  }

  sidebarItems.forEach((item) => {
    item.addEventListener('click', () => {
      const cat = item.getAttribute('data-category');
      if (cat === 'friends') {
        openFriendsModal();
      } else if (cat === 'rented') {
        if (typeof loadRentedCategory === 'function') loadRentedCategory();
      } else {
        loadCategory(cat);
      }
    });
  });

  // --------------------------------------------------------------------------
  // Modal de Visualização de Perfil de Usuários Cadastrados
  // --------------------------------------------------------------------------
  const userProfileViewModal = document.getElementById('user-profile-view-modal');
  const userProfileModalClose = document.getElementById('user-profile-modal-close');
  const upmAvatar = document.getElementById('upm-avatar');
  const upmOnlineStatus = document.getElementById('upm-online-status');
  const upmDisplayName = document.getElementById('upm-display-name');
  const upmBadge = document.getElementById('upm-badge');
  const upmHandle = document.getElementById('upm-handle');
  const upmAge = document.getElementById('upm-age');
  const upmBio = document.getElementById('upm-bio');
  const upmFavMovies = document.getElementById('upm-fav-movies');
  const upmStatReviews = document.getElementById('upm-stat-reviews');
  const upmStatFavorites = document.getElementById('upm-stat-favorites');
  const upmStatFriends = document.getElementById('upm-stat-friends');
  const upmBtnFriendAction = document.getElementById('upm-btn-friend-action');
  const upmBtnChat = document.getElementById('upm-btn-chat');
  const upmBtnEditSelf = document.getElementById('upm-btn-edit-self');

  let currentInspectedUsername = null;

  async function openUserProfileModal(targetUsername) {
    if (!targetUsername) return;
    const cleanTarget = targetUsername.startsWith('@') ? targetUsername : `@${targetUsername}`;
    currentInspectedUsername = cleanTarget;
    const cleanTargetHandle = cleanUserHandle(cleanTarget);
    const cleanMyHandle = cleanUserHandle(currentUser ? currentUser.username : '');

    // Busca perfil no banco de dados / localStorage
    let profile = await getUserProfile(cleanTarget);
    const communityMembers = typeof getDynamicCommunityMembers === 'function' ? getDynamicCommunityMembers() : [];
    const communityMember = communityMembers.find(m => cleanUserHandle(m.username) === cleanTargetHandle);

    if (!profile && communityMember) {
      profile = {
        username: communityMember.username,
        displayName: communityMember.name,
        badge: communityMember.badge,
        bio: communityMember.bio,
        favoriteMovies: communityMember.favoriteMovie,
        avatar: communityMember.avatar,
        age: communityMember.age
      };
    } else if (!profile) {
      const initial = cleanTarget.replace('@', '').charAt(0).toUpperCase() || 'U';
      profile = {
        username: cleanTarget,
        displayName: cleanTarget.replace('@', ''),
        badge: isSuperAdmin(cleanTarget) ? '👑 SUPER ADMIN' : 'Cinéfilo Registrado',
        bio: 'Membro registrado na comunidade DevCine.',
        favoriteMovies: 'Cinema & Séries',
        avatar: initial
      };
    }

    // Avatar & Status Online
    const avatarLetter = profile.avatar || (profile.displayName ? profile.displayName.charAt(0).toUpperCase() : '') || cleanTarget.replace('@', '').charAt(0).toUpperCase() || 'U';
    if (upmAvatar) upmAvatar.textContent = avatarLetter;
    if (upmOnlineStatus) {
      const isOnline = communityMember ? communityMember.online : true;
      upmOnlineStatus.className = `profile-online-indicator ${isOnline ? 'online' : 'offline'}`;
      upmOnlineStatus.title = isOnline ? 'Online agora' : 'Offline';
    }

    // Nome, Handle & Badge
    if (upmDisplayName) upmDisplayName.textContent = profile.displayName || profile.name || cleanTarget.replace('@', '');
    if (upmHandle) upmHandle.textContent = cleanTarget;
    if (upmBadge) {
      const badgeText = isSuperAdmin(cleanTarget) ? '👑 SUPER ADMIN' : (profile.badge || 'Cinéfilo Verificado');
      upmBadge.textContent = badgeText;
    }

    // Idade
    if (upmAge) {
      upmAge.textContent = profile.age ? `${profile.age} anos` : 'Idade não informada';
    }

    // Biografia
    if (upmBio) {
      upmBio.textContent = profile.bio || 'Nenhuma biografia cadastrada ainda.';
    }

    // Filmes Favoritos (Chips)
    if (upmFavMovies) {
      const favStr = profile.favoriteMovies || profile.favoriteMovie || 'Cinema & Séries';
      const favList = String(favStr).split(',').map(s => s.trim()).filter(Boolean);
      if (favList.length === 0) {
        upmFavMovies.innerHTML = '<span class="fav-movie-chip">🎬 Nenhum filme especificado</span>';
      } else {
        upmFavMovies.innerHTML = favList.map(m => `<span class="fav-movie-chip">🎬 ${m}</span>`).join('');
      }
    }

    // Estatísticas (Favoritos, Amigos, Reviews)
    try {
      const targetFavsKey = `lexcine_favorites_${cleanTargetHandle}`;
      const targetFavs = JSON.parse(localStorage.getItem(targetFavsKey)) || [];
      const targetFriends = typeof getFriendsList === 'function' ? getFriendsList(cleanTarget) : [];
      if (upmStatFavorites) upmStatFavorites.textContent = targetFavs.length;
      if (upmStatFriends) upmStatFriends.textContent = targetFriends.length;
      if (upmStatReviews) upmStatReviews.textContent = communityMember ? (communityMember.reviewsCount || 0) : 0;
    } catch (e) {}

    // Botões de Ação
    const isSelf = cleanTargetHandle === cleanMyHandle;
    if (isSelf) {
      if (upmBtnFriendAction) upmBtnFriendAction.classList.add('hidden');
      if (upmBtnChat) upmBtnChat.classList.add('hidden');
      if (upmBtnEditSelf) upmBtnEditSelf.classList.remove('hidden');
    } else {
      if (upmBtnEditSelf) upmBtnEditSelf.classList.add('hidden');
      if (upmBtnChat) upmBtnChat.classList.remove('hidden');
      if (upmBtnFriendAction) {
        upmBtnFriendAction.classList.remove('hidden');
        
        const myFriends = typeof getFriendsList === 'function' ? getFriendsList(currentUser.username) : [];
        const isFriend = myFriends.some(f => cleanUserHandle(f) === cleanTargetHandle);
        const requests = typeof getFriendRequests === 'function' ? getFriendRequests() : [];
        const sentPending = requests.find(r => 
          cleanUserHandle(r.sender) === cleanMyHandle && 
          cleanUserHandle(r.receiver) === cleanTargetHandle && 
          r.status === 'pending'
        );
        const receivedPending = requests.find(r => 
          cleanUserHandle(r.sender) === cleanTargetHandle && 
          cleanUserHandle(r.receiver) === cleanMyHandle && 
          r.status === 'pending'
        );

        if (isFriend) {
          upmBtnFriendAction.innerHTML = '❌ Remover Amigo';
          upmBtnFriendAction.className = 'btn btn-outline-danger';
          upmBtnFriendAction.onclick = () => {
            if (typeof removeFriendship === 'function') removeFriendship(cleanTarget);
            openUserProfileModal(cleanTarget);
          };
        } else if (sentPending) {
          upmBtnFriendAction.innerHTML = '⏳ Solicitação Enviada';
          upmBtnFriendAction.className = 'btn btn-secondary';
          upmBtnFriendAction.onclick = null;
        } else if (receivedPending) {
          upmBtnFriendAction.innerHTML = '✔ Aceitar Solicitação';
          upmBtnFriendAction.className = 'btn btn-primary';
          upmBtnFriendAction.onclick = () => {
            if (typeof acceptFriendRequest === 'function') acceptFriendRequest(receivedPending.id);
            openUserProfileModal(cleanTarget);
          };
        } else {
          upmBtnFriendAction.innerHTML = '➕ Adicionar Amigo';
          upmBtnFriendAction.className = 'btn btn-primary';
          upmBtnFriendAction.onclick = () => {
            if (typeof sendFriendRequest === 'function') sendFriendRequest(cleanTarget);
            openUserProfileModal(cleanTarget);
          };
        }
      }
    }

    // Badge de Match Cinéfilo no Perfil Visualizado
    const upmMatchBadge = document.getElementById('upm-match-badge');
    if (upmMatchBadge) {
      if (!isSelf) {
        const memberData = communityMember || {
          username: cleanTarget,
          favoriteMovie: profile.favoriteMovies || '',
          bio: profile.bio || '',
          matchScore: 84,
          matchReason: 'Afinidade por cinema e streaming'
        };
        const matchInfo = typeof calculateCinephileMatch === 'function' ? calculateCinephileMatch(currentUser, memberData) : { score: 85 };
        upmMatchBadge.innerHTML = `🔥 ${matchInfo.score}% Match Cinéfilo`;
        upmMatchBadge.classList.remove('hidden');
      } else {
        upmMatchBadge.classList.add('hidden');
      }
    }

    if (userProfileViewModal) {
      userProfileViewModal.classList.remove('hidden');
    }
  }

  function closeUserProfileModal() {
    if (userProfileViewModal) {
      userProfileViewModal.classList.add('hidden');
    }
  }

  if (userProfileModalClose) {
    userProfileModalClose.addEventListener('click', closeUserProfileModal);
  }
  if (userProfileViewModal) {
    userProfileViewModal.addEventListener('click', (e) => {
      if (e.target === userProfileViewModal) closeUserProfileModal();
    });
  }

  if (upmBtnChat) {
    upmBtnChat.addEventListener('click', () => {
      if (currentInspectedUsername) {
        closeUserProfileModal();
        if (typeof closeFriendsModal === 'function') closeFriendsModal();
        if (typeof openChatWithUser === 'function') openChatWithUser(currentInspectedUsername);
      }
    });
  }

  if (upmBtnEditSelf) {
    upmBtnEditSelf.addEventListener('click', () => {
      closeUserProfileModal();
      window.location.hash = '#/perfil';
    });
  }

  // --------------------------------------------------------------------------
  // Gestão de Amigos & Rede Social de Cinéfilos
  // --------------------------------------------------------------------------
  const COMMUNITY_MEMBERS = [
    {
      username: '@marcos_cinema',
      name: 'Marcos Silva',
      badge: 'Cinéfilo Mestre',
      avatar: 'M',
      color: 'linear-gradient(135deg, #1e293b, #0f172a)',
      bio: 'Apaixonado por ficção científica, Christopher Nolan e trilhas sonoras épicas.',
      favoriteMovie: 'Interestelar (2014)',
      reviewsCount: 142,
      followersCount: 389,
      isFriend: false,
      online: true,
      activity: 'Avaliou "Interestelar" com ★ 10/10: "Simplesmente impecável!"',
      category: 'scifi',
      genres: ['Ficção Científica', 'Drama', 'Aventura'],
      matchScore: 97,
      matchReason: 'Ambos amam Christopher Nolan & ficção científica espacial'
    },
    {
      username: '@beatriz_filmes',
      name: 'Beatriz Mendes',
      badge: 'Crítica Verificada',
      avatar: 'B',
      color: 'linear-gradient(135deg, #1e293b, #0f172a)',
      bio: 'Estudante de cinema. Foco em produções da A24, dramas e cinema oriental.',
      favoriteMovie: 'A Viagem de Chihiro (2001)',
      reviewsCount: 98,
      followersCount: 512,
      isFriend: false,
      online: true,
      activity: 'Adicionou "Parasita" aos Favoritos',
      category: 'indie',
      genres: ['Cinema de Autor', 'Animação', 'Drama'],
      matchScore: 92,
      matchReason: 'Afinidade em cinema de autor e produções aclamadas pela crítica'
    },
    {
      username: '@lucas_cine',
      name: 'Lucas Pereira',
      badge: 'Colecionador de Clássicos',
      avatar: 'L',
      color: 'linear-gradient(135deg, #1e293b, #0f172a)',
      bio: 'Maratonando os 250 melhores filmes da história do cinema.',
      favoriteMovie: 'O Poderoso Chefão (1972)',
      reviewsCount: 230,
      followersCount: 640,
      isFriend: false,
      online: false,
      activity: 'Escreveu uma resenha para "Pulp Fiction"',
      category: 'classics',
      genres: ['Clássicos', 'Crime', 'Drama'],
      matchScore: 89,
      matchReason: 'Gosto compartilhado por clássicos atemporais e cinema cult'
    },
    {
      username: '@fernanda_geek',
      name: 'Fernanda Souza',
      badge: 'Fã de Oscar',
      avatar: 'F',
      color: 'linear-gradient(135deg, #1e293b, #0f172a)',
      bio: 'Adoro maratonar franquias completas no fim de semana.',
      favoriteMovie: 'Duna: Parte 2 (2024)',
      reviewsCount: 87,
      followersCount: 275,
      isFriend: false,
      online: true,
      activity: 'Assistiu o trailer oficial de "Deadpool & Wolverine"',
      category: 'scifi',
      genres: ['Ficção Científica', 'Ação', 'Blockbusters'],
      matchScore: 94,
      matchReason: 'Conexão em universos épicos, sci-fi contemporâneo e Duna'
    },
    {
      username: '@gabriel_pipoca',
      name: 'Gabriel Costa',
      badge: 'Especialista em Terror',
      avatar: 'G',
      color: 'linear-gradient(135deg, #1e293b, #0f172a)',
      bio: 'Fã incondicional de suspense psicológico, slasher e filmes de terror indie.',
      favoriteMovie: 'Hereditário (2018)',
      reviewsCount: 115,
      followersCount: 420,
      isFriend: false,
      online: true,
      activity: 'Avaliou "Corra!" com ★ 9.5/10',
      category: 'horror',
      genres: ['Terror', 'Suspense', 'Mistério'],
      matchScore: 86,
      matchReason: 'Interesse mútuo em thrillers psicológicos e narrativas intensas'
    },
    {
      username: '@julia_arthouse',
      name: 'Júlia Martins',
      badge: 'Curadora Independente',
      avatar: 'J',
      color: 'linear-gradient(135deg, #1e293b, #0f172a)',
      bio: 'Festival de Cannes, animações clássicas e produções francesas.',
      favoriteMovie: 'Amélie Poulain (2001)',
      reviewsCount: 176,
      followersCount: 810,
      isFriend: false,
      online: false,
      activity: 'Adicionou "Whiplash" aos Favoritos',
      category: 'indie',
      genres: ['Cinema de Autor', 'Drama', 'Romance'],
      matchScore: 83,
      matchReason: 'Sensibilidade artística e apreço por direção de arte refinada'
    },
    {
      username: '@rodrigo_soundtracks',
      name: 'Rodrigo Alves',
      badge: 'Mestre em Trilhas',
      avatar: 'R',
      color: 'linear-gradient(135deg, #0284c7, #0f172a)',
      bio: 'Fascinado pela união entre som e imagem. Hans Zimmer, Vangelis e trilhas orquestrais.',
      favoriteMovie: 'Blade Runner 2049 (2017)',
      reviewsCount: 164,
      followersCount: 480,
      isFriend: false,
      online: true,
      activity: 'Avaliou "Oppenheimer" com ★ 9.8/10 destacando a mixagem de som',
      category: 'scifi',
      genres: ['Ficção Científica', 'Trilhas Sonoras', 'Cyberpunk'],
      matchScore: 95,
      matchReason: 'Afinidade por cinema de alta imersão sensorial e Sci-Fi sonoro'
    },
    {
      username: '@camila_noir',
      name: 'Camila Rocha',
      badge: 'Cinéfila Noturna',
      avatar: 'C',
      color: 'linear-gradient(135deg, #7c3aed, #0f172a)',
      bio: 'Devoradora de suspenses e investigações policiais. David Fincher é genial.',
      favoriteMovie: 'Seven: Os Sete Crimes Capitais (1995)',
      reviewsCount: 128,
      followersCount: 390,
      isFriend: false,
      online: true,
      activity: 'Adicionou "Zodíaco" à sua lista de indispensáveis',
      category: 'horror',
      genres: ['Suspense', 'Mistério', 'Policial'],
      matchScore: 88,
      matchReason: 'Paixão por enredos investigativos cheios de reviravoltas'
    },
    {
      username: '@tiago_retro',
      name: 'Tiago Mendes',
      badge: 'Aficionado VHS Retrô',
      avatar: 'T',
      color: 'linear-gradient(135deg, #b45309, #0f172a)',
      bio: 'Cresci em locadoras de bairro. Fã de fita VHS, cinema oitentista e nostalgia pura.',
      favoriteMovie: 'De Volta Para o Futuro (1985)',
      reviewsCount: 210,
      followersCount: 560,
      isFriend: false,
      online: false,
      activity: 'Alugou 3 fitas retrô na Locadora DevCine',
      category: 'classics',
      genres: ['Clássicos', 'Aventura', 'Anos 80'],
      matchScore: 91,
      matchReason: 'Compartilha o mesmo amor pela estética e espírito da locadora retrô'
    }
  ];

  // Limpeza/Reset automático para garanitir que todas as contas iniciem sem amigos pré-adicionados
  if (!localStorage.getItem('lexcine_friends_clean_reset')) {
    localStorage.setItem('lexcine_user_friends', '[]');
    localStorage.setItem('lexcine_friend_requests', '[]');
    localStorage.setItem('lexcine_friends_clean_reset', 'true');
  }

  const friendsModalBackdrop = document.getElementById('friends-modal-backdrop');
  const friendsModalClose = document.getElementById('friends-modal-close');
  const btnShowFriends = document.getElementById('btn-show-friends');
  const btnShowFriendsSidebar = document.getElementById('cat-friends-sidebar');
  const friendsAddForm = document.getElementById('friends-add-form');
  const friendsUsernameInput = document.getElementById('friends-username-input');

  function getUserFriendsStorageKey(username) {
    const target = username || (currentUser ? currentUser.username : 'usuario');
    const clean = cleanUserHandle(target);
    return `lexcine_user_friends_${clean}`;
  }

  function getFriendsList(username) {
    try {
      const key = getUserFriendsStorageKey(username);
      const saved = localStorage.getItem(key);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Erro ao carregar lista de amigos:', e);
    }
    return [];
  }

  function saveFriendsList(list, username) {
    try {
      const key = getUserFriendsStorageKey(username);
      localStorage.setItem(key, JSON.stringify(list));
      updateFriendsBadges();
    } catch (e) {
      console.error('Erro ao salvar amigos:', e);
    }
  }

  function getFriendRequests() {
    try {
      const saved = localStorage.getItem('lexcine_friend_requests');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Erro ao carregar solicitações de amizade:', e);
    }
    return [];
  }

  function saveFriendRequests(requests) {
    try {
      localStorage.setItem('lexcine_friend_requests', JSON.stringify(requests));
      updateFriendsBadges();
    } catch (e) {
      console.error('Erro ao salvar solicitações:', e);
    }
  }

  function getDynamicCommunityMembers() {
    const members = [...COMMUNITY_MEMBERS];
    try {
      const dbAccounts = JSON.parse(localStorage.getItem('lexcine_users_db') || '{}');
      Object.values(dbAccounts).forEach(acc => {
        if (!acc || !acc.username) return;
        const cleanAccUser = cleanUserHandle(acc.username);
        const existing = members.find(m => cleanUserHandle(m.username) === cleanAccUser);
        const initial = (acc.displayName || acc.username.replace('@', '')).charAt(0).toUpperCase() || 'U';

        if (!existing) {
          members.push({
            username: acc.username,
            name: acc.displayName || acc.name || acc.username.replace('@', ''),
            badge: acc.role === 'super_admin' ? '👑 Super Admin' : 'Cinéfilo Registrado',
            avatar: acc.avatarUrl || initial,
            avatarUrl: acc.avatarUrl || '',
            color: 'linear-gradient(135deg, #38bdf8, #0369a1)',
            bio: acc.bio || 'Membro registrado na comunidade LexCine.',
            favoriteMovie: acc.favoriteMovies || acc.favoriteMovie || 'Cinema & Séries',
            age: acc.age || null,
            reviewsCount: 0,
            followersCount: 0,
            isFriend: false,
            online: true,
            activity: 'Entrou para a comunidade LexCine'
          });
        } else {
          if (acc.displayName) existing.name = acc.displayName;
          if (acc.avatarUrl) {
            existing.avatar = acc.avatarUrl;
            existing.avatarUrl = acc.avatarUrl;
          }
          if (acc.bio) existing.bio = acc.bio;
          if (acc.age) existing.age = acc.age;
          if (acc.favoriteMovies) existing.favoriteMovie = acc.favoriteMovies;
        }
      });
    } catch (e) {}
    return members;
  }

  function updateFriendsBadges() {
    const friends = getFriendsList(currentUser.username);
    const requests = getFriendRequests();
    const myUsername = cleanUserHandle(currentUser.username);
    
    const pendingIncoming = requests.filter(r => 
      cleanUserHandle(r.receiver) === myUsername && r.status === 'pending'
    );

    const countFriends = friends.length;
    const countRequests = pendingIncoming.length;

    const badgeNav = document.getElementById('fav-friends-count');
    const badgeTab = document.getElementById('friends-count-badge-tab');
    const badgeSidebar = document.getElementById('sidebar-friends-count');
    const badgeRequests = document.getElementById('friends-requests-count-badge');

    if (badgeNav) badgeNav.textContent = countFriends;
    if (badgeTab) badgeTab.textContent = countFriends;
    if (badgeSidebar) badgeSidebar.textContent = countFriends;
    if (badgeRequests) badgeRequests.textContent = countRequests;

    if (btnShowFriends) {
      btnShowFriends.title = countRequests > 0
        ? `Ver minhas amizades (${countRequests} solicitação${countRequests > 1 ? 'ões' : ''} pendente${countRequests > 1 ? 's' : ''})`
        : 'Ver minhas amizades e rede de cinéfilos';
    }
  }

  function sendFriendRequest(targetUsername) {
    if (!targetUsername) return;
    const cleanTarget = targetUsername.startsWith('@') ? targetUsername : `@${targetUsername}`;
    const cleanMyUser = currentUser.username || '@usuario';

    if (cleanUserHandle(cleanTarget) === cleanUserHandle(cleanMyUser)) {
      showToast('Você não pode enviar uma solicitação para si mesmo.', 'warning');
      return;
    }

    let friends = getFriendsList(cleanMyUser);
    if (friends.some(f => cleanUserHandle(f) === cleanUserHandle(cleanTarget))) {
      showToast(`Você e ${cleanTarget} já são amigos!`, 'info');
      return;
    }

    let requests = getFriendRequests();

    // Se já houver pedido enviado por mim
    const existingSent = requests.find(r => 
      cleanUserHandle(r.sender) === cleanUserHandle(cleanMyUser) && 
      cleanUserHandle(r.receiver) === cleanUserHandle(cleanTarget) && 
      r.status === 'pending'
    );
    if (existingSent) {
      showToast(`Você já enviou uma solicitação para ${cleanTarget}. Aguarde a aceitação!`, 'info');
      return;
    }

    // Se o usuário alvo já enviou para mim, aceita a amizade imediatamente
    const existingIncoming = requests.find(r => 
      cleanUserHandle(r.sender) === cleanUserHandle(cleanTarget) && 
      cleanUserHandle(r.receiver) === cleanUserHandle(cleanMyUser) && 
      r.status === 'pending'
    );
    if (existingIncoming) {
      acceptFriendRequest(existingIncoming.id);
      return;
    }

    const newReq = {
      id: Date.now(),
      sender: cleanMyUser,
      receiver: cleanTarget,
      status: 'pending',
      created_at: new Date().toISOString()
    };
    requests.push(newReq);
    saveFriendRequests(requests);

    showToast(`📩 Solicitação de amizade enviada para ${cleanTarget}!`, 'success');
    renderFriendsUI();
  }

  function acceptFriendRequest(requestId) {
    let requests = getFriendRequests();
    const req = requests.find(r => r.id == requestId);
    if (!req) return;

    req.status = 'accepted';
    saveFriendRequests(requests);

    // Adiciona à lista privada do destinatário
    let receiverFriends = getFriendsList(req.receiver);
    if (!receiverFriends.some(f => cleanUserHandle(f) === cleanUserHandle(req.sender))) {
      receiverFriends.push(req.sender);
      saveFriendsList(receiverFriends, req.receiver);
    }

    // Adiciona à lista privada do remetente
    let senderFriends = getFriendsList(req.sender);
    if (!senderFriends.some(f => cleanUserHandle(f) === cleanUserHandle(req.receiver))) {
      senderFriends.push(req.receiver);
      saveFriendsList(senderFriends, req.sender);
    }

    const otherUser = cleanUserHandle(req.sender) === cleanUserHandle(currentUser.username) ? req.receiver : req.sender;
    showToast(`🎉 Solicitação aceita! Agora você e ${otherUser} são amigos.`, 'success');
    renderFriendsUI();
  }

  function declineFriendRequest(requestId) {
    let requests = getFriendRequests();
    const req = requests.find(r => r.id == requestId);
    if (!req) return;

    req.status = 'declined';
    saveFriendRequests(requests);

    showToast('Solicitação de amizade recusada.', 'info');
    renderFriendsUI();
  }

  function cancelFriendRequest(requestId) {
    let requests = getFriendRequests();
    requests = requests.filter(r => r.id != requestId);
    saveFriendRequests(requests);

    showToast('Solicitação de amizade cancelada.', 'info');
    renderFriendsUI();
  }

  function removeFriendship(targetUsername) {
    let myFriends = getFriendsList(currentUser.username);
    myFriends = myFriends.filter(u => cleanUserHandle(u) !== cleanUserHandle(targetUsername));
    saveFriendsList(myFriends, currentUser.username);

    let targetFriends = getFriendsList(targetUsername);
    targetFriends = targetFriends.filter(u => cleanUserHandle(u) !== cleanUserHandle(currentUser.username));
    saveFriendsList(targetFriends, targetUsername);

    showToast(`Você removeu ${targetUsername} da sua lista de amigos.`, 'info');
    renderFriendsUI();
  }

  function openFriendsModal() {
    if (friendsModalBackdrop) {
      // Garante que abra na aba "Meus Amigos" para visualizar suas amizades
      document.querySelectorAll('.friends-tab-btn').forEach(b => b.classList.remove('active'));
      const myTabBtn = document.getElementById('friends-tab-my');
      if (myTabBtn) myTabBtn.classList.add('active');
      document.querySelectorAll('.friends-tab-content').forEach(c => c.classList.add('hidden'));
      const myTabContent = document.getElementById('tab-content-my');
      if (myTabContent) myTabContent.classList.remove('hidden');

      friendsModalBackdrop.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
      renderFriendsUI();
    }
  }

  function closeFriendsModal() {
    if (friendsModalBackdrop) {
      friendsModalBackdrop.classList.add('hidden');
      document.body.style.overflow = '';
    }
  }

  let currentDiscoverFilter = 'all';
  let currentDiscoverSearch = '';

  function calculateCinephileMatch(user, member) {
    let score = member.matchScore || 82;
    let reason = member.matchReason || 'Grande afinidade cinéfila com seu perfil';
    const memberFavMovie = (member.favoriteMovie || '').toLowerCase();
    const cleanMovieTitle = memberFavMovie.replace(/\(\d{4}\)/, '').trim();

    try {
      const cleanUser = cleanUserHandle((user && user.username) ? user.username : '');
      const userFavsKey = `lexcine_favorites_${cleanUser}`;
      const userFavs = JSON.parse(localStorage.getItem(userFavsKey) || '[]');
      const userRentalsKey = `lexcine_rentals_${cleanUser}`;
      const userRentals = JSON.parse(localStorage.getItem(userRentalsKey) || '[]');
      const userProfileKey = `lexcine_user_profile_${cleanUser}`;
      const userProfile = JSON.parse(localStorage.getItem(userProfileKey) || '{}');

      const userTasteTokens = [
        (user && user.favoriteMovies) || '',
        userProfile.favoriteMovies || '',
        ...(userFavs.map(f => (f.title || f.Title || ''))),
        ...(userRentals.map(r => (r.title || '')))
      ].join(' ').toLowerCase();

      // Se ambos compartilham o mesmo filme ou termo
      if (cleanMovieTitle && userTasteTokens.includes(cleanMovieTitle)) {
        score = Math.min(99, Math.max(score, 94) + 4);
        reason = `Ambos amam "${member.favoriteMovie}" nos favoritos!`;
      } else if (userTasteTokens.includes('nolan') && (member.bio || '').toLowerCase().includes('nolan')) {
        score = Math.min(98, score + 5);
        reason = 'Ambos são fãs declarados de Christopher Nolan e ficções complexas';
      } else if (userTasteTokens.includes('duna') && (member.bio || '').toLowerCase().includes('duna')) {
        score = Math.min(97, score + 4);
        reason = 'Conexão Sci-Fi: fascínio mútuo pelo universo épico de Frank Herbert';
      } else if (userTasteTokens.includes('terror') && member.category === 'horror') {
        score = Math.min(96, score + 5);
        reason = 'Ambos compartilham apreço por suspense de alta tensão e terror';
      }
    } catch (e) {
      console.warn('Erro ao calcular compatibilidade cinéfila:', e);
    }

    return { score, reason };
  }

  function renderFriendsUI() {
    const myFriendsGrid = document.getElementById('my-friends-grid');
    const requestsFriendsGrid = document.getElementById('requests-friends-grid');
    const discoverFriendsGrid = document.getElementById('discover-friends-grid');

    const myUsername = (currentUser.username || '').toLowerCase();
    const friendsUsernames = getFriendsList().map(f => f.toLowerCase());
    const requests = getFriendRequests();
    const members = getDynamicCommunityMembers();

    // 1. Meus Amigos
    if (myFriendsGrid) {
      myFriendsGrid.innerHTML = '';
      const myFriends = members.filter(m => friendsUsernames.includes(m.username.toLowerCase()));
      if (myFriends.length === 0) {
        myFriendsGrid.innerHTML = `
          <div class="empty-friends-box">
            <span class="empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
              </svg>
            </span>
            <h3>Você ainda não possui amigos aceitos</h3>
            <p>Envie solicitações na aba "Descobrir Cinéfilos" ou adicione alguém pelo @username acima.</p>
          </div>`;
      } else {
        myFriends.forEach(m => {
          myFriendsGrid.appendChild(createFriendCard(m, 'is_friend'));
        });
      }
    }

    // 2. Solicitações Pendentes (Recebidas e Enviadas)
    if (requestsFriendsGrid) {
      requestsFriendsGrid.innerHTML = '';
      const incomingPending = requests.filter(r => r.receiver.toLowerCase() === myUsername && r.status === 'pending');
      const outgoingPending = requests.filter(r => r.sender.toLowerCase() === myUsername && r.status === 'pending');

      if (incomingPending.length === 0 && outgoingPending.length === 0) {
        requestsFriendsGrid.innerHTML = `
          <div class="empty-friends-box">
            <span class="empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                <polyline points="22,6 12,13 2,6"></polyline>
              </svg>
            </span>
            <h3>Nenhuma solicitação de amizade pendente</h3>
            <p>Quando alguém enviar um pedido de amizade para você, ele aparecerá aqui para aceitar ou recusar.</p>
          </div>`;
      } else {
        // Renderiza Recebidas
        incomingPending.forEach(req => {
          let member = members.find(m => m.username.toLowerCase() === req.sender.toLowerCase());
          if (!member) {
            member = {
              username: req.sender,
              name: req.sender.replace('@', ''),
              badge: 'Cinéfilo',
              avatar: req.sender.charAt(1).toUpperCase() || 'U',
              color: '#38bdf8',
              bio: 'Enviou uma solicitação de amizade para você.',
              favoriteMovie: 'Cinema',
              reviewsCount: 0,
              followersCount: 0
            };
          }
          requestsFriendsGrid.appendChild(createRequestCard(member, req, 'incoming'));
        });

        // Renderiza Enviadas
        outgoingPending.forEach(req => {
          let member = members.find(m => m.username.toLowerCase() === req.receiver.toLowerCase());
          if (!member) {
            member = {
              username: req.receiver,
              name: req.receiver.replace('@', ''),
              badge: 'Cinéfilo',
              avatar: req.receiver.charAt(1).toUpperCase() || 'U',
              color: '#64748b',
              bio: 'Aguardando confirmação de amizade.',
              favoriteMovie: 'Cinema',
              reviewsCount: 0,
              followersCount: 0
            };
          }
          requestsFriendsGrid.appendChild(createRequestCard(member, req, 'outgoing'));
        });
      }
    }

    // 3. Descobrir Cinéfilos (Com Algoritmo de Match Cinéfilo)
    if (discoverFriendsGrid) {
      discoverFriendsGrid.innerHTML = '';
      let discoverMembers = members.filter(m => 
        m.username.toLowerCase() !== myUsername && 
        !friendsUsernames.includes(m.username.toLowerCase())
      );

      // Calcular match para cada membro
      discoverMembers.forEach(m => {
        m._match = calculateCinephileMatch(currentUser, m);
      });

      // Filtro por categorias
      if (currentDiscoverFilter === 'scifi') {
        discoverMembers = discoverMembers.filter(m => m.category === 'scifi' || (m.genres && m.genres.some(g => g.toLowerCase().includes('ficção') || g.toLowerCase().includes('sci-fi'))));
      } else if (currentDiscoverFilter === 'classics') {
        discoverMembers = discoverMembers.filter(m => m.category === 'classics' || (m.genres && m.genres.some(g => g.toLowerCase().includes('clássico') || g.toLowerCase().includes('crime'))));
      } else if (currentDiscoverFilter === 'horror') {
        discoverMembers = discoverMembers.filter(m => m.category === 'horror' || (m.genres && m.genres.some(g => g.toLowerCase().includes('terror') || g.toLowerCase().includes('suspense'))));
      } else if (currentDiscoverFilter === 'indie') {
        discoverMembers = discoverMembers.filter(m => m.category === 'indie' || (m.genres && m.genres.some(g => g.toLowerCase().includes('indie') || g.toLowerCase().includes('autor') || g.toLowerCase().includes('drama'))));
      } else if (currentDiscoverFilter === 'online') {
        discoverMembers = discoverMembers.filter(m => m.online === true);
      }

      // Filtro por termo de busca
      if (currentDiscoverSearch) {
        const q = currentDiscoverSearch.toLowerCase().trim();
        discoverMembers = discoverMembers.filter(m => 
          (m.name || '').toLowerCase().includes(q) ||
          (m.username || '').toLowerCase().includes(q) ||
          (m.favoriteMovie || '').toLowerCase().includes(q) ||
          (m.bio || '').toLowerCase().includes(q) ||
          (m.genres && m.genres.some(g => g.toLowerCase().includes(q)))
        );
      }

      // Ordenar por afinidade (maior match score primeiro)
      discoverMembers.sort((a, b) => (b._match ? b._match.score : 0) - (a._match ? a._match.score : 0));

      if (discoverMembers.length === 0) {
        discoverFriendsGrid.innerHTML = `
          <div class="empty-friends-box">
            <span class="empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
            </span>
            <h3>Nenhum cinéfilo encontrado para este filtro</h3>
            <p>Tente selecionar "Maior Compatibilidade" ou limpar o campo de busca para ver todas as sugestões.</p>
          </div>`;
      } else {
        discoverMembers.forEach(m => {
          const sentReq = requests.find(r => r.sender.toLowerCase() === myUsername && r.receiver.toLowerCase() === m.username.toLowerCase() && r.status === 'pending');
          const recReq = requests.find(r => r.receiver.toLowerCase() === myUsername && r.sender.toLowerCase() === m.username.toLowerCase() && r.status === 'pending');

          let cardState = 'none';
          if (sentReq) cardState = 'sent_pending';
          else if (recReq) cardState = 'received_pending';

          discoverFriendsGrid.appendChild(createDiscoverMatchCard(m, m._match, cardState, sentReq || recReq));
        });
      }
    }

    updateFriendsBadges();
  }

  function createRequestCard(member, req, type) {
    const card = document.createElement('div');
    card.className = 'friend-card glass-panel';
    card.innerHTML = `
      <div class="friend-card-header user-profile-clickable" title="Clique para ver o perfil completo de ${member.username}">
        <div class="friend-avatar-wrap">
          <div class="friend-avatar" style="background-color: ${member.color}">${member.avatar}</div>
        </div>
        <div class="friend-user-details">
          <h4 class="friend-name">${member.name}</h4>
          <span class="friend-handle">${member.username}</span>
          <span class="friend-badge-tag">${type === 'incoming' ? '📩 Pedido Recebido' : '⏳ Aguardando Resposta'}</span>
        </div>
      </div>
      <p class="friend-bio">${member.bio || ''}</p>
      <div class="friend-card-actions">
        ${type === 'incoming' ? `
          <button class="btn btn-primary btn-sm btn-accept-req" data-id="${req.id}">✔ Aceitar</button>
          <button class="btn btn-outline-danger btn-sm btn-decline-req" data-id="${req.id}">✖ Recusar</button>
        ` : `
          <button class="btn btn-outline-danger btn-sm btn-cancel-req" data-id="${req.id}">Cancelar Solicitação</button>
        `}
      </div>
    `;

    const headerEl = card.querySelector('.friend-card-header');
    if (headerEl) {
      headerEl.addEventListener('click', (e) => {
        if (!e.target.closest('button')) {
          openUserProfileModal(member.username);
        }
      });
    }

    const btnAccept = card.querySelector('.btn-accept-req');
    if (btnAccept) btnAccept.addEventListener('click', () => acceptFriendRequest(req.id));

    const btnDecline = card.querySelector('.btn-decline-req');
    if (btnDecline) btnDecline.addEventListener('click', () => declineFriendRequest(req.id));

    const btnCancel = card.querySelector('.btn-cancel-req');
    if (btnCancel) btnCancel.addEventListener('click', () => cancelFriendRequest(req.id));

    return card;
  }

  function createFriendCard(member, state, reqObj = null) {
    const card = document.createElement('div');
    card.className = 'friend-card glass-panel';

    let actionBtnHtml = '';
    if (state === 'is_friend') {
      actionBtnHtml = `<button class="btn btn-outline-danger btn-sm btn-remove-friend" data-user="${member.username}">Remover Amigo</button>`;
    } else if (state === 'sent_pending') {
      actionBtnHtml = `<button class="btn btn-secondary btn-sm" disabled>⏳ Solicitação Enviada</button>`;
    } else if (state === 'received_pending') {
      actionBtnHtml = `<button class="btn btn-primary btn-sm btn-accept-req" data-id="${reqObj ? reqObj.id : ''}">✔ Aceitar Pedido</button>`;
    } else {
      actionBtnHtml = `<button class="btn btn-primary btn-sm btn-send-req" data-user="${member.username}">➕ Enviar Solicitação</button>`;
    }

    card.innerHTML = `
      <div class="friend-card-header user-profile-clickable" title="Clique para ver o perfil completo de ${member.username}">
        <div class="friend-avatar-wrap">
          <div class="friend-avatar" style="background-color: ${member.color}">${member.avatar}</div>
          <span class="online-indicator ${member.online ? 'online' : 'offline'}" title="${member.online ? 'Online agora' : 'Offline'}"></span>
        </div>
        <div class="friend-user-details">
          <h4 class="friend-name">${member.name}</h4>
          <span class="friend-handle">${member.username}</span>
          <span class="friend-badge-tag">${member.badge}</span>
        </div>
      </div>
      <p class="friend-bio">${member.bio || ''}</p>
      <div class="friend-fav-movie">
        <span class="fav-movie-label">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"></rect>
            <line x1="7" y1="2" x2="7" y2="22"></line>
            <line x1="17" y1="2" x2="17" y2="22"></line>
            <line x1="2" y1="12" x2="22" y2="12"></line>
          </svg>
          Favorito:
        </span>
        <strong class="fav-movie-name">${member.favoriteMovie || 'Cinema'}</strong>
      </div>
      <div class="friend-stats">
        <span><strong>${member.reviewsCount || 0}</strong> avaliações</span>
        <span><strong>${member.followersCount || 0}</strong> seguidores</span>
      </div>
      <div class="friend-card-actions">
        ${actionBtnHtml}
        <button class="btn btn-outline btn-sm btn-open-chat" data-user="${member.username}">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
          </svg>
          <span>Mensagem</span>
        </button>
      </div>
    `;

    const headerEl = card.querySelector('.friend-card-header');
    if (headerEl) {
      headerEl.addEventListener('click', (e) => {
        if (!e.target.closest('button')) {
          openUserProfileModal(member.username);
        }
      });
    }

    const btnRemove = card.querySelector('.btn-remove-friend');
    if (btnRemove) btnRemove.addEventListener('click', () => removeFriendship(member.username));

    const btnSend = card.querySelector('.btn-send-req');
    if (btnSend) btnSend.addEventListener('click', () => sendFriendRequest(member.username));

    const btnAccept = card.querySelector('.btn-accept-req');
    if (btnAccept && reqObj) btnAccept.addEventListener('click', () => acceptFriendRequest(reqObj.id));

    const btnChat = card.querySelector('.btn-open-chat');
    if (btnChat) {
      btnChat.addEventListener('click', () => {
        closeFriendsModal();
        openChatWithUser(member.username);
      });
    }

    return card;
  }

  function createDiscoverMatchCard(member, match, state, reqObj = null) {
    const card = document.createElement('div');
    card.className = 'discover-card';

    let actionBtnHtml = '';
    if (state === 'sent_pending') {
      actionBtnHtml = `<button class="btn btn-secondary btn-sm" disabled>Pedido Enviado</button>`;
    } else if (state === 'received_pending') {
      actionBtnHtml = `<button class="btn btn-primary btn-sm btn-accept-req" data-id="${reqObj ? reqObj.id : ''}">Aceitar Amizade</button>`;
    } else {
      actionBtnHtml = `<button class="btn btn-quick-connect btn-sm btn-discover-add" data-user="${member.username}">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
          <circle cx="9" cy="7" r="4"></circle>
          <line x1="20" y1="8" x2="20" y2="14"></line>
          <line x1="17" y1="11" x2="23" y2="11"></line>
        </svg>
        <span>Conectar</span>
      </button>`;
    }

    const tagsHtml = (member.genres || ['Cinema', 'Filmes'])
      .slice(0, 3)
      .map(g => `<span class="discover-tag">#${g.replace(/\s+/g, '')}</span>`)
      .join(' ');

    card.innerHTML = `
      <div class="discover-card-top">
        <div class="discover-card-user" title="Ver perfil de ${member.username}">
          <div class="friend-avatar-wrap">
            <div class="friend-avatar" style="background: ${member.color || '#1e293b'}">${member.avatar}</div>
            <span class="online-indicator ${member.online ? 'online' : 'offline'}" title="${member.online ? 'Online agora' : 'Offline'}"></span>
          </div>
          <div class="friend-user-details">
            <h4 class="friend-name">${member.name}</h4>
            <span class="friend-handle">${member.username}</span>
            <span class="friend-badge-tag">${member.badge}</span>
          </div>
        </div>
        <div class="discover-match-badge" title="Compatibilidade estimada de gosto cinematográfico">
          <svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
          </svg>
          <span class="match-val">${match.score}%</span>
          <span style="font-size:0.64rem; opacity:0.85;">MATCH</span>
        </div>
      </div>

      <div class="discover-affinity-box">
        <span class="discover-affinity-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
          </svg>
        </span>
        <span>${match.reason}</span>
      </div>

      <div class="discover-tags-row">
        ${tagsHtml}
      </div>

      <p class="friend-bio">${member.bio || ''}</p>

      <div class="discover-card-fav">
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"></rect>
          <line x1="7" y1="2" x2="7" y2="22"></line>
          <line x1="17" y1="2" x2="17" y2="22"></line>
          <line x1="2" y1="12" x2="22" y2="12"></line>
        </svg>
        <span>Favorito: <strong>${member.favoriteMovie || 'Cinema & Séries'}</strong></span>
      </div>

      <div class="friend-stats">
        <span><strong>${member.reviewsCount || 0}</strong> resenhas</span>
        <span><strong>${member.followersCount || 0}</strong> seguidores</span>
      </div>

      <div class="friend-card-actions">
        ${actionBtnHtml}
        <button class="btn btn-outline btn-sm btn-discover-profile" data-user="${member.username}">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
            <circle cx="12" cy="7" r="4"></circle>
          </svg>
          <span>Perfil</span>
        </button>
        <button class="btn btn-outline btn-sm btn-icon-only btn-open-chat" data-user="${member.username}" title="Enviar Mensagem" aria-label="Enviar Mensagem">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
          </svg>
        </button>
      </div>
    `;

    const userClickable = card.querySelector('.discover-card-user');
    if (userClickable) {
      userClickable.addEventListener('click', () => openUserProfileModal(member.username));
    }

    const btnProfile = card.querySelector('.btn-discover-profile');
    if (btnProfile) {
      btnProfile.addEventListener('click', () => openUserProfileModal(member.username));
    }

    const btnAdd = card.querySelector('.btn-discover-add');
    if (btnAdd) {
      btnAdd.addEventListener('click', () => {
        sendFriendRequest(member.username);
        renderFriendsUI();
      });
    }

    const btnAccept = card.querySelector('.btn-accept-req');
    if (btnAccept && reqObj) {
      btnAccept.addEventListener('click', () => {
        acceptFriendRequest(reqObj.id);
        renderFriendsUI();
      });
    }

    const btnChat = card.querySelector('.btn-open-chat');
    if (btnChat) {
      btnChat.addEventListener('click', () => {
        closeFriendsModal();
        openChatWithUser(member.username);
      });
    }

    return card;
  }

  // Event Listeners do Modal de Amigos
  if (btnShowFriends) btnShowFriends.addEventListener('click', openFriendsModal);
  if (btnShowFriendsSidebar) btnShowFriendsSidebar.addEventListener('click', openFriendsModal);
  if (friendsModalClose) friendsModalClose.addEventListener('click', closeFriendsModal);

  if (friendsModalBackdrop) {
    friendsModalBackdrop.addEventListener('click', (e) => {
      if (e.target === friendsModalBackdrop) closeFriendsModal();
    });
  }

  // Filtros Rápidos de Descoberta
  const discoverFilterChips = document.querySelectorAll('.discover-filter-chip');
  discoverFilterChips.forEach(chip => {
    chip.addEventListener('click', () => {
      discoverFilterChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentDiscoverFilter = chip.getAttribute('data-filter') || 'all';
      renderFriendsUI();
    });
  });

  // Busca de Cinéfilos na Descoberta
  const discoverSearchInput = document.getElementById('discover-search-input');
  if (discoverSearchInput) {
    discoverSearchInput.addEventListener('input', (e) => {
      currentDiscoverSearch = e.target.value || '';
      renderFriendsUI();
    });
  }

  // Troca de Abas do Modal de Amigos
  const friendsTabBtns = document.querySelectorAll('.friends-tab-btn');
  friendsTabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabKey = btn.getAttribute('data-tab');
      friendsTabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      document.querySelectorAll('.friends-tab-content').forEach(c => c.classList.add('hidden'));
      const activeContent = document.getElementById(`tab-content-${tabKey}`);
      if (activeContent) activeContent.classList.remove('hidden');
    });
  });

  // Form de Enviar Solicitação de Amizade por Username
  if (friendsAddForm) {
    friendsAddForm.addEventListener('submit', (e) => {
      e.preventDefault();
      let username = (friendsUsernameInput.value || '').trim();
      if (!username) return;
      sendFriendRequest(username);
      friendsUsernameInput.value = '';
    });
  }

  // --------------------------------------------------------------------------
  // Chat Flutuante Estilo Facebook Messenger
  // --------------------------------------------------------------------------
  let activeChatUsername = '@marcos_cinema';

  const INITIAL_CHAT_MESSAGES = {
    '@marcos_cinema': [
      { sender: 'them', text: 'Fala cara! Já assistiu ao novo trailer de Duna: Parte 2? 🚀', time: '14:20' },
      { sender: 'them', text: 'Interestelar continua sendo meu filme favorito de todos os tempos!', time: '14:21' }
    ],
    '@beatriz_filmes': [
      { sender: 'them', text: 'Oi!! O que achou de A Viagem de Chihiro? 🐉', time: '10:15' },
      { sender: 'them', text: 'Estou maratonando os vencedores do Oscar deste ano!', time: '10:18' }
    ],
    '@lucas_cine': [
      { sender: 'them', text: 'E aí! Vi que você avaliou Se7en. Aquele final é inacreditável né?', time: 'Ontem' }
    ],
    '@fernanda_geek': [
      { sender: 'them', text: 'Bora organizar uma maratona de cinema no fim de semana? 🍿', time: 'Há 2 dias' }
    ]
  };

  const CHAT_SIMULATED_RESPONSES = {
    '@marcos_cinema': [
      'Caramba, concordo demais com você! O cinema do Nolan é diferenciado 🎬',
      'Com certeza! Essa cena é uma das mais épicas já filmadas.',
      'Sensacional! O que acha de montarmos uma lista juntos no LexCine?'
    ],
    '@beatriz_filmes': [
      'Nossa, SIM!! A fotografia e a trilha sonora desse filme me arrepiam toda vez! ✨',
      'Muito legal! Vou adicionar esse filme para assistir hoje mesmo!',
      'Concordo 100%! O cinema oriental tem uma sensibilidade única.'
    ],
    '@lucas_cine': [
      'Exatamente!! Um clássico que nunca envelhece. 🎞️',
      'Boa observação! A atuação ali é nível Oscar pura.',
      'Com certeza meu amigo, vale a pena reassistir em 4K!'
    ],
    '@fernanda_geek': [
      'Demais!! Já estou preparando a pipoca aqui! 🍿🎉',
      'Pode contar comigo! Vou chamar a galera do grupo também.'
    ]
  };

  const chatWidgetWindow = document.getElementById('chat-widget-window');
  const chatWidgetTrigger = document.getElementById('chat-widget-trigger');
  const btnMinimizeChat = document.getElementById('btn-minimize-chat');
  const btnCloseChat = document.getElementById('btn-close-chat');
  const chatMessagesBody = document.getElementById('chat-messages-body');
  const chatFriendsRow = document.getElementById('chat-friends-row');
  const chatInputForm = document.getElementById('chat-input-form');
  const chatMessageInput = document.getElementById('chat-message-input');
  const chatActiveAvatar = document.getElementById('chat-active-avatar');
  const chatActiveName = document.getElementById('chat-active-name');
  const chatActiveHandle = document.getElementById('chat-active-handle');
  const chatActiveStatus = document.getElementById('chat-active-status');

  function cleanUserHandle(u) {
    return String(u || '').trim().toLowerCase().replace(/^@/, '');
  }

  function getChatConversationKey(user1, user2) {
    const u1 = cleanUserHandle(user1);
    const u2 = cleanUserHandle(user2);
    return [u1, u2].sort().join('_');
  }

  function getChatHistory(targetUsername) {
    try {
      const allChats = JSON.parse(localStorage.getItem('lexcine_chat_messages')) || {};
      const key = getChatConversationKey(currentUser.username, targetUsername);
      if (allChats[key]) return allChats[key];

      const u1 = cleanUserHandle(currentUser.username);
      const u2 = cleanUserHandle(targetUsername);
      const matchedKey = Object.keys(allChats).find(k => {
        const kClean = k.toLowerCase().replace(/@/g, '');
        return kClean.includes(u1) && kClean.includes(u2);
      });
      if (matchedKey && allChats[matchedKey]) return allChats[matchedKey];
    } catch (e) {
      console.warn('Erro ao carregar mensagens:', e);
    }
    return INITIAL_CHAT_MESSAGES[targetUsername] || [];
  }

  function saveChatMessageLocal(targetUsername, text) {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const myUsername = currentUser.username || '@usuario';

    const msgObj = {
      id: Date.now(),
      sender: myUsername,
      receiver: targetUsername,
      text: text,
      time: timeStr,
      created_at: now.toISOString()
    };

    try {
      const allChats = JSON.parse(localStorage.getItem('lexcine_chat_messages')) || {};
      const key = getChatConversationKey(myUsername, targetUsername);
      if (!allChats[key]) allChats[key] = [];
      allChats[key].push(msgObj);
      localStorage.setItem('lexcine_chat_messages', JSON.stringify(allChats));
    } catch (e) {
      console.error('Erro ao salvar mensagem localmente:', e);
    }

    // Tenta sincronizar com Supabase se disponível
    try {
      sendChatMessage({
        senderUsername: myUsername,
        receiverUsername: targetUsername,
        message: text
      });
    } catch (err) {}

    return msgObj;
  }

  function openChatWithUser(username) {
    if (!username) username = '@marcos_cinema';
    activeChatUsername = username;

    if (chatWidgetWindow) {
      chatWidgetWindow.classList.remove('hidden');
    }

    renderChatHeader();
    renderChatFriendsRow();
    renderChatMessages();
    if (chatMessageInput) chatMessageInput.focus();
  }

  function toggleChatWidget() {
    if (chatWidgetWindow) {
      const isHidden = chatWidgetWindow.classList.contains('hidden');
      if (isHidden) {
        openChatWithUser(activeChatUsername);
      } else {
        chatWidgetWindow.classList.add('hidden');
      }
    }
  }

  function renderChatHeader() {
    const member = getDynamicCommunityMembers().find(m => cleanUserHandle(m.username) === cleanUserHandle(activeChatUsername)) || {
      name: activeChatUsername.replace('@', ''),
      username: activeChatUsername,
      avatar: activeChatUsername.replace('@', '').charAt(0).toUpperCase() || 'U',
      color: '#38bdf8',
      online: true
    };

    if (chatActiveAvatar) {
      chatActiveAvatar.textContent = member.avatar;
      chatActiveAvatar.style.backgroundColor = member.color;
    }
    if (chatActiveName) chatActiveName.textContent = member.name;
    if (chatActiveHandle) chatActiveHandle.textContent = member.username;
    if (chatActiveStatus) {
      chatActiveStatus.className = `online-indicator ${member.online ? 'online' : 'offline'}`;
    }
  }

  function renderChatFriendsRow() {
    if (!chatFriendsRow) return;
    chatFriendsRow.innerHTML = '';

    const friendsList = getFriendsList();
    const members = getDynamicCommunityMembers();
    const activeFriends = members.filter(m => friendsList.some(f => cleanUserHandle(f) === cleanUserHandle(m.username)));

    activeFriends.forEach(m => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chat-friend-bubble ${cleanUserHandle(m.username) === cleanUserHandle(activeChatUsername) ? 'active' : ''}`;
      btn.title = `Conversar com ${m.name} (${m.username})`;
      btn.innerHTML = `
        <div class="chat-friend-avatar" style="background-color: ${m.color}">${m.avatar}</div>
        <span class="online-dot ${m.online ? 'online' : 'offline'}"></span>
      `;
      btn.addEventListener('click', () => {
        openChatWithUser(m.username);
      });
      chatFriendsRow.appendChild(btn);
    });
  }

  function renderChatMessages() {
    if (!chatMessagesBody) return;

    const history = getChatHistory(activeChatUsername);
    const member = getDynamicCommunityMembers().find(m => cleanUserHandle(m.username) === cleanUserHandle(activeChatUsername)) || {
      avatar: activeChatUsername.replace('@', '').charAt(0).toUpperCase() || 'U',
      color: '#38bdf8'
    };

    if (history.length === 0) {
      chatMessagesBody.innerHTML = `
        <div class="chat-empty-notice">
          <span>💬</span>
          <p>Nenhuma mensagem enviada ainda. Diga um oi para ${activeChatUsername}!</p>
        </div>`;
      return;
    }

    let lastRenderedChatSig = '';
    const DOUBLE_CHECK_SVG = '<svg class="chat-read-check" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline><polyline points="22 10 13.5 18.5 11 16"></polyline></svg>';

    chatMessagesBody.innerHTML = '';
    const datePill = document.createElement('div');
    datePill.className = 'chat-date-pill';
    datePill.innerHTML = '<span>Hoje</span>';
    chatMessagesBody.appendChild(datePill);

    const myUsernameClean = cleanUserHandle(currentUser.username);

    history.forEach(msg => {
      const bubble = document.createElement('div');
      const msgSenderClean = cleanUserHandle(msg.sender_username || msg.sender);
      const isMe = msgSenderClean === myUsernameClean || msg.sender === 'me';
      bubble.className = `chat-bubble-wrap ${isMe ? 'me' : 'them'}`;

      bubble.innerHTML = `
        ${!isMe ? `<div class="chat-msg-avatar">${member.avatar}</div>` : ''}
        <div class="chat-bubble ${isMe ? 'bubble-me' : 'bubble-them'}">
          <p class="chat-msg-text">${msg.text || msg.message}</p>
          <span class="chat-msg-time">${msg.time || 'agora'}${isMe ? DOUBLE_CHECK_SVG : ''}</span>
        </div>
      `;
      chatMessagesBody.appendChild(bubble);
    });

    if (window.__devcineChatTypingFor === activeChatUsername) {
      const typingEl = document.createElement('div');
      typingEl.className = 'chat-bubble-wrap them chat-typing-wrap';
      typingEl.innerHTML = `
        <div class="chat-msg-avatar">${member.avatar}</div>
        <div class="chat-bubble bubble-them chat-typing-bubble" aria-label="Digitando...">
          <span class="typing-dot"></span>
          <span class="typing-dot"></span>
          <span class="typing-dot"></span>
        </div>
      `;
      chatMessagesBody.appendChild(typingEl);
    }

    chatMessagesBody.scrollTop = chatMessagesBody.scrollHeight;
  }

  // Polling em segundo plano para atualização em tempo real do chat
  setInterval(() => {
    if (chatWidgetWindow && !chatWidgetWindow.classList.contains('hidden') && activeChatUsername && !window.__devcineChatTypingFor) {
      const history = getChatHistory(activeChatUsername);
      const sig = `${activeChatUsername}:${history.length}`;
      if (window.__devcineLastChatSig !== sig) {
        window.__devcineLastChatSig = sig;
        renderChatMessages();
      }
    }
  }, 2000);

  // Respostas rápidas com 1 clique
  document.querySelectorAll('#chat-quick-replies .chat-quick-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const msg = chip.getAttribute('data-quick-msg');
      if (msg && chatMessageInput && chatInputForm) {
        chatMessageInput.value = msg;
        chatInputForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      }
    });
  });

  // Envio de Mensagem
  if (chatInputForm) {
    chatInputForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = (chatMessageInput.value || '').trim();
      if (!text) return;

      saveChatMessageLocal(activeChatUsername, text);
      window.__devcineLastChatSig = '';
      renderChatMessages();

      chatMessageInput.value = '';

      // Se for um bot padrão de exemplo, simula resposta com indicador "digitando..."
      const isSampleBot = CHAT_SIMULATED_RESPONSES[activeChatUsername];
      if (isSampleBot) {
        const targetBot = activeChatUsername;
        window.__devcineChatTypingFor = targetBot;
        renderChatMessages();

        setTimeout(() => {
          window.__devcineChatTypingFor = null;
          const responses = CHAT_SIMULATED_RESPONSES[targetBot];
          const randomResp = responses[Math.floor(Math.random() * responses.length)];
          const respTime = `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`;
          const botMsg = { sender: targetBot, receiver: currentUser.username, text: randomResp, time: respTime };

          const allChats = JSON.parse(localStorage.getItem('lexcine_chat_messages')) || {};
          const key = getChatConversationKey(currentUser.username, targetBot);
          if (!allChats[key]) allChats[key] = [];
          allChats[key].push(botMsg);
          localStorage.setItem('lexcine_chat_messages', JSON.stringify(allChats));

          if (chatWidgetWindow && !chatWidgetWindow.classList.contains('hidden')) {
            window.__devcineLastChatSig = '';
            renderChatMessages();
          }
        }, 1200);
      }
    });
  }

  if (chatWidgetTrigger) chatWidgetTrigger.addEventListener('click', toggleChatWidget);
  if (btnMinimizeChat) btnMinimizeChat.addEventListener('click', toggleChatWidget);
  if (btnCloseChat) btnCloseChat.addEventListener('click', () => {
    if (chatWidgetWindow) chatWidgetWindow.classList.add('hidden');
  });

  // Selector de Emojis do Chat
  const CHAT_EMOJIS = [
    '🍿','🎬','🎥','🎞️','🎭','⭐','🏆','🔥','💯','👏','❤️','🫶',
    '😀','😂','🤣','😍','🥰','😎','🤩','😭','😱','🤯','😤','🥺',
    '👍','👎','👌','🤌','✌️','🤝','💪','👀','💀','🤡','✨','💫'
  ];

  const btnChatEmoji = document.getElementById('btn-chat-emoji');
  const chatEmojiPanel = document.getElementById('chat-emoji-panel');
  const chatEmojiGrid = document.getElementById('chat-emoji-grid');

  if (chatEmojiGrid) {
    CHAT_EMOJIS.forEach(emoji => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chat-emoji-item';
      btn.textContent = emoji;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (chatMessageInput) {
          const pos = chatMessageInput.selectionStart ?? chatMessageInput.value.length;
          const val = chatMessageInput.value;
          chatMessageInput.value = val.slice(0, pos) + emoji + val.slice(pos);
          chatMessageInput.focus();
          const newPos = pos + emoji.length;
          chatMessageInput.setSelectionRange(newPos, newPos);
        }
        if (chatEmojiPanel) chatEmojiPanel.classList.add('hidden');
      });
      chatEmojiGrid.appendChild(btn);
    });
  }

  if (btnChatEmoji && chatEmojiPanel) {
    btnChatEmoji.addEventListener('click', (e) => {
      e.stopPropagation();
      chatEmojiPanel.classList.toggle('hidden');
    });

    document.addEventListener('click', (e) => {
      if (!chatEmojiPanel.contains(e.target) && e.target !== btnChatEmoji) {
        chatEmojiPanel.classList.add('hidden');
      }
    });
  }

  // Inicialização de Badges
  updateFriendsBadges();

  // ==========================================================================
  // LOCADORA LEXCINE - CONTROLLER (CARTEIRA, ALUGUEL, ESTANTE & ADMIN)
  // ==========================================================================
  
  // Elementos do Header & Dropdown
  const btnOpenWallet = document.getElementById('btn-open-wallet');
  const headerWalletBalance = document.getElementById('header-wallet-balance');
  const btnShowRentals = document.getElementById('btn-show-rentals');
  const rentalCountBadge = document.getElementById('rental-count');
  const btnDropdownWallet = document.getElementById('btn-dropdown-wallet');
  const dropdownWalletBalance = document.getElementById('dropdown-wallet-balance');
  const btnDropdownRentals = document.getElementById('btn-dropdown-rentals');
  const btnDropdownAdminLocadora = document.getElementById('btn-dropdown-admin-locadora');
  const catRentedBtn = document.getElementById('cat-rented');
  const catRentedCount = document.getElementById('cat-rented-count');

  // Elementos do Modal de Confirmação de Aluguel
  const rentConfirmModalBackdrop = document.getElementById('rent-confirm-modal-backdrop');
  const btnCloseRentConfirm = document.getElementById('btn-close-rent-confirm');
  const btnCancelRental = document.getElementById('btn-cancel-rental');
  const btnConfirmRentalSubmit = document.getElementById('btn-confirm-rental-submit');
  const rcPosterImg = document.getElementById('rc-poster-img');
  const rcMovieTitle = document.getElementById('rc-movie-title');
  const rcMovieYear = document.getElementById('rc-movie-year');
  const rcRentalPrice = document.getElementById('rc-rental-price');
  const rcWalletBalance = document.getElementById('rc-wallet-balance');
  const rcWalletRemaining = document.getElementById('rc-wallet-remaining');
  const rcInsufficientAlert = document.getElementById('rc-insufficient-alert');
  const rcBtnDepositNow = document.getElementById('rc-btn-deposit-now');

  // Elementos do Modal de Carteira
  const walletModalBackdrop = document.getElementById('wallet-modal-backdrop');
  const btnCloseWallet = document.getElementById('btn-close-wallet');
  const modalWalletBalanceVal = document.getElementById('modal-wallet-balance-val');
  const btnSubmitWalletDeposit = document.getElementById('btn-submit-wallet-deposit');
  const walletTransactionsList = document.getElementById('wallet-transactions-list');
  const quickAmountBtns = document.querySelectorAll('.btn-quick-amount');
  const walletCustomAmountInput = document.getElementById('wallet-custom-amount-input');
  const paymentMethodPills = document.querySelectorAll('.payment-method-pill');

  // Limites de Recarga da Locadora
  const MIN_WALLET_DEPOSIT = 15;
  const MAX_WALLET_DEPOSIT = 250;

  // Elementos do Checkout (Etapa 2)
  const walletStepSelect = document.getElementById('wallet-step-select');
  const walletStepCheckout = document.getElementById('wallet-step-checkout');
  const btnCheckoutBack = document.getElementById('btn-checkout-back');
  const btnCloseCheckout = document.getElementById('btn-close-checkout');
  const checkoutAmountDisplay = document.getElementById('checkout-amount-display');
  const checkoutMethodDisplay = document.getElementById('checkout-method-display');
  const checkoutViewPix = document.getElementById('checkout-view-pix');
  const checkoutViewCredit = document.getElementById('checkout-view-credit');
  const checkoutViewDebit = document.getElementById('checkout-view-debit');
  const checkoutViewPaypal = document.getElementById('checkout-view-paypal');
  const btnConfirmPixPay = document.getElementById('btn-confirm-pix-pay');
  const btnConfirmCreditPay = document.getElementById('btn-confirm-credit-pay');
  const btnConfirmDebitPay = document.getElementById('btn-confirm-debit-pay');
  const btnConfirmPaypalPay = document.getElementById('btn-confirm-paypal-pay');
  const btnCopyPix = document.getElementById('btn-copy-pix');
  const btnCopyPixText = document.getElementById('btn-copy-pix-text');
  const pixCodeText = document.getElementById('pix-code-text');
  const pixCountdownTimer = document.getElementById('pix-countdown-timer');
  const paypalEmail = document.getElementById('paypal-email');
  const ccInstallments = document.getElementById('cc-installments');
  const checkoutProcessingOverlay = document.getElementById('checkout-processing-overlay');
  const processingStatusTitle = document.getElementById('processing-status-title');
  const processingStatusDesc = document.getElementById('processing-status-desc');
  let pixTimerInterval = null;

  // Elementos do Modal da Estante de Alugados
  const rentalsShelfModalBackdrop = document.getElementById('rentals-shelf-modal-backdrop');
  const btnCloseRentalsShelf = document.getElementById('btn-close-rentals-shelf');
  const tabRentalsActive = document.getElementById('tab-rentals-active');
  const tabRentalsHistory = document.getElementById('tab-rentals-history');
  const shelfActiveCount = document.getElementById('shelf-active-count');
  const shelfHistoryCount = document.getElementById('shelf-history-count');
  const shelfRentalsContainer = document.getElementById('shelf-rentals-container');

  // Elementos do Modal Admin
  const locadoraAdminModalBackdrop = document.getElementById('locadora-admin-modal-backdrop');
  const btnCloseLocadoraAdmin = document.getElementById('btn-close-locadora-admin');
  const adminStatTotalRentals = document.getElementById('admin-stat-total-rentals');
  const adminStatTotalRevenue = document.getElementById('admin-stat-total-revenue');
  const adminStatActiveRentals = document.getElementById('admin-stat-active-rentals');
  const adminStatReturnedRentals = document.getElementById('admin-stat-returned-rentals');
  const adminTopMoviesList = document.getElementById('admin-top-movies-list');
  const adminRecentRentalsList = document.getElementById('admin-recent-rentals-list');

  // Elementos da Sidebar Direita de Filmes Alugados
  const sidebarRentalsCountBadge = document.getElementById('sidebar-rentals-count-badge');
  const sidebarWalletBalance = document.getElementById('sidebar-wallet-balance');
  const btnSidebarWallet = document.getElementById('btn-sidebar-wallet');
  const btnSidebarOpenShelf = document.getElementById('btn-sidebar-open-shelf');
  const sidebarRentalsList = document.getElementById('sidebar-rentals-list');

  let selectedDepositAmount = 25;
  let selectedDepositMethod = 'Pix (Imediato)';
  let currentShelfTab = 'active';
  let movieToRent = null;

  // Sincroniza Saldo e Contadores da Locadora em Tempo Real
  function syncLocadoraUI() {
    if (!currentUser) return;
    const wallet = getUserWallet(currentUser.username);
    const rentals = getUserRentals(currentUser.username);
    const active = rentals.filter(r => r.status === 'active');

    const formattedBal = `R$ ${wallet.balance.toFixed(2)}`;
    if (headerWalletBalance) headerWalletBalance.textContent = formattedBal;
    if (dropdownWalletBalance) dropdownWalletBalance.textContent = formattedBal;
    if (modalWalletBalanceVal) modalWalletBalanceVal.textContent = formattedBal;
    if (sidebarWalletBalance) sidebarWalletBalance.textContent = formattedBal;

    if (rentalCountBadge) rentalCountBadge.textContent = active.length;
    if (catRentedCount) catRentedCount.textContent = active.length;
    if (shelfActiveCount) shelfActiveCount.textContent = active.length;
    if (shelfHistoryCount) shelfHistoryCount.textContent = rentals.length;
    if (sidebarRentalsCountBadge) sidebarRentalsCountBadge.textContent = active.length;

    // Sincroniza botão flutuante da locadora
    const floatBal = document.getElementById('floating-wallet-balance');
    const floatCount = document.getElementById('floating-rental-count');
    if (floatBal) floatBal.textContent = formattedBal;
    if (floatCount) floatCount.textContent = active.length;

    // Sincroniza status da Assinatura Letrobox Pass (Estilo Netflix)
    const sub = getUserSubscription(currentUser.username);
    const btnShowSub = document.getElementById('btn-show-subscription');
    const headerSubText = document.getElementById('header-sub-text');
    const headerSubBadge = document.getElementById('header-sub-badge');
    const subWalletBalDisplay = document.getElementById('sub-wallet-balance-display');

    if (subWalletBalDisplay) subWalletBalDisplay.textContent = formattedBal;

    if (sub && sub.status === 'active') {
      const compactPlan = (sub.planName || 'Pass')
        .replace(' Família', '')
        .replace(' Retrô', '')
        .replace(' Cinephile', '');
      if (headerSubText) headerSubText.textContent = compactPlan;
      if (headerSubBadge) {
        headerSubBadge.textContent = 'VIP';
        headerSubBadge.style.background = sub.badgeColor || 'linear-gradient(135deg, #10b981, #059669)';
        headerSubBadge.style.color = '#fff';
      }
      if (btnShowSub) btnShowSub.classList.add('is-active-sub');
    } else {
      if (headerSubText) headerSubText.textContent = 'Assinatura';
      if (headerSubBadge) {
        headerSubBadge.textContent = 'PASS';
        headerSubBadge.style.background = 'linear-gradient(135deg, #e50914, #b20710)';
        headerSubBadge.style.color = '#fff';
      }
      if (btnShowSub) btnShowSub.classList.remove('is-active-sub');
    }

    renderMiniMembershipCard();

    // Renderiza lista compacta na sidebar lateral direita
    renderRightSidebarRentals();
    renderDrawerCuratedCatalog();

    // Exibe botão do painel admin se for Super Admin ou Admin da base atual
    syncHeaderRoleBadges();
  }

  // Formata tempo restante de locação (3 dias / 72h)
  function formatRemainingDuration(expiresAtStr, durationHours = 72) {
    const diff = new Date(expiresAtStr).getTime() - Date.now();
    if (diff <= 0) return { text: 'Expirado', percent: 0, expired: true };
    const totalSecs = Math.floor(diff / 1000);
    const totalHours = Math.floor(totalSecs / 3600);
    const days = Math.floor(totalHours / 24);
    const remHours = totalHours % 24;
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;

    const totalDurationMs = (durationHours || 72) * 3600 * 1000;
    const percent = Math.min(100, Math.max(0, (diff / totalDurationMs) * 100));

    let timeText = '';
    if (days > 0) {
      timeText = `${days}d ${remHours}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
    } else {
      timeText = `${totalHours}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
    }

    return {
      text: timeText,
      percent: Math.round(percent),
      expired: false
    };
  }

  // Intervalo de 1 segundo para atualizar relógios ao vivo
  setInterval(() => {
    document.querySelectorAll('.rental-timer-val[data-expires]').forEach(el => {
      const exp = el.getAttribute('data-expires');
      const dur = Number(el.getAttribute('data-duration') || 72);
      const res = formatRemainingDuration(exp, dur);
      el.textContent = res.text;
      const card = el.closest('.rental-card');
      if (card) {
        const fill = card.querySelector('.rental-progress-fill');
        if (fill) fill.style.width = `${res.percent}%`;
        if (res.expired) {
          const statusBadge = card.querySelector('.rental-badge-status');
          if (statusBadge && !statusBadge.classList.contains('expired')) {
            statusBadge.className = 'rental-badge-status expired';
            statusBadge.textContent = 'Expirado';
            syncLocadoraUI();
          }
        }
      }
      const compactCard = el.closest('.rental-compact-card');
      if (compactCard && res.expired) {
        syncLocadoraUI();
      }
    });

    // Atualiza contadores regressivos de reembolso (30 minutos)
    document.querySelectorAll('.refund-timer-val[data-rented]').forEach(el => {
      const rented = el.getAttribute('data-rented');
      const rentId = el.getAttribute('data-rental-id');
      const info = isRentalEligibleForRefund({ status: 'active', rented_at: rented });
      if (info.eligible) {
        el.textContent = info.countdown;
      } else {
        const badge = el.closest('.rental-refund-badge');
        if (badge) badge.remove();
        const refBtn = document.querySelector(`.btn-refund-rental[data-refund-id="${rentId}"]`);
        if (refBtn) refBtn.remove();
        const compactRefBtn = document.querySelector(`.btn-compact-refund[data-refund-id="${rentId}"]`);
        if (compactRefBtn) compactRefBtn.remove();
        const noticeBox = document.getElementById('modal-refund-notice-box');
        if (noticeBox) noticeBox.remove();
      }
    });
  }, 1000);

  // Modal de Confirmação de Aluguel
  function openRentConfirmModal(movie) {
    if (!movie || !currentUser) return;
    movieToRent = movie;

    const wallet = getUserWallet(currentUser.username);
    const benefits = getRentalPlanBenefits(currentUser.username);
    const isSubActive = benefits.isSubscriber;
    const activeRentals = getActiveUserRentals(currentUser.username);
    const limitReached = isSubActive && benefits.maxActiveRentals && activeRentals.length >= benefits.maxActiveRentals;
    const price = DEFAULT_RENTAL_PRICE;
    const remaining = wallet.balance - price;

    if (rcPosterImg) rcPosterImg.src = movie.Poster && movie.Poster !== 'N/A' ? movie.Poster : 'assets/images/interstellar.jpg';
    if (rcMovieTitle) rcMovieTitle.textContent = movie.Title || 'Filme';
    if (rcMovieYear) rcMovieYear.textContent = `${movie.Year || ''} • ${movie.Genre || 'Cinema'}`;
    if (rcWalletBalance) rcWalletBalance.textContent = `R$ ${wallet.balance.toFixed(2)}`;

    // Remove banner de plano anterior se houver
    const oldBanner = document.getElementById('rc-sub-upsell-banner');
    if (oldBanner) oldBanner.remove();

    if (isSubActive) {
      const slotInfo = benefits.maxActiveRentals
        ? ` • ${activeRentals.length}/${benefits.maxActiveRentals} simultâneas`
        : ' • Ilimitado';
      if (rcRentalPrice) {
        rcRentalPrice.innerHTML = `<span style="color: #34d399; font-weight: 800;">GRÁTIS</span> <small style="color: #fbbf24;">(${benefits.planName} • ${benefits.durationLabel}${slotInfo})</small>`;
      }
      if (rcWalletRemaining) {
        rcWalletRemaining.textContent = limitReached
          ? `Limite de ${benefits.maxActiveRentals} filmes ativos atingido`
          : `R$ ${wallet.balance.toFixed(2)} (Sem débito)`;
        rcWalletRemaining.style.color = limitReached ? '#fbbf24' : '#34d399';
      }
      if (rcInsufficientAlert) rcInsufficientAlert.classList.add('hidden');
      if (btnConfirmRentalSubmit) {
        btnConfirmRentalSubmit.disabled = Boolean(limitReached);
        btnConfirmRentalSubmit.textContent = limitReached
          ? `Limite de ${benefits.maxActiveRentals} locações atingido`
          : `Alugar Grátis (${benefits.durationLabel})`;
      }

      if (limitReached && btnConfirmRentalSubmit?.parentElement) {
        const upgradeBanner = document.createElement('div');
        upgradeBanner.id = 'rc-sub-upsell-banner';
        upgradeBanner.className = 'rc-sub-upsell-banner is-limit';
        upgradeBanner.innerHTML = `
          <div>
            <strong>Limite do plano ${benefits.planName} atingido</strong>
            <span>Devolva um filme na estante ou faça upgrade para locações ilimitadas com até 1 mês de prazo.</span>
          </div>
          <button type="button" class="rc-sub-upsell-btn" id="rc-btn-open-plans">Fazer Upgrade</button>
        `;
        btnConfirmRentalSubmit.parentElement.insertAdjacentElement('beforebegin', upgradeBanner);
        upgradeBanner.querySelector('#rc-btn-open-plans')?.addEventListener('click', () => {
          closeRentConfirmModal();
          openSubscriptionModal();
        });
      }
    } else {
      if (rcRentalPrice) rcRentalPrice.textContent = `R$ ${price.toFixed(2)} (3 dias)`;
      if (btnConfirmRentalSubmit) btnConfirmRentalSubmit.textContent = 'Confirmar e Alugar';
      if (remaining < 0) {
        if (rcWalletRemaining) {
          rcWalletRemaining.textContent = 'Saldo Insuficiente';
          rcWalletRemaining.style.color = '#ef4444';
        }
        if (rcInsufficientAlert) rcInsufficientAlert.classList.remove('hidden');
        if (btnConfirmRentalSubmit) btnConfirmRentalSubmit.disabled = true;
      } else {
        if (rcWalletRemaining) {
          rcWalletRemaining.textContent = `R$ ${remaining.toFixed(2)}`;
          rcWalletRemaining.style.color = '#34d399';
        }
        if (rcInsufficientAlert) rcInsufficientAlert.classList.add('hidden');
        if (btnConfirmRentalSubmit) btnConfirmRentalSubmit.disabled = false;
      }

      if (btnConfirmRentalSubmit?.parentElement) {
        const upsellBanner = document.createElement('div');
        upsellBanner.id = 'rc-sub-upsell-banner';
        upsellBanner.className = 'rc-sub-upsell-banner';
        upsellBanner.innerHTML = `
          <div>
            <strong>Alugue grátis com o DevCine Pass</strong>
            <span>Planos a partir de R$ 19,90/mês com locações grátis e até 1 mês de prazo.</span>
          </div>
          <button type="button" class="rc-sub-upsell-btn" id="rc-btn-open-plans">Ver Planos</button>
        `;
        btnConfirmRentalSubmit.parentElement.insertAdjacentElement('beforebegin', upsellBanner);
        upsellBanner.querySelector('#rc-btn-open-plans')?.addEventListener('click', () => {
          closeRentConfirmModal();
          openSubscriptionModal();
        });
      }
    }

    if (rentConfirmModalBackdrop) rentConfirmModalBackdrop.classList.remove('hidden');
  }

  function closeRentConfirmModal() {
    if (rentConfirmModalBackdrop) rentConfirmModalBackdrop.classList.add('hidden');
    movieToRent = null;
  }

  if (btnCloseRentConfirm) btnCloseRentConfirm.addEventListener('click', closeRentConfirmModal);
  if (btnCancelRental) btnCancelRental.addEventListener('click', closeRentConfirmModal);
  if (rcBtnDepositNow) {
    rcBtnDepositNow.addEventListener('click', () => {
      closeRentConfirmModal();
      openWalletModal();
    });
  }

  if (btnConfirmRentalSubmit) {
    btnConfirmRentalSubmit.addEventListener('click', () => {
      if (!movieToRent || !currentUser) return;
      const res = rentMovie(currentUser.username, movieToRent, DEFAULT_RENTAL_PRICE);

      if (res.success) {
        sounds.playVhsInsert();
        showToast(res.message, 'success');
        closeRentConfirmModal();
        syncLocadoraUI();
        if (typeof updateModalRentButton === 'function') updateModalRentButton();
        openRentalsShelfModal();
      } else {
        showToast(res.message, 'warning');
      }
    });
  }

  // Modal da Carteira Digital
  function openWalletModal() {
    if (!currentUser) return;
    syncLocadoraUI();
    renderWalletTransactions();
    if (walletCustomAmountInput) walletCustomAmountInput.value = selectedDepositAmount;
    updateDepositButtonState();
    if (walletStepSelect) walletStepSelect.classList.remove('hidden');
    if (walletStepCheckout) walletStepCheckout.classList.add('hidden');
    if (checkoutProcessingOverlay) checkoutProcessingOverlay.classList.add('hidden');
    if (pixTimerInterval) { clearInterval(pixTimerInterval); pixTimerInterval = null; }
    if (walletModalBackdrop) walletModalBackdrop.classList.remove('hidden');
  }

  function closeWalletModal() {
    if (walletModalBackdrop) walletModalBackdrop.classList.add('hidden');
    if (walletStepSelect) walletStepSelect.classList.remove('hidden');
    if (walletStepCheckout) walletStepCheckout.classList.add('hidden');
    if (checkoutProcessingOverlay) checkoutProcessingOverlay.classList.add('hidden');
    if (pixTimerInterval) { clearInterval(pixTimerInterval); pixTimerInterval = null; }
  }

  if (btnCloseWallet) btnCloseWallet.addEventListener('click', closeWalletModal);
  if (btnCloseCheckout) btnCloseCheckout.addEventListener('click', closeWalletModal);
  if (btnOpenWallet) btnOpenWallet.addEventListener('click', openWalletModal);
  if (btnDropdownWallet) {
    btnDropdownWallet.addEventListener('click', () => {
      if (profileDropdown) profileDropdown.classList.add('hidden');
      openWalletModal();
    });
  }

  function updateDepositButtonState() {
    if (!btnSubmitWalletDeposit) return;
    const amount = parseFloat(walletCustomAmountInput ? walletCustomAmountInput.value : selectedDepositAmount) || selectedDepositAmount;
    if (isNaN(amount) || amount <= 0) {
      btnSubmitWalletDeposit.textContent = `Digite um valor válido`;
    } else {
      btnSubmitWalletDeposit.textContent = `Pagar R$ ${amount.toFixed(2).replace('.', ',')} • ${selectedDepositMethod}`;
    }
  }

  // Máscaras e formatação automática amigável para cartões
  function setupCardInputFormatting(inputEl, isExpiry = false) {
    if (!inputEl) return;
    inputEl.addEventListener('input', (e) => {
      let val = e.target.value.replace(/\D/g, '');
      if (isExpiry) {
        if (val.length >= 2) {
          val = val.substring(0, 2) + '/' + val.substring(2, 4);
        }
        e.target.value = val.substring(0, 5);
      } else {
        const parts = [];
        for (let i = 0; i < val.length && i < 16; i += 4) {
          parts.push(val.substring(i, i + 4));
        }
        e.target.value = parts.join(' ');
      }
    });
  }

  const ccNumber = document.getElementById('cc-number');
  const ccExpiry = document.getElementById('cc-expiry');
  const debitNumber = document.getElementById('debit-number');
  const debitExpiry = document.getElementById('debit-expiry');

  setupCardInputFormatting(ccNumber, false);
  setupCardInputFormatting(ccExpiry, true);
  setupCardInputFormatting(debitNumber, false);
  setupCardInputFormatting(debitExpiry, true);

  // Seleção de Valor Rápido
  quickAmountBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      quickAmountBtns.forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      const amt = Number(btn.getAttribute('data-amount')) || 25;
      selectedDepositAmount = amt;
      if (walletCustomAmountInput) {
        walletCustomAmountInput.value = amt;
      }
      updateDepositButtonState();
    });
  });

  // Campo de Valor Personalizado (Min R$ 15, Max R$ 250)
  if (walletCustomAmountInput) {
    walletCustomAmountInput.addEventListener('input', () => {
      const val = parseFloat(walletCustomAmountInput.value);
      selectedDepositAmount = isNaN(val) ? 0 : val;

      // Se o valor coincidir com um botão rápido, marca ele; se não, desmarca
      quickAmountBtns.forEach(btn => {
        if (Number(btn.getAttribute('data-amount')) === val) {
          btn.classList.add('selected');
        } else {
          btn.classList.remove('selected');
        }
      });

      updateDepositButtonState();
    });
  }

  // Métodos de Pagamento (Pix, Cartão de Crédito, Cartão de Débito, PayPal)
  paymentMethodPills.forEach(pill => {
    pill.addEventListener('click', () => {
      paymentMethodPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      selectedDepositMethod = pill.getAttribute('data-method') || pill.textContent.trim();
      updateDepositButtonState();
    });
  });

  // Avançar para Etapa 2 de Checkout (Concluir Pagamento)
  if (btnSubmitWalletDeposit) {
    btnSubmitWalletDeposit.addEventListener('click', () => {
      if (!currentUser) return;
      const amount = parseFloat(walletCustomAmountInput ? walletCustomAmountInput.value : selectedDepositAmount) || selectedDepositAmount;

      if (isNaN(amount) || amount < MIN_WALLET_DEPOSIT) {
        showToast(`⚠️ O valor mínimo para recarga é de R$ ${MIN_WALLET_DEPOSIT.toFixed(2)}.`, 'warning');
        if (walletCustomAmountInput) walletCustomAmountInput.focus();
        return;
      }

      if (amount > MAX_WALLET_DEPOSIT) {
        showToast(`⚠️ O valor máximo para recarga por transação é de R$ ${MAX_WALLET_DEPOSIT.toFixed(2)}.`, 'warning');
        if (walletCustomAmountInput) walletCustomAmountInput.focus();
        return;
      }

      selectedDepositAmount = amount;
      openCheckoutView(amount, selectedDepositMethod);
    });
  }

  // Abertura da Tela de Conclusão do Pagamento (Checkout)
  function openCheckoutView(amount, method) {
    if (walletStepSelect) walletStepSelect.classList.add('hidden');
    if (walletStepCheckout) walletStepCheckout.classList.remove('hidden');

    if (checkoutAmountDisplay) checkoutAmountDisplay.textContent = `R$ ${amount.toFixed(2)}`;
    if (checkoutMethodDisplay) checkoutMethodDisplay.textContent = method;

    // Oculta todas as sub-views de checkout
    [checkoutViewPix, checkoutViewCredit, checkoutViewDebit, checkoutViewPaypal].forEach(v => {
      if (v) v.classList.add('hidden');
    });

    if (pixTimerInterval) { clearInterval(pixTimerInterval); pixTimerInterval = null; }

    if (method.includes('Pix')) {
      if (checkoutViewPix) checkoutViewPix.classList.remove('hidden');
      renderRealPixQrCode(amount);
      startPixTimer(600); // 10 minutos
    } else if (method.includes('Crédito')) {
      if (checkoutViewCredit) checkoutViewCredit.classList.remove('hidden');
      if (btnConfirmCreditPay) btnConfirmCreditPay.textContent = `🔒 Pagar R$ ${amount.toFixed(2)} com Cartão de Crédito`;
      if (ccInstallments) {
        const half = (amount / 2).toFixed(2);
        const third = (amount / 3).toFixed(2);
        ccInstallments.innerHTML = `
          <option value="1">1x de R$ ${amount.toFixed(2)} à vista (Sem juros)</option>
          <option value="2">2x de R$ ${half} sem juros</option>
          <option value="3">3x de R$ ${third} sem juros</option>
        `;
      }
    } else if (method.includes('Débito')) {
      if (checkoutViewDebit) checkoutViewDebit.classList.remove('hidden');
      if (btnConfirmDebitPay) btnConfirmDebitPay.textContent = `🔒 Autenticar e Pagar R$ ${amount.toFixed(2)} no Débito`;
    } else if (method.includes('PayPal')) {
      if (checkoutViewPaypal) checkoutViewPaypal.classList.remove('hidden');
      if (btnConfirmPaypalPay) btnConfirmPaypalPay.textContent = `🅿️ Concluir Pagamento de R$ ${amount.toFixed(2)} com PayPal`;
      if (paypalEmail && currentUser) {
        const cleanName = (currentUser.username || 'usuario').replace('@', '').toLowerCase();
        paypalEmail.value = `${cleanName}@lexcine.com`;
      }
    }
  }

  function computePixCrc16(payload) {
    let crc = 0xFFFF;
    for (let i = 0; i < payload.length; i++) {
      crc ^= (payload.charCodeAt(i) & 0xFF) << 8;
      for (let j = 0; j < 8; j++) {
        if ((crc & 0x8000) !== 0) {
          crc = ((crc << 1) ^ 0x1021) & 0xFFFF;
        } else {
          crc = (crc << 1) & 0xFFFF;
        }
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }

  function buildPixBrCode({ pixKey, merchantName = 'DEVCINE', merchantCity = 'SAO PAULO', amount = 0, txId = 'DEVCINEPIX' }) {
    const tlv = (id, val) => `${id}${String(val.length).padStart(2, '0')}${val}`;
    const cleanName = merchantName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().slice(0, 25);
    const cleanCity = merchantCity.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().slice(0, 15);
    const cleanTxId = txId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 25) || 'DEVCINEPIX';

    const merchantAccount = tlv('00', 'br.gov.bcb.pix') + tlv('01', pixKey);
    const additionalData = tlv('05', cleanTxId);

    let payload = '';
    payload += tlv('00', '01');
    payload += tlv('26', merchantAccount);
    payload += tlv('52', '0000');
    payload += tlv('53', '986');
    if (Number.isFinite(amount) && amount > 0) {
      payload += tlv('54', amount.toFixed(2));
    }
    payload += tlv('58', 'BR');
    payload += tlv('59', cleanName);
    payload += tlv('60', cleanCity);
    payload += tlv('62', additionalData);
    payload += '6304';

    return payload + computePixCrc16(payload);
  }

  function renderRealPixQrCode(amount) {
    const qrCanvas = document.getElementById('pix-qr-canvas');
    const txId = `DEVCINE${Date.now().toString().slice(-6)}`;
    const brCode = buildPixBrCode({
      pixKey: '18945831754',
      merchantName: 'DEVCINE',
      merchantCity: 'SAO PAULO',
      amount: Number(amount) || 0,
      txId
    });

    if (qrCanvas) {
      QRCode.toCanvas(qrCanvas, brCode, {
        width: 200,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#0b0f17',
          light: '#ffffff'
        }
      }).catch((err) => {
        console.error('Erro ao gerar QR Code Pix:', err);
      });
    }

    if (pixCodeText) {
      pixCodeText.value = brCode;
    }
  }

  function startPixTimer(totalSeconds) {
    let remaining = totalSeconds;
    function updateTimer() {
      if (!pixCountdownTimer) return;
      const m = Math.floor(remaining / 60);
      const s = remaining % 60;
      pixCountdownTimer.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      if (remaining <= 0) {
        clearInterval(pixTimerInterval);
        pixCountdownTimer.textContent = '00:00 (Expirado)';
      }
      remaining--;
    }
    updateTimer();
    pixTimerInterval = setInterval(updateTimer, 1000);
  }

  // Voltar do Checkout para a Seleção
  if (btnCheckoutBack) {
    btnCheckoutBack.addEventListener('click', () => {
      if (walletStepCheckout) walletStepCheckout.classList.add('hidden');
      if (walletStepSelect) walletStepSelect.classList.remove('hidden');
      if (pixTimerInterval) { clearInterval(pixTimerInterval); pixTimerInterval = null; }
    });
  }

  // Copiar código Pix
  if (btnCopyPix && pixCodeText) {
    btnCopyPix.addEventListener('click', () => {
      navigator.clipboard.writeText(pixCodeText.value).then(() => {
        if (btnCopyPixText) btnCopyPixText.textContent = 'Copiado!';
        showToast('📋 Código Pix Copia e Cola copiado com sucesso!', 'success');
        setTimeout(() => {
          if (btnCopyPixText) btnCopyPixText.textContent = 'Copiar';
        }, 2500);
      }).catch(() => {
        pixCodeText.select();
        document.execCommand('copy');
        showToast('📋 Código Pix copiado!', 'success');
      });
    });
  }

  // Processamento e Conclusão de Pagamento Realista com Simulação de Gateway
  function processCheckoutPayment(methodName) {
    if (!currentUser) return;
    const amount = selectedDepositAmount;

    if (checkoutProcessingOverlay) {
      checkoutProcessingOverlay.classList.remove('hidden');
      if (processingStatusTitle) processingStatusTitle.textContent = `Conectando ao gateway ${methodName}...`;
      if (processingStatusDesc) processingStatusDesc.textContent = 'Autenticando transação com criptografia de ponta';
    }

    setTimeout(() => {
      if (processingStatusTitle) processingStatusTitle.textContent = 'Validando autorização de pagamento...';
      if (processingStatusDesc) processingStatusDesc.textContent = `Aprovando R$ ${amount.toFixed(2)} junto à operadora`;
    }, 700);

    setTimeout(() => {
      if (processingStatusTitle) processingStatusTitle.textContent = 'Pagamento Aprovado com Sucesso! 🎉';
      if (processingStatusDesc) processingStatusDesc.textContent = `Creditando R$ ${amount.toFixed(2)} no seu saldo LexCine...`;
    }, 1400);

    setTimeout(() => {
      addWalletBalance(currentUser.username, amount, methodName);
      showToast(`🎉 Recarga de R$ ${amount.toFixed(2)} aprovada via ${methodName}! Saldo atualizado.`, 'success');
      syncLocadoraUI();
      renderWalletTransactions();

      if (checkoutProcessingOverlay) checkoutProcessingOverlay.classList.add('hidden');
      if (walletStepCheckout) walletStepCheckout.classList.add('hidden');
      if (walletStepSelect) walletStepSelect.classList.remove('hidden');
      if (pixTimerInterval) { clearInterval(pixTimerInterval); pixTimerInterval = null; }
    }, 2000);
  }

  if (btnConfirmPixPay) btnConfirmPixPay.addEventListener('click', () => processCheckoutPayment('Pix (Imediato)'));
  if (btnConfirmCreditPay) btnConfirmCreditPay.addEventListener('click', () => processCheckoutPayment('Cartão de Crédito'));
  if (btnConfirmDebitPay) btnConfirmDebitPay.addEventListener('click', () => processCheckoutPayment('Cartão de Débito'));
  if (btnConfirmPaypalPay) btnConfirmPaypalPay.addEventListener('click', () => processCheckoutPayment('PayPal'));

  function renderWalletTransactions() {
    if (!walletTransactionsList || !currentUser) return;
    const wallet = getUserWallet(currentUser.username);
    const txs = wallet.transactions || [];

    if (txs.length === 0) {
      walletTransactionsList.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 1rem; font-size: 0.85rem;">Nenhuma transação recente.</div>`;
      return;
    }

    walletTransactionsList.innerHTML = txs.map(tx => {
      const isCredit = tx.type === 'credit';
      const dateStr = new Date(tx.date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      return `
        <div class="wallet-tx-item">
          <div>
            <div style="font-weight: 600; color: #fff;">${tx.description || 'Movimentação'}</div>
            <small style="color: var(--text-muted); font-size: 0.72rem;">${dateStr}</small>
          </div>
          <div class="${isCredit ? 'wallet-tx-credit' : 'wallet-tx-debit'}">
            ${isCredit ? '+' : '-'} R$ ${Number(tx.amount).toFixed(2)}
          </div>
        </div>
      `;
    }).join('');
  }

  // Modal da Estante de Alugados
  function openRentalsShelfModal() {
    if (!currentUser) return;
    closeRentalsDrawer();
    syncLocadoraUI();
    renderRentalsShelf(currentShelfTab);
    if (rentalsShelfModalBackdrop) rentalsShelfModalBackdrop.classList.remove('hidden');
  }

  function closeRentalsShelfModal() {
    if (rentalsShelfModalBackdrop) rentalsShelfModalBackdrop.classList.add('hidden');
  }

  if (btnCloseRentalsShelf) btnCloseRentalsShelf.addEventListener('click', closeRentalsShelfModal);

  // Drawer Deslizante da Locadora
  const rentalsDrawer = document.getElementById('rentals-sidebar');
  const rentalsDrawerBackdrop = document.getElementById('rentals-drawer-backdrop');
  const btnCloseRentalsDrawer = document.getElementById('btn-close-rentals-drawer');
  const btnExpandRentalsDrawer = document.getElementById('btn-expand-rentals-drawer');
  const btnFloatingRentals = document.getElementById('btn-floating-rentals');
  const btnDropdownFriends = document.getElementById('btn-dropdown-friends');

  function openRentalsDrawer() {
    if (!rentalsDrawer) return;
    syncLocadoraUI();
    rentalsDrawer.classList.add('drawer-open');
    if (rentalsDrawerBackdrop) rentalsDrawerBackdrop.classList.add('active');
  }

  function closeRentalsDrawer() {
    if (!rentalsDrawer) return;
    rentalsDrawer.classList.remove('drawer-open');
    if (rentalsDrawerBackdrop) rentalsDrawerBackdrop.classList.remove('active');
  }

  function toggleRentalsDrawer() {
    if (rentalsDrawer && rentalsDrawer.classList.contains('drawer-open')) {
      closeRentalsDrawer();
    } else {
      openRentalsDrawer();
    }
  }

  if (btnShowRentals) {
    btnShowRentals.addEventListener('click', (e) => {
      e.stopPropagation();
      if (profileDropdown) profileDropdown.classList.add('hidden');
      toggleRentalsDrawer();
    });
  }

  if (btnFloatingRentals) {
    btnFloatingRentals.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleRentalsDrawer();
    });
  }

  if (btnExpandRentalsDrawer) {
    btnExpandRentalsDrawer.addEventListener('click', (e) => {
      e.stopPropagation();
      if (rentalsDrawer) {
        rentalsDrawer.classList.toggle('drawer-expanded');
        const isExp = rentalsDrawer.classList.contains('drawer-expanded');
        btnExpandRentalsDrawer.title = isExp ? 'Reduzir tamanho' : 'Expandir tamanho';
      }
    });
  }

  if (btnCloseRentalsDrawer) {
    btnCloseRentalsDrawer.addEventListener('click', (e) => {
      e.stopPropagation();
      closeRentalsDrawer();
    });
  }

  if (rentalsDrawerBackdrop) {
    rentalsDrawerBackdrop.addEventListener('click', closeRentalsDrawer);
  }

  if (btnDropdownFriends) {
    btnDropdownFriends.addEventListener('click', () => {
      if (profileDropdown) profileDropdown.classList.add('hidden');
      if (typeof openFriendsModal === 'function') openFriendsModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && rentalsDrawer && rentalsDrawer.classList.contains('drawer-open')) {
      closeRentalsDrawer();
    }
  });

  if (btnDropdownRentals) {
    btnDropdownRentals.addEventListener('click', () => {
      if (profileDropdown) profileDropdown.classList.add('hidden');
      openRentalsDrawer();
    });
  }

  if (tabRentalsActive) {
    tabRentalsActive.addEventListener('click', () => {
      currentShelfTab = 'active';
      tabRentalsActive.style.borderColor = '#f59e0b';
      tabRentalsActive.style.color = '#f59e0b';
      if (tabRentalsHistory) {
        tabRentalsHistory.style.borderColor = 'rgba(255,255,255,0.1)';
        tabRentalsHistory.style.color = 'var(--text-muted)';
      }
      renderRentalsShelf('active');
    });
  }

  if (tabRentalsHistory) {
    tabRentalsHistory.addEventListener('click', () => {
      currentShelfTab = 'history';
      tabRentalsHistory.style.borderColor = '#f59e0b';
      tabRentalsHistory.style.color = '#f59e0b';
      if (tabRentalsActive) {
        tabRentalsActive.style.borderColor = 'rgba(255,255,255,0.1)';
        tabRentalsActive.style.color = 'var(--text-muted)';
      }
      renderRentalsShelf('history');
    });
  }

  function renderRentalsShelf(tab = 'active') {
    if (!shelfRentalsContainer || !currentUser) return;
    const allRentals = getUserRentals(currentUser.username);
    const list = tab === 'active' 
      ? allRentals.filter(r => r.status === 'active')
      : allRentals;

    if (list.length === 0) {
      shelfRentalsContainer.innerHTML = `
        <div style="text-align: center; padding: 3rem 1rem; color: var(--text-muted);">
          <div style="font-size: 3rem; margin-bottom: 0.75rem;">📼</div>
          <h4 style="color: #fff; margin-bottom: 0.5rem; font-size: 1.15rem;">
            ${tab === 'active' ? 'Nenhum filme alugado no momento' : 'Nenhuma locação no seu histórico'}
          </h4>
          <p style="font-size: 0.88rem; max-width: 420px; margin: 0 auto 1.5rem;">
            ${tab === 'active' 
              ? 'Você tem R$ ' + getUserWallet(currentUser.username).balance.toFixed(2) + ' disponíveis na carteira para alugar qualquer filme do catálogo por 3 dias (72 horas)!' 
              : 'Seus filmes alugados e devolvidos aparecerão aqui.'}
          </p>
          ${tab === 'active' ? '<button type="button" class="btn btn-primary" id="btn-shelf-explore" style="background: linear-gradient(135deg, #f59e0b, #d97706); border: none; color: #000; font-weight: 700;">Explorar Catálogo de Filmes</button>' : ''}
        </div>
      `;
      const btnExp = document.getElementById('btn-shelf-explore');
      if (btnExp) {
        btnExp.addEventListener('click', () => {
          closeRentalsShelfModal();
          window.scrollTo({ top: 400, behavior: 'smooth' });
        });
      }
      return;
    }

    shelfRentalsContainer.innerHTML = `
      <div class="rental-shelf-grid">
        ${list.map(r => {
          const timer = formatRemainingDuration(r.expires_at, r.duration_hours || 72);
          const isActive = r.status === 'active';
          const isReturned = r.status === 'returned';
          const isRefunded = r.status === 'refunded';
          const isExpired = r.status === 'expired' || timer.expired;
          const refundInfo = isRentalEligibleForRefund(r);

          let statusBadgeHtml = '<span class="rental-badge-status active">Ativo</span>';
          if (isReturned) statusBadgeHtml = '<span class="rental-badge-status returned">Devolvido</span>';
          else if (isRefunded) statusBadgeHtml = '<span class="rental-badge-status refunded">Reembolsado</span>';
          else if (isExpired) statusBadgeHtml = '<span class="rental-badge-status expired">Expirado</span>';

          return `
            <div class="rental-card" data-rental-id="${r.id}">
              <div class="rental-poster-container">
                <img src="${r.poster && r.poster !== 'N/A' ? r.poster : 'assets/images/interstellar.jpg'}" alt="${r.title}" class="rental-poster-img" loading="lazy" decoding="async">
                <div class="rental-badge-vhs">📼 3 DIAS</div>
                ${statusBadgeHtml}
              </div>
              <div class="rental-info">
                <div class="rental-title" title="${r.title}">${r.title}</div>
                <div class="rental-meta">
                  <span>${r.year || 'Cinema'}</span>
                  <span>R$ ${Number(r.price).toFixed(2)}</span>
                </div>

                ${isActive ? `
                  ${refundInfo.eligible ? `
                    <div class="rental-refund-badge">
                      <span class="refund-badge-icon">⏱️</span>
                      <span class="refund-badge-text">
                        Reembolso integral disponível: 
                        <strong class="refund-timer-val" data-rented="${r.rented_at}" data-rental-id="${r.id}">${refundInfo.countdown}</strong> restantes
                      </span>
                    </div>
                  ` : ''}

                  <div class="rental-timer-box">
                    <div class="rental-timer-label">
                      <span>Tempo Restante</span>
                      <span class="rental-timer-val" data-expires="${r.expires_at}" data-duration="${r.duration_hours || 72}">${timer.text}</span>
                    </div>
                    <div class="rental-progress-track">
                      <div class="rental-progress-fill" style="width: ${timer.percent}%;"></div>
                    </div>
                  </div>
                ` : `
                  <div style="background: rgba(255,255,255,0.03); padding: 8px 10px; border-radius: 6px; font-size: 0.75rem; color: var(--text-muted); margin-bottom: 0.85rem; border: 1px solid rgba(255,255,255,0.06);">
                    ${isRefunded 
                      ? `<strong style="color: #38bdf8;">💰 Reembolsado em até 30m</strong> • Estorno integral creditado na carteira` 
                      : `Status: <strong>${isReturned ? 'Devolvido com sucesso' : 'Locação Expirada'}</strong>`}
                  </div>
                `}

                <div class="rental-actions">
                  ${isActive ? `
                    <button type="button" class="btn-watch-rental" data-play-title="${r.title}" data-play-year="${r.year}" title="Assistir no Modo Fita VHS">
                      📼 Assistir (VHS)
                    </button>
                    <button type="button" class="btn-receipt-rental" data-receipt-id="${r.id}" title="Ver Comprovante / Cupom Fiscal da Locadora" style="background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.35); color: #f59e0b; padding: 8px 10px; border-radius: 6px; font-size: 0.82rem; cursor: pointer;">
                      🧾 Recibo
                    </button>
                    ${refundInfo.eligible ? `
                      <button type="button" class="btn-refund-rental" data-refund-id="${r.id}" title="Pedir Reembolso Integral (Válido em até 30 minutos)">
                        💰 Reembolso
                      </button>
                    ` : ''}
                    <button type="button" class="btn-return-rental" data-return-id="${r.id}" title="Devolver filme antecipadamente">
                      🔁 Devolver
                    </button>
                  ` : `
                    <button type="button" class="btn-receipt-rental" data-receipt-id="${r.id}" title="Ver Comprovante Térmico" style="background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.15); color: #e2e8f0; padding: 6px 10px; border-radius: 6px; font-size: 0.8rem; cursor: pointer; margin-bottom: 6px;">
                      🧾 Ver Recibo
                    </button>
                    <button type="button" class="btn btn-outline btn-block" style="font-size: 0.8rem; padding: 6px;" data-rent-again="${r.imdb_id}">
                      Alugar Novamente
                    </button>
                  `}
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    // Event listeners dos cards da estante
    shelfRentalsContainer.querySelectorAll('.btn-watch-rental').forEach(b => {
      b.addEventListener('click', () => {
        const title = b.getAttribute('data-play-title');
        const year = b.getAttribute('data-play-year');
        closeRentalsShelfModal();
        openVhsPlayerModal(title, year);
      });
    });

    shelfRentalsContainer.querySelectorAll('.btn-receipt-rental').forEach(b => {
      b.addEventListener('click', () => {
        const id = b.getAttribute('data-receipt-id');
        const rentals = getUserRentals(currentUser.username);
        const r = rentals.find(item => item.id === id);
        if (r) openReceiptModal(r);
      });
    });

    // Event listener para Solicitação de Reembolso na Estante
    shelfRentalsContainer.querySelectorAll('.btn-refund-rental').forEach(b => {
      b.addEventListener('click', () => {
        const rentalId = b.getAttribute('data-refund-id');
        const rentals = getUserRentals(currentUser.username);
        const r = rentals.find(item => item.id === rentalId);
        if (!r) return;

        const valStr = `R$ ${Number(r.price || DEFAULT_RENTAL_PRICE).toFixed(2)}`;
        if (confirm(`Deseja solicitar o reembolso de ${valStr} para o filme "${r.title}"?\n\n• O filme sairá da sua estante.\n• O valor total voltará instantaneamente para a sua Carteira Digital DevCine.`)) {
          const res = refundRentedMovie(currentUser.username, rentalId);
          if (res.success) {
            showToast(res.message, 'success');
            syncLocadoraUI();
            renderRentalsShelf(currentShelfTab);
            if (typeof updateModalRentButton === 'function') updateModalRentButton();
          } else {
            showToast(res.message, 'warning');
          }
        }
      });
    });

    shelfRentalsContainer.querySelectorAll('.btn-return-rental').forEach(b => {
      b.addEventListener('click', () => {
        const rentalId = b.getAttribute('data-return-id');
        if (confirm('Deseja devolver este filme à locadora agora?')) {
          const retRes = returnRentedMovie(currentUser.username, rentalId);
          showToast(retRes.message, 'info');
          syncLocadoraUI();
          renderRentalsShelf(currentShelfTab);
          if (typeof updateModalRentButton === 'function') updateModalRentButton();
        }
      });
    });

    shelfRentalsContainer.querySelectorAll('[data-rent-again]').forEach(b => {
      b.addEventListener('click', () => {
        const id = b.getAttribute('data-rent-again');
        closeRentalsShelfModal();
        openMovieModal(id);
      });
    });
  }

  // ==========================================================================
  // CURADORIA DE CLÁSSICOS & EM ALTA DA LOCADORA (LOCAL ASSETS)
  // ==========================================================================
  const CURATED_RENTAL_MOVIES = [
    {
      imdbID: 'tt0816692',
      Title: 'Interestelar',
      Year: '2014',
      Genre: 'Ficção Científica • Aventura',
      Rating: '8.7',
      Poster: 'assets/images/interstellar.jpg',
      Price: 6.90
    },
    {
      imdbID: 'tt0468569',
      Title: 'Batman: O Cavaleiro das Trevas',
      Year: '2008',
      Genre: 'Ação • Crime',
      Rating: '9.0',
      Poster: 'assets/images/darkknight.jpg',
      Price: 6.90
    },
    {
      imdbID: 'tt15398776',
      Title: 'Oppenheimer',
      Year: '2023',
      Genre: 'Drama • História',
      Rating: '8.9',
      Poster: 'assets/images/oppenheimer.jpg',
      Price: 6.90
    },
    {
      imdbID: 'tt15239678',
      Title: 'Duna: Parte 2',
      Year: '2024',
      Genre: 'Ficção • Épico',
      Rating: '8.6',
      Poster: 'assets/images/dune2.jpg',
      Price: 6.90
    },
    {
      imdbID: 'tt7286456',
      Title: 'Coringa',
      Year: '2019',
      Genre: 'Drama • Suspense',
      Rating: '8.4',
      Poster: 'assets/images/joker.jpg',
      Price: 6.90
    },
    {
      imdbID: 'tt1375666',
      Title: 'A Origem (Inception)',
      Year: '2010',
      Genre: 'Ação • Sci-Fi',
      Rating: '8.8',
      Poster: 'assets/images/inception.jpg',
      Price: 6.90
    },
    {
      imdbID: 'tt0172495',
      Title: 'Gladiador',
      Year: '2000',
      Genre: 'Ação • Aventura',
      Rating: '8.5',
      Poster: 'assets/images/gladiator.jpg',
      Price: 6.90
    },
    {
      imdbID: 'tt0137523',
      Title: 'Clube da Luta',
      Year: '1999',
      Genre: 'Drama • Cult',
      Rating: '8.8',
      Poster: 'assets/images/fightclub.jpg',
      Price: 6.90
    }
  ];

  // Renderiza Catálogo Curado da Aba "Em Alta" do Drawer
  function renderDrawerCuratedCatalog() {
    const container = document.getElementById('drawer-catalog-list');
    if (!container || !currentUser) return;

    container.innerHTML = CURATED_RENTAL_MOVIES.map(movie => {
      const isRented = isMovieCurrentlyRented(currentUser.username, movie.imdbID);
      return `
        <div class="drawer-catalog-card" data-movie-id="${movie.imdbID}">
          <div class="drawer-catalog-thumb-wrap">
            <img src="${movie.Poster}" alt="${movie.Title}" class="drawer-catalog-thumb" loading="lazy" decoding="async">
          </div>
          <div class="drawer-catalog-content">
            <div class="drawer-catalog-title" title="${movie.Title}">${movie.Title}</div>
            <div class="drawer-catalog-meta">
              <span>${movie.Year}</span>
              <span>•</span>
              <span class="rating-tag">★ ${movie.Rating}</span>
              <span>•</span>
              <span style="color: #34d399; font-weight: 700;">R$ 6,90</span>
            </div>
            <div class="drawer-catalog-actions">
              ${isRented ? `
                <button type="button" class="btn-catalog-rent" style="background: rgba(16, 185, 129, 0.2); border: 1px solid rgba(16, 185, 129, 0.5); color: #34d399;" disabled>
                  ✓ Já Alugado
                </button>
              ` : `
                <button type="button" class="btn-catalog-rent btn-drawer-rent-action" data-rent-id="${movie.imdbID}">
                  📼 Alugar R$ 6,90
                </button>
              `}
              <button type="button" class="btn-catalog-info btn-drawer-info-action" data-info-id="${movie.imdbID}">
                Detalhes
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('.btn-drawer-rent-action').forEach(b => {
      b.addEventListener('click', () => {
        const id = b.getAttribute('data-rent-id');
        const mov = CURATED_RENTAL_MOVIES.find(m => m.imdbID === id);
        if (mov) openRentConfirmModal(mov);
      });
    });

    container.querySelectorAll('.btn-drawer-info-action').forEach(b => {
      b.addEventListener('click', () => {
        const id = b.getAttribute('data-info-id');
        closeRentalsDrawer();
        openMovieModal(id);
      });
    });
  }

  // Renderiza Lista Compacta de Filmes Alugados no Drawer Lateral
  function renderRightSidebarRentals() {
    if (!sidebarRentalsList || !currentUser) return;
    const rentals = getUserRentals(currentUser.username);
    const active = rentals.filter(r => r.status === 'active');
    const wallet = getUserWallet(currentUser.username);

    if (active.length === 0) {
      const quickPicks = CURATED_RENTAL_MOVIES.slice(0, 6);

      sidebarRentalsList.innerHTML = `
        <div class="rental-empty-vhs-hero">
          <div class="vhs-animated-cassette">
            <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.8">
              <rect x="2" y="6" width="20" height="12" rx="3" stroke="#f59e0b"></rect>
              <circle cx="8" cy="12" r="2.5" stroke="#fbbf24" fill="rgba(245, 158, 11, 0.25)"></circle>
              <circle cx="16" cy="12" r="2.5" stroke="#fbbf24" fill="rgba(245, 158, 11, 0.25)"></circle>
              <line x1="8" y1="9.5" x2="16" y2="9.5" stroke="#f59e0b"></line>
            </svg>
          </div>
          <h4 class="rental-empty-title">Sua Estante Retrô está Pronta!</h4>
          <p class="rental-empty-desc">
            Você tem <strong>R$ ${wallet.balance.toFixed(2)}</strong> de saldo disponível. Escolha qualquer título abaixo para alugar agora por <strong>R$ 6,90</strong> com acesso ilimitado de 72 horas e devolução automática.
          </p>

          <div class="empty-quick-rentals-wrap">
            <div class="empty-quick-rentals-header">
              <span class="empty-quick-rentals-title">⚡ Alugue em 1 Clique (R$ 6,90):</span>
            </div>
            <div class="empty-quick-grid">
              ${quickPicks.map(m => `
                <div class="quick-rental-row-card">
                  <div class="quick-rental-thumb">
                    <img src="${m.Poster}" alt="${m.Title}" loading="lazy">
                  </div>
                  <div class="quick-rental-details">
                    <div class="quick-rental-name" title="${m.Title}">${m.Title}</div>
                    <div class="quick-rental-meta">
                      <span>${m.Year}</span>
                      <span>•</span>
                      <span class="q-star">★ ${m.Rating}</span>
                      <span>•</span>
                      <span style="color: #34d399; font-weight: 700;">R$ 6,90</span>
                    </div>
                  </div>
                  <button type="button" class="btn-quick-rent-submit" data-quick-rent-id="${m.imdbID}" title="Alugar por R$ 6,90 por 72h">
                    📼 Alugar
                  </button>
                </div>
              `).join('')}
            </div>
          </div>

          <button type="button" class="btn btn-outline btn-block mt-3" id="btn-sidebar-explore-catalog" style="font-size: 0.8rem; font-weight: 700; border-color: rgba(255,255,255,0.15); color: #cbd5e1; border-radius: 8px; padding: 8px 14px; width: 100%;">
            🔍 Explorar Catálogo Completo
          </button>
        </div>
      `;

      // Eventos dos botões de aluguel rápido do empty state
      sidebarRentalsList.querySelectorAll('.btn-quick-rent-submit').forEach(b => {
        b.addEventListener('click', () => {
          const id = b.getAttribute('data-quick-rent-id');
          const mov = CURATED_RENTAL_MOVIES.find(m => m.imdbID === id);
          if (mov) openRentConfirmModal(mov);
        });
      });

      const btnExp = document.getElementById('btn-sidebar-explore-catalog');
      if (btnExp) {
        btnExp.addEventListener('click', () => {
          closeRentalsDrawer();
          const catSec = document.querySelector('.movies-catalog-section') || document.getElementById('movies-grid');
          if (catSec) catSec.scrollIntoView({ behavior: 'smooth' });
        });
      }
      return;
    }

    // Caso haja filmes alugados ativos:
    sidebarRentalsList.innerHTML = active.map(r => {
      const timer = formatRemainingDuration(r.expires_at, r.duration_hours || 72);
      const refundInfo = isRentalEligibleForRefund(r);
      const posterSrc = r.poster && r.poster !== 'N/A' ? r.poster : 'assets/images/interstellar.jpg';

      return `
        <div class="rental-compact-card" data-rental-id="${r.id}">
          <div class="rental-compact-poster-wrap">
            <img src="${posterSrc}" alt="${r.title}" class="rental-compact-poster" loading="lazy">
            <span class="rental-compact-badge">3 DIAS</span>
          </div>
          <div class="rental-compact-content">
            <div class="rental-compact-title" title="${r.title}">${r.title}</div>
            <div class="rental-compact-meta">
              <span>${r.year || 'Cinema'}</span>
              <span>•</span>
              <span class="rental-compact-price">R$ ${Number(r.price).toFixed(2)}</span>
            </div>
            <div class="rental-compact-countdown">
              <span class="rental-countdown-dot"></span>
              <span class="rental-timer-val" data-expires="${r.expires_at}" data-duration="${r.duration_hours || 72}">${timer.text}</span>
            </div>
            <div class="rental-compact-actions">
              <button type="button" class="btn-compact-watch" data-play-title="${r.title}" data-play-year="${r.year}" title="Assistir no Modo Fita VHS">
                ▶ Assistir VHS
              </button>
              <button type="button" class="btn-compact-receipt" data-receipt-id="${r.id}" title="Ver Comprovante Térmico da Locadora">
                🧾 Recibo
              </button>
              ${refundInfo.eligible ? `
                <button type="button" class="btn-compact-refund" data-refund-id="${r.id}" title="Pedir Reembolso em até 30min (${refundInfo.countdown})">
                  💰 Reembolso
                </button>
              ` : ''}
              <button type="button" class="btn-compact-return" data-return-id="${r.id}" title="Devolver Filme Antecipadamente">
                ↺ Devolver
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Eventos dos botões da sidebar direita
    sidebarRentalsList.querySelectorAll('.btn-compact-watch').forEach(b => {
      b.addEventListener('click', () => {
        const title = b.getAttribute('data-play-title');
        const year = b.getAttribute('data-play-year');
        closeRentalsDrawer();
        openVhsPlayerModal(title, year);
      });
    });

    sidebarRentalsList.querySelectorAll('.btn-compact-receipt').forEach(b => {
      b.addEventListener('click', () => {
        const id = b.getAttribute('data-receipt-id');
        const allR = getUserRentals(currentUser.username);
        const item = allR.find(x => x.id === id);
        if (item) openReceiptModal(item);
      });
    });

    sidebarRentalsList.querySelectorAll('.btn-compact-refund').forEach(b => {
      b.addEventListener('click', () => {
        const rentalId = b.getAttribute('data-refund-id');
        const rentals = getUserRentals(currentUser.username);
        const r = rentals.find(item => item.id === rentalId);
        if (!r) return;

        const valStr = `R$ ${Number(r.price || DEFAULT_RENTAL_PRICE).toFixed(2)}`;
        if (confirm(`Deseja solicitar o reembolso de ${valStr} para o filme "${r.title}"?\n\nO valor voltará imediatamente para a sua Carteira Digital.`)) {
          const res = refundRentedMovie(currentUser.username, rentalId);
          if (res.success) {
            showToast(res.message, 'success');
            syncLocadoraUI();
            if (typeof updateModalRentButton === 'function') updateModalRentButton();
          } else {
            showToast(res.message, 'warning');
          }
        }
      });
    });

    sidebarRentalsList.querySelectorAll('.btn-compact-return').forEach(b => {
      b.addEventListener('click', () => {
        const rentalId = b.getAttribute('data-return-id');
        if (confirm('Deseja devolver este filme à locadora agora?')) {
          const retRes = returnRentedMovie(currentUser.username, rentalId);
          showToast(retRes.message, 'info');
          syncLocadoraUI();
          renderRentalsShelf(currentShelfTab);
          if (typeof updateModalRentButton === 'function') updateModalRentButton();
          if (activeSidebarCategory === 'rented') {
            loadRentedCategory();
          }
        }
      });
    });
  }

  // Inicializa Abas e Atalhos do Drawer da Locadora
  function initLocadoraDrawerTabs() {
    const tabBtns = document.querySelectorAll('.drawer-tab-btn');
    const panels = {
      rentals: document.getElementById('drawer-panel-rentals'),
      catalog: document.getElementById('drawer-panel-catalog'),
      perks: document.getElementById('drawer-panel-perks')
    };

    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const tabKey = btn.getAttribute('data-dtab');
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        Object.keys(panels).forEach(k => {
          if (panels[k]) {
            if (k === tabKey) panels[k].classList.add('active');
            else panels[k].classList.remove('active');
          }
        });

        if (tabKey === 'catalog') {
          renderDrawerCuratedCatalog();
        }
      });
    });

    // Chips de recarga rápida no card de saldo
    document.querySelectorAll('.btn-quick-chip[data-quick-deposit]').forEach(chip => {
      chip.addEventListener('click', (e) => {
        e.stopPropagation();
        const amt = Number(chip.getAttribute('data-quick-deposit'));
        selectedDepositAmount = amt;
        openWalletModal();
      });
    });

    const btnPerksShelf = document.getElementById('btn-perks-open-shelf');
    if (btnPerksShelf) {
      btnPerksShelf.addEventListener('click', () => {
        closeRentalsDrawer();
        openRentalsShelfModal();
      });
    }
  }

  initLocadoraDrawerTabs();

  // ==========================================================================
  // CONTROLLER DE ASSINATURA LETROBOX PASS (ESTILO NETFLIX)
  // ==========================================================================
  const subModalBackdrop = document.getElementById('subscription-modal-backdrop');
  const btnCloseSub = document.getElementById('btn-close-subscription');
  const btnShowSub = document.getElementById('btn-show-subscription');
  const btnDropdownSub = document.getElementById('btn-dropdown-subscription');
  const btnPerksOpenSub = document.getElementById('btn-perks-open-sub');
  const subActiveStatusCard = document.getElementById('sub-active-status-card');
  const subCurrentPlanName = document.getElementById('sub-current-plan-name');
  const subCurrentPlanDetails = document.getElementById('sub-current-plan-details');
  const btnCancelSub = document.getElementById('btn-cancel-sub');
  const btnConfirmSub = document.getElementById('btn-confirm-subscription');
  const subBtnPriceDisplay = document.getElementById('sub-btn-price-display');

  let selectedSubPlanId = 'padrao';
  let selectedSubPaymentMethod = 'Carteira';

  function openSubscriptionModal() {
    if (!currentUser) return;
    syncSubscriptionModalUI();
    if (subModalBackdrop) subModalBackdrop.classList.remove('hidden');
  }

  function closeSubscriptionModal() {
    if (subModalBackdrop) subModalBackdrop.classList.add('hidden');
  }

  function syncSubscriptionModalUI() {
    if (!currentUser) return;
    const sub = getUserSubscription(currentUser.username);
    const wallet = getUserWallet(currentUser.username);

    const subWalletBalDisplay = document.getElementById('sub-wallet-balance-display');
    if (subWalletBalDisplay) subWalletBalDisplay.textContent = `R$ ${wallet.balance.toFixed(2)}`;

    if (sub && sub.status === 'active') {
      if (subActiveStatusCard) subActiveStatusCard.classList.remove('hidden');
      if (subCurrentPlanName) subCurrentPlanName.textContent = `Plano Ativo: ${sub.planName} (${sub.badge})`;
      const expDate = new Date(sub.expiresAt).toLocaleDateString('pt-BR');
      if (subCurrentPlanDetails) {
        subCurrentPlanDetails.textContent = `Válido até ${expDate} • Renovação com ${sub.paymentMethod} • ${sub.screens} telas • ${sub.resolution}`;
      }
      selectedSubPlanId = sub.planId;
    } else {
      if (subActiveStatusCard) subActiveStatusCard.classList.add('hidden');
    }

    updatePlanCardsSelection();
  }

  function updatePlanCardsSelection() {
    const plan = SUBSCRIPTION_PLANS[selectedSubPlanId] || SUBSCRIPTION_PLANS['padrao'];

    document.querySelectorAll('.sub-plan-card').forEach(card => {
      const pid = card.getAttribute('data-plan');
      const btn = card.querySelector('.btn-select-plan');
      if (pid === selectedSubPlanId) {
        card.classList.add('selected');
        if (btn) {
          btn.textContent = 'Plano Selecionado';
          btn.classList.add('active-choice');
        }
      } else {
        card.classList.remove('selected');
        if (btn) {
          btn.textContent = `Escolher ${SUBSCRIPTION_PLANS[pid] ? SUBSCRIPTION_PLANS[pid].name : 'Plano'}`;
          btn.classList.remove('active-choice');
        }
      }
    });

    if (subBtnPriceDisplay) {
      subBtnPriceDisplay.textContent = `R$ ${plan.price.toFixed(2)}`;
    }
  }

  // Eventos de clique nos cards de planos e botões
  document.querySelectorAll('.sub-plan-card').forEach(card => {
    const pid = card.getAttribute('data-plan');
    card.addEventListener('click', () => {
      if (pid && SUBSCRIPTION_PLANS[pid]) {
        selectedSubPlanId = pid;
        updatePlanCardsSelection();
      }
    });
    const btn = card.querySelector('.btn-select-plan');
    if (btn) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (pid && SUBSCRIPTION_PLANS[pid]) {
          selectedSubPlanId = pid;
          updatePlanCardsSelection();
        }
      });
    }
  });

  // Eventos de seleção de forma de pagamento da assinatura
  document.querySelectorAll('.sub-pay-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      const radio = pill.querySelector('input[type="radio"]');
      if (radio) {
        radio.checked = true;
        selectedSubPaymentMethod = radio.value;
        document.querySelectorAll('.sub-pay-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
      }
    });
  });

  // Botão Confirmar Assinatura
  if (btnConfirmSub) {
    btnConfirmSub.addEventListener('click', () => {
      if (!currentUser) return;
      const plan = SUBSCRIPTION_PLANS[selectedSubPlanId];
      if (!plan) return;

      const res = subscribeUserPlan(currentUser.username, selectedSubPlanId, selectedSubPaymentMethod);
      if (res.success) {
        sounds.playVhsInsert();
        showToast(res.message, 'success');
        syncLocadoraUI();
        syncSubscriptionModalUI();
        setTimeout(() => {
          closeSubscriptionModal();
        }, 1200);
      } else {
        if (res.reason === 'insufficient_funds') {
          showToast(res.message, 'warning');
          closeSubscriptionModal();
          openWalletModal();
        } else {
          showToast(res.message, 'danger');
        }
      }
    });
  }

  // Cancelar Assinatura
  if (btnCancelSub) {
    btnCancelSub.addEventListener('click', () => {
      if (!currentUser) return;
      if (confirm('Tem certeza que deseja cancelar sua assinatura DevCine Pass?')) {
        const res = cancelUserSubscription(currentUser.username);
        showToast(res.message, 'info');
        syncLocadoraUI();
        syncSubscriptionModalUI();
      }
    });
  }

  // Abrir / Fechar Modal
  if (btnShowSub) {
    btnShowSub.addEventListener('click', () => {
      if (profileDropdown) profileDropdown.classList.add('hidden');
      openSubscriptionModal();
    });
  }
  if (btnDropdownSub) {
    btnDropdownSub.addEventListener('click', () => {
      if (profileDropdown) profileDropdown.classList.add('hidden');
      openSubscriptionModal();
    });
  }
  if (btnPerksOpenSub) {
    btnPerksOpenSub.addEventListener('click', () => {
      closeRentalsDrawer();
      openSubscriptionModal();
    });
  }
  if (btnCloseSub) btnCloseSub.addEventListener('click', closeSubscriptionModal);
  if (subModalBackdrop) {
    subModalBackdrop.addEventListener('click', (e) => {
      if (e.target === subModalBackdrop) closeSubscriptionModal();
    });
  }

  // Eventos dos Botões da Sidebar Direita
  if (btnSidebarWallet) {
    btnSidebarWallet.addEventListener('click', () => {
      closeRentalsDrawer();
      openWalletModal();
    });
  }
  if (btnSidebarOpenShelf) {
    btnSidebarOpenShelf.addEventListener('click', () => {
      closeRentalsDrawer();
      openRentalsShelfModal();
    });
  }

  // Filtragem da Categoria "Meus Alugados" na Tela Inicial
  function loadRentedCategory() {
    if (!currentUser) return;
    sidebarItems.forEach((item) => item.classList.remove('active'));
    if (catRentedBtn) catRentedBtn.classList.add('active');
    activeSidebarCategory = 'rented';

    const rentals = getUserRentals(currentUser.username);
    const active = rentals.filter(r => r.status === 'active');

    catalogHeading.textContent = 'Meus Filmes Alugados';
    catalogSubheading.textContent = `${active.length} títulos ativos disponíveis por 3 dias`;
    clearPagination();

    if (active.length === 0) {
      moviesGrid.innerHTML = '';
      emptyState.classList.remove('hidden');
      const emptyTitle = document.getElementById('empty-title');
      const emptyDesc = document.getElementById('empty-desc');
      if (emptyTitle) emptyTitle.textContent = 'Nenhum filme alugado no momento';
      if (emptyDesc) emptyDesc.textContent = 'Alugue qualquer filme do catálogo por R$ 6,90 e ele aparecerá aqui e na sua barra lateral!';
    } else {
      emptyState.classList.add('hidden');
      const movieObjs = active.map(r => ({
        imdbID: r.imdb_id,
        Title: r.title,
        Year: r.year,
        Poster: r.poster,
        Type: 'movie'
      }));
      activeMoviesList = movieObjs;
      renderMovies(movieObjs);
    }

    // Abre a gaveta lateral de alugados
    openRentalsDrawer();
  }

  // Sidebar Categoria "Meus Alugados"
  if (catRentedBtn) {
    catRentedBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      loadRentedCategory();
    });
  }

  let cachedAdminProfiles = [];
  let activeAdminBaseFilter = 'all';
  let lastAdminMutationAt = 0;
  const adminProfilesListEl = document.getElementById('admin-profiles-list');
  const adminProfilesSearchInput = document.getElementById('admin-profiles-search');

  if (adminProfilesListEl) {
    adminProfilesListEl.addEventListener('click', async (event) => {
      const statusBtn = event.target.closest('.admin-account-status-btn');
      if (statusBtn && !statusBtn.disabled) {
        if (!hasSuperAdminAccess(currentUser)) {
          showToast('Apenas o Super Admin pode inativar ou reativar contas.', 'error');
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
          showToast(res.message || 'Erro ao alterar status da conta.', 'error');
          return;
        }

        lastAdminMutationAt = Date.now();
        if (profileObj) {
          profileObj.status = res.status;
        }
        renderAdminBasesOverview();
        renderAdminProfilesList(adminProfilesSearchInput ? adminProfilesSearchInput.value : '');
        showToast(
          res.status === 'inactive'
            ? `Conta ${targetUser} inativada! O usuário não conseguirá acessar.`
            : `Conta ${targetUser} reativada com sucesso!`,
          res.status === 'inactive' ? 'info' : 'success'
        );
        return;
      }

      const deleteBtn = event.target.closest('.admin-account-delete-btn');
      if (deleteBtn && !deleteBtn.disabled) {
        if (!hasSuperAdminAccess(currentUser)) {
          showToast('Apenas o Super Admin pode excluir contas.', 'error');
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
          showToast(res.message || 'Erro ao excluir conta.', 'error');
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
        showToast(`Conta ${targetUser} excluída permanentemente.`, 'info');
        return;
      }

      const crownBtn = event.target.closest('.admin-base-crown-btn');
      if (crownBtn && !crownBtn.disabled) {
        if (!hasSuperAdminAccess(currentUser)) {
          showToast('Apenas o Super Admin pode conceder Admin de base.', 'error');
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
        const currentLinkedSnapshot = Array.isArray(profileObj?.linkedTenants) ? [...profileObj.linkedTenants] : undefined;
        const currentAdminSnapshot = Array.isArray(profileObj?.adminTenants) ? [...profileObj.adminTenants] : undefined;

        crownBtn.disabled = true;
        crownBtn.style.opacity = '0.6';
        lastAdminMutationAt = Date.now();

        const res = await setUserBaseAdmin(targetUser, targetSlug, nextAdmin, {
          adminUser: currentUser,
          currentLinked: currentLinkedSnapshot,
          currentAdmin: currentAdminSnapshot
        });
        if (!res.success) {
          crownBtn.disabled = false;
          crownBtn.style.opacity = '1';
          showToast(res.message || 'Não foi possível alterar permissão Admin.', 'error');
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
        showToast(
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
      const currentLinkedSnapshot = Array.isArray(profileObj?.linkedTenants) ? [...profileObj.linkedTenants] : undefined;
      const currentAdminSnapshot = Array.isArray(profileObj?.adminTenants) ? [...profileObj.adminTenants] : undefined;

      btn.disabled = true;
      btn.style.opacity = '0.6';
      lastAdminMutationAt = Date.now();

      const res = await setUserTenantLink(targetUser, targetSlug, nextLinked, {
        adminUser: currentUser,
        currentLinked: currentLinkedSnapshot,
        currentAdmin: currentAdminSnapshot
      });
      if (!res.success) {
        btn.disabled = false;
        btn.style.opacity = '1';
        showToast(res.message || 'Não foi possível atualizar vínculo.', 'error');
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
      if (syncBanner) {
        syncBanner.classList.toggle('hidden', Boolean(res.cloudSynced));
      }

      const unitLabel = TENANT_UNITS[targetSlug]?.name || targetSlug;
      if (!res.cloudSynced) {
        showToast('Sem conexão com a API: alteração salva só localmente neste navegador.', 'error');
      } else {
        showToast(
          nextLinked
            ? `${targetUser} vinculada à ${unitLabel} com sucesso!`
            : `${targetUser} desvinculada de ${unitLabel}.`,
          nextLinked ? 'success' : 'info'
        );
      }
    });
  }

  function renderAdminCreateLoginControls() {
    const targetsWrap = document.getElementById('admin-create-target-bases');
    const createSubEl = document.getElementById('admin-create-sub');
    const modalTitleEl = document.getElementById('admin-modal-title');
    const isSuper = hasSuperAdminAccess(currentUser);
    const activeTenantNow = getActiveTenant(currentUser);
    const activeSlug = activeTenantNow?.slug;

    if (modalTitleEl) {
      modalTitleEl.innerHTML = isSuper
        ? `<span>👑</span> Painel de Gestão da Locadora`
        : `<span>🛡️</span> Gestão da Unidade — ${activeTenantNow?.name || 'Base'}`;
    }

    if (createSubEl) {
      createSubEl.textContent = isSuper
        ? 'Crie um novo login e selecione as bases iniciais (ou deixe sem base).'
        : `Crie novos logins vinculados diretamente à ${activeTenantNow?.name || 'sua base'}.`;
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

  const adminCreateLoginForm = document.getElementById('admin-create-login-form');
  if (adminCreateLoginForm) {
    adminCreateLoginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const userEl = document.getElementById('admin-new-username');
      const emailEl = document.getElementById('admin-new-email');
      const passEl = document.getElementById('admin-new-password');
      const submitBtn = document.getElementById('btn-admin-create-login');

      const username = (userEl?.value || '').trim();
      const email = (emailEl?.value || '').trim();
      const password = passEl?.value || '';
      if (!username || !email || password.length < 6) {
        showToast('Preencha usuário, e-mail válido e senha com no mínimo 6 caracteres.', 'error');
        return;
      }

      const isSuper = hasSuperAdminAccess(currentUser);
      const activeSlug = getActiveTenant(currentUser)?.slug;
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
        showToast(res.message || 'Erro ao criar login.', 'error');
        return;
      }

      if (userEl) userEl.value = '';
      if (emailEl) emailEl.value = '';
      if (passEl) passEl.value = '';

      showToast(
        targetSlugs.length > 0
          ? `Login ${res.user.username} criado e vinculado com sucesso!`
          : `Login ${res.user.username} criado (sem bases vinculadas).`,
        'success'
      );

      lastAdminMutationAt = Date.now();
      const liveStats = await getLocadoraAdminStatsAsync();
      renderLocadoraAdminStatsUI(liveStats);
    });
  }

  function renderAdminBasesOverview() {
    const overviewEl = document.getElementById('admin-bases-overview');
    if (!overviewEl) return;

    const isSuper = hasSuperAdminAccess(currentUser);
    const activeSlug = getActiveTenant(currentUser)?.slug;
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
    const listEl = document.getElementById('admin-profiles-list');
    if (!listEl) return;

    const isSuper = hasSuperAdminAccess(currentUser);
    const activeSlug = getActiveTenant(currentUser)?.slug;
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
      if (activeAdminBaseFilter === 'inactive') {
        return p.status === 'inactive';
      }
      if (activeAdminBaseFilter === 'none') {
        return p.role !== 'super_admin' && p.status !== 'inactive' && (!Array.isArray(p.linkedTenants) || p.linkedTenants.length === 0);
      }
      if (activeAdminBaseFilter === 'devcine') {
        return p.role === 'super_admin';
      }
      return p.status !== 'inactive' && (p.role === 'super_admin' || (Array.isArray(p.linkedTenants) && p.linkedTenants.includes(activeAdminBaseFilter)));
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `<div style="color: #a8a29e; font-size: 0.84rem; padding: 12px 4px;">Nenhum perfil encontrado para este filtro.</div>`;
      return;
    }

    const manageableUnits = isSuper
      ? Object.values(TENANT_UNITS).filter((u) => !u.requiresSuperAdmin)
      : Object.values(TENANT_UNITS).filter((u) => !u.requiresSuperAdmin && u.slug === activeSlug && canManageTenantUsers(u.slug, currentUser));

    listEl.innerHTML = filtered.map((p) => {
      const initial = (p.displayName || p.username || 'U').replace(/^@/, '').charAt(0).toUpperCase();
      const avatarHtml = p.avatarUrl && (p.avatarUrl.startsWith('http') || p.avatarUrl.startsWith('data:image'))
        ? `<img src="${p.avatarUrl}" alt="${p.displayName}" style="width: 38px; height: 38px; border-radius: 50%; object-fit: cover; border: 1px solid rgba(255,255,255,0.16); flex-shrink: 0;">`
        : `<div style="width: 38px; height: 38px; border-radius: 50%; background: linear-gradient(135deg, #292524, #1c1917); color: #f5f5f4; font-weight: 800; font-size: 0.92rem; display: flex; align-items: center; justify-content: center; border: 1px solid rgba(255,255,255,0.14); flex-shrink: 0;">${initial}</div>`;

      const linkedList = Array.isArray(p.linkedTenants) ? p.linkedTenants : [];
      const adminList = Array.isArray(p.adminTenants) ? p.adminTenants : [];

      const roleBadge = p.role === 'super_admin'
        ? `<span style="font-size: 0.65rem; font-weight: 800; padding: 2px 7px; border-radius: 999px; background: rgba(251,191,36,0.15); color: #fbbf24; border: 1px solid rgba(251,191,36,0.34);">SUPER ADMIN</span>`
        : (adminList.length > 0
          ? `<span style="font-size: 0.65rem; font-weight: 800; padding: 2px 7px; border-radius: 999px; background: rgba(251,191,36,0.12); color: #fde68a; border: 1px solid rgba(251,191,36,0.3);">ADMIN DA BASE</span>`
          : `<span style="font-size: 0.65rem; font-weight: 700; padding: 2px 7px; border-radius: 999px; background: rgba(255,255,255,0.06); color: #a8a29e;">USUÁRIO</span>`);

      const planBadge = p.planName
        ? `<span style="font-size: 0.68rem; font-weight: 700; padding: 2px 7px; border-radius: 999px; background: rgba(16,185,129,0.16); color: #34d399; border: 1px solid rgba(52,211,153,0.3);">${p.planName}</span>`
        : `<span style="font-size: 0.68rem; color: #78716c;">Avulso</span>`;

      const createdStr = p.createdAt
        ? new Date(p.createdAt).toLocaleDateString('pt-BR')
        : '';
      const walletStr = p.walletBalance !== null && p.walletBalance !== undefined
        ? `Carteira: R$ ${Number(p.walletBalance).toFixed(2).replace('.', ',')}`
        : '';

      const isInactive = p.status === 'inactive';
      const statusBadge = isInactive
        ? `<span class="admin-status-badge-inactive">INATIVO</span>`
        : '';

      const accountLifecycleHtml = (isSuper && p.role !== 'super_admin')
        ? `<div class="admin-account-actions">
             <button type="button" class="admin-account-status-btn ${isInactive ? 'is-reactivate' : ''}" data-user="${p.username}" data-next-status="${isInactive ? 'active' : 'inactive'}" title="${isInactive ? 'Reativar acesso desta conta' : 'Inativar conta temporariamente'}">${isInactive ? '▶ Reativar' : '⏸ Inativar'}</button>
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

  const adminRefreshStatsBtn = document.getElementById('btn-admin-refresh-stats');
  if (adminRefreshStatsBtn) {
    adminRefreshStatsBtn.addEventListener('click', async () => {
      adminRefreshStatsBtn.disabled = true;
      adminRefreshStatsBtn.style.opacity = '0.6';
      const liveStats = await getLocadoraAdminStatsAsync();
      renderLocadoraAdminStatsUI(liveStats);
      adminRefreshStatsBtn.disabled = false;
      adminRefreshStatsBtn.style.opacity = '1';
      showToast('Perfis e vínculos atualizados!', 'info');
    });
  }

  if (adminProfilesSearchInput) {
    adminProfilesSearchInput.addEventListener('input', (e) => {
      renderAdminProfilesList(e.target.value);
    });
  }

  // Painel de Gestão da Locadora (Super Admin)
  function renderLocadoraAdminStatsUI(stats) {
    const adminStatTotalProfiles = document.getElementById('admin-stat-total-profiles');
    const adminStatRentalRevenue = document.getElementById('admin-stat-rental-revenue');
    const adminStatSubRevenue = document.getElementById('admin-stat-sub-revenue');
    const adminStatRefundedRentals = document.getElementById('admin-stat-refunded-rentals');

    const fmtBRL = (val) => `R$ ${(Number(val) || 0).toFixed(2).replace('.', ',')}`;

    if (adminStatTotalProfiles) adminStatTotalProfiles.textContent = stats.totalProfiles || 0;
    const syncBanner = document.getElementById('admin-api-sync-banner');
    if (syncBanner && typeof stats.cloudApiSynced === 'boolean') {
      syncBanner.classList.toggle('hidden', stats.cloudApiSynced);
    }
    if (Array.isArray(stats.profiles)) {
      cachedAdminProfiles = stats.profiles;
      renderAdminBasesOverview();
      renderAdminProfilesList(adminProfilesSearchInput ? adminProfilesSearchInput.value : '');
    }
    if (adminStatTotalRentals) adminStatTotalRentals.textContent = stats.totalRentals || 0;
    if (adminStatTotalRevenue) adminStatTotalRevenue.textContent = fmtBRL(stats.totalRevenue);
    if (adminStatRentalRevenue) adminStatRentalRevenue.textContent = fmtBRL(stats.rentalRevenue);
    if (adminStatSubRevenue) {
      const subLabel = stats.activeSubscribers ? ` (${stats.activeSubscribers})` : '';
      adminStatSubRevenue.textContent = `${fmtBRL(stats.subscriptionRevenue)}${subLabel}`;
    }
    if (adminStatActiveRentals) adminStatActiveRentals.textContent = stats.activeRentals || 0;
    if (adminStatReturnedRentals) adminStatReturnedRentals.textContent = stats.returnedRentals || 0;
    if (adminStatRefundedRentals) adminStatRefundedRentals.textContent = stats.refundedRentals || 0;

    if (adminTopMoviesList) {
      if (!stats.topMovies || stats.topMovies.length === 0) {
        adminTopMoviesList.innerHTML = `<div style="color: var(--text-muted); font-size: 0.85rem;">Nenhum aluguel computado ainda.</div>`;
      } else {
        adminTopMoviesList.innerHTML = stats.topMovies.map((m, idx) => `
          <div style="display: flex; justify-content: space-between; padding: 6px 10px; background: rgba(255,255,255,0.03); border-radius: 6px; font-size: 0.85rem;">
            <span>${idx + 1}. <strong>${m.title}</strong></span>
            <span style="color: #fbbf24; font-weight: 700;">${m.count}x</span>
          </div>
        `).join('');
      }
    }

    if (adminRecentRentalsList) {
      if (!stats.recentRentals || stats.recentRentals.length === 0) {
        adminRecentRentalsList.innerHTML = `<div style="color: var(--text-muted); font-size: 0.85rem;">Nenhuma locação recente.</div>`;
      } else {
        adminRecentRentalsList.innerHTML = stats.recentRentals.map((r) => {
          const priceNum = Number(r.price) || 0;
          const priceText = priceNum === 0 ? 'Grátis (Plano)' : fmtBRL(priceNum);
          const statusLabel = r.status === 'active'
            ? 'Ativo'
            : (r.status === 'returned' ? 'Devolvido' : (r.status === 'refunded' ? 'Reembolsado' : 'Expirado'));
          const statusStyle = r.status === 'active'
            ? 'background: rgba(16,185,129,0.2); color: #34d399;'
            : (r.status === 'refunded'
              ? 'background: rgba(56,189,248,0.2); color: #38bdf8;'
              : 'background: rgba(255,255,255,0.1); color: var(--text-muted);');

          return `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; background: rgba(255,255,255,0.03); border-radius: 6px; font-size: 0.82rem;">
              <div>
                <strong style="color: #fff;">${r.title}</strong>
                <div style="color: var(--text-muted); font-size: 0.72rem;">${r.userHandle || '@' + (r.username || 'usuario')} • ${priceText}</div>
              </div>
              <span style="font-size: 0.72rem; padding: 2px 6px; border-radius: 4px; ${statusStyle}">
                ${statusLabel}
              </span>
            </div>
          `;
        }).join('');
      }
    }
  }

  async function openLocadoraAdminModal() {
    const activeSlug = getActiveTenant(currentUser)?.slug;
    if (!hasSuperAdminAccess(currentUser) && !hasBaseAdminAccess(activeSlug, currentUser)) {
      showToast('Acesso restrito ao Super Administrador ou Admin desta base!', 'error');
      return;
    }

    renderAdminCreateLoginControls();
    // Exibe snapshot local imediatamente e sincroniza dados reais de todos os perfis no MySQL
    const openStartedAt = Date.now();
    renderLocadoraAdminStatsUI(getLocadoraAdminStats());
    if (locadoraAdminModalBackdrop) locadoraAdminModalBackdrop.classList.remove('hidden');

    const liveStats = await getLocadoraAdminStatsAsync();
    if (lastAdminMutationAt > openStartedAt && Array.isArray(liveStats.profiles)) {
      const localEditedMap = new Map(
        cachedAdminProfiles.map((p) => [String(p.username || '').toLowerCase(), { linked: p.linkedTenants, admin: p.adminTenants, role: p.role }])
      );
      liveStats.profiles = liveStats.profiles.map((p) => {
        const key = String(p.username || '').toLowerCase();
        const edited = localEditedMap.get(key);
        return edited
          ? { ...p, linkedTenants: edited.linked, adminTenants: edited.admin, role: edited.role }
          : p;
      });
    }
    renderLocadoraAdminStatsUI(liveStats);
  }

  function closeLocadoraAdminModal() {
    if (locadoraAdminModalBackdrop) locadoraAdminModalBackdrop.classList.add('hidden');
  }

  if (btnCloseLocadoraAdmin) btnCloseLocadoraAdmin.addEventListener('click', closeLocadoraAdminModal);
  if (btnDropdownAdminLocadora) {
    btnDropdownAdminLocadora.addEventListener('click', () => {
      if (profileDropdown) profileDropdown.classList.add('hidden');
      openLocadoraAdminModal();
    });
  }

  // ==========================================================================
  // RECURSOS RETRÔ DA LOCADORA DEVCINE
  // ==========================================================================

  // 1. Recibo Térmico de Aluguel (Cupom de Locadora)
  const receiptModalBackdrop = document.getElementById('receipt-modal-backdrop');
  const btnCloseReceipt = document.getElementById('btn-close-receipt');
  const btnCloseReceiptBottom = document.getElementById('btn-close-receipt-bottom');
  const btnPrintReceipt = document.getElementById('btn-print-receipt');
  const thermalReceiptContent = document.getElementById('thermal-receipt-content');

  function openReceiptModal(rental) {
    if (!rental || !thermalReceiptContent || !receiptModalBackdrop) return;

    const rentedDate = rental.rented_at ? new Date(rental.rented_at) : new Date();
    const expiresDate = rental.expires_at ? new Date(rental.expires_at) : new Date(rentedDate.getTime() + 72 * 3600 * 1000);
    const receiptNum = (rental.id || 'DC-' + Date.now()).replace('rent_', 'DC-').toUpperCase();

    thermalReceiptContent.innerHTML = `
      <div class="receipt-header">
        <div style="font-size: 1.3rem; margin-bottom: 2px;">📼</div>
        <div class="receipt-title">DEVCINE VÍDEO LOCADORA</div>
        <div style="font-size: 0.7rem; color: #4b5563;">CNPJ: 72.394.108/0001-90 • IE: 104.992.331</div>
        <div style="font-size: 0.7rem; color: #4b5563;">Rua dos Cinéfilos, 1995 • São Paulo/SP</div>
        <div style="font-size: 0.7rem; color: #4b5563;">Central DevCine: (11) 3322-DEVCINE</div>
      </div>

      <hr class="receipt-divider">

      <div class="receipt-row">
        <span>CUPOM FISCAL:</span>
        <strong>#${receiptNum}</strong>
      </div>
      <div class="receipt-row">
        <span>DATA / HORA:</span>
        <span>${rentedDate.toLocaleDateString('pt-BR')} ${rentedDate.toLocaleTimeString('pt-BR')}</span>
      </div>
      <div class="receipt-row">
        <span>CLIENTE / SÓCIO:</span>
        <span>${rental.userHandle || currentUser.username}</span>
      </div>
      <div class="receipt-row">
        <span>ATENDIMENTO:</span>
        <span>Balcão Central DevCine</span>
      </div>

      <hr class="receipt-divider">

      <div class="receipt-row" style="font-weight: 700; margin-bottom: 4px;">
        <span>ITEM / FITA VHS</span>
        <span>VALOR (R$)</span>
      </div>
      <div class="receipt-row" style="align-items: flex-start;">
        <span style="max-width: 70%;">001 - ${rental.title.toUpperCase()} (${rental.year || 'FILME'})</span>
        <strong>R$ ${Number(rental.price || 6.90).toFixed(2)}</strong>
      </div>

      <hr class="receipt-divider">

      <div class="receipt-row" style="font-size: 0.95rem; font-weight: 800;">
        <span>TOTAL PAGO:</span>
        <span>R$ ${Number(rental.price || 6.90).toFixed(2)}</span>
      </div>
      <div class="receipt-row">
        <span>FORMA DE PAGTO:</span>
        <span>Carteira Digital DevCine</span>
      </div>

      <hr class="receipt-divider">

      <div class="receipt-row" style="color: #b45309; font-weight: 700;">
        <span>PRAZO DE LOCAÇÃO:</span>
        <span>72 HORAS (3 DIAS)</span>
      </div>
      <div class="receipt-row" style="color: #b45309; font-weight: 700;">
        <span>DEVOLVER ATÉ:</span>
        <span>${expiresDate.toLocaleDateString('pt-BR')} ${expiresDate.toLocaleTimeString('pt-BR')}</span>
      </div>
      <div class="receipt-row" style="color: #b45309; font-weight: 700;">
        <span>SITUAÇÃO DA FITA:</span>
        <span>HIGIENIZADA & REBOBINADA</span>
      </div>

      <hr class="receipt-divider">

      <div style="font-size: 0.68rem; color: #4b5563; text-align: center; margin: 8px 0; line-height: 1.35;">
        * AVISO DA LOCADORA *<br>
        - Por favor, rebobine a fita antes de devolver.<br>
        - Devoluções pontuais creditam 50 Pipocas na carteirinha.<br>
        - Reembolso integral permitido em até 30 minutos após a locação.<br>
        - Dúvidas? Fale com a equipe DevCine!
      </div>

      <div class="receipt-barcode">
        |||| | ||||| || |||| ||| |||||
      </div>
      <div style="text-align: center; font-size: 0.65rem; color: #4b5563; letter-spacing: 2px;">
        *${receiptNum}*
      </div>

      <div style="text-align: center; margin-top: 10px; font-weight: 800; font-size: 0.78rem;">
        OBRIGADO PELA PREFERÊNCIA E BOM FILME! 🍿
      </div>
    `;

    // Configura botão de Reembolso no Comprovante
    const btnReceiptRefund = document.getElementById('btn-receipt-refund');
    if (btnReceiptRefund) {
      const refundInfo = isRentalEligibleForRefund(rental);
      if (refundInfo.eligible) {
        btnReceiptRefund.classList.remove('hidden');
        btnReceiptRefund.textContent = `💰 Pedir Reembolso (${refundInfo.countdown})`;
        btnReceiptRefund.onclick = () => {
          if (confirm(`Deseja solicitar o reembolso de R$ ${Number(rental.price || DEFAULT_RENTAL_PRICE).toFixed(2)} para "${rental.title}"?\n\nO valor será estornado imediatamente para a sua carteira digital.`)) {
            const refRes = refundRentedMovie(currentUser.username, rental.id);
            if (refRes.success) {
              showToast(refRes.message, 'success');
              closeReceiptModal();
              closeRentalsShelfModal();
              syncLocadoraUI();
              if (typeof updateModalRentButton === 'function') updateModalRentButton();
            } else {
              showToast(refRes.message, 'warning');
            }
          }
        };
      } else {
        btnReceiptRefund.classList.add('hidden');
      }
    }

    receiptModalBackdrop.classList.remove('hidden');
  }

  function closeReceiptModal() {
    if (receiptModalBackdrop) receiptModalBackdrop.classList.add('hidden');
  }

  if (btnCloseReceipt) btnCloseReceipt.addEventListener('click', closeReceiptModal);
  if (btnCloseReceiptBottom) btnCloseReceiptBottom.addEventListener('click', closeReceiptModal);
  if (receiptModalBackdrop) {
    receiptModalBackdrop.addEventListener('click', (e) => {
      if (e.target === receiptModalBackdrop) closeReceiptModal();
    });
  }
  if (btnPrintReceipt) {
    btnPrintReceipt.addEventListener('click', () => {
      window.print();
    });
  }



  // 3. Modo VHS Player
  const vhsPlayerModalBackdrop = document.getElementById('vhs-player-modal-backdrop');
  const btnCloseVhsPlayer = document.getElementById('btn-close-vhs-player');
  const btnVhsRewind = document.getElementById('btn-vhs-rewind');
  const btnVhsScanlinesToggle = document.getElementById('btn-vhs-scanlines-toggle');
  const vhsScreenContainer = document.getElementById('vhs-screen-container');
  const vhsIframe = document.getElementById('vhs-iframe');
  const vhsPlayerTitle = document.getElementById('vhs-player-title');
  const vhsOsdStatus = document.getElementById('vhs-osd-status');

  async function openVhsPlayerModal(title, year) {
    if (!vhsPlayerModalBackdrop) return;
    if (vhsPlayerTitle) vhsPlayerTitle.textContent = `${title} (${year || 'Cinema'}) — Sessão VHS`;
    if (vhsOsdStatus) vhsOsdStatus.textContent = 'PLAY ▶ SP';

    const videoId = await getYouTubeVideoId(title, year);
    if (vhsIframe) {
      vhsIframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&vq=hd1080&playsinline=1&hl=pt-BR`;
    }

    vhsPlayerModalBackdrop.classList.remove('hidden');
  }

  function closeVhsPlayerModal() {
    if (vhsPlayerModalBackdrop) {
      vhsPlayerModalBackdrop.classList.add('hidden');
      if (vhsIframe) vhsIframe.src = '';
    }
  }

  if (btnCloseVhsPlayer) btnCloseVhsPlayer.addEventListener('click', closeVhsPlayerModal);
  if (vhsPlayerModalBackdrop) {
    vhsPlayerModalBackdrop.addEventListener('click', (e) => {
      if (e.target === vhsPlayerModalBackdrop) closeVhsPlayerModal();
    });
  }

  if (btnVhsRewind) {
    btnVhsRewind.addEventListener('click', () => {
      if (vhsOsdStatus) vhsOsdStatus.textContent = 'REWIND ⏪ SP';
      if (vhsScreenContainer) vhsScreenContainer.classList.add('vhs-rewind-anim');
      showToast('⏪ Rebobinando fita VHS... zzzzzt!', 'info');

      setTimeout(() => {
        if (vhsScreenContainer) vhsScreenContainer.classList.remove('vhs-rewind-anim');
        if (vhsOsdStatus) vhsOsdStatus.textContent = 'PLAY ▶ SP 0:00:00';
        if (vhsIframe && vhsIframe.src) {
          const current = vhsIframe.src;
          vhsIframe.src = current;
        }
        showToast('📼 Fita rebobinada para o início com sucesso!', 'success');
      }, 1200);
    });
  }

  let scanlinesEnabled = true;
  if (btnVhsScanlinesToggle) {
    btnVhsScanlinesToggle.addEventListener('click', () => {
      scanlinesEnabled = !scanlinesEnabled;
      const overlay = vhsScreenContainer ? vhsScreenContainer.querySelector('.vhs-crt-overlay') : null;
      if (overlay) overlay.style.display = scanlinesEnabled ? 'block' : 'none';
      btnVhsScanlinesToggle.textContent = scanlinesEnabled ? '📺 Filtro CRT: LIGADO' : '📺 Filtro CRT: DESLIGADO';
    });
  }

  // Inicializa Locadora UI
  syncLocadoraUI();

  // Configuração do Botão de Efeitos Sonoros
  const btnToggleSound = document.getElementById('btn-toggle-sound');
  const soundToggleIcon = document.getElementById('sound-toggle-icon');
  const soundToggleText = document.getElementById('sound-toggle-text');
  const SOUND_ON_ICON = `
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
    </svg>
  `;
  const SOUND_OFF_ICON = `
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
      <line x1="23" y1="9" x2="17" y2="15"></line>
      <line x1="17" y1="9" x2="23" y2="15"></line>
    </svg>
  `;
  function updateSoundUI() {
    const enabled = sounds.isEnabled();
    if (btnToggleSound) {
      btnToggleSound.classList.toggle('sound-muted', !enabled);
      btnToggleSound.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      btnToggleSound.title = enabled ? 'Som ativado (clique para silenciar)' : 'Som desativado (clique para ativar)';
    }
    if (soundToggleIcon) soundToggleIcon.innerHTML = enabled ? SOUND_ON_ICON : SOUND_OFF_ICON;
    if (soundToggleText) soundToggleText.textContent = enabled ? 'Som' : 'Mudo';
  }
  updateSoundUI();
  if (btnToggleSound) {
    btnToggleSound.addEventListener('click', () => {
      const isNowEnabled = sounds.toggleSound();
      updateSoundUI();
      if (isNowEnabled) {
        sounds.playClick();
        showToast('🔊 Efeitos sonoros ativados', 'info');
      } else {
        showToast('🔇 Efeitos sonoros desativados', 'info');
      }
    });
  }

  // Efeito sutil de hover nos cards de filmes e botões principais
  document.addEventListener('mouseover', (e) => {
    const target = e.target.closest('.movie-card, .btn-primary, .btn-rent-now, .chip-filter, .hero-btn');
    if (target && !target.dataset.soundHoverBound) {
      target.dataset.soundHoverBound = 'true';
      sounds.playHover();
      setTimeout(() => {
        delete target.dataset.soundHoverBound;
      }, 90);
    }
  }, { passive: true });

  // Initialization
  loadInitialShowcase();
});

