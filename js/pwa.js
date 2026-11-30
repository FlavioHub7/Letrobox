/**
 * DEVCINE PWA Manager
 * Gerencia Service Worker, Instalação (Web/Mobile/Desktop) e Detecção de Status de Conexão
 */

let deferredPrompt = null;

// 1. Registro do Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then((reg) => {
        // Verifica se há uma atualização disponível
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                showPwaUpdateToast();
              }
            });
          }
        });
      })
      .catch((err) => {
        console.warn('[DevCine PWA] Service Worker não registrado:', err);
      });
  });
}

// 2. Interceptação do Evento de Instalação (Chrome, Edge, Android, Opera)
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  showInstallPrompts();
});

// 3. App Instalado com Sucesso
window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  showInstallPrompts();
  if (typeof showToast === 'function') {
    showToast('🎉 DevCine instalado com sucesso na sua tela inicial!', 'success');
  }
});

// 4. Detecção de Conexão Online / Offline
window.addEventListener('online', () => {
  showConnectionToast(true);
});

window.addEventListener('offline', () => {
  showConnectionToast(false);
});

function showConnectionToast(isOnline) {
  let toast = document.getElementById('pwa-connection-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'pwa-connection-toast';
    toast.className = 'pwa-conn-toast';
    document.body.appendChild(toast);
  }

  if (isOnline) {
    toast.innerHTML = `
      <span class="pwa-toast-dot online"></span>
      <span>Conexão restabelecida! Sincronizando catálogo...</span>
    `;
    toast.classList.add('is-online', 'show');
    toast.classList.remove('is-offline');
    setTimeout(() => toast.classList.remove('show'), 3500);
  } else {
    toast.innerHTML = `
      <span class="pwa-toast-dot offline"></span>
      <span>Você está offline. Operando com dados salvos.</span>
    `;
    toast.classList.add('is-offline', 'show');
    toast.classList.remove('is-online');
  }
}

function showPwaUpdateToast() {
  let updateToast = document.getElementById('pwa-update-toast');
  if (updateToast) return;

  updateToast = document.createElement('div');
  updateToast.id = 'pwa-update-toast';
  updateToast.className = 'pwa-update-bar';
  updateToast.innerHTML = `
    <div class="pwa-update-content">
      <span>✨ Uma nova versão do DevCine está pronta!</span>
      <button id="pwa-btn-reload" class="btn-pwa-reload">Atualizar Agora</button>
    </div>
  `;
  document.body.appendChild(updateToast);

  document.getElementById('pwa-btn-reload')?.addEventListener('click', () => {
    window.location.reload();
  });
}

// 5. Exibição dos Botões e Banners de Instalação
function showInstallPrompts() {
  const installButtons = document.querySelectorAll('.btn-install-app, #btn-install-pwa');
  installButtons.forEach((btn) => {
    btn.style.display = 'inline-flex';
    if (!btn.dataset.pwaBound) {
      btn.dataset.pwaBound = 'true';
      btn.addEventListener('click', handleInstallClick);
    }
  });

  const banner = document.getElementById('pwa-install-banner');
  if (banner && !isStandalone()) {
    banner.classList.remove('hidden');
    banner.style.display = 'flex';
  }
}

// 6. Manipulador do Clique de Instalação
export async function handleInstallClick() {
  // Se o navegador já disponibilizou o prompt nativo (Chrome / Edge / Android)
  if (deferredPrompt) {
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      deferredPrompt = null;
    }
    return;
  }

  // Se estiver no iOS Safari
  const isIos = /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());
  if (isIos) {
    showIosInstallModal();
    return;
  }

  // Se já estiver rodando dentro do aplicativo independente (Standalone)
  if (isStandalone()) {
    showAlreadyInstalledModal();
    return;
  }

  // Se estiver no Desktop / navegador comum sem prompt automático
  showDesktopInstallGuide();
}

// Verifica se está rodando no modo aplicativo independente (PWA Standalone)
export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

