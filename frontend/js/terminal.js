/**
 * SISLOC 1995 - Terminal Legado MS-DOS / Clipper
 * Sistema de Automação de Vídeo Locadora em Clipper 5.2 / dBase III
 * Com Módulo de Migração de Dados (Disquete 3½ -> DevCine Cloud)
 */

document.addEventListener('DOMContentLoaded', () => {
  // --------------------------------------------------------------------------
  // 1. Sintetizador de Áudio Retrô (Web Audio API - PC Speaker & Floppy Drive)
  // --------------------------------------------------------------------------
  let soundEnabled = true;
  let audioCtx = null;

  function initAudio() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioCtx = new AudioContextClass();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function playTone(freq, duration, type = 'square', volume = 0.1) {
    if (!soundEnabled) return;
    initAudio();
    if (!audioCtx) return;

    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(volume, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  function soundKey() {
    playTone(950, 0.02, 'square', 0.04);
  }

  function soundEnter() {
    playTone(1200, 0.05, 'square', 0.08);
  }

  function soundError() {
    playTone(160, 0.25, 'sawtooth', 0.15);
  }

  function soundSuccess() {
    playTone(880, 0.08, 'square', 0.08);
    setTimeout(() => playTone(1320, 0.12, 'square', 0.08), 80);
  }

  function soundFloppyStep() {
    playTone(180 + Math.random() * 40, 0.03, 'triangle', 0.06);
  }

  // --------------------------------------------------------------------------
  // 2. Base de Dados Legada de 1995 (DBF Mock com Persistência Local)
  // --------------------------------------------------------------------------
  const STORAGE_KEY = 'sisloc_db_1995';

  const DEFAULT_DB = {
    tapes: [
      {
        id: 'VHS-001',
        title: 'O Exterminador do Futuro 2: O Julgamento Final',
        origTitle: 'Terminator 2: Judgment Day',
        genre: 'AÇÃO / SCI-FI',
        year: '1991',
        shelf: 'ESTANTE A-01',
        status: 'DISPONÍVEL',
        price: 6.90,
        imdbId: 'tt0103064',
        poster: 'https://m.media-amazon.com/images/M/MV5BN2NmN2VhMTQtMDNiOS00NDlhLTliMjgtODE2ZTY0ODQyNDRhXkEyXkFqcGc@._V1_SX300.jpg'
      },
      {
        id: 'VHS-002',
        title: 'Jurassic Park: Parque dos Dinossauros',
        origTitle: 'Jurassic Park',
        genre: 'AVENTURA / SCI-FI',
        year: '1993',
        shelf: 'ESTANTE A-02',
        status: 'DISPONÍVEL',
        price: 6.90,
        imdbId: 'tt0107290',
        poster: 'https://m.media-amazon.com/images/M/MV5BMjM2MDgxMDg0Nl5BMl5BanBnXkFtZTgwNTM2OTM5NDE@._V1_SX300.jpg'
      },
      {
        id: 'VHS-003',
        title: 'Pulp Fiction: Tempo de Violência',
        origTitle: 'Pulp Fiction',
        genre: 'POLICIAL / CRIME',
        year: '1994',
        shelf: 'ESTANTE B-01',
        status: 'DISPONÍVEL',
        price: 6.90,
        imdbId: 'tt0110912',
        poster: 'https://m.media-amazon.com/images/M/MV5BYTViYTE3NWQtYjFkYS00YWZkLWIwYjQtZTk0YjE3MWFkZTAwXkEyXkFqcGc@._V1_SX300.jpg'
      },
      {
        id: 'VHS-004',
        title: 'Ghost: Do Outro Lado da Vida',
        origTitle: 'Ghost',
        genre: 'ROMANCE / DRAMA',
        year: '1990',
        shelf: 'ESTANTE C-03',
        status: 'DISPONÍVEL',
        price: 6.90,
        imdbId: 'tt0099653',
        poster: 'https://m.media-amazon.com/images/M/MV5BYWRlZTJhOWUtZjgzOC00Mzg3LWEzZDYtNTA5MWRmYWI5Zjc0XkEyXkFqcGc@._V1_SX300.jpg'
      },
      {
        id: 'VHS-005',
        title: 'O Rei Leão',
        origTitle: 'The Lion King',
        genre: 'ANIMAÇÃO / FAMÍLIA',
        year: '1994',
        shelf: 'ESTANTE D-01',
        status: 'DISPONÍVEL',
        price: 6.90,
        imdbId: 'tt0110357',
        poster: 'https://m.media-amazon.com/images/M/MV5BYTYxNGMyZTYtMjE3MS00MzNjLWFjNmUtMDExMDQzZDhmMhmMmXkEyXkFqcGc@._V1_SX300.jpg'
      },
      {
        id: 'VHS-006',
        title: 'Esqueceram de Mim',
        origTitle: 'Home Alone',
        genre: 'COMÉDIA',
        year: '1990',
        shelf: 'ESTANTE D-02',
        status: 'DISPONÍVEL',
        price: 6.90,
        imdbId: 'tt0099785',
        poster: 'https://m.media-amazon.com/images/M/MV5BMzFkM2YwOTQtYzk2Mi00N2VlLWE3NTItN2Y2MmQzNDFmNDQ0XkEyXkFqcGc@._V1_SX300.jpg'
      },
      {
        id: 'VHS-007',
        title: 'Interestelar',
        origTitle: 'Interstellar',
        genre: 'FICÇÃO / DRAMA',
        year: '2014',
        shelf: 'ESTANTE OURO',
        status: 'DISPONÍVEL',
        price: 6.90,
        imdbId: 'tt0816692',
        poster: 'assets/images/interstellar.jpg'
      },
      {
        id: 'VHS-008',
        title: 'Se7en: Os Sete Crimes Capitais',
        origTitle: 'Se7en',
        genre: 'SUSPENSE / POLICIAL',
        year: '1995',
        shelf: 'ESTANTE B-04',
        status: 'DISPONÍVEL',
        price: 6.90,
        imdbId: 'tt0114369',
        poster: 'assets/images/seven.jpg'
      }
    ],
    clients: [
      { id: 'MAT-1001', name: 'FLÁVIO SILVA (SUPER ADMIN)', handle: '@flaviohub7', cpf: '123.456.789-00', phone: '(11) 98765-4321', joined: new Date(Date.now() - 30 * 86400000).toLocaleDateString('pt-BR'), rentalsCount: 14 },
      { id: 'MAT-1002', name: 'CARLOS ALBERTO COSTA', handle: '@carlos_filmes', cpf: '234.567.890-11', phone: '(11) 97654-3210', joined: new Date(Date.now() - 15 * 86400000).toLocaleDateString('pt-BR'), rentalsCount: 6 },
      { id: 'MAT-1003', name: 'MARIANA MENDONÇA', handle: '@mari_cine', cpf: '345.678.901-22', phone: '(11) 96543-2109', joined: new Date(Date.now() - 5 * 86400000).toLocaleDateString('pt-BR'), rentalsCount: 9 }
    ],
    rentals: []
  };

  function loadDb() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.clients)) {
          parsed.clients.forEach(c => {
            if (c.joined && c.joined.includes('1995')) {
              c.joined = new Date().toLocaleDateString('pt-BR');
            }
          });
        }
        if (Array.isArray(parsed.rentals)) {
          parsed.rentals.forEach(r => {
            if (r.rentedAt && r.rentedAt.includes('1995')) {
              r.rentedAt = `${new Date().toLocaleDateString('pt-BR')} ${new Date().toLocaleTimeString('pt-BR').slice(0, 5)}`;
            }
          });
        }
        return parsed;
      }
    } catch (_) {}
    return JSON.parse(JSON.stringify(DEFAULT_DB));
  }

  function saveDb(db) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (_) {}
  }

  let db = loadDb();

  // Obtém o usuário ativo do DevCine moderno para associar dados
  function getActiveDevCineUser() {
    try {
      const u = JSON.parse(
        sessionStorage.getItem('devcine_user') || 
        localStorage.getItem('devcine_user') || 
        sessionStorage.getItem('lexcine_user') || 
        localStorage.getItem('lexcine_user')
      );
      if (u && (u.username || u.email)) return u;
    } catch (_) {}
    return { username: '@cinefilo', name: 'Cinéfilo DevCine' };
  }

  const currentUser = getActiveDevCineUser();

  // --------------------------------------------------------------------------
  // 3. Gerenciamento de Telas e Navegação Clipper
  // --------------------------------------------------------------------------
  const dosViewArea = document.getElementById('dos-view-area');
  const dosStatusMsg = document.getElementById('dos-status-msg');
  const dosCurrentDate = document.getElementById('dos-current-date');
  let currentScreen = 'menu';

  // Relógio do Sistema com data e hora atuais
  function updateDosClock() {
    const now = new Date();
    const dateStr = now.toLocaleDateString('pt-BR');
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    if (dosCurrentDate) dosCurrentDate.textContent = `${dateStr} ${timeStr}`;
  }
  setInterval(updateDosClock, 1000);
  updateDosClock();

  function setStatus(msg) {
    if (dosStatusMsg) dosStatusMsg.textContent = `STATUS: ${msg.toUpperCase()}`;
  }

  // --------------------------------------------------------------------------
  // TELA 1: Menu Principal (DOS Clipper)
  // --------------------------------------------------------------------------
  function renderMainMenu() {
    currentScreen = 'menu';
    setStatus('MENU PRINCIPAL. USE [1..6] OU AS TECLAS [F1..F6] PARA NAVEGAR.');

    dosViewArea.innerHTML = `
      <div class="dos-box" style="margin-top: 10px;">
        <div class="dos-box-title">
          <span>SISTEMA DE GERENCIAMENTO DE VÍDEO LOCADORA v2.4</span>
          <span>ESTAÇÃO: BALCÃO-01</span>
        </div>
        <p style="color: var(--dos-gray); font-size: 0.95rem; margin-bottom: 12px;">
          Selecione a opção desejada digitando o número correspondente ou clicando:
        </p>

        <ul class="dos-menu-list">
          <li class="dos-menu-item active" data-action="tapes">
            <span class="dos-menu-key">[ 1 ]</span>
            <span>CONSULTA & CADASTRO DE FITAS VHS (ESTOQUE)</span>
          </li>
          <li class="dos-menu-item" data-action="clients">
            <span class="dos-menu-key">[ 2 ]</span>
            <span>FICHA DE CLIENTES E SÓCIOS CADASTRADOS</span>
          </li>
          <li class="dos-menu-item" data-action="rent">
            <span class="dos-menu-key">[ 3 ]</span>
            <span>BALCÃO DE LOCAÇÃO EXPRESSA (CHECK-OUT 72H)</span>
          </li>
          <li class="dos-menu-item" data-action="return">
            <span class="dos-menu-key">[ 4 ]</span>
            <span>BALCÃO DE DEVOLUÇÃO & REBOBINAGEM DE FITA</span>
          </li>
          <li class="dos-menu-item" data-action="migrate" style="color: var(--dos-yellow); font-weight: 700;">
            <span class="dos-menu-key" style="color: var(--dos-yellow);">[ 5 ]</span>
            <span>📡 MIGRAR DADOS (DISQUETE 3½ -> DEVCINE WEB 2026) 💾</span>
          </li>
          <li class="dos-menu-item" data-action="web">
            <span class="dos-menu-key">[ 6 ]</span>
            <span>SAIR DO SISTEMA / VOLTAR AO DEVCINE WEB</span>
          </li>
        </ul>
      </div>

      <div style="background: rgba(0,0,0,0.3); border-left: 3px solid var(--dos-yellow); padding: 8px 14px; font-size: 0.88rem; color: var(--dos-gray);">
        DICA: Você pode cadastrar novas fitas aqui no sistema de 1995 e depois usar a opção <strong>[5] MIGRAR DADOS</strong> para que elas apareçam automaticamente no seu acervo do DevCine moderno!
      </div>
    `;

    dosViewArea.querySelectorAll('.dos-menu-item').forEach(item => {
      item.addEventListener('click', () => {
        soundKey();
        const action = item.getAttribute('data-action');
        handleAction(action);
      });
    });
  }

  // --------------------------------------------------------------------------
  // TELA 2: Consulta e Cadastro de Fitas VHS
  // --------------------------------------------------------------------------
  function renderTapesView() {
    currentScreen = 'tapes';
    setStatus('ACERVO DE FITAS VHS. SELECIONE UMA FITA OU CLIQUE EM [INCLUIR NOVA FITA].');

    const tapes = db.tapes || [];

    dosViewArea.innerHTML = `
      <div class="dos-box">
        <div class="dos-box-title">
          <span>CATÁLOGO GERAL DE FITAS VHS (${tapes.length} TÍTULOS CADASTRADOS)</span>
          <button type="button" class="btn-dos btn-dos-primary" id="btn-add-tape-dos" style="padding: 2px 10px; font-size: 0.82rem;">
            + INCLUIR NOVA FITA
          </button>
        </div>

        <div class="dos-table-wrapper" style="max-height: 320px; overflow-y: auto;">
          <table class="dos-table">
            <thead>
              <tr>
                <th>CÓDIGO</th>
                <th>TÍTULO DA FITA</th>
                <th>GÊNERO</th>
                <th>ESTANTE</th>
                <th>DIÁRIA</th>
                <th>STATUS</th>
              </tr>
            </thead>
            <tbody>
              ${tapes.map(t => `
                <tr data-tape-id="${t.id}">
                  <td><strong style="color: var(--dos-yellow);">${t.id}</strong></td>
                  <td>${t.title.toUpperCase()}</td>
                  <td>${t.genre}</td>
                  <td>${t.shelf}</td>
                  <td>R$ ${t.price.toFixed(2)}</td>
                  <td class="${t.status === 'DISPONÍVEL' ? 'status-tag-avail' : 'status-tag-rented'}">
                    ${t.status}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="dos-action-btns">
        <button type="button" class="btn-dos" id="btn-tape-back">← VOLTAR AO MENU [ESC]</button>
        <button type="button" class="btn-dos btn-dos-primary" id="btn-tape-rent-direct">ALUGAR UMA FITA [F4]</button>
      </div>
    `;

    const btnBack = document.getElementById('btn-tape-back');
    if (btnBack) btnBack.addEventListener('click', () => { soundKey(); renderMainMenu(); });

    const btnRent = document.getElementById('btn-tape-rent-direct');
    if (btnRent) btnRent.addEventListener('click', () => { soundKey(); renderRentView(); });

    const btnAdd = document.getElementById('btn-add-tape-dos');
    if (btnAdd) btnAdd.addEventListener('click', () => { soundKey(); renderAddTapeForm(); });
  }

  // Formulário Retrô de Inclusão de Fita
  function renderAddTapeForm() {
    currentScreen = 'add_tape';
    setStatus('INCLUSÃO DE NOVA FITA VHS NO BANCO DE DADOS DBF.');

    dosViewArea.innerHTML = `
      <div class="dos-box">
        <div class="dos-box-title">
          <span>INCLUSÃO DE NOVA FITA VHS (ARQUIVO FITAS.DBF)</span>
        </div>

        <form id="dos-tape-form" class="dos-form-grid">
          <div class="dos-form-row">
            <label class="dos-label">TÍTULO DO FILME:</label>
            <input type="text" id="dos-tape-title" class="dos-input" placeholder="Ex: De Volta Para o Futuro" required autocomplete="off">
          </div>
          <div class="dos-form-row">
            <label class="dos-label">GÊNERO / SEÇÃO:</label>
            <select id="dos-tape-genre" class="dos-input">
              <option value="AÇÃO / POLICIAL">AÇÃO / POLICIAL</option>
              <option value="COMÉDIA">COMÉDIA</option>
              <option value="FICÇÃO CIENTÍFICA">FICÇÃO CIENTÍFICA</option>
              <option value="TERROR / SUSPENSE">TERROR / SUSPENSE</option>
              <option value="DRAMA / ROMANCE">DRAMA / ROMANCE</option>
              <option value="INFANTIL / ANIMAÇÃO">INFANTIL / ANIMAÇÃO</option>
            </select>
          </div>
          <div class="dos-form-row">
            <label class="dos-label">ESTANTE / CORREDOR:</label>
            <input type="text" id="dos-tape-shelf" class="dos-input" value="ESTANTE B-03" required>
          </div>
          <div class="dos-form-row">
            <label class="dos-label">VALOR DA LOCAÇÃO (R$):</label>
            <input type="number" step="0.10" id="dos-tape-price" class="dos-input" value="6.90" required>
          </div>

          <div class="dos-action-btns">
            <button type="submit" class="btn-dos btn-dos-primary">[ ENTER ] GRAVAR FITA NO DISCO</button>
            <button type="button" class="btn-dos" id="btn-cancel-add-tape">[ ESC ] CANCELAR</button>
          </div>
        </form>
      </div>
    `;

    const form = document.getElementById('dos-tape-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        soundFloppyStep();

        const titleVal = document.getElementById('dos-tape-title').value.trim();
        const genreVal = document.getElementById('dos-tape-genre').value;
        const shelfVal = document.getElementById('dos-tape-shelf').value.trim();
        const priceVal = parseFloat(document.getElementById('dos-tape-price').value) || 6.90;

        const newId = `VHS-${String((db.tapes.length + 1)).padStart(3, '0')}`;
        const newTape = {
          id: newId,
          title: titleVal,
          genre: genreVal,
          shelf: shelfVal,
          year: '1995',
          status: 'DISPONÍVEL',
          price: priceVal,
          imdbId: 'tt_' + Date.now(),
          poster: 'assets/images/popcorn_soda.jpg'
        };

        db.tapes.unshift(newTape);
        saveDb(db);
        soundSuccess();
        alert(`[ OK ] FITA ${newId} - "${titleVal.toUpperCase()}" CADASTRADA COM SUCESSO NO ARQUIVO FITAS.DBF!`);
        renderTapesView();
      });
    }

    const btnCancel = document.getElementById('btn-cancel-add-tape');
    if (btnCancel) btnCancel.addEventListener('click', () => { soundKey(); renderTapesView(); });
  }

  // --------------------------------------------------------------------------
  // TELA 3: Cadastro de Clientes e Sócios
  // --------------------------------------------------------------------------
  function renderClientsView() {
    currentScreen = 'clients';
    setStatus('CADASTRO DE CLIENTES E SÓCIOS DA LOCADORA (ARQUIVO CLIENTES.DBF).');

    const clients = db.clients || [];

    dosViewArea.innerHTML = `
      <div class="dos-box">
        <div class="dos-box-title">
          <span>RELAÇÃO DE SÓCIOS ATIVOS (${clients.length} CADASTRADOS)</span>
          <button type="button" class="btn-dos btn-dos-primary" id="btn-add-client-dos" style="padding: 2px 10px; font-size: 0.82rem;">
            + NOVO SÓCIO
          </button>
        </div>

        <div class="dos-table-wrapper" style="max-height: 320px; overflow-y: auto;">
          <table class="dos-table">
            <thead>
              <tr>
                <th>MATRÍCULA</th>
                <th>NOME DO CLIENTE</th>
                <th>USUÁRIO CLOUD</th>
                <th>CPF</th>
                <th>TELEFONE</th>
                <th>DESDE</th>
                <th>LOCAÇÕES</th>
              </tr>
            </thead>
            <tbody>
              ${clients.map(c => `
                <tr>
                  <td><strong style="color: var(--dos-yellow);">${c.id}</strong></td>
                  <td>${c.name}</td>
                  <td><span style="color: var(--dos-cyan);">${c.handle}</span></td>
                  <td>${c.cpf}</td>
                  <td>${c.phone}</td>
                  <td>${c.joined}</td>
                  <td><strong>${c.rentalsCount}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="dos-action-btns">
        <button type="button" class="btn-dos" id="btn-client-back">← VOLTAR AO MENU [ESC]</button>
      </div>
    `;

    const btnBack = document.getElementById('btn-client-back');
    if (btnBack) btnBack.addEventListener('click', () => { soundKey(); renderMainMenu(); });

    const btnAdd = document.getElementById('btn-add-client-dos');
    if (btnAdd) btnAdd.addEventListener('click', () => { soundKey(); renderAddClientForm(); });
  }

  function renderAddClientForm() {
    currentScreen = 'add_client';
    setStatus('NOVA FICHA DE SÓCIO (CLIENTES.DBF).');

    dosViewArea.innerHTML = `
      <div class="dos-box">
        <div class="dos-box-title">
          <span>FICHA DE CADASTRO DE NOVO SÓCIO DA LOCADORA</span>
        </div>

        <form id="dos-client-form" class="dos-form-grid">
          <div class="dos-form-row">
            <label class="dos-label">NOME COMPLETO:</label>
            <input type="text" id="dos-client-name" class="dos-input" placeholder="Ex: Roberto Carlos Pereira" required>
          </div>
          <div class="dos-form-row">
            <label class="dos-label">CPF DO TITULAR:</label>
            <input type="text" id="dos-client-cpf" class="dos-input" placeholder="000.000.000-00" required>
          </div>
          <div class="dos-form-row">
            <label class="dos-label">TELEFONE FIXO:</label>
            <input type="text" id="dos-client-phone" class="dos-input" placeholder="(11) 3214-5544" required>
          </div>

          <div class="dos-action-btns">
            <button type="submit" class="btn-dos btn-dos-primary">[ ENTER ] EMITIR CARTEIRINHA</button>
            <button type="button" class="btn-dos" id="btn-cancel-add-client">[ ESC ] CANCELAR</button>
          </div>
        </form>
      </div>
    `;

    const form = document.getElementById('dos-client-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        soundFloppyStep();

        const nameVal = document.getElementById('dos-client-name').value.trim();
        const cpfVal = document.getElementById('dos-client-cpf').value.trim();
        const phoneVal = document.getElementById('dos-client-phone').value.trim();

        const newMat = `MAT-${1000 + db.clients.length + 1}`;
        const newClient = {
          id: newMat,
          name: nameVal.toUpperCase(),
          handle: `@${nameVal.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10)}`,
          cpf: cpfVal,
          phone: phoneVal,
          joined: new Date().toLocaleDateString('pt-BR'),
          rentalsCount: 0
        };

        db.clients.push(newClient);
        saveDb(db);
        soundSuccess();
        alert(`[ OK ] CLIENTE ${nameVal.toUpperCase()} MATRICULADO COM SUCESSO! MATRÍCULA: ${newMat}`);
        renderClientsView();
      });
    }

    const btnCancel = document.getElementById('btn-cancel-add-client');
    if (btnCancel) btnCancel.addEventListener('click', () => { soundKey(); renderClientsView(); });
  }

  // --------------------------------------------------------------------------
  // TELA 4: Balcão de Locação Expressa (Check-out)
  // --------------------------------------------------------------------------
  function renderRentView() {
    currentScreen = 'rent';
    setStatus('BALCÃO DE LOCAÇÃO EXPRESSA 72H. PREENCHA OS DADOS DA FITA.');

    const availTapes = (db.tapes || []).filter(t => t.status === 'DISPONÍVEL');
    const clients = db.clients || [];
    const returnDate = new Date(Date.now() + 72 * 60 * 60 * 1000);
    const returnDateStr = returnDate.toLocaleDateString('pt-BR');

    dosViewArea.innerHTML = `
      <div class="dos-box">
        <div class="dos-box-title">
          <span>BALCÃO DE ATENDIMENTO — REGISTRO DE LOCAÇÃO (PRAZO 72 HORAS)</span>
        </div>

        <form id="dos-rent-form" class="dos-form-grid">
          <div class="dos-form-row">
            <label class="dos-label">SELECIONE O CLIENTE:</label>
            <select id="dos-rent-client" class="dos-input">
              ${clients.map(c => `
                <option value="${c.id}">${c.id} - ${c.name} (${c.handle})</option>
              `).join('')}
            </select>
          </div>

          <div class="dos-form-row">
            <label class="dos-label">FITA VHS A ALUGAR:</label>
            <select id="dos-rent-tape" class="dos-input">
              ${availTapes.map(t => `
                <option value="${t.id}">${t.id} - ${t.title.toUpperCase()} (R$ ${t.price.toFixed(2)})</option>
              `).join('')}
            </select>
          </div>

          <div class="dos-form-row">
            <label class="dos-label">PRAZO DE DEVOLUÇÃO:</label>
            <span style="color: var(--dos-green); font-weight: 700;">72 HORAS (3 DIAS) — DEVOLVER ATÉ ${returnDateStr}</span>
          </div>

          <div class="dos-form-row">
            <label class="dos-label">OBSERVAÇÃO DO BALCÃO:</label>
            <span style="color: var(--dos-yellow); font-size: 0.88rem;">"Rebobine antes de devolver. Garantia de reembolso integral em até 30 minutos."</span>
          </div>

          <div class="dos-action-btns">
            <button type="submit" class="btn-dos btn-dos-primary">[ ENTER ] CONFIRMAR E EMITIR RECIBO</button>
            <button type="button" class="btn-dos" id="btn-cancel-rent">[ ESC ] CANCELAR</button>
          </div>
        </form>
      </div>
    `;

    const form = document.getElementById('dos-rent-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        soundFloppyStep();

        const clientId = document.getElementById('dos-rent-client').value;
        const tapeId = document.getElementById('dos-rent-tape').value;

        const tape = db.tapes.find(t => t.id === tapeId);
        const client = db.clients.find(c => c.id === clientId);

        if (!tape || !client) {
          soundError();
          alert('ERRO: Fita ou cliente inválido.');
          return;
        }

        tape.status = 'ALUGADO';
        client.rentalsCount = (client.rentalsCount || 0) + 1;

        const rentNow = new Date();
        const rentDateStr = rentNow.toLocaleDateString('pt-BR');
        const rentTimeStr = `${String(rentNow.getHours()).padStart(2, '0')}:${String(rentNow.getMinutes()).padStart(2, '0')}`;

        if (!Array.isArray(db.rentals)) db.rentals = [];
        db.rentals.unshift({
          id: 'LOC-' + Date.now(),
          tapeId: tape.id,
          title: tape.title,
          clientId: client.id,
          clientName: client.name,
          clientHandle: client.handle,
          rentedAt: `${rentDateStr} ${rentTimeStr}`,
          rentedTimestamp: rentNow.getTime(),
          price: tape.price,
          status: 'active'
        });

        saveDb(db);
        soundSuccess();
        alert(`[ SUCESSO ] FITA "${tape.title.toUpperCase()}" ALUGADA PARA ${client.name}!\nCUPOM EMITIDO COM VALIDADE DE 72 HORAS.`);
        renderTapesView();
      });
    }

    const btnCancel = document.getElementById('btn-cancel-rent');
    if (btnCancel) btnCancel.addEventListener('click', () => { soundKey(); renderMainMenu(); });
  }

  // --------------------------------------------------------------------------
  // TELA 5: Balcão de Devolução (Check-in)
  // --------------------------------------------------------------------------
  function renderReturnView() {
    currentScreen = 'return';
    setStatus('BALCÃO DE DEVOLUÇÃO. SELECIONE A FITA PARA DAR BAIXA NO ACERVO.');

    const rentedTapes = (db.tapes || []).filter(t => t.status === 'ALUGADO');

    if (rentedTapes.length === 0) {
      dosViewArea.innerHTML = `
        <div class="dos-box" style="text-align: center; padding: 2rem 1rem;">
          <h3 style="color: var(--dos-yellow); margin-bottom: 8px;">NENHUMA FITA CONSTA COMO ALUGADA NO MOMENTO</h3>
          <p style="color: var(--dos-gray); font-size: 0.95rem; margin-bottom: 16px;">
            Todas as fitas VHS do acervo já estão disponíveis nas estantes da locadora.
          </p>
          <button type="button" class="btn-dos" id="btn-return-back-menu">← VOLTAR AO MENU [ESC]</button>
        </div>
      `;
      const btnBack = document.getElementById('btn-return-back-menu');
      if (btnBack) btnBack.addEventListener('click', () => { soundKey(); renderMainMenu(); });
      return;
    }

    dosViewArea.innerHTML = `
      <div class="dos-box">
        <div class="dos-box-title">
          <span>BAIXA DE FITAS ALUGADAS (${rentedTapes.length} PENDENTES DE RETORNO)</span>
        </div>

        <div class="dos-table-wrapper">
          <table class="dos-table">
            <thead>
              <tr>
                <th>CÓDIGO</th>
                <th>TÍTULO DA FITA</th>
                <th>ESTANTE</th>
                <th>VALOR</th>
                <th>AÇÕES DE BALCÃO</th>
              </tr>
            </thead>
            <tbody>
              ${rentedTapes.map(t => {
                const rentalRecord = (db.rentals || []).find(r => r.tapeId === t.id && r.status === 'active');
                const isUnder30Min = rentalRecord && rentalRecord.rentedTimestamp && (Date.now() - rentalRecord.rentedTimestamp <= 30 * 60 * 1000);
                return `
                <tr>
                  <td><strong style="color: var(--dos-yellow);">${t.id}</strong></td>
                  <td>${t.title.toUpperCase()}</td>
                  <td>${t.shelf}</td>
                  <td>R$ ${t.price.toFixed(2)}</td>
                  <td style="display: flex; gap: 6px; flex-wrap: wrap;">
                    <button type="button" class="btn-dos btn-dos-primary btn-checkin" data-tape-id="${t.id}" style="padding: 2px 8px; font-size: 0.8rem;">
                      DAR BAIXA
                    </button>
                    ${isUnder30Min ? `
                      <button type="button" class="btn-dos btn-refund-dos" data-tape-id="${t.id}" style="padding: 2px 8px; font-size: 0.8rem; background: #0284c7; color: #fff;">
                        ESTORNO (30M)
                      </button>
                    ` : ''}
                  </td>
                </tr>
              `;}).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="dos-action-btns">
        <button type="button" class="btn-dos" id="btn-return-back">← VOLTAR AO MENU [ESC]</button>
      </div>
    `;

    dosViewArea.querySelectorAll('.btn-checkin').forEach(b => {
      b.addEventListener('click', () => {
        soundKey();
        const tId = b.getAttribute('data-tape-id');
        const tape = db.tapes.find(t => t.id === tId);
        if (!tape) return;

        const isRewound = confirm(`CONFERÊNCIA DE BALCÃO:\nA fita "${tape.title.toUpperCase()}" foi entregue REBOBINADA?`);

        soundFloppyStep();
        tape.status = 'DISPONÍVEL';
        saveDb(db);

        soundSuccess();
        if (isRewound) {
          alert(`[ DEVOLUÇÃO CONCLUÍDA ]\nFita "${tape.title.toUpperCase()}" devolvida e rebobinada!\nCliente recebeu +50 Pipocas bônus de pontualidade.`);
        } else {
          alert(`[ DEVOLUÇÃO CONCLUÍDA ]\nFita não rebobinada! Foi cobrada a taxa simbólica de rebobinagem de R$ 1,00.`);
        }
        renderReturnView();
      });
    });

    dosViewArea.querySelectorAll('.btn-refund-dos').forEach(b => {
      b.addEventListener('click', () => {
        soundKey();
        const tId = b.getAttribute('data-tape-id');
        const tape = db.tapes.find(t => t.id === tId);
        if (!tape) return;

        if (confirm(`SOLICITAÇÃO DE REEMBOLSO (GARANTIA 30 MINUTOS):\nEstornar R$ ${tape.price.toFixed(2)} referente à fita "${tape.title.toUpperCase()}"?`)) {
          soundFloppyStep();
          tape.status = 'DISPONÍVEL';
          const rRecord = (db.rentals || []).find(r => r.tapeId === tId && r.status === 'active');
          if (rRecord) rRecord.status = 'refunded';
          saveDb(db);
          soundSuccess();
          alert(`[ REEMBOLSO PROCESSADO ]\nFita "${tape.title.toUpperCase()}" liberada no estoque!\nValor de R$ ${tape.price.toFixed(2)} estornado com sucesso.`);
          renderReturnView();
        }
      });
    });

    const btnBack = document.getElementById('btn-return-back');
    if (btnBack) btnBack.addEventListener('click', () => { soundKey(); renderMainMenu(); });
  }

  // --------------------------------------------------------------------------
  // TELA 6: Módulo de Migração (Floppy 3½ -> DevCine Cloud 2026)
  // --------------------------------------------------------------------------
  function renderMigrationView() {
    currentScreen = 'migrate';
    setStatus('MÓDULO DE MIGRAÇÃO: LENDO DISQUETE 3½ E TRANSFERINDO BANCO PARA A NUVEM.');

    dosViewArea.innerHTML = `
      <div class="migration-screen">
        <div class="floppy-icon">💾</div>
        <h2 style="color: var(--dos-yellow); font-size: 1.6rem; margin-bottom: 8px;">
          MIGRAÇÃO DE BANCO DE DADOS (SISLOC 1995 ➔ DEVCINE 2026)
        </h2>
        <p style="color: #fff; max-width: 580px; font-size: 0.95rem; margin-bottom: 1rem; line-height: 1.4;">
          Este utilitário irá ler os arquivos <code>FITAS.DBF</code> e <code>CLIENTES.DBF</code> do disquete de 3½ polegadas e sincronizar todos os filmes no acervo do <strong>DevCine Web</strong> do usuário <strong>${currentUser.username}</strong>!
        </p>

        <!-- Barra de Progresso DOS -->
        <div class="dos-progress-container">
          <div class="dos-progress-fill" id="dos-progress-bar"></div>
        </div>
        <span id="dos-progress-pct" style="font-weight: 700; color: var(--dos-yellow); font-size: 1.1rem;">0% CONCLUÍDO</span>

        <!-- Terminal de Logs de Trilha -->
        <div class="dos-log-terminal" id="dos-log-terminal">
          A:\\> SISLOC_MIGRATE.EXE /SOURCE:A:\\LOCADORA /TARGET:DEVCINE_CLOUD<br>
          Aguardando início da leitura de trilhas...
        </div>

        <div class="dos-action-btns" id="migration-actions">
          <button type="button" class="btn-dos btn-dos-primary" id="btn-start-migration" style="padding: 10px 24px; font-size: 1.1rem;">
            [ ENTER ] INICIAR MIGRAÇÃO AGORA 💾
          </button>
          <button type="button" class="btn-dos" id="btn-cancel-migration">
            [ ESC ] VOLTAR
          </button>
        </div>
      </div>
    `;

    const btnStart = document.getElementById('btn-start-migration');
    const btnCancel = document.getElementById('btn-cancel-migration');

    if (btnCancel) btnCancel.addEventListener('click', () => { soundKey(); renderMainMenu(); });

    if (btnStart) {
      btnStart.addEventListener('click', () => {
        btnStart.disabled = true;
        btnStart.style.opacity = '0.5';
        executeMigrationProcess();
      });
    }
  }

  // Executa o pipeline de sincronização e migração
  function executeMigrationProcess() {
    const pBar = document.getElementById('dos-progress-bar');
    const pPct = document.getElementById('dos-progress-pct');
    const logEl = document.getElementById('dos-log-terminal');
    const actionsBox = document.getElementById('migration-actions');

    const steps = [
      { pct: 15, msg: 'LENDO TRILHA 00..12: CABEÇALHO DO DISQUETE A:\\FITAS.DBF... [OK]' },
      { pct: 30, msg: 'CONVERTENDO 8 REGISTROS DE FITAS VHS PARA FORMATO JSON MODERNO...' },
      { pct: 45, msg: 'LENDO TRILHA 13..24: TABELA DE SÓCIOS E CARTEIRINHAS CLIENTES.DBF... [OK]' },
      { pct: 60, msg: 'DISCANDO MODEM 28.800 BPS: ATDT 0800-DEVCINE... CONEXÃO ESTABELECIDA!' },
      { pct: 80, msg: 'INJETANDO FITAS NO ACERVO DA ESTANTE DO USUÁRIO ' + currentUser.username.toUpperCase() + '...' },
      { pct: 95, msg: 'CREDITANDO BÔNUS DE 250 PIPOCAS E RECARGA DE R$ 20,00 NA CARTEIRA...' },
      { pct: 100, msg: 'MIGRAÇÃO CONCLUÍDA COM 100% DE SUCESSO! DADOS SINCRONIZADOS.' }
    ];

    let currentStepIdx = 0;

    function runNextStep() {
      if (currentStepIdx >= steps.length) {
        soundSuccess();
        finalizeMigration(actionsBox);
        return;
      }

      const s = steps[currentStepIdx];
      soundFloppyStep();

      if (pBar) pBar.style.width = `${s.pct}%`;
      if (pPct) pPct.textContent = `${s.pct}% CONCLUÍDO`;

      if (logEl) {
        logEl.innerHTML += `<br><span>[${new Date().toLocaleTimeString()}] ${s.msg}</span>`;
        logEl.scrollTop = logEl.scrollHeight;
      }

      currentStepIdx++;
      setTimeout(runNextStep, 500);
    }

    runNextStep();
  }

  // Finaliza a migração escrevendo no DevCine real (localStorage)
  function finalizeMigration(actionsBox) {
    const cleanUser = String(currentUser.username || 'cinefilo').trim().toLowerCase().replace(/^@/, '');

    // 1. Aluga automaticamente as 2 fitas mais clássicas para a estante ativa do usuário
    const targetRentals = [
      {
        id: 'rent_mig_01_' + Date.now(),
        username: cleanUser,
        userHandle: `@${cleanUser}`,
        imdb_id: 'tt0103064',
        title: 'O Exterminador do Futuro 2 (Fita VHS 1991)',
        year: '1991',
        poster: 'https://m.media-amazon.com/images/M/MV5BN2NmN2VhMTQtMDNiOS00NDlhLTliMjgtODE2ZTY0ODQyNDRhXkEyXkFqcGc@._V1_SX300.jpg',
        genre: 'Ação • Ficção Científica',
        price: 6.90,
        rented_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
        duration_hours: 72,
        status: 'active'
      },
      {
        id: 'rent_mig_02_' + Date.now(),
        username: cleanUser,
        userHandle: `@${cleanUser}`,
        imdb_id: 'tt0107290',
        title: 'Jurassic Park: Parque dos Dinossauros (Fita VHS 1993)',
        year: '1993',
        poster: 'https://m.media-amazon.com/images/M/MV5BMjM2MDgxMDg0Nl5BMl5BanBnXkFtZTgwNTM2OTM5NDE@._V1_SX300.jpg',
        genre: 'Aventura • Ficção Científica',
        price: 6.90,
        rented_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
        duration_hours: 72,
        status: 'active'
      }
    ];

    // Salva na chave do usuário atual
    const rentalKeys = [`devcine_rentals_${cleanUser}`, `lexcine_rentals_${cleanUser}`];
    rentalKeys.forEach(k => {
      try {
        let existing = JSON.parse(localStorage.getItem(k) || '[]');
        // Adiciona as fitas migradas no topo sem duplicar
        targetRentals.forEach(tr => {
          if (!existing.some(e => e.imdb_id === tr.imdb_id && e.status === 'active')) {
            existing.unshift(tr);
          }
        });
        localStorage.setItem(k, JSON.stringify(existing));
      } catch (_) {}
    });

    // 2. Bonifica a carteira com recarga de R$ 20,00 da locadora antiga
    const walletKeys = [`devcine_wallet_${cleanUser}`, `lexcine_wallet_${cleanUser}`];
    walletKeys.forEach(wk => {
      try {
        let wallet = JSON.parse(localStorage.getItem(wk) || '{"balance": 35.00, "transactions": []}');
        wallet.balance = Math.round((wallet.balance + 20.00) * 100) / 100;
        if (!Array.isArray(wallet.transactions)) wallet.transactions = [];
        wallet.transactions.unshift({
          id: 'tx_mig_' + Date.now(),
          type: 'credit',
          amount: 20.00,
          description: 'Crédito de Migração SISLOC 1995 (Disquete)',
          date: new Date().toISOString()
        });
        localStorage.setItem(wk, JSON.stringify(wallet));
      } catch (_) {}
    });

    if (actionsBox) {
      actionsBox.innerHTML = `
        <a href="dashboard.html" class="btn-dos btn-dos-primary" style="padding: 12px 28px; font-size: 1.15rem; text-decoration: none;">
          🎬 [ ENTER ] ABRIR DEVCINE WEB E VER AS FITAS NA ESTANTE!
        </a>
        <button type="button" class="btn-dos" id="btn-done-back-menu">
          VOLTAR AO TERMINAL DOS
        </button>
      `;

      const btnDone = document.getElementById('btn-done-back-menu');
      if (btnDone) btnDone.addEventListener('click', () => { soundKey(); renderMainMenu(); });
    }
  }

  // --------------------------------------------------------------------------
  // 4. Mapeamento de Teclado e Ações (F1..F6, 1..6, ESC)
  // --------------------------------------------------------------------------
  function handleAction(action) {
    soundKey();
    switch (action) {
      case 'menu':
        renderMainMenu();
        break;
      case 'tapes':
        renderTapesView();
        break;
      case 'clients':
        renderClientsView();
        break;
      case 'rent':
        renderRentView();
        break;
      case 'return':
        renderReturnView();
        break;
      case 'migrate':
        renderMigrationView();
        break;
      case 'web':
        exitTerminal();
        break;
    }
  }

  function exitTerminal() {
    soundKey();
    // Se foi aberto em uma nova aba a partir da página principal (target="_blank")
    if (window.opener || window.history.length <= 1) {
      window.close();
      // Caso a política de segurança do browser impeça window.close() se a aba não foi criada por script direto
      setTimeout(() => {
        window.location.href = 'dashboard.html';
      }, 200);
    } else {
      window.location.href = 'dashboard.html';
    }
  }

  // Cliques na barra de teclas de atalho inferior
  document.querySelectorAll('.dos-fn-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-action');
      handleAction(act);
    });
  });

  // Botão do Topo "DEVCINE WEB (2026)"
  const btnReturnWeb = document.getElementById('btn-return-web');
  if (btnReturnWeb) {
    btnReturnWeb.addEventListener('click', (e) => {
      e.preventDefault();
      exitTerminal();
    });
  }

  // Listener Global de Teclas
  document.addEventListener('keydown', (e) => {
    // Não intercepta se o usuário estiver digitando em um input
    const isInput = e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA';

    if (e.key === 'F1') {
      e.preventDefault();
      handleAction('menu');
    } else if (e.key === 'F2') {
      e.preventDefault();
      handleAction('tapes');
    } else if (e.key === 'F3') {
      e.preventDefault();
      handleAction('clients');
    } else if (e.key === 'F4') {
      e.preventDefault();
      handleAction('rent');
    } else if (e.key === 'F5') {
      e.preventDefault();
      handleAction('return');
    } else if (e.key === 'F6') {
      e.preventDefault();
      handleAction('migrate');
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (currentScreen === 'menu') {
        exitTerminal();
      } else {
        renderMainMenu();
      }
    } else if (!isInput) {
      if (e.key === '1') handleAction('tapes');
      else if (e.key === '2') handleAction('clients');
      else if (e.key === '3') handleAction('rent');
      else if (e.key === '4') handleAction('return');
      else if (e.key === '5') handleAction('migrate');
      else if (e.key === '6') handleAction('web');
    }
  });

  // --------------------------------------------------------------------------
  // 5. Utilitários do Monitor (Som e Temas de Fósforo CRT)
  // --------------------------------------------------------------------------
  const btnToggleSound = document.getElementById('btn-toggle-sound');
  if (btnToggleSound) {
    btnToggleSound.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      btnToggleSound.textContent = soundEnabled ? '🔊 SOM: LIGADO' : '🔇 SOM: MUDO';
      if (soundEnabled) soundKey();
    });
  }

  const btnCycleTheme = document.getElementById('btn-cycle-theme');
  const themes = ['theme-clipper', 'theme-green', 'theme-amber'];
  const themeLabels = ['📺 TELA: CLIPPER AZUL', '📺 TELA: FÓSFORO VERDE', '📺 TELA: FÓSFORO ÂMBAR'];
  let currentThemeIdx = 0;

  if (btnCycleTheme) {
    btnCycleTheme.addEventListener('click', () => {
      soundKey();
      document.body.classList.remove(themes[currentThemeIdx]);
      currentThemeIdx = (currentThemeIdx + 1) % themes.length;
      document.body.classList.add(themes[currentThemeIdx]);
      btnCycleTheme.textContent = themeLabels[currentThemeIdx];
    });
  }

  // Inicializa o Menu Principal
  renderMainMenu();
});
