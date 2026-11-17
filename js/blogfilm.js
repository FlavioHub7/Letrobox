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
  const blogSearchInput = document.getElementById('blog-search-input');
  const blogFilterBtns = document.querySelectorAll('.blog-filter-btn');

  let currentBlogFilter = 'all';
  let currentBlogSearch = '';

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
    emojiBtn.textContent = '😊';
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
              <div class="comment-input-wrap">
                <input type="text" class="add-comment-input" placeholder="Escreva seu comentário sobre este filme..." required>
                <button type="button" class="emoji-trigger-btn comment-emoji-btn" title="Inserir emoji" data-post-id="${post.id}">😊</button>
              </div>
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

        saveBlogPosts(posts);
        showToast('💬 Comentário publicado na discussão!', 'success');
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

  // Busca em tempo real
  if (blogSearchInput) {
    blogSearchInput.addEventListener('input', (e) => {
      currentBlogSearch = e.target.value;
      renderBlogFeed();
    });
  }

  // Filmes em destaque na sidebar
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
