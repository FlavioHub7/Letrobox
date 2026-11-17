/**
 * LEXCINE - Core Application Logic
 * Automatic Cinematic Wallpaper Slideshow, Registration with Phone SMS Verification
 */
import { isSuperAdmin, validateSuperAdminPassword, registerUserAccount, verifyUserAuthentication } from './db.js';




document.addEventListener('DOMContentLoaded', () => {
  // Suporte a logout explícito via URL (?logout=true)
  try {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('logout') === 'true') {
      localStorage.removeItem('devcine_user');
      sessionStorage.removeItem('devcine_user');
      localStorage.removeItem('lexcine_user');
      sessionStorage.removeItem('lexcine_user');
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  } catch (_) {}

  // --------------------------------------------------------------------------
  // Filmes do Fundo em Rotação Automática
  // --------------------------------------------------------------------------
  const MOVIES = [
    {
      title: 'Interestelar',
      year: '2014',
      genre: 'Ficção Científica • Drama',
      score: '★ 9.2/10',
      tagline: '"O fim da Terra não será o fim da humanidade." — Dir. Christopher Nolan',
      image: 'assets/images/interstellar.jpg'
    },
    {
      title: 'Se7en: Os Sete Crimes Capitais',
      year: '1995',
      genre: 'Policial • Suspense',
      score: '★ 9.0/10',
      tagline: '"Sete pecados capitais. Sete formas de morrer." — Dir. David Fincher',
      image: 'assets/images/seven.jpg'
    },
    {
      title: 'Harry Potter e a Pedra Filosofal',
      year: '2001',
      genre: 'Fantasia • Aventura',
      score: '★ 8.8/10',
      tagline: '"A jornada mágica começa em Hogwarts." — Dir. Chris Columbus',
      image: 'assets/images/harrypotter.jpg'
    },
    {
      title: 'Star Wars: Uma Nova Esperança',
      year: '1977',
      genre: 'Space Opera • Ação',
      score: '★ 9.1/10',
      tagline: '"Há muito tempo, em uma galáxia muito, muito distante..." — Dir. George Lucas',
      image: 'assets/images/starwars.jpg'
    }
  ];

  let currentSlideIndex = 0;
  const slideDuration = 6500; // Troca automaticamente a cada 6.5 segundos
  let slideTimer = null;

  // Elementos do DOM - Carrossel
  const backdropSlides = document.querySelectorAll('.backdrop-slide');
  const movieGenreEl = document.getElementById('current-movie-genre');
  const movieScoreEl = document.getElementById('current-movie-rating');
  const movieTitleEl = document.getElementById('current-movie-title');
  const movieTaglineEl = document.getElementById('current-movie-tagline');

  function setBackdrop(index) {
    if (index < 0 || index >= MOVIES.length) return;
    currentSlideIndex = index;
    const movie = MOVIES[index];

    backdropSlides.forEach((slide, i) => {
      if (i === index) {
        slide.classList.add('active');
      } else {
        slide.classList.remove('active');
      }
    });

    if (movieTitleEl && movie) {
      movieTitleEl.style.opacity = '0';
      if (movieTaglineEl) movieTaglineEl.style.opacity = '0';

      setTimeout(() => {
        if (movieGenreEl) movieGenreEl.textContent = movie.genre;
        if (movieScoreEl) movieScoreEl.textContent = movie.score;
        movieTitleEl.textContent = movie.title;
        if (movieTaglineEl) movieTaglineEl.textContent = movie.tagline;

        movieTitleEl.style.opacity = '1';
        if (movieTaglineEl) movieTaglineEl.style.opacity = '1';
      }, 200);
    }
  }

  function nextSlide() {
    const next = (currentSlideIndex + 1) % MOVIES.length;
    setBackdrop(next);
  }

  function startAutoRotation() {
    clearInterval(slideTimer);
    slideTimer = setInterval(nextSlide, slideDuration);
  }

  startAutoRotation();

  // --------------------------------------------------------------------------
  // Modal de Trailer Integrado com YouTube
  // --------------------------------------------------------------------------
  const btnHeroTrailer = document.getElementById('btn-hero-trailer');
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
      document.body.style.overflow = '';
    }
  }

  if (btnHeroTrailer) {
    btnHeroTrailer.addEventListener('click', () => {
      const movie = MOVIES[currentSlideIndex];
      if (movie) {
        openTrailerModal(movie.title, movie.year);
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
    if (e.key === 'Escape' && trailerModalBackdrop && !trailerModalBackdrop.classList.contains('hidden')) {
      closeTrailerModal();
    }
  });

  // --------------------------------------------------------------------------
  // Alternância das Abas (Entrar vs Criar Conta)
  // --------------------------------------------------------------------------
  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const verificationStep = document.getElementById('verification-step');
  const authLoggedInState = document.getElementById('auth-logged-in-state');
  const authTitleText = document.getElementById('auth-title-text');
  const authSubText = document.getElementById('auth-sub-text');

  function switchTab(mode) {
    clearAllErrors();
    verificationStep.classList.add('hidden');
    authLoggedInState.classList.add('hidden');

    if (mode === 'login') {
      tabLogin.classList.add('active');
      tabRegister.classList.remove('active');
      loginForm.classList.remove('hidden');
      registerForm.classList.add('hidden');
      authTitleText.textContent = 'Entrar no DevCine';
      authSubText.textContent = 'Acesse sua conta para avaliar e favoritar filmes';
    } else {
      tabRegister.classList.add('active');
      tabLogin.classList.remove('active');
      registerForm.classList.remove('hidden');
      loginForm.classList.add('hidden');
      authTitleText.textContent = 'Criar Conta no DevCine';
      authSubText.textContent = 'Preencha seus dados para receber o código de ativação';
    }
  }

  if (tabLogin && tabRegister) {
    tabLogin.addEventListener('click', () => switchTab('login'));
    tabRegister.addEventListener('click', () => switchTab('register'));
  }

  // Se houver uma sessão conectada, mostra o card de sessão com opção de ir ao catálogo ou sair
  const authTabsContainer = document.querySelector('.auth-tabs');
  const userAvatarInitials = document.getElementById('user-avatar-initials');
  const userDisplayName = document.getElementById('user-display-name');
  const verifiedPhoneText = document.getElementById('verified-phone-text');

  try {
    const savedUser = JSON.parse(
      sessionStorage.getItem('devcine_user') || 
      localStorage.getItem('devcine_user') || 
      sessionStorage.getItem('lexcine_user') || 
      localStorage.getItem('lexcine_user')
    );
    if (savedUser && (savedUser.username || savedUser.email) && savedUser.isLoggedIn) {
      const cleanUser = savedUser.username || 'Usuário';
      const initial = cleanUser.replace('@', '').charAt(0).toUpperCase() || 'L';
      const isSuper = isSuperAdmin(cleanUser) || isSuperAdmin(savedUser.email) || savedUser.isSuperAdmin || savedUser.role === 'super_admin';

      if (userAvatarInitials) userAvatarInitials.textContent = initial;
      if (userDisplayName) {
        userDisplayName.innerHTML = `${cleanUser} ${isSuper ? '<span style="background: linear-gradient(135deg, #FFD700, #FF8C00); color: #000; font-weight: 800; font-size: 0.72rem; padding: 2px 7px; border-radius: 10px; margin-left: 6px; box-shadow: 0 0 8px rgba(255,215,0,0.4);">👑 SUPER ADMIN</span>' : ''}`;
      }
      if (verifiedPhoneText) {
        verifiedPhoneText.textContent = isSuper ? 'Conta de Administrador Principal' : (savedUser.phone ? `Celular: ${savedUser.phone}` : (savedUser.email || 'Conta Conectada'));
      }
      if (authTitleText) authTitleText.textContent = 'Sessão Conectada';
      if (authSubText) authSubText.textContent = `Você está autenticado como ${cleanUser}`;

      if (loginForm) loginForm.classList.add('hidden');
      if (registerForm) registerForm.classList.add('hidden');
      if (verificationStep) verificationStep.classList.add('hidden');
      if (authTabsContainer) authTabsContainer.classList.add('hidden');
      if (authLoggedInState) authLoggedInState.classList.remove('hidden');
    }
  } catch (_) {}

  // --------------------------------------------------------------------------
  // Mostrar / Ocultar Senhas (Login e Cadastro)
  // --------------------------------------------------------------------------
  function setupPasswordToggle(btnId, inputId) {
    const btn = document.getElementById(btnId);
    const input = document.getElementById(inputId);
    if (!btn || !input) return;

    btn.addEventListener('click', () => {
      const eyeOpen = btn.querySelector('.eye-open');
      const eyeClosed = btn.querySelector('.eye-closed');
      const isPass = input.getAttribute('type') === 'password';

      if (isPass) {
        input.setAttribute('type', 'text');
        eyeOpen.classList.add('hidden');
        eyeClosed.classList.remove('hidden');
      } else {
        input.setAttribute('type', 'password');
        eyeOpen.classList.remove('hidden');
        eyeClosed.classList.add('hidden');
      }
    });
  }

  setupPasswordToggle('toggle-password', 'password');
  setupPasswordToggle('toggle-reg-password', 'reg-password');

  // --------------------------------------------------------------------------
  // Máscara Automática de Celular: (XX) XXXXX-XXXX
  // --------------------------------------------------------------------------
  const regPhoneInput = document.getElementById('reg-phone');
  if (regPhoneInput) {
    regPhoneInput.addEventListener('input', (e) => {
      let val = e.target.value.replace(/\D/g, '');
      if (val.length > 11) val = val.slice(0, 11);

      if (val.length > 10) {
        // (XX) XXXXX-XXXX
        e.target.value = `(${val.slice(0, 2)}) ${val.slice(2, 7)}-${val.slice(7)}`;
      } else if (val.length > 6) {
        // (XX) XXXX-XXXX
        e.target.value = `(${val.slice(0, 2)}) ${val.slice(2, 6)}-${val.slice(6)}`;
      } else if (val.length > 2) {
        e.target.value = `(${val.slice(0, 2)}) ${val.slice(2)}`;
      } else if (val.length > 0) {
        e.target.value = `(${val}`;
      } else {
        e.target.value = '';
      }
    });
  }

  // --------------------------------------------------------------------------
  // Login Form Handling
  // --------------------------------------------------------------------------
  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');
  const usernameError = document.getElementById('username-error');
  const passwordError = document.getElementById('password-error');
  const submitLoginBtn = document.getElementById('submit-login-btn');

  function clearAllErrors() {
    document.querySelectorAll('.error-msg').forEach((el) => {
      el.textContent = '';
      el.classList.remove('visible');
    });
  }

  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      clearAllErrors();

      const user = usernameInput.value.trim();
      const pass = passwordInput.value;
      let hasError = false;

      if (!user) {
        showError(usernameError, 'Informe seu nome de usuário ou e-mail.');
        hasError = true;
      }

      if (!pass) {
        showError(passwordError, 'Informe sua senha.');
        hasError = true;
      }

      const authResult = verifyUserAuthentication(user, pass);
      if (!authResult.success) {
        showError(passwordError, authResult.message);
        hasError = true;
      }

      if (hasError) return;

      submitLoginBtn.disabled = true;
      const originalText = submitLoginBtn.querySelector('.btn-text-content').textContent;
      submitLoginBtn.querySelector('.btn-text-content').textContent = 'Conectando ao DevCine...';

      setTimeout(() => {
        submitLoginBtn.disabled = false;
        submitLoginBtn.querySelector('.btn-text-content').textContent = originalText;

        const authUser = authResult.user || {};
        const cleanName = authUser.username || (user.startsWith('@') ? user : `@${user}`);
        const isAdmin = isSuperAdmin(user) || isSuperAdmin(cleanName) || authUser.isSuperAdmin || authUser.role === 'super_admin';

        const rememberMe = document.getElementById('remember-me')?.checked;
        const sessionPayload = JSON.stringify({
          username: cleanName,
          email: authUser.email || (user.includes('@') ? user : ''),
          role: isAdmin ? 'super_admin' : 'user',
          isSuperAdmin: isAdmin,
          isLoggedIn: true
        });

        // Salva de acordo com a escolha "Lembrar de mim"
        if (rememberMe) {
          localStorage.setItem('devcine_user', sessionPayload);
          localStorage.setItem('lexcine_user', sessionPayload);
          sessionStorage.removeItem('devcine_user');
          sessionStorage.removeItem('lexcine_user');
        } else {
          sessionStorage.setItem('devcine_user', sessionPayload);
          sessionStorage.setItem('lexcine_user', sessionPayload);
          localStorage.removeItem('devcine_user');
          localStorage.removeItem('lexcine_user');
        }

        showToast(`🎉 Bem-vindo(a), ${cleanName}! Abrindo catálogo de filmes...`, 'success');

        setTimeout(() => {
          window.location.href = 'dashboard.html';
        }, 850);
      }, 650);
    });
  }

  // --------------------------------------------------------------------------
  // Cadastro e Fluxo de Envio do Código SMS
  // --------------------------------------------------------------------------
  const regEmailInput = document.getElementById('reg-email');
  const regUserInput = document.getElementById('reg-username');
  const regPassInput = document.getElementById('reg-password');
  const submitRegBtn = document.getElementById('submit-register-btn');

  const regEmailError = document.getElementById('reg-email-error');
  const regUserError = document.getElementById('reg-username-error');
  const regPhoneError = document.getElementById('reg-phone-error');
  const regPassError = document.getElementById('reg-password-error');

  const verifyPhoneDisplay = document.getElementById('verify-phone-display');
  const otpInputs = document.querySelectorAll('.otp-digit');
  const otpError = document.getElementById('otp-error');
  const btnConfirmOtp = document.getElementById('btn-confirm-otp');
  const btnResendOtp = document.getElementById('btn-resend-otp');
  const resendCountdown = document.getElementById('resend-countdown');
  const btnChangePhone = document.getElementById('btn-change-phone');

  // Estado da sessão de verificação
  let currentVerificationCode = '';
  let registeredUserData = {
    email: '',
    username: '',
    phone: '',
    password: ''
  };
  let countdownTimer = null;
  let countdownSeconds = 30;

  function showError(el, msg) {
    if (el) {
      el.textContent = msg;
      el.classList.add('visible');
    }
  }

  function generateSmsCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  function startResendTimer() {
    clearInterval(countdownTimer);
    countdownSeconds = 30;
    btnResendOtp.disabled = true;
    resendCountdown.textContent = `${countdownSeconds}s`;

    countdownTimer = setInterval(() => {
      countdownSeconds--;
      if (countdownSeconds <= 0) {
        clearInterval(countdownTimer);
        btnResendOtp.disabled = false;
        resendCountdown.textContent = 'Disponível';
      } else {
        resendCountdown.textContent = `${countdownSeconds}s`;
      }
    }, 1000);
  }

  function sendSmsCode(phone) {
    currentVerificationCode = generateSmsCode();
    startResendTimer();

    // Notificação Toast simulando o recebimento do SMS no celular com o código
    showToast(`📱 SMS recebido em ${phone}: Seu código DevCine é ${currentVerificationCode}`, 'warning', 10000);
  }

  if (registerForm) {
    registerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      clearAllErrors();

      const email = regEmailInput.value.trim();
      const username = regUserInput.value.trim();
      const password = regPassInput.value;
      let hasError = false;

      // Validação E-mail
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email) {
        showError(regEmailError, 'Informe seu e-mail.');
        hasError = true;
      } else if (!emailRegex.test(email)) {
        showError(regEmailError, 'Informe um e-mail válido.');
        hasError = true;
      }

      // Validação Usuário
      if (!username) {
        showError(regUserError, 'Informe um nome de usuário.');
        hasError = true;
      } else if (username.length < 3) {
        showError(regUserError, 'O nome de usuário deve ter no mínimo 3 caracteres.');
        hasError = true;
      }

      // Validação Senha
      if (!password) {
        showError(regPassError, 'Crie uma senha.');
        hasError = true;
      } else if (password.length < 6) {
        showError(regPassError, 'A senha deve conter pelo menos 6 caracteres.');
        hasError = true;
      }

      if (hasError) return;

      const cleanUser = username.startsWith('@') ? username : `@${username}`;
      const isAdmin = isSuperAdmin(cleanUser) || isSuperAdmin(email);

      // Feedback no botão
      submitRegBtn.disabled = true;
      const originalText = submitRegBtn.querySelector('.btn-text-content').textContent;
      submitRegBtn.querySelector('.btn-text-content').textContent = 'Criando Conta...';

      setTimeout(async () => {
        submitRegBtn.disabled = false;
        submitRegBtn.querySelector('.btn-text-content').textContent = originalText;

        // Salva a conta registrada na base de dados (localStorage/Supabase)
        await registerUserAccount({ username: cleanUser, email: email, password: password });

        const rememberMe = document.getElementById('remember-me')?.checked;
        const sessionPayload = JSON.stringify({
          username: cleanUser,
          email: email,
          role: isAdmin ? 'super_admin' : 'user',
          isSuperAdmin: isAdmin,
          isLoggedIn: true
        });

        if (rememberMe) {
          localStorage.setItem('devcine_user', sessionPayload);
          localStorage.setItem('lexcine_user', sessionPayload);
          sessionStorage.removeItem('devcine_user');
          sessionStorage.removeItem('lexcine_user');
        } else {
          sessionStorage.setItem('devcine_user', sessionPayload);
          sessionStorage.setItem('lexcine_user', sessionPayload);
          localStorage.removeItem('devcine_user');
          localStorage.removeItem('lexcine_user');
        }

        showToast(`🎉 Conta criada com sucesso! Bem-vindo(a), ${cleanUser}!`, 'success');

        setTimeout(() => {
          window.location.href = 'dashboard.html';
        }, 800);
      }, 650);
    });
  }

  // --------------------------------------------------------------------------
  // Gerenciamento dos Campos OTP (6 Dígitos)
  // --------------------------------------------------------------------------
  otpInputs.forEach((input, idx) => {
    input.addEventListener('input', (e) => {
      const val = e.target.value.replace(/\D/g, '');
      e.target.value = val ? val.slice(-1) : '';

      if (val && idx < otpInputs.length - 1) {
        otpInputs[idx + 1].focus();
      }

      // Se todos estiverem preenchidos, aciona verificação automática
      checkOtpCompleteness();
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !input.value && idx > 0) {
        otpInputs[idx - 1].focus();
      }
    });

    // Suporte a colar o código completo de 6 dígitos
    input.addEventListener('paste', (e) => {
      e.preventDefault();
      const pasted = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '');
      if (pasted.length >= 6) {
        otpInputs.forEach((digitInput, i) => {
          digitInput.value = pasted[i] || '';
        });
        if (otpInputs[5]) otpInputs[5].focus();
        checkOtpCompleteness();
      }
    });
  });

  function getEnteredOtp() {
    let code = '';
    otpInputs.forEach((input) => (code += input.value.trim()));
    return code;
  }

  function checkOtpCompleteness() {
    if (getEnteredOtp().length === 6) {
      verifyAndCompleteRegistration();
    }
  }

  function verifyAndCompleteRegistration() {
    clearAllErrors();
    const entered = getEnteredOtp();

    if (entered.length < 6) {
      showError(otpError, 'Por favor, digite todos os 6 dígitos do código.');
      return;
    }

    if (entered !== currentVerificationCode) {
      showError(otpError, 'Código incorreto. Confira o código no SMS recebido.');
      return;
    }

    // Código correto: Concluir Cadastro
    btnConfirmOtp.disabled = true;
    btnConfirmOtp.querySelector('.btn-text-content').textContent = 'Confirmando...';

    setTimeout(() => {
      btnConfirmOtp.disabled = false;
      btnConfirmOtp.querySelector('.btn-text-content').textContent = 'Confirmar Código';

      const cleanUser = registeredUserData.username.startsWith('@')
        ? registeredUserData.username
        : `@${registeredUserData.username}`;

      userDisplayName.textContent = cleanUser;
      userAvatarInitials.textContent = cleanUser.replace('@', '').charAt(0).toUpperCase() || 'L';
      verifiedPhoneText.textContent = `Celular verificado: ${registeredUserData.phone}`;

      // Salva sessão para o Dashboard OMDb
      const sessionObj = JSON.stringify({
        username: cleanUser,
        phone: registeredUserData.phone,
        email: registeredUserData.email,
        isLoggedIn: true
      });
      localStorage.setItem('devcine_user', sessionObj);
      localStorage.setItem('lexcine_user', sessionObj);

      authTitleText.textContent = 'Conta Ativa';
      authSubText.textContent = 'Seu acesso ao DevCine foi liberado com sucesso!';

      showToast(`🎉 Celular confirmado! Entrando no DevCine...`, 'success');

      setTimeout(() => {
        window.location.href = 'dashboard.html';
      }, 850);
    }, 600);
  }

  if (btnConfirmOtp) {
    btnConfirmOtp.addEventListener('click', verifyAndCompleteRegistration);
  }

  // Reenviar código
  if (btnResendOtp) {
    btnResendOtp.addEventListener('click', () => {
      if (!btnResendOtp.disabled) {
        sendSmsCode(registeredUserData.phone);
        showToast('Código reenviado com sucesso via SMS!', 'info');
      }
    });
  }

  // Voltar e alterar telefone
  if (btnChangePhone) {
    btnChangePhone.addEventListener('click', () => {
      verificationStep.classList.add('hidden');
      registerForm.classList.remove('hidden');
      authTitleText.textContent = 'Criar Conta no DevCine';
      authSubText.textContent = 'Altere seu número de celular e solicite novo código';
      if (regPhoneInput) regPhoneInput.focus();
    });
  }

  // --------------------------------------------------------------------------
  // Logout
  // --------------------------------------------------------------------------
  const btnLogout = document.getElementById('btn-logout');
  if (btnLogout) {
    btnLogout.addEventListener('click', () => {
      localStorage.removeItem('devcine_user');
      sessionStorage.removeItem('devcine_user');
      localStorage.removeItem('lexcine_user');
      sessionStorage.removeItem('lexcine_user');
      if (authLoggedInState) authLoggedInState.classList.add('hidden');
      if (authTabsContainer) authTabsContainer.classList.remove('hidden');
      switchTab('login');
      if (usernameInput) usernameInput.value = '';
      if (passwordInput) passwordInput.value = '';
      showToast('Sessão encerrada com sucesso! Você saiu da conta.', 'info');
    });
  }

  // --------------------------------------------------------------------------
  // Logins Sociais e Esqueci Senha
  // --------------------------------------------------------------------------
  const btnGoogle = document.getElementById('btn-social-google');
  const btnGithub = document.getElementById('btn-social-github');
  const forgotBtn = document.getElementById('btn-forgot-password');

  if (btnGoogle) {
    btnGoogle.addEventListener('click', () => {
      showToast('Por favor, crie sua conta digitando e-mail e senha na aba "Criar Conta".', 'info', 5000);
      switchTab('register');
    });
  }

  if (btnGithub) {
    btnGithub.addEventListener('click', () => {
      showToast('Por favor, crie sua conta digitando e-mail e senha na aba "Criar Conta".', 'info', 5000);
      switchTab('register');
    });
  }

  if (forgotBtn) {
    forgotBtn.addEventListener('click', (e) => {
      e.preventDefault();
      showToast('📧 Link de recuperação de senha enviado ao e-mail cadastrado.', 'warning');
    });
  }

  // ==========================================================================
  // BLOGFILM - Comunidade & Comentários de Cinema
  // ==========================================================================
  // Pool de fotos de perfil realistas de alta qualidade e mapeamento de personas
  const RANDOM_AVATARS_POOL = [
    'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&h=150&q=80',
    'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&h=150&q=80',
    'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=150&h=150&q=80',
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&h=150&q=80',
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&h=150&q=80',
    'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=150&h=150&q=80',
    'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=150&h=150&q=80',
    'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=150&h=150&q=80',
    'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=150&h=150&q=80',
    'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=150&h=150&q=80',
    'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=150&h=150&q=80',
    'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=150&h=150&q=80'
  ];

  const PREDEFINED_USER_AVATARS = {
    'lucas_scifi': 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&h=150&q=80',
    'mariana_cine': 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&h=150&q=80',
    'pedrofilmes': 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=150&h=150&q=80',
    'beatriz_review': 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&h=150&q=80',
    'diegosilva': 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&h=150&q=80',
    'cine_nerd': 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&h=150&q=80',
    'rodrigo_k': 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=150&h=150&q=80'
  };

  function getAuthorAvatar(authorUsername) {
    if (!authorUsername) return RANDOM_AVATARS_POOL[0];
    const clean = String(authorUsername).replace('@', '').trim().toLowerCase();
    if (PREDEFINED_USER_AVATARS[clean]) {
      return PREDEFINED_USER_AVATARS[clean];
    }
    let hash = 0;
    for (let i = 0; i < clean.length; i++) {
      hash = (hash << 5) - hash + clean.charCodeAt(i);
      hash |= 0;
    }
    const index = Math.abs(hash) % RANDOM_AVATARS_POOL.length;
    return RANDOM_AVATARS_POOL[index];
  }

  const INITIAL_BLOG_POSTS = [
    {
      id: 'post-1',
      author: '@Lucas_SciFi',
      avatarLetter: 'L',
      avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&h=150&q=80',
      movie: 'Interestelar',
      category: 'teoria',
      categoryLabel: '🧠 Teoria & Enredo',
      title: 'A dimensão do tempo e o amor no final de Interestelar',
      content: 'Depois de rever pela terceira vez, percebi como a fala da Dra. Brand sobre o amor transcender dimensões de tempo e espaço não é apenas poética, mas é a chave que guia Cooper dentro do tesserato criado pela humanidade do futuro. O que vocês acham dessa interpretação?',
      likes: 42,
      liked: false,
      timestamp: 'Há 25 minutos',
      comments: [
        {
          id: 'c-1-1',
          author: '@Mariana_Cine',
          avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&h=150&q=80',
          text: 'Totalmente de acordo! Muita gente achou sentimental demais, mas é o ápice da jornada emocional de Cooper e Murph.',
          timestamp: 'Há 18 minutos'
        },
        {
          id: 'c-1-2',
          author: '@PedroFilmes',
          avatarUrl: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=150&h=150&q=80',
          text: 'A trilha sonora do Hans Zimmer quando ele transmite as coordenadas pelo relógio me arrepia até hoje!',
          timestamp: 'Há 10 minutos'
        }
      ]
    },
    {
      id: 'post-2',
      author: '@Beatriz_Review',
      avatarLetter: 'B',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&h=150&q=80',
      movie: 'Duna: Parte 2',
      category: 'critica',
      categoryLabel: '⭐ Crítica',
      title: 'Duna 2 redefiniu o padrão de ficção científica cinematográfica',
      content: 'O design de som na cena em que Paul monta o verme gigante de areia no deserto de Arrakis fez a sala inteira tremer. Denis Villeneuve conseguiu adaptar uma obra dita infilmável com perfeição visual e ritmo impecável. Nota 10/10.',
      likes: 58,
      liked: false,
      timestamp: 'Há 1 hora',
      comments: [
        {
          id: 'c-2-1',
          author: '@DiegoSilva',
          avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&h=150&q=80',
          text: 'A atuação do Austin Butler como Feyd-Rautha também roubou a cena no combate de gladiadores.',
          timestamp: 'Há 40 minutos'
        }
      ]
    },
    {
      id: 'post-3',
      author: '@Cine_Nerd',
      avatarLetter: 'C',
      avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&h=150&q=80',
      movie: 'Se7en: Os Sete Crimes',
      category: 'debate',
      categoryLabel: '🔥 Debate Aberto',
      title: 'Qual foi o pecado capital mais bem construído pelo assassino John Doe?',
      content: 'A preparação para a \'Inveja\' e a \'Ira\' no clímax do deserto eleva o filme a outro patamar. Como um suspense consegue se sustentar por quase 30 anos sem perder a capacidade de chocar?',
      likes: 31,
      liked: false,
      timestamp: 'Há 3 horas',
      comments: [
        {
          id: 'c-3-1',
          author: '@Rodrigo_K',
          avatarUrl: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=150&h=150&q=80',
          text: 'A fotografia sombria e chuvosa do Darius Khondji cria uma atmosfera de decadência inesquecível.',
          timestamp: 'Há 2 horas'
        }
      ]
    }
  ];

  function getBlogPosts() {
    let posts;
    try {
      const stored = localStorage.getItem('lexcine_blog_posts');
      posts = stored ? JSON.parse(stored) : INITIAL_BLOG_POSTS;
    } catch {
      posts = INITIAL_BLOG_POSTS;
    }

    // Migração transparente: garante que posts e comentários em cache recebam foto de perfil
    let needsUpdate = false;
    posts.forEach((p) => {
      if (!p.avatarUrl) {
        p.avatarUrl = getAuthorAvatar(p.author);
        needsUpdate = true;
      }
      if (p.comments && Array.isArray(p.comments)) {
        p.comments.forEach((c) => {
          if (!c.avatarUrl) {
            c.avatarUrl = getAuthorAvatar(c.author);
            needsUpdate = true;
          }
        });
      }
    });

    if (needsUpdate) {
      try {
        localStorage.setItem('lexcine_blog_posts', JSON.stringify(posts));
      } catch {}
    }

    return posts;
  }

  function saveBlogPosts(posts) {
    localStorage.setItem('lexcine_blog_posts', JSON.stringify(posts));
    updateBlogStats(posts);
  }

  function updateBlogStats(posts) {
    const statTopics = document.getElementById('stat-total-topics');
    const statComments = document.getElementById('stat-total-comments');

    if (statTopics) statTopics.textContent = posts.length;
    if (statComments) {
      const totalComments = posts.reduce((sum, p) => sum + (p.comments ? p.comments.length : 0), 0);
      statComments.textContent = totalComments;
    }
  }

  const blogfilmFeed = document.getElementById('blogfilm-feed');
  const blogfilmForm = document.getElementById('blogfilm-form');
  const blogAuthorInput = document.getElementById('blog-author-name');
  const blogMovieInput = document.getElementById('blog-movie-target');
  const blogCategorySelect = document.getElementById('blog-category');
  const blogTitleInput = document.getElementById('blog-title');
  const blogContentInput = document.getElementById('blog-content');
  const blogSearchInput = document.getElementById('blog-search-input');
  const blogFilterBtns = document.querySelectorAll('.blog-filter-btn');

  let currentBlogFilter = 'all';
  let currentBlogSearch = '';

  // Preenche autor se usuário já tiver login salvo
  try {
    const userSession = JSON.parse(localStorage.getItem('lexcine_user'));
    if (userSession && userSession.username && blogAuthorInput) {
      blogAuthorInput.value = userSession.username;
    }
  } catch {}

  function renderBlogFeed() {
    if (!blogfilmFeed) return;

    const posts = getBlogPosts();
    updateBlogStats(posts);

    let filtered = posts;

    if (currentBlogFilter !== 'all') {
      filtered = filtered.filter((p) => p.category === currentBlogFilter);
    }

    if (currentBlogSearch.trim() !== '') {
      const q = currentBlogSearch.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.movie.toLowerCase().includes(q) ||
          p.author.toLowerCase().includes(q) ||
          p.content.toLowerCase().includes(q)
      );
    }

    if (filtered.length === 0) {
      blogfilmFeed.innerHTML = `
        <div class="glass-panel" style="padding: 2.5rem; text-align: center; border-radius: var(--radius-lg);">
          <span style="font-size: 2.2rem; display: block; margin-bottom: 0.5rem;">🎬</span>
          <h4 style="font-size: 1.15rem; color: #fff; margin-bottom: 0.35rem;">Nenhuma discussão encontrada</h4>
          <p style="font-size: 0.88rem; color: var(--text-muted);">Seja o primeiro a iniciar um debate com esse filtro acima!</p>
        </div>
      `;
      return;
    }

    blogfilmFeed.innerHTML = filtered
      .map((post) => {
        const categoryMap = {
          debate: { label: '🔥 Debate', class: 'badge-cat-debate' },
          teoria: { label: '🧠 Teoria', class: 'badge-cat-teoria' },
          critica: { label: '⭐ Crítica', class: 'badge-cat-critica' },
          recomendacao: { label: '🍿 Recomendação', class: 'badge-cat-recomendacao' }
        };
        const catInfo = categoryMap[post.category] || { label: 'Geral', class: 'badge-cat-debate' };
        const comments = post.comments || [];

        const commentsHtml = comments
          .map(
            (c) => {
              const letter = ((c.author || '@').replace('@', '').charAt(0) || 'U').toUpperCase();
              const avatar = c.avatarUrl || getAuthorAvatar(c.author);
              return `
          <div class="comment-item">
            <div class="comment-avatar">
              <img src="${avatar}" alt="${c.author}" loading="lazy" onerror="this.style.display='none';">
              <span class="avatar-letter">${letter}</span>
            </div>
            <div class="comment-body">
              <strong>${c.author}</strong>
              <small>${c.timestamp || 'Agora'}</small>
              <p>${c.text}</p>
            </div>
          </div>
        `;
            }
          )
          .join('');

        const postLetter = post.avatarLetter || ((post.author || '@').replace('@', '').charAt(0) || 'C').toUpperCase();
        const postAvatar = post.avatarUrl || getAuthorAvatar(post.author);

        return `
        <article class="blog-post-card" data-post-id="${post.id}">
          <div class="post-card-header">
            <div class="post-author-block">
              <div class="post-avatar">
                <img src="${postAvatar}" alt="${post.author}" loading="lazy" onerror="this.style.display='none';">
                <span class="avatar-letter">${postLetter}</span>
              </div>
              <div class="post-author-info">
                <strong>${post.author}</strong>
                <small>${post.timestamp}</small>
              </div>
            </div>
            <div class="post-badges-wrap">
              <span class="post-badge-movie">🎬 ${post.movie}</span>
              <span class="post-badge-cat ${catInfo.class}">${catInfo.label}</span>
            </div>
          </div>

          <h3 class="post-card-title">${post.title}</h3>
          <p class="post-card-content">${post.content}</p>

          <div class="post-card-actions">
            <div class="actions-left">
              <button type="button" class="post-action-btn btn-like ${post.liked ? 'liked' : ''}" data-action="like" data-id="${post.id}">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="${post.liked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                </svg>
                <span>${post.likes || 0}</span>
              </button>

              <button type="button" class="post-action-btn btn-toggle-comments" data-action="toggle-comments" data-id="${post.id}">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                </svg>
                <span>${comments.length} Comentários</span>
              </button>
            </div>

            <button type="button" class="post-action-btn btn-share" data-action="share" data-id="${post.id}" title="Compartilhar discussão">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="18" cy="5" r="3"></circle>
                <circle cx="6" cy="12" r="3"></circle>
                <circle cx="18" cy="19" r="3"></circle>
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
              </svg>
              <span>Compartilhar</span>
            </button>
          </div>

          <!-- Comentários -->
          <div class="post-comments-area" id="comments-${post.id}">
            <div class="comments-list">
              ${commentsHtml || '<p style="font-size:0.82rem; color:var(--text-muted); margin-bottom:0.75rem;">Nenhum comentário ainda. Seja o primeiro a comentar!</p>'}
            </div>
            
            <form class="add-comment-box" data-post-id="${post.id}">
              <input type="text" class="add-comment-input" placeholder="Escreva seu comentário sobre este filme..." required>
              <button type="submit" class="btn btn-primary btn-sm" style="border-radius: var(--radius-pill); padding: 0.5rem 1.1rem;">
                Comentar
              </button>
            </form>
          </div>
        </article>
      `;
      })
      .join('');

    attachBlogFeedListeners();
  }

  function attachBlogFeedListeners() {
    if (!blogfilmFeed) return;

    // Likes
    blogfilmFeed.querySelectorAll('.btn-like').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const posts = getBlogPosts();
        const post = posts.find((p) => p.id === id);
        if (!post) return;

        post.liked = !post.liked;
        post.likes = post.liked ? (post.likes || 0) + 1 : Math.max(0, (post.likes || 1) - 1);
        saveBlogPosts(posts);
        renderBlogFeed();
      });
    });

    // Compartilhar
    blogfilmFeed.querySelectorAll('.btn-share').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const url = `${window.location.origin}${window.location.pathname}#${id}`;
        navigator.clipboard?.writeText(url).catch(() => {});
        showToast('🔗 Link da discussão copiado para a área de transferência!', 'success');
      });
    });

    // Adicionar Comentário
    blogfilmFeed.querySelectorAll('.add-comment-box').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const postId = form.getAttribute('data-post-id');
        const input = form.querySelector('.add-comment-input');
        const text = input ? input.value.trim() : '';

        if (!text) return;

        let userAuthor = '@cinefilo';
        try {
          const userSession = JSON.parse(localStorage.getItem('lexcine_user'));
          if (userSession && userSession.username) userAuthor = userSession.username;
        } catch {}

        if (blogAuthorInput && blogAuthorInput.value.trim()) {
          userAuthor = blogAuthorInput.value.trim();
        }

        const posts = getBlogPosts();
        const post = posts.find((p) => p.id === postId);
        if (!post) return;

        if (!post.comments) post.comments = [];

        const authorFormatted = userAuthor.startsWith('@') ? userAuthor : `@${userAuthor}`;
        post.comments.push({
          id: `c-${Date.now()}`,
          author: authorFormatted,
          avatarUrl: getAuthorAvatar(authorFormatted),
          text,
          timestamp: 'Agora'
        });

        saveBlogPosts(posts);
        showToast('💬 Comentário publicado na discussão!', 'success');
        renderBlogFeed();
      });
    });
  }

  // Envio de Novo Post
  if (blogfilmForm) {
    blogfilmForm.addEventListener('submit', (e) => {
      e.preventDefault();

      let author = blogAuthorInput.value.trim();
      if (!author.startsWith('@')) author = `@${author}`;

      const movie = blogMovieInput.value.trim();
      const category = blogCategorySelect.value;
      const title = blogTitleInput.value.trim();
      const content = blogContentInput.value.trim();

      if (!author || !movie || !title || !content) {
        showToast('Por favor, preencha todos os campos da discussão.', 'warning');
        return;
      }

      const posts = getBlogPosts();
      const newPost = {
        id: `post-${Date.now()}`,
        author,
        avatarLetter: author.replace('@', '').charAt(0).toUpperCase() || 'C',
        avatarUrl: getAuthorAvatar(author),
        movie,
        category,
        title,
        content,
        likes: 1,
        liked: true,
        timestamp: 'Agora',
        comments: []
      };

      posts.unshift(newPost);
      saveBlogPosts(posts);

      // Limpa formulário
      blogTitleInput.value = '';
      blogContentInput.value = '';

      showToast('🚀 Seu tópico foi publicado no BlogFilm com sucesso!', 'success');
      renderBlogFeed();

      // Rola suavemente até o feed
      const firstCard = blogfilmFeed.querySelector('.blog-post-card');
      if (firstCard) {
        firstCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }

  // Filtros de Categoria
  blogFilterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      blogFilterBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currentBlogFilter = btn.getAttribute('data-filter') || 'all';
      renderBlogFeed();
    });
  });

  // Busca em tempo real
  if (blogSearchInput) {
    blogSearchInput.addEventListener('input', (e) => {
      currentBlogSearch = e.target.value;
      renderBlogFeed();
    });
  }

  // Filmes em destaque na sidebar filtram automaticamente
  document.querySelectorAll('.trending-item').forEach((item) => {
    item.addEventListener('click', () => {
      const movie = item.getAttribute('data-movie');
      if (movie && blogSearchInput) {
        blogSearchInput.value = movie;
        currentBlogSearch = movie;
        renderBlogFeed();
        blogfilmFeed?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        showToast(`🔍 Filtrando discussões sobre "${movie}"`, 'info');
      }
    });
  });

  // Render inicial do BlogFilm
  renderBlogFeed();

  // --------------------------------------------------------------------------
  // Notificações Toast
  // --------------------------------------------------------------------------
  function showToast(message, type = 'info', duration = 3500) {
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
});