// Modal informativo quando o usuário já está dentro do App instalado
function showAlreadyInstalledModal() {
  let modal = document.getElementById('installed-app-modal');
  if (modal) modal.remove();

  modal = document.createElement('div');
  modal.id = 'installed-app-modal';
  modal.className = 'pwa-guide-modal-backdrop';
  modal.innerHTML = `
    <div class="pwa-guide-modal">
      <button class="pwa-guide-close" id="installed-guide-close">&times;</button>
      <div class="pwa-guide-icon">🎬</div>
      <h3>Você já está no Aplicativo!</h3>
      <p>O <strong>DevCine</strong> já está instalado e rodando nesta janela dedicada de alta performance.</p>
      
      <div class="pwa-guide-steps" style="margin-bottom: 1.25rem;">
        <p style="margin: 0 0 0.5rem 0; font-weight: 700; color: #fbbf24;">Instalar em outros dispositivos:</p>
        <ul style="padding-left: 1.2rem; margin: 0; color: #cbd5e1; font-size: 0.86rem; line-height: 1.6;">
          <li><strong>Android:</strong> Abra no Chrome e toque no menu (⋮) &gt; "Instalar aplicativo".</li>
          <li><strong>iPhone / iPad:</strong> No Safari, toque em Compartilhar e "Adicionar à Tela de Início".</li>
          <li><strong>Outro PC:</strong> Abra no Chrome/Edge e clique no ícone de instalar na barra de URL.</li>
        </ul>
      </div>

      <div style="display: flex; gap: 10px; flex-direction: column;">
        <button class="pwa-guide-ok" id="btn-copy-install-link" style="background: linear-gradient(135deg, #10b981, #059669); color: #fff;">
          🔗 Copiar Link de Instalação
        </button>
        <button class="pwa-guide-ok" id="installed-guide-ok" style="background: rgba(255, 255, 255, 0.08); color: #cbd5e1; border: 1px solid rgba(255, 255, 255, 0.12);">
          Fechar
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  document.getElementById('installed-guide-close')?.addEventListener('click', () => modal.remove());
  document.getElementById('installed-guide-ok')?.addEventListener('click', () => modal.remove());
  
  const copyBtn = document.getElementById('btn-copy-install-link');
  copyBtn?.addEventListener('click', () => {
    navigator.clipboard.writeText(window.location.origin).then(() => {
      copyBtn.innerText = '✅ Link copiado para a área de transferência!';
      setTimeout(() => {
        if (copyBtn) copyBtn.innerText = '🔗 Copiar Link de Instalação';
      }, 3000);
    });
  });

  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
}

// Modal com instruções para iPhone / iPad (Safari)
function showIosInstallModal() {
  let modal = document.getElementById('ios-install-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'ios-install-modal';
    modal.className = 'pwa-guide-modal-backdrop';
    modal.innerHTML = `
      <div class="pwa-guide-modal">
        <button class="pwa-guide-close" id="ios-guide-close">&times;</button>
        <div class="pwa-guide-icon">📲</div>
        <h3>Instalar DevCine no iPhone / iPad</h3>
        <p>Siga os dois passos abaixo no Safari:</p>
        <ol class="pwa-guide-steps">
          <li>Toque no botão <strong>Compartilhar</strong> (ícone de quadrado com seta para cima na barra do Safari).</li>
          <li>Role para baixo e selecione <strong>"Adicionar à Tela de Início"</strong> (ícone de +).</li>
        </ol>
        <button class="pwa-guide-ok" id="ios-guide-ok">Entendi!</button>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('ios-guide-close')?.addEventListener('click', () => modal.remove());
    document.getElementById('ios-guide-ok')?.addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });
  }
}

// Guia de instalação para Desktop / Outros
function showDesktopInstallGuide() {
  let modal = document.getElementById('desktop-install-modal');
  if (modal) modal.remove();

  modal = document.createElement('div');
  modal.id = 'desktop-install-modal';
  modal.className = 'pwa-guide-modal-backdrop';
  modal.innerHTML = `
    <div class="pwa-guide-modal">
      <button class="pwa-guide-close" id="desktop-guide-close">&times;</button>
      <div class="pwa-guide-icon">💻</div>
      <h3>Instalar DevCine no Computador</h3>
      <p>Você pode instalar o DevCine como aplicativo no seu navegador (Chrome, Edge ou Brave):</p>
      <ol class="pwa-guide-steps">
        <li>Clique no ícone de <strong>instalar aplicativo</strong> (ícone de monitor ou "+" no canto direito da barra de endereços).</li>
        <li>Ou abra o menu de 3 pontinhos (⋮) do navegador e selecione <strong>"Instalar DevCine..."</strong>.</li>
      </ol>
      <div style="display: flex; gap: 10px; flex-direction: column;">
        <button class="pwa-guide-ok" id="btn-copy-desktop-link" style="background: linear-gradient(135deg, #10b981, #059669); color: #fff;">
          🔗 Copiar Link do Site
        </button>
        <button class="pwa-guide-ok" id="desktop-guide-ok" style="background: rgba(255, 255, 255, 0.08); color: #cbd5e1; border: 1px solid rgba(255, 255, 255, 0.12);">
          Entendido!
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  document.getElementById('desktop-guide-close')?.addEventListener('click', () => modal.remove());
  document.getElementById('desktop-guide-ok')?.addEventListener('click', () => modal.remove());
  
  const copyBtn = document.getElementById('btn-copy-desktop-link');
  copyBtn?.addEventListener('click', () => {
    navigator.clipboard.writeText(window.location.origin).then(() => {
      copyBtn.innerText = '✅ Link copiado!';
      setTimeout(() => {
        if (copyBtn) copyBtn.innerText = '🔗 Copiar Link do Site';
      }, 3000);
    });
  });

  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
}

// Inicializa verificação ao carregar o DOM
document.addEventListener('DOMContentLoaded', () => {
  // Configura botões de instalação para ficarem sempre ativos e visíveis
  showInstallPrompts();
});

