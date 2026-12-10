export const title = 'DevCine — Pagamento Pix';
export const bodyClass = 'pay-mobile-body';

export const template = `
  <style>
    body.pay-mobile-body {
      margin: 0;
      min-height: 100vh;
      background:
        radial-gradient(circle at 20% 10%, rgba(16, 185, 129, 0.16), transparent 45%),
        radial-gradient(circle at 85% 90%, rgba(56, 189, 248, 0.12), transparent 50%),
        #0b0e14;
      color: #f8fafc;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1.25rem;
      box-sizing: border-box;
    }

    .pay-card {
      width: 100%;
      max-width: 420px;
      background: rgba(17, 22, 34, 0.92);
      border: 1px solid rgba(255, 255, 255, 0.11);
      border-radius: 26px;
      padding: 1.85rem 1.5rem 1.6rem;
      box-shadow: 0 28px 70px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      backdrop-filter: blur(22px);
      -webkit-backdrop-filter: blur(22px);
    }

    .pay-brand-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 1.4rem;
    }

    .pay-brand {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      font-family: 'Outfit', sans-serif;
      font-weight: 800;
      font-size: 1.15rem;
      letter-spacing: -0.02em;
      color: #ffffff;
    }

    .pay-brand-icon {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: linear-gradient(135deg, #10b981, #059669);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
      box-shadow: 0 6px 18px rgba(16, 185, 129, 0.35);
    }

    .pay-verified-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 0.72rem;
      font-weight: 700;
      color: #34d399;
      background: rgba(16, 185, 129, 0.12);
      border: 1px solid rgba(16, 185, 129, 0.3);
      border-radius: 999px;
      padding: 0.28rem 0.68rem;
    }

    .pay-amount-block {
      text-align: center;
      padding: 1.1rem 0 1.35rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      margin-bottom: 1.25rem;
    }

    .pay-amount-label {
      font-size: 0.78rem;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #94a3b8;
      font-weight: 600;
      margin-bottom: 0.35rem;
    }

    .pay-amount-value {
      font-family: 'Outfit', sans-serif;
      font-size: 2.55rem;
      font-weight: 900;
      letter-spacing: -0.03em;
      color: #ffffff;
      line-height: 1.1;
    }

    .pay-details-list {
      background: rgba(255, 255, 255, 0.035);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 16px;
      padding: 0.95rem 1.05rem;
      display: flex;
      flex-direction: column;
      gap: 0.7rem;
      margin-bottom: 1.45rem;
      font-size: 0.85rem;
    }

    .pay-detail-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
    }

    .pay-detail-row span {
      color: #94a3b8;
    }

    .pay-detail-row strong {
      color: #f1f5f9;
      font-weight: 600;
      text-align: right;
      word-break: break-word;
    }

    .pay-btn-primary {
      width: 100%;
      height: 52px;
      border: none;
      border-radius: 14px;
      background: linear-gradient(135deg, #10b981, #059669);
      color: #ffffff;
      font-family: inherit;
      font-size: 0.98rem;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      box-shadow: 0 12px 28px rgba(16, 185, 129, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.25);
      transition: transform 0.2s ease, filter 0.2s ease;
    }

    .pay-btn-primary:hover {
      transform: translateY(-1px);
      filter: brightness(1.06);
    }

    .pay-btn-primary:disabled {
      opacity: 0.7;
      cursor: wait;
    }

    .pay-btn-secondary {
      width: 100%;
      height: 44px;
      margin-top: 0.65rem;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #cbd5e1;
      font-family: inherit;
      font-size: 0.88rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.2s ease;
    }

    .pay-btn-secondary:hover {
      background: rgba(255, 255, 255, 0.1);
      color: #ffffff;
    }

    .pay-state-box {
      text-align: center;
      padding: 0.75rem 0 0.25rem;
    }

    .pay-success-circle {
      width: 68px;
      height: 68px;
      margin: 0 auto 1rem;
      border-radius: 50%;
      background: rgba(16, 185, 129, 0.16);
      border: 2px solid #10b981;
      color: #34d399;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 0 32px rgba(16, 185, 129, 0.32);
    }

    .pay-cancel-circle {
      width: 64px;
      height: 64px;
      margin: 0 auto 1rem;
      border-radius: 50%;
      background: rgba(244, 63, 94, 0.14);
      border: 2px solid #f43f5e;
      color: #fb7185;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .pay-state-title {
      font-family: 'Outfit', sans-serif;
      font-size: 1.45rem;
      font-weight: 800;
      margin: 0 0 0.4rem;
      color: #ffffff;
    }

    .pay-state-desc {
      font-size: 0.88rem;
      color: #94a3b8;
      line-height: 1.5;
      margin: 0 0 1.25rem;
    }

    .pay-hidden {
      display: none !important;
    }

    .pay-spinner {
      width: 18px;
      height: 18px;
      border: 2.5px solid rgba(255, 255, 255, 0.35);
      border-top-color: #ffffff;
      border-radius: 50%;
      animation: paySpin 0.7s linear infinite;
    }

    @keyframes paySpin {
      to { transform: rotate(360deg); }
    }
  </style>

  <main class="pay-card">
    <div class="pay-brand-row">
      <div class="pay-brand">
        <span class="pay-brand-icon">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 12l10 10 10-10L12 2z"></path><path d="M8 12l3 3 5-5"></path></svg>
        </span>
        <span>DevCine Pay</span>
      </div>
      <span class="pay-verified-pill">
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
        Pix Seguro
      </span>
    </div>

    <!-- Tela 1: Confirmação de Pagamento -->
    <section id="pay-view-confirm">
      <div class="pay-amount-block">
        <div class="pay-amount-label">Valor do Pagamento</div>
        <div class="pay-amount-value" id="pay-amount-display">R$ 25,00</div>
      </div>

      <div class="pay-details-list">
        <div class="pay-detail-row">
          <span>Destinatário</span>
          <strong>DevCine Locadora &amp; Streaming</strong>
        </div>
        <div class="pay-detail-row">
          <span>Conta creditada</span>
          <strong id="pay-user-display">@cinéfilo</strong>
        </div>
        <div class="pay-detail-row">
          <span>Método</span>
          <strong>Pix Instantâneo</strong>
        </div>
        <div class="pay-detail-row">
          <span>Transação</span>
          <strong id="pay-tx-display">DEV-000000</strong>
        </div>
      </div>

      <button type="button" class="pay-btn-primary" id="btn-mobile-confirm-pay">
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
        <span id="btn-mobile-confirm-text">Confirmar Pagamento</span>
      </button>
      <button type="button" class="pay-btn-secondary" id="btn-mobile-cancel-pay">
        Cancelar
      </button>
    </section>

    <!-- Tela 2: Comprovante Aprovado -->
    <section id="pay-view-success" class="pay-state-box pay-hidden">
      <div class="pay-success-circle">
        <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
      </div>
      <h1 class="pay-state-title">Pagamento Aprovado!</h1>
      <p class="pay-state-desc">
        Seu Pix foi confirmado com sucesso. Agora basta clicar em <strong>"Já realizei o pagamento Pix"</strong> no computador para liberar o saldo na carteira.
      </p>

      <div class="pay-details-list" style="text-align: left;">
        <div class="pay-detail-row">
          <span>Valor pago</span>
          <strong id="receipt-amount-display" style="color: #34d399;">R$ 25,00</strong>
        </div>
        <div class="pay-detail-row">
          <span>Conta</span>
          <strong id="receipt-user-display">@cinéfilo</strong>
        </div>
        <div class="pay-detail-row">
          <span>Data e hora</span>
          <strong id="receipt-time-display">-</strong>
        </div>
        <div class="pay-detail-row">
          <span>Autenticação</span>
          <strong id="receipt-tx-display">DEV-000000</strong>
        </div>
      </div>

      <button type="button" class="pay-btn-primary" id="btn-open-devcine">
        Ir para o DevCine
      </button>
    </section>

    <!-- Tela 3: Cancelado -->
    <section id="pay-view-cancelled" class="pay-state-box pay-hidden">
      <div class="pay-cancel-circle">
        <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </div>
      <h1 class="pay-state-title">Pagamento Cancelado</h1>
      <p class="pay-state-desc">Nenhuma cobrança foi realizada. Você pode tentar novamente quando quiser.</p>
      <button type="button" class="pay-btn-primary" id="btn-retry-pay">
        Voltar ao Pagamento
      </button>
    </section>
  </main>
`;

