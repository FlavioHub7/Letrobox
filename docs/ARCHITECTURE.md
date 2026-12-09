# 🏛️ DevCine — Arquitetura de Software & Decisões Técnicas (ADR)

Este documento descreve a visão arquitetural, o modelo de camadas, as estratégias de persistência e os **Architecture Decision Records (ADRs)** que fundamentam a engenharia do **DevCine**. Ele serve como guia para desenvolvedores, revisores de código e avaliadores técnicos.

---

## 1. Visão Geral da Arquitetura

O **DevCine** foi projetado seguindo uma arquitetura **Multi-Page Application (MPA) moderna baseada em módulos ES6 nativos**, impulsionada pelo **Vite** e combinada com princípios de **Offline-First via PWA (Progressive Web App)**.

```mermaid
graph TD
    subgraph Cliente ["Camada de Apresentação (Browser)"]
        UI["Páginas HTML5 + CSS3 (Glassmorphism & Responsivo)"]
        Controllers["Controllers Modulares JS (app.js, dashboard.js, blogfilm.js, perfil.js)"]
        BgEngine["Interactive BG Engine (Canvas 2D + rAF)"]
    end

    subgraph SW ["Camada PWA & Conectividade"]
        ServiceWorker["Service Worker (sw.js)"]
        CacheStorage["Cache Storage (App Shell & Assets)"]
    end

    subgraph DataLayer ["Camada de Dados (Data Access Layer - db.js)"]
        DBClient["Database Facade (db.js)"]
        LocalStore["LocalStorage Fallback (JSON Store)"]
    end

    subgraph Backend ["Serviços Externos / Nuvem"]
        Supabase["Supabase Cloud (PostgreSQL + Realtime)"]
        OMDb["OMDb / TMDB API (Metadados de Filmes)"]
        CDN["Amazon Media CDN (Pôsteres e Capas)"]
    end

    UI --> Controllers
    Controllers --> DBClient
    Controllers --> BgEngine
    UI -.-> ServiceWorker
    ServiceWorker --> CacheStorage
    DBClient --> Supabase
    DBClient -.->|Failover Offline| LocalStore
    Controllers --> OMDb
    UI --> CDN
```

---

## 2. Padrão em Camadas (Layered Architecture)

A base de código segue uma separação estrita de responsabilidades:

1. **Presentation Layer (`*.html`, `css/*.css`)**:
   - HTML semântico com marcação acessível (`aria-*`, `role`).
   - CSS modularizado por domínio (`styles.css`, `dashboard.css`, `blogfilm.css`, `perfil.css`, `terminal.css`).
   - Sistema de design baseado em variáveis CSS Custom Properties, layout Flexbox/CSS Grid e aceleração por GPU (`transform`, `opacity`).

2. **Application Controller Layer (`js/*.js`)**:
   - Cada página HTML possui um controller dedicado e desacoplado (`app.js` para landing/auth, `dashboard.js` para catálogo/modais, `blogfilm.js` para comunidade, `perfil.js` para perfil).
   - Gerenciamento de eventos com *debouncing*, *passive event listeners* e ciclo de vida controlado por `DOMContentLoaded`.

3. **Data Access Layer (`js/db.js`)**:
   - Atua como uma **Facade / Repository Pattern**, expondo funções assíncronas uniformes (`getReviews()`, `saveReview()`, `getUserRentals()`, `authenticate()`).
   - O restante da aplicação não sabe se os dados vieram da nuvem (Supabase) ou do cache local.

4. **Service Worker Layer (`public/sw.js`, `js/pwa.js`)**:
   - Interceptação de tráfego de rede para suporte a conexões instáveis e offline total.

---

## 3. Architecture Decision Records (ADR)

### ADR-001: Vanilla JavaScript (ES6+ Modules) vs SPA Frameworks (React, Vue, Angular)

- **Status:** Aprovado e Implementado
- **Contexto:** Plataformas modernas de streaming precisam de inicialização ultrarrápida, alta fidelidade gráfica e baixa sobrecarga de memória. Avaliou-se o uso de React/Next.js versus JavaScript nativo com módulos ES6.
- **Decisão:** Optou-se por **Vanilla JavaScript ES6+ modular**.
- **Justificativa Técnica:**
  - **Zero Overhead de Runtime:** Não há 40–150 kB de biblioteca de Virtual DOM sendo carregada e executada antes da primeira renderização (*Time to Interactive — TTI* quase instantâneo).
  - **Controle Cirúrgico de DOM:** Animações interativas (como o holofote do cursor, efeito holográfico do cartão de sócio e partículas de poeira cósmica) exigem manipulação direta de nós DOM e Canvas a 60 FPS, sem penalidade de reconciliação de estado de frameworks.
  - **Tempo de Build Relâmpago:** Build completo de produção em ~700ms no Vite.

---

### ADR-002: Multi-Page Application (MPA) no Vite com Vendor Chunk Splitting

- **Status:** Aprovado e Implementado
- **Contexto:** Inicialmente, o código da aplicação e as dependências externas estavam sendo embutidos em um único bundle monolithic de mais de 230 kB (`db.js`), atrasando o parsing inicial do JS.
- **Decisão:** Configurar o Vite com `rollupOptions.input` multi-página e `manualChunks` isolando o SDK do Supabase.
- **Configuração no `vite.config.js`:**
  ```javascript
  output: {
    manualChunks(id) {
      if (id.includes('@supabase/supabase-js')) {
        return 'supabase-vendor';
      }
    }
  }
  ```
