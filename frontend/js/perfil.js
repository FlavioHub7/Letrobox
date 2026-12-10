import { 
  getUserProfile, 
  updateUserProfile, 
  isSuperAdmin,
  getUserSubscription
} from './db.js';

document.addEventListener('DOMContentLoaded', async () => {
  
  // --------------------------------------------------------------------------
  // 1. Sessão do Usuário & Controle de Acesso (Exige Autenticação)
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

  // Logout no Header do Perfil
  const btnLogoutPerfil = document.getElementById('btn-logout-perfil');
  if (btnLogoutPerfil) {
    btnLogoutPerfil.addEventListener('click', () => {
      localStorage.removeItem('devcine_user');
      sessionStorage.removeItem('devcine_user');
      localStorage.removeItem('lexcine_user');
      sessionStorage.removeItem('lexcine_user');
      window.location.hash = '#/login';
    });
  }

  const cleanHandle = String(currentUser.username || '').trim().toLowerCase().replace(/^@/, '');
  const isUserSuperAdmin = isSuperAdmin(currentUser.username) || isSuperAdmin(currentUser.email);

  // --------------------------------------------------------------------------
  // 2. Elementos da DOM
  // --------------------------------------------------------------------------
  const headerAvatarBadge = document.getElementById('header-avatar-badge');
  const headerUsername = document.getElementById('header-username');

  // Hero Section
  const perfilBannerDisplay = document.getElementById('perfil-banner-display');
  const perfilAvatarDisplay = document.getElementById('perfil-avatar-display');
  const perfilAvatarInitial = document.getElementById('perfil-avatar-initial');
  const perfilAvatarImg = document.getElementById('perfil-avatar-img');

  // Lightbox para visualizar foto de perfil ampliada ao clicar no avatar
  function openPerfilAvatarLightbox() {
    const existing = document.getElementById('avatar-lightbox-modal');
    if (existing) existing.remove();

    const imgSrc = (perfilAvatarImg && !perfilAvatarImg.classList.contains('hidden') && perfilAvatarImg.getAttribute('src'))
      || headerAvatarBadge?.querySelector('img')?.getAttribute('src')
      || '';
    const fallbackText = (perfilAvatarInitial?.textContent || cleanHandle.charAt(0) || 'F').trim().toUpperCase();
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

  [headerAvatarBadge, perfilAvatarDisplay].forEach((el) => {
    if (!el) return;
    el.classList.add('avatar-clickable');
    el.setAttribute('title', 'Clique para abrir a foto de perfil');
    el.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openPerfilAvatarLightbox();
    });
  });
  const heroDisplayName = document.getElementById('hero-display-name');
  const heroBadge = document.getElementById('hero-badge');
  const heroHandle = document.getElementById('hero-handle');
  const heroAge = document.getElementById('hero-age');
  const heroEmail = document.getElementById('hero-email');
  const heroBio = document.getElementById('hero-bio');
  const perfilFavsCount = document.getElementById('perfil-favs-count');

  // Form Inputs
  const formEdit = document.getElementById('perfil-edit-form');
  const inputUploadAvatar = document.getElementById('input-upload-avatar');
  const inputUploadAvatarBtn = document.getElementById('input-upload-avatar-btn');
  const inputAvatarUrl = document.getElementById('input-avatar-url');
  const avatarFilename = document.getElementById('avatar-filename');
  const formAvatarPreview = document.getElementById('form-avatar-circle-preview');
  const inputUploadBanner = document.getElementById('input-upload-banner');

  const inputDisplayName = document.getElementById('input-display-name');
  const inputAge = document.getElementById('input-age');
  const inputUsername = document.getElementById('input-username');
  const inputEmail = document.getElementById('input-email');
  const inputBio = document.getElementById('input-bio');
  const inputFavMovies = document.getElementById('input-fav-movies');

  const inputLetterboxd = document.getElementById('input-letterboxd');
  const inputInstagram = document.getElementById('input-instagram');
  const inputTwitter = document.getElementById('input-twitter');
  const inputYoutube = document.getElementById('input-youtube');

  // Live Preview Elements
  const pvBanner = document.getElementById('pv-banner');
  const pvAvatar = document.getElementById('pv-avatar');
  const pvDisplayName = document.getElementById('pv-display-name');
  const pvHandle = document.getElementById('pv-handle');
  const pvBadge = document.getElementById('pv-badge');
  const pvAge = document.getElementById('pv-age');
  const pvBio = document.getElementById('pv-bio');
  const pvFavChips = document.getElementById('pv-fav-chips');
  const pvGenreChips = document.getElementById('pv-genre-chips');
  const pvCountReviews = document.getElementById('pv-count-reviews');
  const pvCountFavs = document.getElementById('pv-count-favs');
  const pvCountFriends = document.getElementById('pv-count-friends');

  // Estado Local de Foto/Capa
  let currentAvatarData = '';
  let currentBannerData = '';
  let originalBannerData = '';
  let selectedGenres = [];

  // --------------------------------------------------------------------------
  // 3. Carregar Perfil do Usuário
  // --------------------------------------------------------------------------
  const userProfile = await getUserProfile(currentUser.username) || {};

  // Preenche dados da sessão e perfil
  const displayNameVal = userProfile.displayName || userProfile.name || currentUser.username.replace('@', '');
  const emailVal = userProfile.email || currentUser.email || 'usuario@lexcine.com';
  const ageVal = userProfile.age || '';
  const bioVal = userProfile.bio || '';
  const favMoviesVal = userProfile.favoriteMovies || userProfile.favoriteMovie || '';
  currentAvatarData = userProfile.avatarUrl || userProfile.avatar || '';
  currentBannerData = userProfile.bannerUrl || '';
  selectedGenres = Array.isArray(userProfile.favoriteGenres) ? userProfile.favoriteGenres : [];

  // --------------------------------------------------------------------------
  // 4. Renderização do Perfil na Interface
  // --------------------------------------------------------------------------
  function renderHeaderAndHero() {
    // Header Topo
    const initialLetter = displayNameVal.charAt(0).toUpperCase() || 'F';
    if (headerAvatarBadge) {
      if (currentAvatarData && (currentAvatarData.startsWith('http') || currentAvatarData.startsWith('data:image'))) {
        headerAvatarBadge.innerHTML = `<img src="${currentAvatarData}" alt="Avatar" class="header-avatar-img">`;
      } else if (currentAvatarData) {
        headerAvatarBadge.textContent = currentAvatarData;
      } else {
        headerAvatarBadge.textContent = initialLetter;
      }
    }
    if (headerUsername) headerUsername.textContent = currentUser.username;

    // Hero
    if (heroDisplayName) heroDisplayName.textContent = displayNameVal;
    if (heroHandle) heroHandle.textContent = currentUser.username;
    if (heroBadge) {
      heroBadge.textContent = isUserSuperAdmin ? '👑 SUPER ADMIN' : (userProfile.badge || 'Cinéfilo Verificado');
    }
    if (heroAge) heroAge.textContent = ageVal ? `${ageVal} anos` : 'Idade não informada';
    if (heroEmail) heroEmail.textContent = emailVal;
    if (heroBio) heroBio.textContent = bioVal || 'Nenhuma biografia cadastrada ainda. Use o formulário abaixo para preencher!';

    // Avatar Principal
    updateAvatarDisplay(currentAvatarData, initialLetter);

    // Banner de Capa
    if (currentBannerData && perfilBannerDisplay) {
      perfilBannerDisplay.style.backgroundImage = `url('${currentBannerData}')`;
    }
  }

  function updateAvatarDisplay(avatarSrc, fallbackLetter = 'F') {
    if (!avatarSrc) {
      if (perfilAvatarInitial) perfilAvatarInitial.textContent = fallbackLetter;
      if (perfilAvatarImg) perfilAvatarImg.classList.add('hidden');
      if (formAvatarPreview) formAvatarPreview.innerHTML = fallbackLetter;
      if (pvAvatar) pvAvatar.innerHTML = fallbackLetter;
      return;
    }

    if (avatarSrc.startsWith('http') || avatarSrc.startsWith('data:image')) {
      if (perfilAvatarImg) {
        perfilAvatarImg.src = avatarSrc;
        perfilAvatarImg.classList.remove('hidden');
      }
      if (perfilAvatarInitial) perfilAvatarInitial.textContent = '';
      if (formAvatarPreview) formAvatarPreview.innerHTML = `<img src="${avatarSrc}" alt="Avatar" style="width:100%;height:100%;object-fit:cover;">`;
      if (pvAvatar) pvAvatar.innerHTML = `<img src="${avatarSrc}" alt="Avatar" style="width:100%;height:100%;object-fit:cover;">`;
    } else {
      // Caso seja emoji/símbolo preset
      if (perfilAvatarInitial) perfilAvatarInitial.textContent = avatarSrc;
      if (perfilAvatarImg) perfilAvatarImg.classList.add('hidden');
      if (formAvatarPreview) formAvatarPreview.innerHTML = avatarSrc;
      if (pvAvatar) pvAvatar.innerHTML = avatarSrc;
    }
  }

  function prefillForm() {
    if (inputDisplayName) inputDisplayName.value = displayNameVal;
    if (inputUsername) inputUsername.value = currentUser.username;
    if (inputEmail) inputEmail.value = emailVal;
    if (inputAge) inputAge.value = ageVal;
    if (inputBio) inputBio.value = bioVal;
    if (inputFavMovies) inputFavMovies.value = favMoviesVal;
    if (inputAvatarUrl) inputAvatarUrl.value = currentAvatarData.startsWith('http') ? currentAvatarData : '';

    if (inputLetterboxd) inputLetterboxd.value = userProfile.letterboxd || '';
    if (inputInstagram) inputInstagram.value = userProfile.instagram || '';
    if (inputTwitter) inputTwitter.value = userProfile.twitter || '';
    if (inputYoutube) inputYoutube.value = userProfile.youtube || '';

    // Marcar gêneros favoritos
    document.querySelectorAll('.genre-pill-btn').forEach(btn => {
      const g = btn.getAttribute('data-genre');
      if (selectedGenres.includes(g)) {
        btn.classList.add('active');
      }
    });

    updateLivePreview();
  }

  // --------------------------------------------------------------------------
  // 5. Atualização em Tempo Real da Pré-visualização (Live Preview)
  // --------------------------------------------------------------------------
  function updateLivePreview() {
    const name = inputDisplayName ? inputDisplayName.value.trim() : displayNameVal;
    const age = inputAge ? inputAge.value.trim() : ageVal;
    const bio = inputBio ? inputBio.value.trim() : bioVal;
    const favs = inputFavMovies ? inputFavMovies.value.trim() : favMoviesVal;

    if (pvDisplayName) pvDisplayName.textContent = name || currentUser.username.replace('@', '');
    if (pvHandle) pvHandle.textContent = currentUser.username;
    if (pvBadge) pvBadge.textContent = isUserSuperAdmin ? '👑 Super Admin' : (userProfile.badge || 'Cinéfilo');

    if (pvAge) pvAge.textContent = age ? `${age} anos` : 'Não informada';
    if (pvBio) pvBio.textContent = bio || 'Sua biografia aparecerá aqui...';

    // Chips de Filmes Favoritos
    if (pvFavChips) {
      const list = favs.split(',').map(s => s.trim()).filter(Boolean);
      if (list.length === 0) {
        pvFavChips.innerHTML = '<span class="fav-movie-chip">🎬 Nenhum especificado</span>';
      } else {
        pvFavChips.innerHTML = list.map(m => `<span class="fav-movie-chip">🎬 ${m}</span>`).join('');
      }
    }

    // Chips de Gêneros
    if (pvGenreChips) {
      if (selectedGenres.length === 0) {
        pvGenreChips.innerHTML = '<span class="genre-chip">🚀 Ficção Científica</span>';
      } else {
        pvGenreChips.innerHTML = selectedGenres.map(g => `<span class="genre-chip">${g}</span>`).join('');
      }
    }

    // Banner Preview
    if (pvBanner && currentBannerData) {
      pvBanner.style.backgroundImage = `url('${currentBannerData}')`;
    }

    // Estatísticas
    try {
      const favsList = JSON.parse(localStorage.getItem(`lexcine_favorites_${cleanHandle}`)) || [];
      const friendsList = JSON.parse(localStorage.getItem(`lexcine_user_friends_${cleanHandle}`)) || [];
      if (pvCountFavs) pvCountFavs.textContent = favsList.length;
      if (pvCountFriends) pvCountFriends.textContent = friendsList.length;
      if (perfilFavsCount) perfilFavsCount.textContent = favsList.length;
      if (pvCountReviews) pvCountReviews.textContent = 0;
    } catch (e) {}
  }

  // Bind input event listeners para atualizar prévia ao digitar
  [inputDisplayName, inputAge, inputBio, inputFavMovies, inputAvatarUrl].forEach(el => {
    if (el) {
      el.addEventListener('input', updateLivePreview);
    }
  });

  // --------------------------------------------------------------------------
  // 6. Upload de Fotos (Base64 DataURL & URL Externa)
  // --------------------------------------------------------------------------
  function handleImageFileUpload(fileInput, callback) {
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      if (!file.type.startsWith('image/')) {
        showToast('Por favor, selecione um arquivo de imagem válido.', 'warning');
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const base64Url = event.target.result;
        callback(base64Url, file.name);
      };
      reader.readAsDataURL(file);
    });
  }

  // Upload Foto de Perfil via File Picker
  if (inputUploadAvatar) {
    handleImageFileUpload(inputUploadAvatar, (dataUrl) => {
      currentAvatarData = dataUrl;
      updateAvatarDisplay(dataUrl);
      openPhotoCropper(dataUrl);
    });
  }

  if (inputUploadAvatarBtn) {
    handleImageFileUpload(inputUploadAvatarBtn, (dataUrl, fileName) => {
      currentAvatarData = dataUrl;
      if (avatarFilename) avatarFilename.textContent = fileName;
      updateAvatarDisplay(dataUrl);
      openPhotoCropper(dataUrl);
    });
  }

  // Upload URL de Foto Externa
  if (inputAvatarUrl) {
    inputAvatarUrl.addEventListener('change', () => {
      const url = inputAvatarUrl.value.trim();
      if (url) {
        currentAvatarData = url;
        updateAvatarDisplay(url);
        openPhotoCropper(url);
      }
    });
  }

  // Avatares Predefinidos (Presets)
  document.querySelectorAll('.btn-preset-avatar').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.btn-preset-avatar').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const presetEmoji = btn.getAttribute('data-preset');
      currentAvatarData = presetEmoji;
      if (inputAvatarUrl) inputAvatarUrl.value = '';
      updateAvatarDisplay(presetEmoji);
      showToast(`Avatar ${presetEmoji} selecionado!`, 'info');
    });
  });

  // Upload Capa de Fundo (Banner Hero)
  const inputUploadBannerBtn = document.getElementById('input-upload-banner-btn');
  const btnOpenBannerAdjuster = document.getElementById('btn-open-banner-adjuster');
  const btnOpenBannerAdjusterForm = document.getElementById('btn-open-banner-adjuster-form');
  const bannerFilename = document.getElementById('banner-filename');

  if (inputUploadBanner) {
    handleImageFileUpload(inputUploadBanner, (dataUrl) => {
      originalBannerData = dataUrl;
      currentBannerData = dataUrl;
      if (perfilBannerDisplay) perfilBannerDisplay.style.backgroundImage = `url('${dataUrl}')`;
      if (pvBanner) pvBanner.style.backgroundImage = `url('${dataUrl}')`;
      openPhotoCropper(dataUrl, 'banner');
    });
  }

  if (inputUploadBannerBtn) {
    handleImageFileUpload(inputUploadBannerBtn, (dataUrl, fileName) => {
      originalBannerData = dataUrl;
      currentBannerData = dataUrl;
      if (bannerFilename) bannerFilename.textContent = fileName;
      if (perfilBannerDisplay) perfilBannerDisplay.style.backgroundImage = `url('${dataUrl}')`;
      if (pvBanner) pvBanner.style.backgroundImage = `url('${dataUrl}')`;
      openPhotoCropper(dataUrl, 'banner');
    });
  }

  // --------------------------------------------------------------------------
  // 7. Seleção de Gêneros Favoritos
  // --------------------------------------------------------------------------
  document.querySelectorAll('.genre-pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const genre = btn.getAttribute('data-genre');
      if (selectedGenres.includes(genre)) {
        selectedGenres = selectedGenres.filter(g => g !== genre);
        btn.classList.remove('active');
      } else {
        selectedGenres.push(genre);
        btn.classList.add('active');
      }
      updateLivePreview();
    });
  });

  // --------------------------------------------------------------------------
  // 8. Troca de Abas do Perfil
  // --------------------------------------------------------------------------
  const tabBtns = document.querySelectorAll('.perfil-tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-tab');
      tabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      document.querySelectorAll('.perfil-tab-content').forEach(c => c.classList.add('hidden'));
      const activeContent = document.getElementById(`perfil-tab-${targetTab}`);
      if (activeContent) activeContent.classList.remove('hidden');

      if (targetTab === 'favorites') {
        renderFavoritesGrid();
      } else if (targetTab === 'activity') {
        renderActivityFeed();
      } else if (targetTab === 'membership') {
        renderMembershipCard();
      }
    });
  });

  // --------------------------------------------------------------------------
  // 8.1 Carteirinha de Sócio DevCine (Modern Black Card & 3D Tilt)
  // --------------------------------------------------------------------------
  const TIER_ICONS = {
    admin: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z"/></svg>',
    diamond: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3h12l4 6-10 12L2 9l4-6zm2.2 2L5.5 9l6.5 7.8L18.5 9l-2.7-4H8.2z"/></svg>',
    gold: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z"/></svg>',
    silver: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="12" r="2"/></svg>'
  };

  function renderMembershipCard() {
    const cardEl = document.getElementById('vip-member-card');
    const cardName = document.getElementById('member-card-name');
    const cardHandle = document.getElementById('member-card-handle');
    const cardNumber = document.getElementById('member-card-number');
    const cardTier = document.getElementById('member-card-tier');
    const cardPipocas = document.getElementById('member-card-pipocas');

    const cleanUser = cleanHandle || 'cinefilo';
    let userRentals = [];
    try {
      userRentals = JSON.parse(
        localStorage.getItem(`devcine_rentals_${cleanUser}`) || 
        localStorage.getItem(`lexcine_rentals_${cleanUser}`) || '[]'
      );
    } catch (_) {}

    // Gera um número único e consistente de matrícula baseado no handle
    let hash = 0;
    for (let i = 0; i < cleanUser.length; i++) {
      hash = (hash << 5) - hash + cleanUser.charCodeAt(i);
      hash |= 0;
    }
    const memberNum = Math.abs(hash % 90000) + 10000;

    const rentalsCount = Array.isArray(userRentals) ? userRentals.length : 0;
    const pipocas = 150 + (rentalsCount * 50);

    if (cardName) cardName.textContent = currentUser.name || currentUser.displayName || cleanUser.toUpperCase();
    if (cardHandle) cardHandle.textContent = currentUser.username.startsWith('@') ? currentUser.username : `@${currentUser.username}`;
    if (cardNumber) cardNumber.textContent = `DEV-2026-${memberNum}`;
    if (cardPipocas) cardPipocas.textContent = pipocas.toLocaleString('pt-BR');

    const sub = getUserSubscription(currentUser.username);
    const isSubActive = sub && sub.status === 'active';

    let tierKey = 'silver';
    let tierLabel = 'SÓCIO PRATA';

    if (isUserSuperAdmin) {
      tierKey = 'admin';
      tierLabel = 'SUPER ADMIN';
    } else if ((isSubActive && sub.planId === 'premium') || rentalsCount >= 5) {
      tierKey = 'diamond';
      tierLabel = isSubActive && sub.planId === 'premium' ? 'VIP DIAMANTE • PASS' : 'VIP DIAMANTE';
    } else if ((isSubActive && sub.planId === 'padrao') || rentalsCount >= 2) {
      tierKey = 'gold';
      tierLabel = isSubActive && sub.planId === 'padrao' ? 'VIP OURO • PASS' : 'VIP OURO';
    } else if (isSubActive && sub.planId === 'basico') {
      tierKey = 'silver';
      tierLabel = 'SÓCIO PRATA • PASS';
    }

    if (cardEl) {
      cardEl.classList.remove('tier-admin', 'tier-diamond', 'tier-gold', 'tier-silver');
      cardEl.classList.add(`tier-${tierKey}`);
    }

    if (cardTier) {
      cardTier.className = `vip-tier-badge tier-${tierKey}`;
      cardTier.removeAttribute('style');
      cardTier.innerHTML = `${TIER_ICONS[tierKey]}<span>${tierLabel}</span>`;
    }
  }

  // Efeito 3D Holográfico interativo no cartão
  const vipCardEl = document.getElementById('vip-member-card');
  if (vipCardEl) {
    vipCardEl.addEventListener('pointermove', (e) => {
      const rect = vipCardEl.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const px = (x / rect.width) * 100;
      const py = (y / rect.height) * 100;
      const rx = ((y / rect.height) - 0.5) * -10;
      const ry = ((x / rect.width) - 0.5) * 12;

      vipCardEl.style.setProperty('--mx', `${px.toFixed(1)}%`);
      vipCardEl.style.setProperty('--my', `${py.toFixed(1)}%`);
      vipCardEl.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      vipCardEl.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    });

    vipCardEl.addEventListener('pointerleave', () => {
      vipCardEl.style.setProperty('--rx', '0deg');
      vipCardEl.style.setProperty('--ry', '0deg');
      vipCardEl.style.setProperty('--mx', '50%');
      vipCardEl.style.setProperty('--my', '50%');
    });
  }

  // Botão Copiar Número de Matrícula
  const btnCopyMemberNum = document.getElementById('btn-copy-member-number');
  if (btnCopyMemberNum) {
    const copyIconSvg = btnCopyMemberNum.innerHTML;
    const checkIconSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';

    btnCopyMemberNum.addEventListener('click', async () => {
      const numText = document.getElementById('member-card-number')?.textContent?.trim();
      if (!numText) return;
      try {
        await navigator.clipboard.writeText(numText);
      } catch (_) {
        const tmp = document.createElement('textarea');
        tmp.value = numText;
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand('copy');
        tmp.remove();
      }
      btnCopyMemberNum.classList.add('copied');
      btnCopyMemberNum.innerHTML = checkIconSvg;
      btnCopyMemberNum.title = 'Matrícula copiada!';
      setTimeout(() => {
        btnCopyMemberNum.classList.remove('copied');
        btnCopyMemberNum.innerHTML = copyIconSvg;
        btnCopyMemberNum.title = 'Copiar número de matrícula';
      }, 1800);
    });
  }

  // Botão Imprimir Carteirinha
  const btnPrintCard = document.getElementById('btn-print-member-card');
  if (btnPrintCard) {
    btnPrintCard.addEventListener('click', () => {
      window.print();
    });
  }

  // Render inicial da carteirinha
  renderMembershipCard();

  function renderFavoritesGrid() {
    const grid = document.getElementById('perfil-favorites-grid');
    if (!grid) return;

    try {
      const favs = JSON.parse(localStorage.getItem(`lexcine_favorites_${cleanHandle}`)) || [];
      if (favs.length === 0) {
        grid.innerHTML = `
          <div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 4rem 1rem;">
            <span style="font-size: 3.5rem; display: block; margin-bottom: 0.75rem;">⭐</span>
            <h3 style="font-size: 1.2rem; color: #fff; font-weight: 700; margin-bottom: 0.5rem;">Você ainda não adicionou nenhum filme aos favoritos</h3>
            <p style="font-size: 0.95rem;">Navegue pelo <a href="#/dashboard" style="color: var(--accent-gold); text-decoration: underline; font-weight: 600;">Catálogo de Filmes</a> e clique no ícone de estrela para favoritar!</p>
          </div>`;
        return;
      }

      grid.innerHTML = favs.map((m, idx) => {
        let posterUrl = m.Poster && m.Poster !== 'N/A' ? m.Poster : 'assets/images/popcorn_soda.jpg';
        const normTitle = (m.Title || m.title || '').toLowerCase().trim();
        if (m.imdbID === 'tt0114369' || m.imdbID === 'tt5883564' || normTitle === 'se7en' || normTitle === 'seven' || normTitle.includes('se7en')) {
          posterUrl = 'assets/images/seven.jpg';
        }
        const ratingStr = m.imdbRating || m.Rating || '8.5';
        const yearStr = m.Year || m.year || 'Cinema';
        const titleStr = m.Title || m.title || 'Filme Favorito';

        return `
          <div class="fav-movie-card glass-panel" data-movie-id="${m.imdbID || m.id || idx}">
            <div class="fav-poster-wrap">
              <img src="${posterUrl}" alt="${titleStr}" class="fav-poster-img" loading="lazy" onerror="this.onerror=null; this.src='assets/images/popcorn_soda.jpg';">
              <span class="fav-badge-star" title="Filme Favorito">⭐</span>
              <button type="button" class="btn-remove-fav" data-index="${idx}" title="Remover dos favoritos">&times;</button>
              <div class="fav-poster-overlay">
                <span class="fav-rating-pill">⭐ ${ratingStr}</span>
              </div>
            </div>
            <div class="fav-card-info">
              <h4 class="fav-card-title" title="${titleStr}">${titleStr}</h4>
              <div class="fav-card-meta">
                <span>📅 ${yearStr}</span>
                <span class="fav-tag-genre">Favorito</span>
              </div>
            </div>
          </div>
        `;
      }).join('');

      // Handler para remover dos favoritos diretamente na aba de perfil
      grid.querySelectorAll('.btn-remove-fav').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const removeIdx = parseInt(btn.getAttribute('data-index'), 10);
          removeFavoriteByIndex(removeIdx);
        });
      });

    } catch (e) {
      console.error('Erro ao renderizar favoritos:', e);
    }
  }

  function removeFavoriteByIndex(index) {
    try {
      let favs = JSON.parse(localStorage.getItem(`lexcine_favorites_${cleanHandle}`)) || [];
      if (index >= 0 && index < favs.length) {
        const removedItem = favs[index];
        favs.splice(index, 1);
        localStorage.setItem(`lexcine_favorites_${cleanHandle}`, JSON.stringify(favs));
        showToast(`Removido "${removedItem.Title || 'Filme'}" dos favoritos.`, 'info');
        renderFavoritesGrid();
        updateLivePreview();
      }
    } catch (err) {}
  }

  function renderActivityFeed() {
    const list = document.getElementById('perfil-activity-list');
    if (!list) return;

    list.innerHTML = `
      <div class="friend-activity-card glass-panel" style="padding: 1.25rem;">
        <div class="activity-avatar" style="background-color: var(--accent-gold); color: #000;">${displayNameVal.charAt(0).toUpperCase()}</div>
        <div class="activity-info">
          <div class="activity-header">
            <strong class="activity-user" style="color:#fff;">${displayNameVal}</strong>
            <span class="activity-handle" style="color:#38bdf8;">${currentUser.username}</span>
            <span class="activity-time">Hoje</span>
          </div>
          <p class="activity-text">Atualizou o perfil com foto e novas preferências cinematográficas!</p>
        </div>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 9. Submissão e Salvamento do Perfil
  // --------------------------------------------------------------------------
  if (formEdit) {
    formEdit.addEventListener('submit', async (e) => {
      e.preventDefault();

      const newDisplayName = inputDisplayName ? inputDisplayName.value.trim() : displayNameVal;
      const newAge = inputAge ? inputAge.value.trim() : ageVal;
      const newBio = inputBio ? inputBio.value.trim() : bioVal;
      const newFavMovies = inputFavMovies ? inputFavMovies.value.trim() : favMoviesVal;

      const profilePayload = {
        displayName: newDisplayName,
        age: newAge,
        bio: newBio,
        favoriteMovies: newFavMovies,
        avatarUrl: currentAvatarData,
        bannerUrl: currentBannerData,
        favoriteGenres: selectedGenres,
        letterboxd: inputLetterboxd ? inputLetterboxd.value.trim() : '',
        instagram: inputInstagram ? inputInstagram.value.trim() : '',
        twitter: inputTwitter ? inputTwitter.value.trim() : '',
        youtube: inputYoutube ? inputYoutube.value.trim() : ''
      };

      const btnSave = document.getElementById('btn-save-perfil');
      if (btnSave) btnSave.textContent = '💾 Salvando...';

      const res = await updateUserProfile(currentUser.username, profilePayload);

      if (btnSave) btnSave.textContent = '💾 Salvar Alterações no Perfil';

      if (res.success) {
        currentUser.avatarUrl = currentAvatarData;
        currentUser.bannerUrl = currentBannerData;
        currentUser.displayName = newDisplayName;
        currentUser.bio = newBio;
        currentUser.age = newAge;
        currentUser.favoriteMovies = newFavMovies;
        try {
          localStorage.setItem('lexcine_user', JSON.stringify(currentUser));
        } catch (e) {}

        showToast('✨ Perfil e foto de perfil salvos com sucesso!', 'success');
        renderHeaderAndHero();
      } else {
        showToast(res.message || 'Erro ao salvar perfil.', 'danger');
      }
    });
  }

  // Toast Helper Function
  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.style.cssText = `
      background: rgba(15, 23, 42, 0.95);
      border: 1px solid rgba(245, 158, 11, 0.4);
      color: #fff;
      padding: 0.85rem 1.25rem;
      border-radius: 12px;
      margin-top: 0.5rem;
      box-shadow: 0 10px 25px rgba(0,0,0,0.5);
      font-size: 0.9rem;
      font-weight: 600;
      animation: fadeIn 0.3s ease;
    `;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }

  // --------------------------------------------------------------------------
  // 10. Cropper Interativo de Foto de Perfil & Capa (Avatar & Banner)
  // --------------------------------------------------------------------------
  const photoAdjustModal = document.getElementById('photo-adjust-modal');
  const btnOpenPhotoAdjuster = document.getElementById('btn-open-photo-adjuster');
  const btnClosePhotoModal = document.getElementById('btn-close-photo-modal');
  const btnCancelCrop = document.getElementById('btn-cancel-crop');
  const btnApplyCrop = document.getElementById('btn-apply-crop');

  const cropperViewport = document.querySelector('.cropper-viewport-wrapper');
  const cropperCanvasBox = document.getElementById('cropper-canvas-box');
  const cropperTargetImg = document.getElementById('cropper-target-img');

  const cropperZoomSlider = document.getElementById('cropper-zoom-slider');
  const btnZoomOut = document.getElementById('btn-zoom-out');
  const btnZoomIn = document.getElementById('btn-zoom-in');
  const zoomValText = document.getElementById('zoom-val-text');

  const btnRotateLeft = document.getElementById('btn-rotate-left');
  const btnRotateRight = document.getElementById('btn-rotate-right');
  const btnResetCrop = document.getElementById('btn-reset-crop');

  let cropperTargetMode = 'avatar';

  let cropperState = {
    x: 0,
    y: 0,
    zoom: 1,
    rotation: 0,
    baseWidth: 0,
    baseHeight: 0,
    isDragging: false,
    startX: 0,
    startY: 0,
    initialX: 0,
    initialY: 0
  };

  function fitImageToCropperViewport() {
    if (!cropperTargetImg || !cropperViewport) return;
    const natW = cropperTargetImg.naturalWidth;
    const natH = cropperTargetImg.naturalHeight;
    if (!natW || !natH) return;

    const vw = cropperViewport.clientWidth || (cropperTargetMode === 'banner' ? 520 : 260);
    const vh = cropperViewport.clientHeight || (cropperTargetMode === 'banner' ? 146 : 260);

    // No modo capa, ajusta para exibir a imagem inteira sem cortar nas bordas;
    // no modo avatar, preenche o círculo perfeitamente.
    const baseScale = cropperTargetMode === 'banner'
      ? Math.min(vw / natW, vh / natH)
      : Math.max(vw / natW, vh / natH);

    cropperState.baseWidth = natW * baseScale;
    cropperState.baseHeight = natH * baseScale;
    cropperTargetImg.style.width = `${cropperState.baseWidth}px`;
    cropperTargetImg.style.height = `${cropperState.baseHeight}px`;
  }

  function updateCropperTransform() {
    if (!cropperCanvasBox) return;
    cropperCanvasBox.style.transform = `translate(calc(-50% + ${cropperState.x}px), calc(-50% + ${cropperState.y}px)) scale(${cropperState.zoom}) rotate(${cropperState.rotation}deg)`;
    if (zoomValText) zoomValText.textContent = `${Math.round(cropperState.zoom * 100)}%`;
    if (cropperZoomSlider) cropperZoomSlider.value = cropperState.zoom;
  }

  function resetCropperState() {
    cropperState.x = 0;
    cropperState.y = 0;
    cropperState.zoom = 1;
    cropperState.rotation = 0;
    fitImageToCropperViewport();
    updateCropperTransform();
  }

  function openPhotoCropper(imageSrc, mode = 'avatar') {
    if (!imageSrc || (!imageSrc.startsWith('data:image') && !imageSrc.startsWith('http'))) {
      showToast('Por favor, selecione ou envie uma foto de arquivo primeiro.', 'warning');
      return;
    }

    cropperTargetMode = mode;

    const photoModalTitle = document.getElementById('photo-modal-title');
    const photoModalInstruction = document.getElementById('photo-modal-instruction');
    const cropperViewportWrapper = document.getElementById('cropper-viewport-wrapper');

    if (mode === 'banner') {
      if (photoModalTitle) photoModalTitle.textContent = '🖼️ Ajustar e Enquadrar Capa de Perfil';
      if (photoModalInstruction) photoModalInstruction.textContent = '💡 Arraste para posicionar e use o zoom para preencher ou exibir a foto inteira na capa:';
      if (cropperViewportWrapper) {
        cropperViewportWrapper.className = 'cropper-viewport-wrapper mode-banner';
      }
    } else {
      if (photoModalTitle) photoModalTitle.textContent = '✂️ Ajustar e Enquadrar Foto de Perfil';
      if (photoModalInstruction) photoModalInstruction.textContent = '💡 Arraste a imagem para mover e use a barra de zoom para enquadrar no círculo do avatar:';
      if (cropperViewportWrapper) {
        cropperViewportWrapper.className = 'cropper-viewport-wrapper mode-avatar';
      }
    }

    if (photoAdjustModal) photoAdjustModal.classList.remove('hidden');

    cropperTargetImg.onload = () => {
      requestAnimationFrame(() => {
        resetCropperState();
      });
    };
    cropperTargetImg.src = imageSrc;
    if (cropperTargetImg.complete && cropperTargetImg.naturalWidth) {
      requestAnimationFrame(() => {
        resetCropperState();
      });
    }
  }

  function closePhotoCropper() {
    if (photoAdjustModal) photoAdjustModal.classList.add('hidden');
  }

  // Event Listeners para Abrir / Fechar Modal
  if (btnOpenPhotoAdjuster) {
    btnOpenPhotoAdjuster.addEventListener('click', () => {
      openPhotoCropper(currentAvatarData, 'avatar');
    });
  }

  if (btnOpenBannerAdjuster) {
    btnOpenBannerAdjuster.addEventListener('click', () => {
      openPhotoCropper(originalBannerData || currentBannerData, 'banner');
    });
  }

  if (btnOpenBannerAdjusterForm) {
    btnOpenBannerAdjusterForm.addEventListener('click', () => {
      openPhotoCropper(originalBannerData || currentBannerData, 'banner');
    });
  }

  if (btnClosePhotoModal) btnClosePhotoModal.addEventListener('click', closePhotoCropper);
  if (btnCancelCrop) btnCancelCrop.addEventListener('click', closePhotoCropper);

  // Mouse & Touch Drag Pan
  if (cropperViewport) {
    const startDrag = (e) => {
      cropperState.isDragging = true;
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      cropperState.startX = clientX;
      cropperState.startY = clientY;
      cropperState.initialX = cropperState.x;
      cropperState.initialY = cropperState.y;
    };

    const doDrag = (e) => {
      if (!cropperState.isDragging) return;
      if (e.cancelable) e.preventDefault();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const deltaX = clientX - cropperState.startX;
      const deltaY = clientY - cropperState.startY;

      cropperState.x = cropperState.initialX + deltaX;
      cropperState.y = cropperState.initialY + deltaY;
      updateCropperTransform();
    };

    const stopDrag = () => {
      cropperState.isDragging = false;
    };

    cropperViewport.addEventListener('mousedown', startDrag);
    window.addEventListener('mousemove', doDrag);
    window.addEventListener('mouseup', stopDrag);

    cropperViewport.addEventListener('touchstart', startDrag, { passive: false });
    window.addEventListener('touchmove', doDrag, { passive: false });
    window.addEventListener('touchend', stopDrag);

    // Mouse wheel zoom
    cropperViewport.addEventListener('wheel', (e) => {
      e.preventDefault();
      let delta = e.deltaY < 0 ? 0.06 : -0.06;
      let newZoom = Math.min(Math.max(0.3, cropperState.zoom + delta), 3.5);
      cropperState.zoom = parseFloat(newZoom.toFixed(2));
      updateCropperTransform();
    }, { passive: false });
  }

  // Zoom Slider & Step buttons
  if (cropperZoomSlider) {
    cropperZoomSlider.addEventListener('input', (e) => {
      cropperState.zoom = parseFloat(e.target.value);
      updateCropperTransform();
    });
  }

  if (btnZoomOut) {
    btnZoomOut.addEventListener('click', () => {
      cropperState.zoom = Math.max(0.3, parseFloat((cropperState.zoom - 0.1).toFixed(2)));
      updateCropperTransform();
    });
  }

  if (btnZoomIn) {
    btnZoomIn.addEventListener('click', () => {
      cropperState.zoom = Math.min(3.5, parseFloat((cropperState.zoom + 0.1).toFixed(2)));
      updateCropperTransform();
    });
  }

  // Rotation & Reset
  if (btnRotateLeft) {
    btnRotateLeft.addEventListener('click', () => {
      cropperState.rotation = (cropperState.rotation - 90) % 360;
      updateCropperTransform();
    });
  }

  if (btnRotateRight) {
    btnRotateRight.addEventListener('click', () => {
      cropperState.rotation = (cropperState.rotation + 90) % 360;
      updateCropperTransform();
    });
  }

  if (btnResetCrop) {
    btnResetCrop.addEventListener('click', resetCropperState);
  }

  // Export & Apply Canvas Crop
  if (btnApplyCrop) {
    btnApplyCrop.addEventListener('click', () => {
      if (!cropperTargetImg.src) return;

      const outputCanvas = document.createElement('canvas');
      const isBanner = cropperTargetMode === 'banner';

      const viewportWidth = cropperViewport?.clientWidth || (isBanner ? 520 : 260);
      const viewportHeight = cropperViewport?.clientHeight || (isBanner ? 146 : 260);
      const outputWidth = isBanner ? 1440 : 360;
      const outputHeight = isBanner ? Math.round((outputWidth * viewportHeight) / viewportWidth) : 360;

      outputCanvas.width = outputWidth;
      outputCanvas.height = outputHeight;
      const ctx = outputCanvas.getContext('2d');

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.clearRect(0, 0, outputWidth, outputHeight);

        const scaleX = outputWidth / viewportWidth;
        const scaleY = outputHeight / viewportHeight;
        const baseW = cropperState.baseWidth || (isBanner
          ? img.width * Math.min(viewportWidth / img.width, viewportHeight / img.height)
          : img.width * Math.max(viewportWidth / img.width, viewportHeight / img.height));
        const baseH = cropperState.baseHeight || (isBanner
          ? img.height * Math.min(viewportWidth / img.width, viewportHeight / img.height)
          : img.height * Math.max(viewportWidth / img.width, viewportHeight / img.height));

        ctx.save();
        if (!isBanner) {
          // Circular clipping for Avatar
          ctx.beginPath();
          ctx.arc(outputWidth / 2, outputHeight / 2, outputWidth / 2, 0, Math.PI * 2);
          ctx.closePath();
          ctx.clip();
        } else {
          // Rectangular clipping + preenchimento ambiente desfocado para evitar bordas pretas quando a foto aparece inteira
          ctx.beginPath();
          ctx.rect(0, 0, outputWidth, outputHeight);
          ctx.closePath();
          ctx.clip();

          ctx.save();
          const bgCoverScale = Math.max(outputWidth / img.width, outputHeight / img.height) * 1.12;
          const bgW = img.width * bgCoverScale;
          const bgH = img.height * bgCoverScale;
          ctx.filter = 'blur(28px) brightness(0.55) saturate(1.15)';
          ctx.drawImage(img, (outputWidth - bgW) / 2, (outputHeight - bgH) / 2, bgW, bgH);
          ctx.restore();
        }

        // Transformação 100% fiel ao que o usuário vê no cropper (WYSIWYG)
        ctx.translate(
          outputWidth / 2 + cropperState.x * scaleX,
          outputHeight / 2 + cropperState.y * scaleY
        );
        ctx.rotate((cropperState.rotation * Math.PI) / 180);
        ctx.scale(cropperState.zoom, cropperState.zoom);

        const drawW = baseW * scaleX;
        const drawH = baseH * scaleY;
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();

        try {
          const croppedDataUrl = isBanner
            ? outputCanvas.toDataURL('image/jpeg', 0.86)
            : outputCanvas.toDataURL('image/png');

          if (isBanner) {
            currentBannerData = croppedDataUrl;
            if (perfilBannerDisplay) perfilBannerDisplay.style.backgroundImage = `url('${currentBannerData}')`;
            if (pvBanner) pvBanner.style.backgroundImage = `url('${currentBannerData}')`;
            closePhotoCropper();
            showToast('✨ Capa ajustada! Clique em "Salvar Alterações no Perfil" para confirmar.', 'success');
          } else {
            currentAvatarData = croppedDataUrl;
            updateAvatarDisplay(currentAvatarData);
            closePhotoCropper();
            showToast('✨ Foto de perfil ajustada! Clique em "Salvar Alterações no Perfil" para confirmar.', 'success');
          }
        } catch (err) {
          console.error('Erro ao recortar imagem:', err);
          showToast('Erro ao recortar a imagem. Tente carregar novamente.', 'danger');
        }
      };

      img.onerror = () => {
        showToast('Não foi possível carregar a imagem para enquadrar.', 'danger');
      };

      img.src = cropperTargetImg.src;
    });
  }

  // Inicialização
  renderHeaderAndHero();
  prefillForm();

});
