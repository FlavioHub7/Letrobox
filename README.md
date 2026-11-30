# 🎬 DevCine — Plataforma Cinemática & Social

<p align="center">
  <img src="public/icons/icon-192.png" alt="DevCine Logo" width="96" height="96" style="border-radius: 20px;">
</p>

<p align="center">
  <strong>A experiência cinematográfica definitiva: catálogo interativo, comunidade cinéfila, locadora virtual 72h e suporte offline via PWA.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Vite-v8.3-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite">
  <img src="https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript">
  <img src="https://img.shields.io/badge/Supabase-Database-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase">
  <img src="https://img.shields.io/badge/PWA-Ready-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white" alt="PWA">
  <img src="https://img.shields.io/badge/HTML5-CSS3-E34F26?style=for-the-badge&logo=html5&logoColor=white" alt="HTML5 & CSS3">
  <img src="https://img.shields.io/badge/License-ISC-blue?style=for-the-badge" alt="License">
</p>

---

## 🌟 Visão Geral

O **DevCine** é uma aplicação web moderna e imersiva construída para entusiastas de cinema. Combinando o design elegante de plataformas modernas de streaming (Apple TV+, Linear, Netflix) com elementos de redes sociais e uma pitada de nostalgia retrô dos anos 80 e 90, o projeto entrega uma experiência rica tanto no desktop quanto em dispositivos móveis.

> 📐 **Para desenvolvedores e avaliadores técnicos:** Consulte o documento detalhado de arquitetura de software, diagramas e Architecture Decision Records em [ARCHITECTURE.md](ARCHITECTURE.md).

---

## ✨ Principais Funcionalidades

### 1. 🎞️ Catálogo & Busca Inteligente
- **Busca em Tempo Real:** Pesquisa integrada para títulos, séries e clássicos.
- **Filtros por Gênero & Categoria:** Ação, Sci-Fi, Suspense, Clássicos, Indicados ao Oscar e mais.
- **Modal de Detalhes:** Sinopse completa, notas, gênero, ano de lançamento, elenco e trailer.
- **Sistema de Avaliação & Favoritos:** Dê sua nota, escreva críticas e salve em sua lista pessoal.

### 2. 🎲 Roleta Cinéfila (*"O Que Assistir?"*)
- Resolva a indecisão com um clique:
  - **Modo Humor:** Recomendações baseadas no seu estado emocional (adrenalina, reflexão, risadas, nostalgia).
  - **Giro da Roleta:** Seleção aleatória de joias cinematográficas para maratonar.

### 3. 📼 Locadora Virtual 72h & Modo Retrô VHS
- **Aluguel Temporário:** Alugue títulos com contagem regressiva de 72 horas e devolução 100% automática.
- **Cupom Fiscal Térmico:** Recibo colecionável gerado no momento do aluguel.
- **Filtro Nostalgia VHS:** Simulação de fitas VHS analógicas com scanlines de tubo CRT e efeito vintage.
- **Terminal Legado DOS (`terminal-legado.html`):** *Easter egg* que recria os sistemas de terminal verde das locadoras clássicas dos anos 80/90.

### 4. 💬 BlogFilm (Comunidade & Fórum)
- Feed de discussões com persistência no **Supabase**.
- Crie tópicos, comente nas postagens de outros cinéfilos e participe de debates sobre estreias.

### 5. 👥 Rede de Amigos & Match Cinéfilo
- Sugestão de cinéfilos por compatibilidade de gosto cinematográfico.
- Solicitações de amizade e acompanhamento social.

### 6. 👑 Cartão de Membro Holográfico 3D & Gamificação
- Cartão VIP virtual com efeito holográfico dinâmico que responde ao movimento do mouse ou inclinação do aparelho.
- Sistema de patentes e permissões: Usuário Comum, VIP, Família e **Super Admin**.

### 7. 📱 PWA (Progressive Web App)
- **Instalável:** Funciona como aplicativo nativo no Windows, macOS, Android e iOS.
- **Suporte Offline:** Service Worker inteligente e página de contingência (`offline.html`) para manter navegação mesmo sem internet.

---

## 🛠️ Tecnologias Utilizadas

