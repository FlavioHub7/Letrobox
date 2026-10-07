/**
 * LEXCINE - Core Application Logic
 * Automatic Cinematic Wallpaper Slideshow, Registration with Phone SMS Verification
 */

document.addEventListener('DOMContentLoaded', () => {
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
      authTitleText.textContent = 'Entrar no LexCine';
      authSubText.textContent = 'Acesse sua conta para avaliar e favoritar filmes';
    } else {
      tabRegister.classList.add('active');
      tabLogin.classList.remove('active');
      registerForm.classList.remove('hidden');
      loginForm.classList.add('hidden');
      authTitleText.textContent = 'Criar Conta no LexCine';
      authSubText.textContent = 'Preencha seus dados para receber o código de ativação';
    }
  }

  if (tabLogin && tabRegister) {
    tabLogin.addEventListener('click', () => switchTab('login'));
    tabRegister.addEventListener('click', () => switchTab('register'));
  }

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
  const userDisplayName = document.getElementById('user-display-name');
  const userAvatarInitials = document.getElementById('user-avatar-initials');
  const verifiedPhoneText = document.getElementById('verified-phone-text');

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

      if (hasError) return;

      submitLoginBtn.disabled = true;
      const originalText = submitLoginBtn.querySelector('.btn-text-content').textContent;
      submitLoginBtn.querySelector('.btn-text-content').textContent = 'Conectando ao LexCine...';

      setTimeout(() => {
        submitLoginBtn.disabled = false;
        submitLoginBtn.querySelector('.btn-text-content').textContent = originalText;

        const cleanName = user.startsWith('@') ? user : `@${user}`;
        userDisplayName.textContent = cleanName;
        userAvatarInitials.textContent = cleanName.replace('@', '').charAt(0).toUpperCase() || 'L';
        verifiedPhoneText.textContent = 'Conta conectada';

        // Salva sessão para o Dashboard OMDb
        localStorage.setItem('lexcine_user', JSON.stringify({
          username: cleanName,
          isLoggedIn: true
        }));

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
    showToast(`📱 SMS recebido em ${phone}: Seu código LexCine é ${currentVerificationCode}`, 'warning', 10000);
  }

  if (registerForm) {
    registerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      clearAllErrors();

      const email = regEmailInput.value.trim();
      const username = regUserInput.value.trim();
      const phone = regPhoneInput.value.trim();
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

      // Validação Celular
      const rawPhone = phone.replace(/\D/g, '');
      if (!phone) {
        showError(regPhoneError, 'Informe seu número de celular com DDD.');
        hasError = true;
      } else if (rawPhone.length < 10 || rawPhone.length > 11) {
        showError(regPhoneError, 'Número de celular inválido. Digite DDD + 9 dígitos.');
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

      // Armazena dados cadastrais
      registeredUserData = { email, username, phone, password };

      // Feedback no botão
      submitRegBtn.disabled = true;
      const originalText = submitRegBtn.querySelector('.btn-text-content').textContent;
      submitRegBtn.querySelector('.btn-text-content').textContent = 'Enviando SMS...';

      setTimeout(() => {
        submitRegBtn.disabled = false;
        submitRegBtn.querySelector('.btn-text-content').textContent = originalText;

        // Troca para o passo de verificação SMS
        registerForm.classList.add('hidden');
        verificationStep.classList.remove('hidden');

        verifyPhoneDisplay.textContent = phone;
        authTitleText.textContent = 'Verificação de Segurança';
        authSubText.textContent = 'Digite o código enviado para o seu celular';

        // Limpa campos OTP e foca no primeiro
        otpInputs.forEach((input) => (input.value = ''));
        if (otpInputs[0]) otpInputs[0].focus();

        // Envia o código via SMS
        sendSmsCode(phone);
      }, 700);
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
      localStorage.setItem('lexcine_user', JSON.stringify({
        username: cleanUser,
        phone: registeredUserData.phone,
        email: registeredUserData.email,
        isLoggedIn: true
      }));

      authTitleText.textContent = 'Conta Ativa';
      authSubText.textContent = 'Seu acesso ao LexCine foi liberado com sucesso!';

      showToast(`🎉 Celular confirmado! Entrando no LexCine...`, 'success');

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
      authTitleText.textContent = 'Criar Conta no LexCine';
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
      authLoggedInState.classList.add('hidden');
      loginForm.classList.remove('hidden');
      switchTab('login');
      if (usernameInput) usernameInput.value = '';
      if (passwordInput) passwordInput.value = '';
      showToast('Você saiu da sua conta no LexCine.', 'info');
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
      showToast('Conectando via Google Auth...', 'info');
      setTimeout(() => {
        localStorage.setItem('lexcine_user', JSON.stringify({ username: '@cinefilo_google', isLoggedIn: true }));
        showToast('Login com Google concluído! Abrindo catálogo...', 'success');
        setTimeout(() => { window.location.href = 'dashboard.html'; }, 700);
      }, 600);
    });
  }

  if (btnGithub) {
    btnGithub.addEventListener('click', () => {
      showToast('Conectando via GitHub...', 'info');
      setTimeout(() => {
        localStorage.setItem('lexcine_user', JSON.stringify({ username: '@dev_cinefilo', isLoggedIn: true }));
        showToast('Login com GitHub concluído! Abrindo catálogo...', 'success');
        setTimeout(() => { window.location.href = 'dashboard.html'; }, 700);
      }, 600);
    });
  }

  if (forgotBtn) {
    forgotBtn.addEventListener('click', (e) => {
      e.preventDefault();
      showToast('📧 Link de recuperação de senha enviado ao e-mail cadastrado.', 'warning');
    });
  }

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
