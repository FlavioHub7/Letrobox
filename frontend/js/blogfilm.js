/**
 * LEXCINE - BlogFilm Community Logic
 * Handles interactive forum discussions, comments, likes, filters, and real-time community engagement
 */
import { getBlogPosts as fetchDbBlogPosts, createBlogPost as saveDbBlogPost } from './db.js';


// ── Emoji Picker ──────────────────────────────────────────────────────────────
const EMOJI_CATEGORIES = [
  { label: '😊 Reações', emojis: ['😀','😂','🤣','😍','🥰','😎','🤩','😭','😡','🤔','😱','🥳','😴','😏','🤯','😤','🥺','😇','🤗','😬'] },
  { label: '🎬 Cinema',  emojis: ['🎬','🍿','🎥','🎞️','🎭','⭐','🏆','🎖️','🔥','💯','👏','🫶','❤️','💔','💥','🚀','✨','🌟','💫','🧠'] },
  { label: '👍 Gestos',  emojis: ['👍','👎','👌','🤌','✌️','🤞','🫡','🙌','💪','🤜','🫂','🤝','☝️','🖖','🤙','💁','🙏','👀','💀','🤡'] },
];

let activePickerInput = null;

function createEmojiPicker(targetInput) {
  // Remove picker antigo
  document.querySelectorAll('.emoji-picker-panel').forEach(p => p.remove());

  if (activePickerInput === targetInput) {
    activePickerInput = null;
    return;
  }
  activePickerInput = targetInput;

  const panel = document.createElement('div');
  panel.className = 'emoji-picker-panel';

  EMOJI_CATEGORIES.forEach(cat => {
    const catEl = document.createElement('div');
    catEl.className = 'emoji-cat';
    catEl.innerHTML = `<span class="emoji-cat-label">${cat.label}</span>`;

    const grid = document.createElement('div');
    grid.className = 'emoji-grid';

    cat.emojis.forEach(emoji => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'emoji-btn';
      btn.textContent = emoji;
      btn.title = emoji;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const pos = targetInput.selectionStart ?? targetInput.value.length;
        const before = targetInput.value.slice(0, pos);
        const after  = targetInput.value.slice(pos);
        targetInput.value = before + emoji + after;
        targetInput.focus();
        const newPos = pos + emoji.length;
        targetInput.setSelectionRange(newPos, newPos);
        targetInput.dispatchEvent(new Event('input'));
      });
      grid.appendChild(btn);
    });

    catEl.appendChild(grid);
    panel.appendChild(catEl);
  });

  // Posiciona abaixo do botão trigger
  const trigger = targetInput.parentElement?.querySelector('.emoji-trigger-btn');
  if (trigger) {
    trigger.parentElement.style.position = 'relative';
    trigger.parentElement.appendChild(panel);
  } else {
    targetInput.parentElement.style.position = 'relative';
    targetInput.parentElement.appendChild(panel);
  }

  // Fecha ao clicar fora
  setTimeout(() => {
    document.addEventListener('click', closePicker);
  }, 0);
}

function closePicker() {
  document.querySelectorAll('.emoji-picker-panel').forEach(p => p.remove());
  activePickerInput = null;
  document.removeEventListener('click', closePicker);
}
// ──────────────────────────────────────────────────────────────────────────────