| Tecnologia | Descrição |
|---|---|
| **Vite 8** | Bundler de última geração com inicialização instantânea e Hot Module Replacement (HMR). |
| **JavaScript (ES6+ Modules)** | Arquitetura modular e orientada a componentes desacoplados. |
| **Supabase** | Backend-as-a-Service (PostgreSQL em nuvem) para autenticação e postagens. |
| **CSS3 Avançado** | Design system próprio, Glassmorphism, CSS Custom Properties e responsividade total. |
| **PWA & Service Worker** | Cache estático de assets, manifest e experiência offline. |

---

## 🚀 Como Executar o Projeto Localmente

### Pré-requisitos
- [Node.js](https://nodejs.org/) (versão 18 ou superior)
- [Git](https://git-scm.com/)

### Passo a Passo

1. **Clone o repositório:**
   ```bash
   git clone https://github.com/FlavioHub7/Letrobox.git
   cd Letrobox
   ```

2. **Instale as dependências:**
   ```bash
   npm install
   ```

3. **Configure as variáveis de ambiente (Opcional):**
   ```bash
   cp .env.example .env
   ```
   *(O projeto já conta com fallback automático para execução imediata em modo demo)*

4. **Inicie o servidor de desenvolvimento:**
   ```bash
   npm run dev
   ```

5. **Acesse no navegador:**
   - Página Inicial: [http://localhost:5173/](http://localhost:5173/)
   - Dashboard: [http://localhost:5173/dashboard.html](http://localhost:5173/dashboard.html)
   - BlogFilm: [http://localhost:5173/blogfilm.html](http://localhost:5173/blogfilm.html)
   - Terminal Legado: [http://localhost:5173/terminal-legado.html](http://localhost:5173/terminal-legado.html)

6. **Para gerar a versão de produção otimizada:**
   ```bash
   npm run build
   ```

---

## 🔑 Credenciais de Demonstração (Super Admin)

Para testar todos os recursos com permissões elevadas de administração:

- **Usuário / Identificador:** `@flaviohub7` *(ou `flaviohub7` / `flaviohub7@gmail.com`)*
- **Senha:** `admin123`
- **Nível:** 👑 **Super Admin**

---

## 📂 Estrutura de Diretórios

```
DevCine/
├── assets/
│   └── images/              # Pôsteres locais em alta definição e banners
├── css/
│   ├── styles.css           # Design system base, resets e estilos globais
│   ├── dashboard.css        # Estilos do catálogo, modais e cabeçalho Apple TV+
│   ├── blogfilm.css         # Estilos da comunidade e posts
│   ├── perfil.css           # Estilos da página de perfil do usuário
│   ├── terminal.css         # Estilos retrô CRT do terminal legado
│   └── interactive-bg.css   # Iluminação ambiente de fundo dinâmico
├── js/
│   ├── app.js               # Lógica da landing page e autenticação
│   ├── dashboard.js         # Lógica do catálogo, roleta, favoritos e locadora
│   ├── blogfilm.js          # Lógica da comunidade e integração Supabase
│   ├── perfil.js            # Gerenciamento de perfil e histórico
│   ├── db.js                # Conexão com Supabase e fallback local
│   ├── pwa.js               # Registro de Service Worker e instalação PWA
│   ├── interactive-bg.js    # Canvas de luz ambiente interativo
│   └── terminal.js          # Emulador de terminal vintage DOS
├── public/
│   ├── favicon.svg          # Ícone de favoritos SVG
│   ├── manifest.json        # Manifesto do Progressive Web App (PWA)
│   ├── sw.js                # Service Worker para cache e contingência offline
│   ├── offline.html         # Página exibida na ausência de conexão
│   └── icons/               # Ícones de aplicação (192px, 512px, maskable)
├── dist/                    # Build final de produção gerado pelo Vite
├── *.html                   # Páginas HTML semânticas da aplicação
├── vite.config.js           # Configuração de build multi-páginas do Vite
├── package.json             # Dependências e scripts npm
├── ARCHITECTURE.md          # Arquitetura de software e ADRs técnicos
└── README.md                # Documentação geral do projeto
```

---

## 👨‍💻 Autor

Desenvolvido por **Flávio Silva** ([@FlavioHub7](https://github.com/FlavioHub7)).

---

## 📄 Licença

Este projeto está licenciado sob a licença **ISC**. Sinta-se livre para usar, aprender e contribuir!
