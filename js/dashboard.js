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
  DEFAULT_RENTAL_PRICE,
  DEFAULT_RENTAL_DURATION_HOURS
} from './db.js';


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
    window.location.replace('index.html');
    return;
  }

  // Verifica e força privilégios de Super Admin se aplicável
  if (isSuperAdmin(currentUser.username) || isSuperAdmin(currentUser.email) || currentUser.role === 'super_admin') {
    currentUser.role = 'super_admin';
    currentUser.isSuperAdmin = true;
    currentUser.badge = '👑 SUPER ADMIN';
    try {
      localStorage.setItem('devcine_user', JSON.stringify(currentUser));
      localStorage.setItem('lexcine_user', JSON.stringify(currentUser));
    } catch (_) {}
  }

  // Atualiza nome, badge de super admin e avatar no cabeçalho
  const dashUsernameEl = document.getElementById('dash-username');
  const dropdownUsernameEl = document.getElementById('dropdown-username');
  const userAvatarBadgeEl = document.getElementById('user-avatar-badge');

  const adminBadgeHtml = currentUser.isSuperAdmin
    ? ` <span class="super-admin-badge" style="background: linear-gradient(135deg, #FFD700, #FF8C00); color: #000; font-weight: 800; font-size: 0.68rem; padding: 2px 8px; border-radius: 12px; margin-left: 6px; letter-spacing: 0.5px; box-shadow: 0 0 10px rgba(255, 215, 0, 0.4); display: inline-block; vertical-align: middle;">👑 SUPER ADMIN</span>`
    : '';

  if (dashUsernameEl) {
    dashUsernameEl.innerHTML = `${currentUser.username}${adminBadgeHtml}`;
  }
  if (dropdownUsernameEl) {
    dropdownUsernameEl.innerHTML = `${currentUser.username}${adminBadgeHtml}`;
  }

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
  renderHeaderUserAvatar();

  // Logout
  const btnLogoutDash = document.getElementById('btn-logout-dash');
  if (btnLogoutDash) {
    btnLogoutDash.addEventListener('click', () => {
      localStorage.removeItem('devcine_user');
      sessionStorage.removeItem('devcine_user');
      localStorage.removeItem('lexcine_user');
      sessionStorage.removeItem('lexcine_user');
      showToast('Sessão encerrada. Voltando ao início...', 'info');
      setTimeout(() => {
        window.location.href = 'index.html';
      }, 700);
    });
  }

  // Dropdown de Perfil
  const profileBtn = document.getElementById('profile-btn');
  const profileDropdown = document.getElementById('profile-dropdown');
  if (profileBtn && profileDropdown) {
    profileBtn.addEventListener('click', (e) => {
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
      if (themeToggleText) themeToggleText.textContent = 'Modo Escuro';
      if (themeToggleIcon) themeToggleIcon.innerHTML = MOON_ICON;
    } else {
      document.body.classList.remove('theme-light');
      document.documentElement.setAttribute('data-theme', 'dark');
      if (themeToggleText) themeToggleText.textContent = 'Modo Claro';
      if (themeToggleIcon) themeToggleIcon.innerHTML = SUN_ICON;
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
      return JSON.parse(localStorage.getItem(userKey)) || [];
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
        Poster: movie.Poster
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

  let currentFilter = 'all'; // 'all' | 'movie' | 'series' | 'favorites'
  let currentSearchQuery = '';
  let activeMoviesList = [];
  let currentModalMovie = null;

  // Filmes e Séries Populares Padrão para Carregamento Inicial (72 obras consagradas)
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
    'Terminator 2: Judgment Day'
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
    'exterminador do futuro 2': 'Um ciborgue idêntico ao que tentou matar Sarah Connor deve agora proteger seu filho adolescente John Connor de um ciborgue mais avançado.'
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

  async function enrichMoviePortuguese(movie) {
    if (!movie) return movie;
    if (movie.Plot && movie.Plot !== 'N/A') {
      movie.Plot = await translatePlotToPortuguese(movie.Plot, movie.Title);
    }
    if (movie.Genre && movie.Genre !== 'N/A') {
      movie.Genre = translateGenre(movie.Genre);
    }
    return movie;
  }

  async function fetchMovieByTitle(title) {
    const movie = await fetchOmdbWithFallback(`t=${encodeURIComponent(title)}&plot=short`);
    return await enrichMoviePortuguese(movie);
  }

  async function fetchMovieById(id) {
    if (!id) return null;
    const movie = await fetchOmdbWithFallback(`i=${id}&plot=full`);
    return await enrichMoviePortuguese(movie);
  }

  async function searchMovies(query, type = '') {
    if (!query) return [];
    let params = `s=${encodeURIComponent(query)}`;
    if (type && type !== 'all' && type !== 'favorites') {
      params += `&type=${type}`;
    }
    const data = await fetchOmdbWithFallback(params);
    if (data && data.Search) {
      return data.Search;
    }
    return [];
  }

  // Carrega Catálogo Inicial com Paginação
  async function loadInitialShowcase() {
    showLoading(true);
    emptyState.classList.add('hidden');
    catalogHeading.textContent = 'Filmes & Séries em Alta';
    catalogSubheading.textContent = `Carregando catálogo (${DEFAULT_TITLES.length} títulos)...`;

    // Reset sidebar active to 'all'
    document.querySelectorAll('.sidebar-item').forEach((i) => i.classList.remove('active'));
    const allBtn = document.getElementById('cat-all');
    if (allBtn) allBtn.classList.add('active');

    // Carrega Banner em Destaque Rotativo (Interestelar, Inception, Oppenheimer, etc.)
    loadSpotlightBanner(0);
    startSpotlightRotation();

    const results = [];
    const BATCH = 8;
    for (let i = 0; i < DEFAULT_TITLES.length; i += BATCH) {
      const batch = DEFAULT_TITLES.slice(i, i + BATCH);
      const batchResults = await Promise.all(batch.map((t) => fetchMovieByTitle(t)));
      batchResults.forEach((m) => {
        if (m) results.push(m);
      });

      // Renderiza a primeira página assim que os primeiros títulos chegam
      if (i === 0 && results.length > 0) {
        showLoading(false);
        fullMovieList = [...results];
        activeMoviesList = [...results];
        currentPage = 1;
        renderPage(1);
      }

      catalogSubheading.textContent = `Carregando títulos... ${Math.min(i + BATCH, DEFAULT_TITLES.length)} de ${DEFAULT_TITLES.length} filmes`;
    }

    fullMovieList = results;
    activeMoviesList = results;
    showLoading(false);
    catalogSubheading.textContent = `${results.length} obras cinematográficas em alta no LexCine — Página ${currentPage} de ${Math.ceil(results.length / ITEMS_PER_PAGE)}`;

    // Atualiza contador na sidebar
    const badge = document.getElementById('cat-all-count');
    if (badge) badge.textContent = results.length;

    renderPage(currentPage);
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
      // Atualiza a foto de fundo cinematográfica correspondente ao filme
      const backdropUrl = getMovieBackdrop(movie);
      if (backdropEl) {
        backdropEl.style.backgroundImage = `url('${backdropUrl}')`;
        backdropEl.style.opacity = '1';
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

  // Renderiza Grade de Filmes
  function renderMovies(movies) {
    moviesGrid.innerHTML = '';

    if (!movies || movies.length === 0) {
      emptyState.classList.remove('hidden');
      return;
    }

    emptyState.classList.add('hidden');

    movies.forEach((m) => {
      const hasPoster = m.Poster && m.Poster !== 'N/A';
      const posterHtml = hasPoster
        ? `<img src="${m.Poster}" alt="${m.Title}" class="card-poster-img" loading="lazy">`
        : `<div class="poster-fallback">
             <svg viewBox="0 0 24 24" width="36" height="36" fill="currentColor">
               <path d="M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4h-4z"/>
             </svg>
             <span>Sem poster disponível</span>
           </div>`;

      const favClass = isFavorite(m.imdbID) ? 'is-favorite' : '';
      const typeLabel = m.Type === 'series' ? 'Série' : 'Filme';
      const userRating = getUserRating(m.imdbID);

      const card = document.createElement('article');
      card.className = 'movie-item-card';
      card.setAttribute('data-id', m.imdbID);

      card.innerHTML = `
        <div class="card-poster-wrap" data-action="details">
          ${posterHtml}
          <span class="card-type-badge">${typeLabel}</span>
          <button class="card-fav-btn ${favClass}" data-action="fav" title="Favoritar">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
            </svg>
          </button>
        </div>
        <div class="card-content">
          <h3 class="card-title" data-action="details" title="${m.Title}">${m.Title}</h3>
          <div class="card-meta-row">
            <span class="card-year">${m.Year}</span>
            <button class="btn-card-details" data-action="details">Ver detalhes →</button>
          </div>
          <div class="card-rating-row">
            <div class="card-stars-picker" data-id="${m.imdbID}">
              ${[1, 2, 3, 4, 5]
                .map(
                  (val) => `
                <span class="card-star-btn ${val <= userRating ? 'active' : ''}" data-score="${val}">★</span>
              `
                )
                .join('')}
            </div>
            <span class="text-muted" style="font-size: 0.72rem;">${userRating ? `${userRating}★` : 'Avalie'}</span>
          </div>
        </div>
      `;

      // Eventos de clique no card
      card.addEventListener('click', (e) => {
        const target = e.target.closest('[data-action]');
        const starBtn = e.target.closest('.card-star-btn');

        if (starBtn) {
          const score = parseInt(starBtn.getAttribute('data-score'), 10);
          setUserRating(m.imdbID, score);
          showToast(`⭐ Você avaliou "${m.Title}" com ${score}/5 estrelas!`, 'success');
          // Re-render stars
          const starsWrap = card.querySelector('.card-stars-picker');
          starsWrap.querySelectorAll('.card-star-btn').forEach((s, idx) => {
            s.classList.toggle('active', idx < score);
          });
          card.querySelector('.card-rating-row span').textContent = `${score}★`;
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
          } else if (action === 'details') {
            openMovieModal(m.imdbID);
          }
        }
      });

      moviesGrid.appendChild(card);
    });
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

  function showLoading(show) {
    loadingState.classList.toggle('hidden', !show);
    if (show) {
      moviesGrid.innerHTML = '';
      emptyState.classList.add('hidden');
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
    currentSearchQuery = query;
    clearPagination();
    if (!query) {
      loadInitialShowcase();
      return;
    }

    showLoading(true);
    catalogHeading.textContent = `Resultados para: "${query}"`;
    catalogSubheading.textContent = `Buscando títulos no banco de dados OMDb`;

    const results = await searchMovies(query, currentFilter);
    activeMoviesList = results;
    showLoading(false);
    renderMovies(applyFilter(results));
  }

  // Filtros (Pills)
  filterPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      filterPills.forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      currentFilter = pill.getAttribute('data-filter');

      if (currentFilter === 'favorites') {
        catalogHeading.textContent = 'Seus Favoritos';
        catalogSubheading.textContent = 'Títulos que você salvou no LexCine';
        const favs = applyFilter(activeMoviesList);
        fullMovieList = favs;
        currentPage = 1;
        renderPage(1);
      } else {
        if (currentSearchQuery) {
          performSearch(currentSearchQuery);
        } else {
          const filtered = applyFilter(activeMoviesList);
          fullMovieList = filtered;
          currentPage = 1;
          renderPage(1);
        }
      }
    });
  });

  // Botão Favoritos no cabeçalho
  const btnShowFavorites = document.getElementById('btn-show-favorites');
  if (btnShowFavorites) {
    btnShowFavorites.addEventListener('click', () => {
      document.getElementById('filter-favs').click();
      window.scrollTo({ top: 380, behavior: 'smooth' });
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

      catalogHeading.textContent = 'Minhas Avaliações';
      catalogSubheading.textContent = 'Filmes que receberam sua nota e opinião';

      // Fetch movies that were reviewed
      showLoading(true);
      Promise.all(reviewedIds.map((id) => fetchMovieById(id))).then((results) => {
        showLoading(false);
        const valid = results.filter(Boolean);
        activeMoviesList = valid;
        renderMovies(valid);
      });
    });
  }

  // Reset de Busca no estado vazio
  const btnResetSearch = document.getElementById('btn-reset-search');
  if (btnResetSearch) {
    btnResetSearch.addEventListener('click', () => {
      searchInput.value = '';
      searchClearBtn.classList.add('hidden');
      document.getElementById('filter-all').click();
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

    // Preenche dados do modal
    modalTitle.textContent = movie.Title || 'Filme';
    modalPoster.src = movie.Poster && movie.Poster !== 'N/A' ? movie.Poster : 'assets/images/interstellar.jpg';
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

    // Botão Favorito dentro do modal
    updateModalFavButton();
    modalBtnFav.onclick = () => {
      toggleFavorite(movie);
      updateModalFavButton();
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
      if (modalRentText) modalRentText.innerHTML = '▶ Assistir Filme Alugado';
      modalBtnRent.classList.add('already-rented');
      modalBtnRent.onclick = () => {
        closeMovieModal();
        openTrailerModal(currentModalMovie.Title, currentModalMovie.Year);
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
      if (modalRentText) modalRentText.textContent = `📼 Alugar por R$ ${DEFAULT_RENTAL_PRICE.toFixed(2)} (3 dias)`;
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
    'exterminador do futuro 2': 'CRRlbK5w8AE'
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

  async function openTrailerModal(title, year) {
    if (!title) return;

    if (trailerModalTitle) trailerModalTitle.textContent = `Carregando trailer: ${title}...`;

    if (trailerModalBackdrop) {
      trailerModalBackdrop.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
    }

    const videoId = await getYouTubeVideoId(title, year);
    const searchQuery = `${title} ${year || ''} trailer oficial dublado brasil`;
    const externalUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(searchQuery)}`;

    if (trailerModalTitle) trailerModalTitle.textContent = `Trailer Oficial: ${title}`;
    if (trailerYoutubeExternalLink) trailerYoutubeExternalLink.href = externalUrl;

    const embedUrl = videoId 
      ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&vq=hd1080&hd=1&playsinline=1&cc_load_policy=1&cc_lang_pref=pt-BR&hl=pt-BR`
      : `https://www.youtube-nocookie.com/embed?listType=search&list=${encodeURIComponent(searchQuery)}&autoplay=1&vq=hd1080&hd=1&cc_load_policy=1&cc_lang_pref=pt-BR&hl=pt-BR`;

    if (trailerYoutubeIframe) {
      trailerYoutubeIframe.src = embedUrl;
    }
  }

  function closeTrailerModal() {
    if (trailerModalBackdrop) {
      trailerModalBackdrop.classList.add('hidden');
      if (trailerYoutubeIframe) trailerYoutubeIframe.src = '';
      const isMovieModalOpen = modalBackdrop && !modalBackdrop.classList.contains('hidden');
      if (!isMovieModalOpen) {
        document.body.style.overflow = '';
      }
    }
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
      if (e.target === trailerModalBackdrop) closeTrailerModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (trailerModalBackdrop && !trailerModalBackdrop.classList.contains('hidden')) {
        closeTrailerModal();
      } else if (modalBackdrop && !modalBackdrop.classList.contains('hidden')) {
        closeMovieModal();
      }
    }
  });

  // Estrelas Interativas no Modal
  const modalStarElements = modalStarsWidget.querySelectorAll('.star-interactive');
  modalStarElements.forEach((star) => {
    star.addEventListener('mouseenter', () => {
      const val = parseInt(star.getAttribute('data-rating'), 10);
      modalStarElements.forEach((s, idx) => {
        s.classList.toggle('hovered', idx < val);
      });
    });

    modalStarsWidget.addEventListener('mouseleave', () => {
      modalStarElements.forEach((s) => s.classList.remove('hovered'));
    });

    star.addEventListener('click', () => {
      const val = parseInt(star.getAttribute('data-rating'), 10);
      currentModalRating = val;
      renderModalStars(val);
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
      showToast('🎉 Sua avaliação foi publicada com sucesso no LexCine!', 'success');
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
  // Paginação Global
  // --------------------------------------------------------------------------
  const ITEMS_PER_PAGE = 12;
  let currentPage = 1;
  let fullMovieList = []; // todos os filmes da categoria atual (cache)

  // Renderiza filmes da página atual
  function renderPage(page) {
    currentPage = page;
    const start = (page - 1) * ITEMS_PER_PAGE;
    const end = start + ITEMS_PER_PAGE;
    const pageMovies = fullMovieList.slice(start, end);
    renderMovies(pageMovies);
    renderPagination();
    // Scroll suave até o catálogo
    const catalogSection = document.querySelector('.catalog-header-bar');
    if (catalogSection) {
      catalogSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // Cria / atualiza a barra de paginação
  function renderPagination() {
    let paginationEl = document.getElementById('pagination-bar');

    const totalPages = Math.ceil(fullMovieList.length / ITEMS_PER_PAGE);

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

    // Info: "Página X de Y  (N filmes)"
    const info = document.createElement('span');
    info.className = 'pagination-info';
    const start = (currentPage - 1) * ITEMS_PER_PAGE + 1;
    const end = Math.min(currentPage * ITEMS_PER_PAGE, fullMovieList.length);
    info.textContent = `Página ${currentPage} de ${totalPages} · ${start}–${end} de ${fullMovieList.length} filmes`;
    paginationEl.appendChild(info);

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
      'Avengers: Endgame', 'Kill Bill: Volume 1', 'Speed', 'Heat', 'First Blood',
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
      'Brokeback Mountain', 'Requiem for a Dream', 'American History X', 'Crash', 'Million Dollar Baby',
      'The Pursuit of Happyness', 'The Revenant', 'Into the Wild', 'Prisoners', 'Boyhood',
      'Spotlight', 'The Big Short', 'Dallas Buyers Club', 'Milk', 'Hotel Rwanda',
      'The Elephant Man', 'Amadeus', 'Doubt', 'Atonement', 'Mystic River',
      'Zodiac', 'Capote', 'City of God', 'Pan\'s Labyrinth', 'Life is Beautiful',
      'Amour', 'A Separation', 'Incendies', 'In the Mood for Love', 'Yi Yi',
      'Raise the Red Lantern', 'Lincoln', 'Nixon', 'Gandhi', 'Lawrence of Arabia',
      'Network', 'All the President\'s Men', 'Serpico', 'Dog Day Afternoon', 'Chinatown'
    ],
    horror: [
      'The Shining', 'Psycho', 'The Exorcist', 'Halloween', 'A Nightmare on Elm Street',
      'Friday the 13th', 'The Texas Chain Saw Massacre', 'Rosemary\'s Baby', 'Alien', 'The Thing',
      'Jaws', 'Poltergeist', 'Carrie', 'The Amityville Horror', 'The Birds',
      'Get Out', 'Hereditary', 'Midsommar', 'A Quiet Place', 'It',
      'The Babadook', 'The Witch', 'It Follows', 'Annihilation', 'Us',
      'The Conjuring', 'Sinister', 'Insidious', 'The Others', 'Doctor Sleep',
      'Paranormal Activity', 'The Purge', 'Don\'t Breathe', 'Lights Out', 'Hush',
      'The Autopsy of Jane Doe', 'Bone Tomahawk', 'The Strangers', 'Drag Me to Hell', '1408',
      'Pearl', 'X', 'Barbarian', 'Talk to Me', 'Smile',
      'M3GAN', 'Terrifier 2', 'The Black Phone', 'Longlegs', 'Possessor',
      'Nope', 'Men', 'Speak No Evil', 'Suspiria', 'Martyrs',
      'High Tension', 'Inside', 'Rec', 'The Wailing', 'A Tale of Two Sisters'
    ],
    kids: [
      'Toy Story', 'Toy Story 2', 'Toy Story 3', 'Toy Story 4', 'Finding Nemo',
      'Finding Dory', 'Up', 'WALL-E', 'Inside Out', 'Coco',
      'Soul', 'Ratatouille', 'The Incredibles', 'The Incredibles 2', 'Monsters Inc.',
      'The Lion King', 'Frozen', 'Frozen II', 'Moana', 'Encanto',
      'Zootopia', 'Tangled', 'Aladdin', 'The Little Mermaid', 'Beauty and the Beast',
      'Cinderella', 'Snow White', 'Sleeping Beauty', 'Mulan', 'Bambi',
      'My Neighbor Totoro', 'Spirited Away', 'Princess Mononoke', 'Castle in the Sky', 'Kiki\'s Delivery Service',
      'Howl\'s Moving Castle', 'Ponyo', 'The Secret World of Arrietty', 'Wolfwalkers', 'The Breadwinner',
      'Shrek', 'Shrek 2', 'Madagascar', 'Ice Age', 'Kung Fu Panda',
      'How to Train Your Dragon', 'How to Train Your Dragon 2', 'The Croods', 'Megamind', 'Despicable Me',
      'Hotel Transylvania', 'Puss in Boots', 'The Mitchells vs. the Machines', 'Turning Red', 'Brave',
      'E.T. the Extra-Terrestrial', 'Home Alone', 'Paddington', 'Paddington 2', 'Matilda'
    ],
    scifi: [
      'Interstellar', 'Inception', 'Blade Runner 2049', 'Dune: Part Two', 'The Matrix',
      'Arrival', '2001: A Space Odyssey', 'Alien', 'Aliens', 'Terminator 2: Judgment Day',
      'Back to the Future', 'Edge of Tomorrow', 'Ex Machina', 'District 9', 'Children of Men',
      'Gravity', 'The Martian', 'Solaris', 'Minority Report', 'Looper',
      'Contact', 'Star Wars', 'Twelve Monkeys', 'Prey', 'Total Recall',
      'The Fifth Element', 'Avatar', 'Rogue One: A Star Wars Story', 'Annihilation', 'Everything Everywhere All at Once',
      'Nope', 'The Abyss', 'Tenet', 'Tron: Legacy', 'Gattaca',
      'Source Code', 'Her', 'E.T. the Extra-Terrestrial', 'The Truman Show', 'A Quiet Place'
    ],
    superheroes: [
      'The Dark Knight', 'Avengers: Endgame', 'Spider-Man: Across the Spider-Verse', 'Iron Man', 'Logan',
      'The Batman', 'Avengers: Infinity War', 'Guardians of the Galaxy', 'Deadpool', 'Captain America: The Winter Soldier',
      'Spider-Man: No Way Home', 'Black Panther', 'Thor: Ragnarok', 'X-Men: Days of Future Past', 'Zack Snyder\'s Justice League',
      'Wonder Woman', 'The Dark Knight Rises', 'Batman Begins', 'Spider-Man 2', 'Man of Steel',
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
      'The Queen\'s Gambit', 'Loki', 'Andor', 'Ted Lasso', 'The Mandalorian'
    ]
  };

  const sidebarItems = document.querySelectorAll('.sidebar-item[data-category]');
  let activeSidebarCategory = 'all';

  // Mobile sidebar toggle
  const btnSidebarToggle = document.getElementById('btn-sidebar-toggle');
  const categoriesSidebar = document.getElementById('categories-sidebar');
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

    showLoading(true);
    catalogHeading.textContent = label;
    catalogSubheading.textContent = `Carregando ${totalTitles} filmes — via OMDb API...`;
    currentSearchQuery = '';

    filterPills.forEach((p) => p.classList.remove('active'));
    document.getElementById('filter-all').classList.add('active');
    currentFilter = 'all';
    clearPagination();

    // Busca filmes em paralelo (lotes de 8)
    const results = [];
    const BATCH = 8;
    for (let i = 0; i < titles.length; i += BATCH) {
      const batch = titles.slice(i, i + BATCH);
      const fetched = await Promise.all(batch.map((t) => fetchMovieByTitle(t)));
      fetched.forEach((m) => { if (m) results.push(m); });
      
      // Renderiza logo no primeiro lote para resposta imediata
      if (i === 0 && results.length > 0) {
        showLoading(false);
        fullMovieList = [...results];
        activeMoviesList = [...results];
        currentPage = 1;
        renderPage(1);
      }

      catalogSubheading.textContent = `Carregando... ${Math.min(i + BATCH, titles.length)} de ${titles.length} títulos`;
    }

    fullMovieList = results;
    activeMoviesList = results;
    showLoading(false);
    catalogSubheading.textContent = `${results.length} filmes encontrados — Página ${1} de ${Math.ceil(results.length / ITEMS_PER_PAGE)}`;
    currentPage = 1;
    renderPage(1);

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
        bio: 'Membro registrado na comunidade LexCine.',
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
      window.location.href = 'perfil.html';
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
      activity: 'Avaliou "Interestelar" com ★ 10/10: "Simplesmente impecável!"'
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
      activity: 'Adicionou "Parasita" aos Favoritos'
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
      activity: 'Escreveu uma resenha para "Pulp Fiction"'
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
      activity: 'Assistiu o trailer oficial de "Deadpool & Wolverine"'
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
      activity: 'Avaliou "Corra!" com ★ 9.5/10'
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
      activity: 'Adicionou "Whiplash" aos Favoritos'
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

  function renderFriendsUI() {
    const myFriendsGrid = document.getElementById('my-friends-grid');
    const requestsFriendsGrid = document.getElementById('requests-friends-grid');
    const discoverFriendsGrid = document.getElementById('discover-friends-grid');
    const activityList = document.getElementById('friends-activity-list');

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
            <span class="empty-icon">👥</span>
            <h3>Você ainda não possui amigos aceitos.</h3>
            <p>Envie solicitações na aba "Descobrir Cinéfilos" ou confira suas solicitações pendentes!</p>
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
            <span class="empty-icon">📩</span>
            <h3>Nenhuma solicitação de amizade pendente.</h3>
            <p>Quando alguém enviar um pedido de amizade para você, ele aparecerá aqui para você aceitar ou recusar!</p>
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

    // 3. Descobrir Cinéfilos
    if (discoverFriendsGrid) {
      discoverFriendsGrid.innerHTML = '';
      const discoverMembers = members.filter(m => 
        m.username.toLowerCase() !== myUsername && 
        !friendsUsernames.includes(m.username.toLowerCase())
      );
      if (discoverMembers.length === 0) {
        discoverFriendsGrid.innerHTML = `
          <div class="empty-friends-box">
            <span class="empty-icon">✨</span>
            <h3>Você já se conectou com todos os cinéfilos!</h3>
          </div>`;
      } else {
        discoverMembers.forEach(m => {
          // Checa se há solicitação enviada ou recebida
          const sentReq = requests.find(r => r.sender.toLowerCase() === myUsername && r.receiver.toLowerCase() === m.username.toLowerCase() && r.status === 'pending');
          const recReq = requests.find(r => r.receiver.toLowerCase() === myUsername && r.sender.toLowerCase() === m.username.toLowerCase() && r.status === 'pending');

          let cardState = 'none';
          if (sentReq) cardState = 'sent_pending';
          else if (recReq) cardState = 'received_pending';

          discoverFriendsGrid.appendChild(createFriendCard(m, cardState, sentReq || recReq));
        });
      }
    }

    // 4. Feed de Atividades
    if (activityList) {
      activityList.innerHTML = '';
      const activeFriends = members.filter(m => friendsUsernames.includes(m.username.toLowerCase()));
      activeFriends.forEach(m => {
        const item = document.createElement('div');
        item.className = 'friend-activity-card glass-panel';
        item.innerHTML = `
          <div class="activity-avatar" style="background-color: ${m.color}">${m.avatar}</div>
          <div class="activity-info">
            <div class="activity-header">
              <strong class="activity-user">${m.name}</strong>
              <span class="activity-handle">${m.username}</span>
              <span class="activity-time">Há 15 min</span>
            </div>
            <p class="activity-text">${m.activity || 'Ativo na comunidade LexCine'}</p>
          </div>
        `;
        activityList.appendChild(item);
      });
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
        <span class="fav-movie-label">🎬 Filme Favorito:</span>
        <strong class="fav-movie-name">${member.favoriteMovie || 'Cinema'}</strong>
      </div>
      <div class="friend-stats">
        <span><strong>${member.reviewsCount || 0}</strong> avaliações</span>
        <span><strong>${member.followersCount || 0}</strong> seguidores</span>
      </div>
      <div class="friend-card-actions">
        ${actionBtnHtml}
        <button class="btn btn-outline btn-sm btn-open-chat" data-user="${member.username}">💬 Mensagem</button>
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

  // Event Listeners do Modal de Amigos
  if (btnShowFriends) btnShowFriends.addEventListener('click', openFriendsModal);
  if (btnShowFriendsSidebar) btnShowFriendsSidebar.addEventListener('click', openFriendsModal);
  if (friendsModalClose) friendsModalClose.addEventListener('click', closeFriendsModal);

  if (friendsModalBackdrop) {
    friendsModalBackdrop.addEventListener('click', (e) => {
      if (e.target === friendsModalBackdrop) closeFriendsModal();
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

    chatMessagesBody.innerHTML = '';
    const myUsernameClean = cleanUserHandle(currentUser.username);

    history.forEach(msg => {
      const bubble = document.createElement('div');
      const msgSenderClean = cleanUserHandle(msg.sender_username || msg.sender);
      const isMe = msgSenderClean === myUsernameClean || msg.sender === 'me';
      bubble.className = `chat-bubble-wrap ${isMe ? 'me' : 'them'}`;

      bubble.innerHTML = `
        ${!isMe ? `<div class="chat-msg-avatar" style="background-color: ${member.color}">${member.avatar}</div>` : ''}
        <div class="chat-bubble ${isMe ? 'bubble-me' : 'bubble-them'}">
          <p class="chat-msg-text">${msg.text || msg.message}</p>
          <span class="chat-msg-time">${msg.time || 'agora'}</span>
        </div>
      `;
      chatMessagesBody.appendChild(bubble);
    });

    chatMessagesBody.scrollTop = chatMessagesBody.scrollHeight;
  }

  // Polling em segundo plano para atualização em tempo real do chat
  setInterval(() => {
    if (chatWidgetWindow && !chatWidgetWindow.classList.contains('hidden') && activeChatUsername) {
      renderChatMessages();
    }
  }, 2000);

  // Envio de Mensagem
  if (chatInputForm) {
    chatInputForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = (chatMessageInput.value || '').trim();
      if (!text) return;

      saveChatMessageLocal(activeChatUsername, text);
      renderChatMessages();

      chatMessageInput.value = '';

      // Se for um bot padrão de exemplo, simula resposta. Se for conta real de usuário, não simula.
      const isSampleBot = CHAT_SIMULATED_RESPONSES[activeChatUsername];
      if (isSampleBot) {
        setTimeout(() => {
          const responses = CHAT_SIMULATED_RESPONSES[activeChatUsername];
          const randomResp = responses[Math.floor(Math.random() * responses.length)];
          const respTime = `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`;
          const botMsg = { sender: activeChatUsername, receiver: currentUser.username, text: randomResp, time: respTime };

          const allChats = JSON.parse(localStorage.getItem('lexcine_chat_messages')) || {};
          const key = getChatConversationKey(currentUser.username, activeChatUsername);
          if (!allChats[key]) allChats[key] = [];
          allChats[key].push(botMsg);
          localStorage.setItem('lexcine_chat_messages', JSON.stringify(allChats));

          if (chatWidgetWindow && !chatWidgetWindow.classList.contains('hidden')) {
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

    // Renderiza lista compacta na sidebar lateral direita
    renderRightSidebarRentals();

    // Se for Super Admin, exibe o botão do painel da locadora
    if (btnDropdownAdminLocadora && (currentUser.isSuperAdmin || isSuperAdmin(currentUser.username))) {
      btnDropdownAdminLocadora.classList.remove('hidden');
    }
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
    const price = DEFAULT_RENTAL_PRICE;
    const remaining = wallet.balance - price;

    if (rcPosterImg) rcPosterImg.src = movie.Poster && movie.Poster !== 'N/A' ? movie.Poster : 'assets/images/interstellar.jpg';
    if (rcMovieTitle) rcMovieTitle.textContent = movie.Title || 'Filme';
    if (rcMovieYear) rcMovieYear.textContent = `${movie.Year || ''} • ${movie.Genre || 'Cinema'}`;
    if (rcRentalPrice) rcRentalPrice.textContent = `R$ ${price.toFixed(2)}`;
    if (rcWalletBalance) rcWalletBalance.textContent = `R$ ${wallet.balance.toFixed(2)}`;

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
      btnSubmitWalletDeposit.textContent = `Pagar R$ ${amount.toFixed(2)} (${selectedDepositMethod}) ➔`;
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
    syncLocadoraUI();
    renderRentalsShelf(currentShelfTab);
    if (rentalsShelfModalBackdrop) rentalsShelfModalBackdrop.classList.remove('hidden');
  }

  function closeRentalsShelfModal() {
    if (rentalsShelfModalBackdrop) rentalsShelfModalBackdrop.classList.add('hidden');
  }

  if (btnCloseRentalsShelf) btnCloseRentalsShelf.addEventListener('click', closeRentalsShelfModal);
  if (btnShowRentals) btnShowRentals.addEventListener('click', openRentalsShelfModal);
  if (btnDropdownRentals) {
    btnDropdownRentals.addEventListener('click', () => {
      if (profileDropdown) profileDropdown.classList.add('hidden');
      openRentalsShelfModal();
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
                <img src="${r.poster && r.poster !== 'N/A' ? r.poster : 'assets/images/interstellar.jpg'}" alt="${r.title}" class="rental-poster-img">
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

  // Renderiza Lista Compacta de Filmes Alugados na Sidebar Direita
  function renderRightSidebarRentals() {
    if (!sidebarRentalsList || !currentUser) return;
    const rentals = getUserRentals(currentUser.username);
    const active = rentals.filter(r => r.status === 'active');

    if (active.length === 0) {
      sidebarRentalsList.innerHTML = `
        <div class="rental-compact-empty">
          <div class="rental-empty-icon">📼</div>
          <div class="rental-empty-title">Nenhum filme alugado</div>
          <p class="rental-empty-desc">Escolha qualquer título do catálogo e alugue por 3 dias com saldo da sua carteira.</p>
          <button type="button" class="btn-compact-rent-catalog" id="btn-sidebar-explore-catalog">
            Explorar Catálogo
          </button>
        </div>
      `;
      const btnExp = document.getElementById('btn-sidebar-explore-catalog');
      if (btnExp) {
        btnExp.addEventListener('click', () => {
          const catSec = document.querySelector('.movies-catalog-section');
          if (catSec) catSec.scrollIntoView({ behavior: 'smooth' });
        });
      }
      return;
    }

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
              <button type="button" class="btn-compact-watch" data-play-title="${r.title}" data-play-year="${r.year}" title="Assistir Trailer e Detalhes">
                ▶ Assistir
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
        openTrailerModal(title, year);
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

  // Eventos dos Botões da Sidebar Direita
  if (btnSidebarWallet) btnSidebarWallet.addEventListener('click', openWalletModal);
  if (btnSidebarOpenShelf) btnSidebarOpenShelf.addEventListener('click', openRentalsShelfModal);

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

    // Efeito de destaque na sidebar lateral direita
    const rSidebar = document.getElementById('rentals-sidebar');
    if (rSidebar) {
      rSidebar.style.borderColor = 'rgba(245, 158, 11, 0.7)';
      rSidebar.style.boxShadow = '0 0 25px rgba(245, 158, 11, 0.35)';
      setTimeout(() => {
        rSidebar.style.borderColor = '';
        rSidebar.style.boxShadow = '';
      }, 1500);
    }
  }

  // Sidebar Categoria "Meus Alugados"
  if (catRentedBtn) {
    catRentedBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      loadRentedCategory();
    });
  }

  // Painel de Gestão da Locadora (Super Admin)
  function openLocadoraAdminModal() {
    if (!currentUser || (!currentUser.isSuperAdmin && !isSuperAdmin(currentUser.username))) {
      showToast('Acesso restrito ao Super Administrador!', 'error');
      return;
    }

    const stats = getLocadoraAdminStats();
    if (adminStatTotalRentals) adminStatTotalRentals.textContent = stats.totalRentals;
    if (adminStatTotalRevenue) adminStatTotalRevenue.textContent = `R$ ${stats.totalRevenue.toFixed(2)}`;
    if (adminStatActiveRentals) adminStatActiveRentals.textContent = stats.activeRentals;
    if (adminStatReturnedRentals) adminStatReturnedRentals.textContent = stats.returnedRentals;
    const adminStatRefundedRentals = document.getElementById('admin-stat-refunded-rentals');
    if (adminStatRefundedRentals) adminStatRefundedRentals.textContent = stats.refundedRentals || 0;

    if (adminTopMoviesList) {
      if (stats.topMovies.length === 0) {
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
      if (stats.recentRentals.length === 0) {
        adminRecentRentalsList.innerHTML = `<div style="color: var(--text-muted); font-size: 0.85rem;">Nenhuma locação recente.</div>`;
      } else {
        adminRecentRentalsList.innerHTML = stats.recentRentals.map(r => `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; background: rgba(255,255,255,0.03); border-radius: 6px; font-size: 0.82rem;">
            <div>
              <strong style="color: #fff;">${r.title}</strong>
              <div style="color: var(--text-muted); font-size: 0.72rem;">${r.userHandle} • R$ ${Number(r.price).toFixed(2)}</div>
            </div>
            <span style="font-size: 0.72rem; padding: 2px 6px; border-radius: 4px; ${r.status === 'active' ? 'background: rgba(16,185,129,0.2); color: #34d399;' : 'background: rgba(255,255,255,0.1); color: var(--text-muted);'}">
              ${r.status === 'active' ? 'Ativo' : (r.status === 'returned' ? 'Devolvido' : 'Expirado')}
            </span>
          </div>
        `).join('');
      }
    }

    if (locadoraAdminModalBackdrop) locadoraAdminModalBackdrop.classList.remove('hidden');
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

  // Initialization
  loadInitialShowcase();
});