- **Consequências:**
  - O bundle do código de domínio (`db.js`) caiu de **231.6 kB para apenas 17.5 kB** (redução de 92%).
  - A biblioteca do Supabase (`supabase-vendor.js`) fica isolada e é armazenada em cache HTTP de longo prazo pelo navegador, não precisando ser baixada novamente quando o código do DevCine for modificado.

---

### ADR-003: Estratégia Híbrida de Dados (Cloud-First com Failover Offline-First)

- **Status:** Aprovado e Implementado
- **Contexto:** Em conferências, bancas ou redes móveis, a conectividade à internet pode oscilar ou falhar. Uma aplicação que trava ou exibe tela em branco ao perder o sinal passa sensação de amadorismo.
- **Decisão:** Implementação de uma arquitetura híbrida de persistência:
  1. **Primary Source:** PostgreSQL em nuvem via cliente Supabase oficial.
  2. **Fallback Source:** LocalStorage serializado em JSON com esquema compatível.
  3. **Auto-Recovery:** Se qualquer chamada de API retornar erro de rede (`NetworkError`, `fetch failed`), o `db.js` aciona o fallback local imediatamente, garantindo que o catálogo, filmes alugados e carteira continuem funcionando.

---

### ADR-004: Estratégia de Caching no Service Worker (PWA)

- **Status:** Aprovado e Implementado
- **Políticas adotadas:**
  - **Cache-First (com Network Fallback):** Para arquivos estáticos do App Shell (`index.html`, `dashboard.html`, `.css`, ícones SVG e pôsteres locais em `assets/images/`).
  - **Network-First (com Fallback para `offline.html`):** Para navegação e requisições dinâmicas de novas páginas.
  - **Decodificação Assíncrona:** Todas as imagens utilizam `decoding="async"` e `loading="lazy"`, liberando a thread de renderização da CPU.
  - **DNS Prefetching:** Inclusão de `<link rel="dns-prefetch">` no `<head>` para antecipar a resolução de DNS dos servidores da OMDb, Amazon CDN e Supabase em paralelo.

---

### ADR-005: Ciclo de Vida do Canvas 2D e Economia de Bateria/CPU

- **Status:** Aprovado e Implementado
- **Contexto:** Efeitos visuais contínuos de Canvas que rodam a 60 FPS consomem CPU/GPU mesmo quando o usuário troca de aba no navegador.
- **Decisão:** O módulo `js/interactive-bg.js` se inscreve no evento nativo `document.addEventListener('visibilitychange')`:
  - Se `document.hidden === true`, o loop de `requestAnimationFrame` é imediatamente cancelado com `cancelAnimationFrame()`. O consumo de CPU/GPU vai a **0%**.
  - Quando a aba volta a ficar visível, o loop é retomado sem que o usuário perceba qualquer corte.
  - Adicionalmente, todos os ouvintes de eventos de mouse e resize usam `{ passive: true }`, prevenindo bloqueios na *Compositor Thread* do navegador.

---

### ADR-006: Prevenção de Cumulative Layout Shift (CLS) com Skeleton Shimmer

- **Status:** Aprovado e Implementado
- **Contexto:** Ao pesquisar filmes na API OMDb ou trocar filtros de categoria, o esvaziamento da grade com spinner causava saltos visuais bruscos na interface.
- **Decisão:** Implementação de **Skeleton Loading** com 10 cards em esqueleto mantendo a proporção `2:3` do pôster real, com gradiente de varredura CSS (`skeleton-sweep` a 1.6s) e fade-in suave (`onload`) dos pôsteres.

---

## 4. Modelo de Dados Relacional (Supabase PostgreSQL)

```sql
-- 1. Perfis de Usuários & Níveis de Acesso
CREATE TABLE public.user_profiles (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  username text UNIQUE NOT NULL,
  display_name text,
  email text,
  avatar_url text,
  bio text,
  role text DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'super_admin')),
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Avaliações e Críticas da Comunidade
CREATE TABLE public.user_reviews (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  username text NOT NULL,
  movie_id text NOT NULL,
  movie_title text,
  movie_poster text,
  rating numeric NOT NULL CHECK (rating >= 0 AND rating <= 5),
  review_text text,
  likes_count integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Lista de Favoritos
CREATE TABLE public.user_favorites (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  username text NOT NULL,
  movie_id text NOT NULL,
  movie_title text,
  movie_poster text,
  movie_type text,
  movie_year text,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(username, movie_id)
);

-- 4. Postagens do Fórum BlogFilm
CREATE TABLE public.blog_posts (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  author text NOT NULL,
  title text NOT NULL,
  content text NOT NULL,
  category text DEFAULT 'Geral',
  likes_count integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);
```

---

## 5. Práticas de Segurança Implementadas

1. **Gestão Segura de Segredos via `.env`:**
   - Variáveis sensíveis como `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` são injetadas em tempo de compilação pelo Vite.
   - O arquivo `.env` é explicitamente bloqueado pelo `.gitignore`.
   - Arquivo `.env.example` documentado para onboarding de novos colaboradores.

2. **Role-Based Access Control (RBAC):**
   - Papéis estritos definidos: `user`, `vip`, `super_admin`.
   - Funções administrativas (moderação, reset de catálogo, concessão de planos) são isoladas por verificação de permissão no `js/db.js`.

3. **Fallback Seguro sem Quebra de Execução:**
   - Fallback de credenciais públicas do Supabase garante que mesmo em ambientes sem `.env` (ex: clone rápido de demonstração), a aplicação inicia sem falha fatal.