export async function mount() {
  const queryStr = window.__devcineRouteQuery || (window.location.hash.split('?')[1] || '');
  const params = new URLSearchParams(queryStr);

  const rawValor = parseFloat(params.get('valor') || '25');
  const valor = Number.isFinite(rawValor) && rawValor > 0 ? rawValor : 25;
  const formattedValor = `R$ ${valor.toFixed(2).replace('.', ',')}`;
  const userParam = (params.get('user') || 'cinéfilo').replace(/^@/, '');
  const txParam = params.get('tx') || `DEV-${Date.now().toString().slice(-6)}`;

  const amountEl = document.getElementById('pay-amount-display');
  const userEl = document.getElementById('pay-user-display');
  const txEl = document.getElementById('pay-tx-display');
  const confirmTextEl = document.getElementById('btn-mobile-confirm-text');

  const receiptAmountEl = document.getElementById('receipt-amount-display');
  const receiptUserEl = document.getElementById('receipt-user-display');
  const receiptTimeEl = document.getElementById('receipt-time-display');
  const receiptTxEl = document.getElementById('receipt-tx-display');

  if (amountEl) amountEl.textContent = formattedValor;
  if (userEl) userEl.textContent = `@${userParam}`;
  if (txEl) txEl.textContent = txParam;
  if (confirmTextEl) confirmTextEl.textContent = `Pagar ${formattedValor} via Pix`;

  if (receiptAmountEl) receiptAmountEl.textContent = formattedValor;
  if (receiptUserEl) receiptUserEl.textContent = `@${userParam}`;
  if (receiptTxEl) receiptTxEl.textContent = txParam;

  const viewConfirm = document.getElementById('pay-view-confirm');
  const viewSuccess = document.getElementById('pay-view-success');
  const viewCancelled = document.getElementById('pay-view-cancelled');

  const btnConfirm = document.getElementById('btn-mobile-confirm-pay');
  const btnCancel = document.getElementById('btn-mobile-cancel-pay');
  const btnRetry = document.getElementById('btn-retry-pay');
  const btnOpenDevCine = document.getElementById('btn-open-devcine');

  if (btnConfirm) {
    btnConfirm.addEventListener('click', () => {
      btnConfirm.disabled = true;
      btnConfirm.innerHTML = `<span class="pay-spinner"></span><span>Processando Pix...</span>`;

      setTimeout(() => {
        if (receiptTimeEl) {
          receiptTimeEl.textContent = new Date().toLocaleString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          });
        }
        viewConfirm?.classList.add('pay-hidden');
        viewSuccess?.classList.remove('pay-hidden');
      }, 1000);
    });
  }

  if (btnCancel) {
    btnCancel.addEventListener('click', () => {
      viewConfirm?.classList.add('pay-hidden');
      viewCancelled?.classList.remove('pay-hidden');
    });
  }

  if (btnRetry) {
    btnRetry.addEventListener('click', () => {
      viewCancelled?.classList.add('pay-hidden');
      viewConfirm?.classList.remove('pay-hidden');
    });
  }

  if (btnOpenDevCine) {
    btnOpenDevCine.addEventListener('click', () => {
      window.location.hash = '#/dashboard';
    });
  }
}