document.addEventListener('DOMContentLoaded', () => {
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
  const blogSpoilerCheckbox = document.getElementById('blog-has-spoiler');
  const blogCharCount = document.getElementById('blog-char-count');
  const blogSearchInput = document.getElementById('blog-search-input');
  const blogSearchClear = document.getElementById('bf-search-clear');
  const blogSortSelect = document.getElementById('blog-sort-select');
  const blogFilterBtns = document.querySelectorAll('.blog-filter-btn');
  const catSelectorBtns = document.querySelectorAll('#bf-cat-selector .bf-cat-chip');
  const btnFocusComposer = document.getElementById('btn-focus-composer');

  let currentBlogFilter = 'all';
  let currentBlogSearch = '';
  let currentBlogSort = 'recent';
  const collapsedComments = new Set();

  const SMILE_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M8 14s1.5 2 4 2 4-2 4-2"></path><line x1="9" y1="9" x2="9.01" y2="9"></line><line x1="15" y1="9" x2="15.01" y2="9"></line></svg>';

  // Sincroniza chips visuais de categoria com o select
  catSelectorBtns.forEach((chip) => {
    chip.addEventListener('click', () => {
      const cat = chip.getAttribute('data-cat');
      catSelectorBtns.forEach((c) => {
        c.classList.remove('active');
        c.setAttribute('aria-pressed', 'false');
      });
      chip.classList.add('active');
      chip.setAttribute('aria-pressed', 'true');
      if (blogCategorySelect && cat) {
        blogCategorySelect.value = cat;
      }
    });
  });

  // Botão Hero -> focar compositor
  if (btnFocusComposer) {
    btnFocusComposer.addEventListener('click', () => {
      document.getElementById('blogfilm-composer')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => blogMovieInput?.focus(), 300);
    });
  }

  // Contador de caracteres no textarea
  if (blogContentInput && blogCharCount) {
    const updateCount = () => {
      blogCharCount.textContent = `${blogContentInput.value.length} / 1000`;
    };
    blogContentInput.addEventListener('input', updateCount);
    updateCount();
  }

  // Injetar botão de emoji no textarea do formulário de criação
  if (blogContentInput) {
    const wrapper = document.createElement('div');
    wrapper.className = 'emoji-trigger-wrap';
    blogContentInput.parentNode.insertBefore(wrapper, blogContentInput);
    wrapper.appendChild(blogContentInput);
    const emojiBtn = document.createElement('button');
    emojiBtn.type = 'button';
    emojiBtn.className = 'emoji-trigger-btn';
    emojiBtn.title = 'Inserir emoji';
    emojiBtn.setAttribute('aria-label', 'Inserir emoji');
    emojiBtn.innerHTML = SMILE_SVG;
    emojiBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      createEmojiPicker(blogContentInput);
    });
    wrapper.appendChild(emojiBtn);
  }

  // Auto-fill logged-in user & sincroniza avatar rápido
  function updateUserQuickAvatar(authorName) {
    const avatarEl = document.getElementById('blog-user-avatar');
    if (!avatarEl) return;
    const avatarUrl = getAuthorAvatar(authorName || '@cinefilo');
    avatarEl.innerHTML = `
      <img src="${avatarUrl}" alt="Avatar" loading="lazy" onerror="this.style.display='none';">
      <span class="avatar-letter">🎬</span>
    `;
  }

  try {
    const userSession = JSON.parse(sessionStorage.getItem('lexcine_user') || localStorage.getItem('lexcine_user'));
    if (userSession && userSession.username && blogAuthorInput) {
      blogAuthorInput.value = userSession.username;
    }
  } catch {}

  if (blogAuthorInput) {
    blogAuthorInput.addEventListener('input', () => {
      updateUserQuickAvatar(blogAuthorInput.value.trim());
    });
    updateUserQuickAvatar(blogAuthorInput.value.trim() || '@cinefilo');
  }

  function renderBlogFeed() {
    if (!blogfilmFeed) return;

    const posts = getBlogPosts();
    updateBlogStats(posts);

    let filtered = [...posts];

    if (currentBlogFilter === 'saved') {
      filtered = filtered.filter((p) => Boolean(p.saved));
    } else if (currentBlogFilter !== 'all') {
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

    if (currentBlogSort === 'likes') {
      filtered.sort((a, b) => (b.likes || 0) - (a.likes || 0));
    } else if (currentBlogSort === 'comments') {
      filtered.sort((a, b) => (b.comments?.length || 0) - (a.comments?.length || 0));
    }

    if (filtered.length === 0) {
      blogfilmFeed.innerHTML = `
        <div class="bf-empty-state">
          <div class="bf-empty-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="3"></rect><path d="M7 2v20M17 2v20M2 12h20"></path></svg>
          </div>
          <h4>Nenhuma discussão encontrada</h4>
          <p>${currentBlogFilter === 'saved' ? 'Você ainda não salvou nenhuma discussão. Clique em Salvar em qualquer tópico!' : 'Tente ajustar o filtro ou seja o primeiro a iniciar esse debate acima.'}</p>
        </div>
      `;
      return;
    }

    const categoryMap = {
      debate: {
        label: 'Debate',
        class: 'badge-cat-debate',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>'
      },
      teoria: {
        label: 'Teoria',
        class: 'badge-cat-teoria',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>'
      },
      critica: {
        label: 'Crítica',
        class: 'badge-cat-critica',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'
      },
      recomendacao: {
        label: 'Recomendação',
        class: 'badge-cat-recomendacao',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>'
      }
    };

    const filmIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="3"/><path d="M7 2v20M17 2v20M2 12h20"/></svg>';

    blogfilmFeed.innerHTML = filtered
      .map((post) => {
        const catInfo = categoryMap[post.category] || categoryMap.debate;
        const comments = post.comments || [];
        const isCollapsed = collapsedComments.has(post.id);

        const commentsHtml = comments
          .map((c) => {
            const letter = ((c.author || '@').replace('@', '').charAt(0) || 'U').toUpperCase();
            const avatar = c.avatarUrl || getAuthorAvatar(c.author);
            return `
          <div class="comment-item">
            <div class="comment-avatar">
              <img src="${avatar}" alt="${c.author}" loading="lazy" onerror="this.style.display='none';">
              <span class="avatar-letter">${letter}</span>
            </div>
            <div class="comment-body">
              <div class="comment-meta-line">
                <strong>${c.author}</strong>
                <small>${c.timestamp || 'Agora'}</small>
              </div>
              <p>${c.text}</p>
            </div>
          </div>
        `;
          })
          .join('');

        const postLetter = post.avatarLetter || ((post.author || '@').replace('@', '').charAt(0) || 'C').toUpperCase();
        const postAvatar = post.avatarUrl || getAuthorAvatar(post.author);
        const spoilerBadge = post.hasSpoiler ? '<span class="post-badge-spoiler">Spoiler</span>' : '';
        const spoilerOverlay = post.hasSpoiler
          ? `<div class="spoiler-curtain" data-reveal-spoiler="${post.id}">
               <button type="button" class="spoiler-reveal-btn">
                 <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                 Contém Spoilers — Clique para revelar
               </button>
             </div>`
          : '';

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
              <button type="button" class="post-badge-movie" data-filter-movie="${post.movie}" title="Filtrar por ${post.movie}">${filmIcon}<span>${post.movie}</span></button>
              <span class="post-badge-cat ${catInfo.class}">${catInfo.icon}<span>${catInfo.label}</span></span>
              ${spoilerBadge}
            </div>
          </div>

          <h3 class="post-card-title">${post.title}</h3>
          <div class="post-card-content-wrap ${post.hasSpoiler ? 'spoiler-hidden' : ''}">
            <p class="post-card-content">${post.content}</p>
            ${spoilerOverlay}
          </div>

          <div class="post-card-actions">
            <div class="actions-left">
              <button type="button" class="post-action-btn btn-like ${post.liked ? 'liked' : ''}" data-action="like" data-id="${post.id}">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="${post.liked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                </svg>
                <span>${post.likes || 0}</span>
              </button>

              <button type="button" class="post-action-btn btn-toggle-comments" data-action="toggle-comments" data-id="${post.id}">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                </svg>
                <span>${comments.length} ${comments.length === 1 ? 'Comentário' : 'Comentários'}</span>
              </button>
            </div>

            <div class="actions-right">
              <button type="button" class="post-action-btn btn-bookmark ${post.saved ? 'saved' : ''}" data-action="bookmark" data-id="${post.id}" title="${post.saved ? 'Remover dos salvos' : 'Salvar discussão'}">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="${post.saved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
                </svg>
                <span>${post.saved ? 'Salvo' : 'Salvar'}</span>
              </button>

              <button type="button" class="post-action-btn btn-share" data-action="share" data-id="${post.id}" title="Compartilhar discussão">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="18" cy="5" r="3"></circle>
                  <circle cx="6" cy="12" r="3"></circle>
                  <circle cx="18" cy="19" r="3"></circle>
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
                </svg>
                <span>Compartilhar</span>
              </button>
            </div>
          </div>

          <!-- Comentários -->
          <div class="post-comments-area ${isCollapsed ? 'collapsed' : ''}" id="comments-${post.id}">
            <div class="comments-list">
              ${commentsHtml || '<p style="font-size:0.82rem; color:var(--bf-text-muted); margin: 0 0 0.5rem;">Nenhum comentário ainda. Seja o primeiro a participar!</p>'}
            </div>
            
            <form class="add-comment-box" data-post-id="${post.id}">
              <div class="comment-input-wrap">
                <input type="text" class="add-comment-input" placeholder="Escreva seu comentário sobre este filme..." required>
                <button type="button" class="emoji-trigger-btn comment-emoji-btn" title="Inserir emoji" aria-label="Inserir emoji" data-post-id="${post.id}">${SMILE_SVG}</button>
              </div>
              <button type="submit" class="bf-comment-submit">
                <span>Enviar</span>
              </button>
            </form>
          </div>
        </article>
      `;
      })
      .join('');

    attachBlogFeedListeners();
  }

  function applyMovieFilter(movie) {
    if (!movie || !blogSearchInput) return;
    blogSearchInput.value = movie;
    currentBlogSearch = movie;
    blogSearchClear?.classList.toggle('visible', movie.trim().length > 0);
    renderBlogFeed();
    blogfilmFeed?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    showToast(`Filtrando discussões sobre "${movie}"`, 'info');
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

    // Alternar comentários (expandir / recolher)
    blogfilmFeed.querySelectorAll('.btn-toggle-comments').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        if (!id) return;
        const area = document.getElementById(`comments-${id}`);
        if (!area) return;
        if (collapsedComments.has(id)) {
          collapsedComments.delete(id);
          area.classList.remove('collapsed');
        } else {
          collapsedComments.add(id);
          area.classList.add('collapsed');
        }
      });
    });

    // Salvar / Bookmark discussão
    blogfilmFeed.querySelectorAll('.btn-bookmark').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const posts = getBlogPosts();
        const post = posts.find((p) => p.id === id);
        if (!post) return;

        post.saved = !post.saved;
        saveBlogPosts(posts);
        showToast(post.saved ? 'Discussão salva nos seus favoritos!' : 'Removida das discussões salvas.', 'info');
        renderBlogFeed();
      });
    });

    // Revelar Spoiler
    blogfilmFeed.querySelectorAll('.spoiler-curtain').forEach((curtain) => {
      curtain.addEventListener('click', () => {
        const wrap = curtain.closest('.post-card-content-wrap');
        wrap?.classList.remove('spoiler-hidden');
        curtain.remove();
      });
    });

    // Filtrar ao clicar na tag do filme no card
    blogfilmFeed.querySelectorAll('.post-badge-movie[data-filter-movie]').forEach((badge) => {
      badge.addEventListener('click', () => {
        const movie = badge.getAttribute('data-filter-movie');
        if (movie) applyMovieFilter(movie);
      });
    });

    // Compartilhar
    blogfilmFeed.querySelectorAll('.btn-share').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const url = `${window.location.origin}${window.location.pathname}#${id}`;
        navigator.clipboard?.writeText(url).catch(() => {});
        showToast('Link da discussão copiado para a área de transferência!', 'success');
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
          const userSession = JSON.parse(sessionStorage.getItem('lexcine_user') || localStorage.getItem('lexcine_user'));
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

        collapsedComments.delete(postId);
        saveBlogPosts(posts);
        showToast('Comentário publicado na discussão!', 'success');
        renderBlogFeed();
      });
    });

    // Botões de emoji nos comentários
    blogfilmFeed.querySelectorAll('.comment-emoji-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const postId = btn.getAttribute('data-post-id');
        const form = blogfilmFeed.querySelector(`.add-comment-box[data-post-id="${postId}"]`);
        const input = form?.querySelector('.add-comment-input');
        if (input) createEmojiPicker(input);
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
      const hasSpoiler = Boolean(blogSpoilerCheckbox?.checked);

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
        hasSpoiler,
        title,
        content,
        likes: 1,
        liked: true,
        saved: false,
        timestamp: 'Agora',
        comments: []
      };

      posts.unshift(newPost);
      saveBlogPosts(posts);

      // Limpa formulário
      blogTitleInput.value = '';
      blogContentInput.value = '';
      if (blogSpoilerCheckbox) blogSpoilerCheckbox.checked = false;
      if (blogCharCount) blogCharCount.textContent = '0 / 1000';

      showToast('Seu tópico foi publicado no BlogFilm com sucesso!', 'success');
      renderBlogFeed();

      // Rola suavemente até o topo do feed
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

  // Ordenação do feed
  if (blogSortSelect) {
    blogSortSelect.addEventListener('change', (e) => {
      currentBlogSort = e.target.value || 'recent';
      renderBlogFeed();
    });
  }

  // Busca em tempo real + botão limpar
  if (blogSearchInput) {
    blogSearchInput.addEventListener('input', (e) => {
      currentBlogSearch = e.target.value;
      blogSearchClear?.classList.toggle('visible', currentBlogSearch.trim().length > 0);
      renderBlogFeed();
    });
  }

  if (blogSearchClear && blogSearchInput) {
    blogSearchClear.addEventListener('click', () => {
      blogSearchInput.value = '';
      currentBlogSearch = '';
      blogSearchClear.classList.remove('visible');
      blogSearchInput.focus();
      renderBlogFeed();
    });
  }

  // Filmes em destaque na sidebar
  document.querySelectorAll('.trending-item').forEach((item) => {
    item.addEventListener('click', () => {
      const movie = item.getAttribute('data-movie');
      if (movie) applyMovieFilter(movie);
    });
  });

  // Tags rápidas na sidebar
  document.querySelectorAll('.bf-quick-tag[data-quick-tag]').forEach((tagBtn) => {
    tagBtn.addEventListener('click', () => {
      const tag = tagBtn.getAttribute('data-quick-tag');
      if (tag) applyMovieFilter(tag);
    });
  });

  // Notificações Toast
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

  // Render inicial
  renderBlogFeed();
});
