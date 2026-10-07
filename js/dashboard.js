/**
 * LEXCINE - Dashboard & Catalog Logic (OMDb API Integration)
 * API Key: cecdc6eb
 */

document.addEventListener('DOMContentLoaded', () => {
  const OMDB_API_KEY = 'cecdc6eb';
  const OMDB_BASE_URL = 'https://www.omdbapi.com/';

  // --------------------------------------------------------------------------
  // Sessão do Usuário
  // --------------------------------------------------------------------------
  let currentUser = { username: '@cinefilo', isLoggedIn: true };
  try {
    const savedUser = JSON.parse(localStorage.getItem('lexcine_user'));
    if (savedUser && savedUser.username) {
      currentUser = savedUser;
    }
  } catch (err) {
    console.warn('Erro ao carregar sessão do usuário:', err);
  }

  // Atualiza nome e avatar no cabeçalho
  const dashUsernameEl = document.getElementById('dash-username');
  const dropdownUsernameEl = document.getElementById('dropdown-username');
  const userAvatarBadgeEl = document.getElementById('user-avatar-badge');

  if (dashUsernameEl) dashUsernameEl.textContent = currentUser.username;
  if (dropdownUsernameEl) dropdownUsernameEl.textContent = currentUser.username;
  if (userAvatarBadgeEl) {
    userAvatarBadgeEl.textContent = currentUser.username.replace('@', '').charAt(0).toUpperCase() || 'L';
  }

  // Logout
  const btnLogoutDash = document.getElementById('btn-logout-dash');
  if (btnLogoutDash) {
    btnLogoutDash.addEventListener('click', () => {
      localStorage.removeItem('lexcine_user');
      showToast('Sessão encerrada. Voltando ao início...', 'info');
      setTimeout(() => {
        window.location.href = 'index.html';
      }, 700);
    });
  }

  // Dropdown de Perfil
  const profileBtn = document.getElementById('profile-btn');
  const profileDropdown = document.getElementById('profile-dropdown');
  if (profileBtn && profileDropdown) {
    profileBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      profileDropdown.classList.toggle('hidden');
    });

    document.addEventListener('click', (e) => {
      if (!profileDropdown.contains(e.target) && !profileBtn.contains(e.target)) {
        profileDropdown.classList.add('hidden');
      }
    });
  }

  // --------------------------------------------------------------------------
  // Gerenciamento de Favoritos e Avaliações (LocalStorage)
  // --------------------------------------------------------------------------
  function getFavorites() {
    try {
      return JSON.parse(localStorage.getItem('lexcine_favorites')) || [];
    } catch {
      return [];
    }
  }

  function setFavorites(favs) {
    localStorage.setItem('lexcine_favorites', JSON.stringify(favs));
    updateFavoritesBadge();
  }

  function toggleFavorite(movie) {
    let favs = getFavorites();
    const idx = favs.findIndex((f) => f.imdbID === movie.imdbID);

    if (idx >= 0) {
      favs.splice(idx, 1);
      setFavorites(favs);
      showToast(`Removido dos favoritos: ${movie.Title}`, 'info');
      return false;
    } else {
      favs.push({
        imdbID: movie.imdbID,
        Title: movie.Title,
        Year: movie.Year,
        Type: movie.Type || 'movie',
        Poster: movie.Poster
      });
      setFavorites(favs);
      showToast(`⭐ Adicionado aos favoritos: ${movie.Title}`, 'success');
      return true;
    }
  }

  function isFavorite(imdbID) {
    return getFavorites().some((f) => f.imdbID === imdbID);
  }

  function updateFavoritesBadge() {
    const badge = document.getElementById('fav-count');
    if (badge) {
      badge.textContent = getFavorites().length;
    }
  }
  updateFavoritesBadge();

  // Avaliações dos Usuários
  function getReviews(imdbID) {
    try {
      const all = JSON.parse(localStorage.getItem('lexcine_reviews')) || {};
      return all[imdbID] || [];
    } catch {
      return [];
    }
  }

  function saveReview(imdbID, movieTitle, score, comment) {
    try {
      const all = JSON.parse(localStorage.getItem('lexcine_reviews')) || {};
      if (!all[imdbID]) all[imdbID] = [];

      const newReview = {
        user: currentUser.username,
        score,
        comment,
        date: new Date().toLocaleDateString('pt-BR'),
        movieTitle
      };

      all[imdbID].unshift(newReview);
      localStorage.setItem('lexcine_reviews', JSON.stringify(all));
      return newReview;
    } catch (e) {
      console.error('Erro ao salvar review:', e);
      return null;
    }
  }

  function getUserRating(imdbID) {
    try {
      const ratings = JSON.parse(localStorage.getItem('lexcine_user_ratings')) || {};
      return ratings[imdbID] || 0;
    } catch {
      return 0;
    }
  }

  function setUserRating(imdbID, score) {
    try {
      const ratings = JSON.parse(localStorage.getItem('lexcine_user_ratings')) || {};
      ratings[imdbID] = score;
      localStorage.setItem('lexcine_user_ratings', JSON.stringify(ratings));
    } catch (e) {
      console.error(e);
    }
  }

  // --------------------------------------------------------------------------
  // Catálogo & Busca OMDb API
  // --------------------------------------------------------------------------
  const moviesGrid = document.getElementById('movies-grid');
  const loadingState = document.getElementById('loading-state');
  const emptyState = document.getElementById('empty-state');
  const catalogHeading = document.getElementById('catalog-heading');
  const catalogSubheading = document.getElementById('catalog-subheading');

  const searchInput = document.getElementById('search-input');
  const searchForm = document.getElementById('search-form');
  const searchClearBtn = document.getElementById('search-clear-btn');
  const filterPills = document.querySelectorAll('.filter-pill');

  let currentFilter = 'all'; // 'all' | 'movie' | 'series' | 'favorites'
  let currentSearchQuery = '';
  let activeMoviesList = [];
  let currentModalMovie = null;

  // Filmes Populares Padrão para Carregamento Inicial
  const DEFAULT_TITLES = [
    'Interstellar',
    'Inception',
    'The Dark Knight',
    'Gladiator',
    'Fight Club',
    'Se7en',
    'Harry Potter',
    'Star Wars',
    'Pulp Fiction',
    'The Matrix',
    'Avatar',
    'Spider-Man'
  ];

  async function fetchMovieByTitle(title) {
    try {
      const res = await fetch(`${OMDB_BASE_URL}?apikey=${OMDB_API_KEY}&t=${encodeURIComponent(title)}&plot=short`);
      const data = await res.json();
      return data.Response === 'True' ? data : null;
    } catch {
      return null;
    }
  }

  async function fetchMovieById(id) {
    try {
      const res = await fetch(`${OMDB_BASE_URL}?apikey=${OMDB_API_KEY}&i=${id}&plot=full`);
      const data = await res.json();
      return data.Response === 'True' ? data : null;
    } catch {
      return null;
    }
  }

  async function searchMovies(query, type = '') {
    if (!query) return [];
    try {
      let url = `${OMDB_BASE_URL}?apikey=${OMDB_API_KEY}&s=${encodeURIComponent(query)}`;
      if (type && type !== 'all' && type !== 'favorites') {
        url += `&type=${type}`;
      }
      const res = await fetch(url);
      const data = await res.json();
      if (data.Response === 'True') {
        return data.Search;
      }
      return [];
    } catch {
      return [];
    }
  }

  // Carrega Catálogo Inicial
  async function loadInitialShowcase() {
    showLoading(true);
    emptyState.classList.add('hidden');
    catalogHeading.textContent = 'Filmes & Séries em Alta';
    catalogSubheading.textContent = 'Grandes obras aclamadas pela comunidade mundial';

    // Reset sidebar active to 'all'
    document.querySelectorAll('.sidebar-item').forEach((i) => i.classList.remove('active'));
    const allBtn = document.getElementById('cat-all');
    if (allBtn) allBtn.classList.add('active');

    const results = [];
    for (const title of DEFAULT_TITLES) {
      const m = await fetchMovieByTitle(title);
      if (m) results.push(m);
    }

    activeMoviesList = results;
    renderMovies(applyFilter(results));
    showLoading(false);

    // Update sidebar all-count badge
    const badge = document.getElementById('cat-all-count');
    if (badge) badge.textContent = results.length;

    // Carrega Banner em Destaque (Interestelar)
    loadSpotlightBanner('Interstellar');
  }

  // Carrega Spotlight Banner
  async function loadSpotlightBanner(title) {
    const movie = await fetchMovieByTitle(title);
    if (!movie) return;

    const titleEl = document.getElementById('spotlight-title');
    const yearEl = document.getElementById('spotlight-year');
    const runtimeEl = document.getElementById('spotlight-runtime');
    const imdbEl = document.getElementById('spotlight-imdb');
    const genreEl = document.getElementById('spotlight-genre');
    const plotEl = document.getElementById('spotlight-plot');
    const backdropEl = document.getElementById('spotlight-backdrop');
    const btnDetails = document.getElementById('spotlight-btn-details');
    const btnFav = document.getElementById('spotlight-btn-fav');
    const favLabel = document.getElementById('spotlight-fav-label');

    if (titleEl) titleEl.textContent = movie.Title;
    if (yearEl) yearEl.textContent = movie.Year;
    if (runtimeEl) runtimeEl.textContent = movie.Runtime;
    if (imdbEl) imdbEl.textContent = `★ ${movie.imdbRating || '8.7'} IMDb`;
    if (genreEl) genreEl.textContent = movie.Genre;
    if (plotEl) plotEl.textContent = movie.Plot;

    if (btnDetails) {
      btnDetails.onclick = () => openMovieModal(movie.imdbID);
    }

    const updateSpotlightFavState = () => {
      const fav = isFavorite(movie.imdbID);
      favLabel.textContent = fav ? 'Salvo nos Favoritos' : 'Adicionar aos Favoritos';
      btnFav.classList.toggle('btn-primary', fav);
      btnFav.classList.toggle('btn-outline', !fav);
    };
    updateSpotlightFavState();

    if (btnFav) {
      btnFav.onclick = () => {
        toggleFavorite(movie);
        updateSpotlightFavState();
      };
    }
  }

  // Renderiza Grade de Filmes
  function renderMovies(movies) {
    moviesGrid.innerHTML = '';

    if (!movies || movies.length === 0) {
      emptyState.classList.remove('hidden');
      return;
    }

    emptyState.classList.add('hidden');

    movies.forEach((m) => {
      const hasPoster = m.Poster && m.Poster !== 'N/A';
      const posterHtml = hasPoster
        ? `<img src="${m.Poster}" alt="${m.Title}" class="card-poster-img" loading="lazy">`
        : `<div class="poster-fallback">
             <svg viewBox="0 0 24 24" width="36" height="36" fill="currentColor">
               <path d="M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4h-4z"/>
             </svg>
             <span>Sem poster disponível</span>
           </div>`;

      const favClass = isFavorite(m.imdbID) ? 'is-favorite' : '';
      const typeLabel = m.Type === 'series' ? 'Série' : 'Filme';
      const userRating = getUserRating(m.imdbID);

      const card = document.createElement('article');
      card.className = 'movie-item-card';
      card.setAttribute('data-id', m.imdbID);

      card.innerHTML = `
        <div class="card-poster-wrap" data-action="details">
          ${posterHtml}
          <span class="card-type-badge">${typeLabel}</span>
          <button class="card-fav-btn ${favClass}" data-action="fav" title="Favoritar">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
            </svg>
          </button>
        </div>
        <div class="card-content">
          <h3 class="card-title" data-action="details" title="${m.Title}">${m.Title}</h3>
          <div class="card-meta-row">
            <span class="card-year">${m.Year}</span>
            <button class="btn-card-details" data-action="details">Ver detalhes →</button>
          </div>
          <div class="card-rating-row">
            <div class="card-stars-picker" data-id="${m.imdbID}">
              ${[1, 2, 3, 4, 5]
                .map(
                  (val) => `
                <span class="card-star-btn ${val <= userRating ? 'active' : ''}" data-score="${val}">★</span>
              `
                )
                .join('')}
            </div>
            <span class="text-muted" style="font-size: 0.72rem;">${userRating ? `${userRating}★` : 'Avalie'}</span>
          </div>
        </div>
      `;

      // Eventos de clique no card
      card.addEventListener('click', (e) => {
        const target = e.target.closest('[data-action]');
        const starBtn = e.target.closest('.card-star-btn');

        if (starBtn) {
          const score = parseInt(starBtn.getAttribute('data-score'), 10);
          setUserRating(m.imdbID, score);
          showToast(`⭐ Você avaliou "${m.Title}" com ${score}/5 estrelas!`, 'success');
          // Re-render stars
          const starsWrap = card.querySelector('.card-stars-picker');
          starsWrap.querySelectorAll('.card-star-btn').forEach((s, idx) => {
            s.classList.toggle('active', idx < score);
          });
          card.querySelector('.card-rating-row span').textContent = `${score}★`;
          return;
        }

        if (target) {
          const action = target.getAttribute('data-action');
          if (action === 'fav') {
            e.stopPropagation();
            const isNowFav = toggleFavorite(m);
            target.classList.toggle('is-favorite', isNowFav);
            if (currentFilter === 'favorites') {
              renderMovies(applyFilter(activeMoviesList));
            }
          } else if (action === 'details') {
            openMovieModal(m.imdbID);
          }
        }
      });

      moviesGrid.appendChild(card);
    });
  }

  function applyFilter(movies) {
    if (currentFilter === 'favorites') {
      const favIds = new Set(getFavorites().map((f) => f.imdbID));
      return getFavorites();
    }
    if (currentFilter === 'movie') {
      return movies.filter((m) => m.Type === 'movie');
    }
    if (currentFilter === 'series') {
      return movies.filter((m) => m.Type === 'series');
    }
    return movies;
  }

  function showLoading(show) {
    loadingState.classList.toggle('hidden', !show);
    if (show) {
      moviesGrid.innerHTML = '';
      emptyState.classList.add('hidden');
    }
  }

  // Busca e Filtros
  let debounceTimeout = null;
  searchInput.addEventListener('input', (e) => {
    const query = e.target.value.trim();
    searchClearBtn.classList.toggle('hidden', !query);

    clearTimeout(debounceTimeout);
    debounceTimeout = setTimeout(() => {
      performSearch(query);
    }, 450);
  });

  searchClearBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchClearBtn.classList.add('hidden');
    currentSearchQuery = '';
    loadInitialShowcase();
  });

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(debounceTimeout);
    performSearch(searchInput.value.trim());
  });

  async function performSearch(query) {
    currentSearchQuery = query;
    clearPagination();
    if (!query) {
      loadInitialShowcase();
      return;
    }

    showLoading(true);
    catalogHeading.textContent = `Resultados para: "${query}"`;
    catalogSubheading.textContent = `Buscando títulos no banco de dados OMDb`;

    const results = await searchMovies(query, currentFilter);
    activeMoviesList = results;
    showLoading(false);
    renderMovies(applyFilter(results));
  }

  // Filtros (Pills)
  filterPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      filterPills.forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      currentFilter = pill.getAttribute('data-filter');

      if (currentFilter === 'favorites') {
        catalogHeading.textContent = 'Seus Favoritos';
        catalogSubheading.textContent = 'Títulos que você salvou no LexCine';
        renderMovies(applyFilter(activeMoviesList));
      } else {
        if (currentSearchQuery) {
          performSearch(currentSearchQuery);
        } else {
          renderMovies(applyFilter(activeMoviesList));
        }
      }
    });
  });

  // Botão Favoritos no cabeçalho
  const btnShowFavorites = document.getElementById('btn-show-favorites');
  if (btnShowFavorites) {
    btnShowFavorites.addEventListener('click', () => {
      document.getElementById('filter-favs').click();
      window.scrollTo({ top: 380, behavior: 'smooth' });
    });
  }

  // Botão Minhas Avaliações no dropdown
  const btnFilterMyReviews = document.getElementById('btn-filter-my-reviews');
  if (btnFilterMyReviews) {
    btnFilterMyReviews.addEventListener('click', () => {
      profileDropdown.classList.add('hidden');
      const allReviews = JSON.parse(localStorage.getItem('lexcine_reviews')) || {};
      const reviewedIds = Object.keys(allReviews);

      if (reviewedIds.length === 0) {
        showToast('Você ainda não avaliou nenhum filme. Escolha um para avaliar!', 'info');
        return;
      }

      catalogHeading.textContent = 'Minhas Avaliações';
      catalogSubheading.textContent = 'Filmes que receberam sua nota e opinião';

      // Fetch movies that were reviewed
      showLoading(true);
      Promise.all(reviewedIds.map((id) => fetchMovieById(id))).then((results) => {
        showLoading(false);
        const valid = results.filter(Boolean);
        activeMoviesList = valid;
        renderMovies(valid);
      });
    });
  }

  // Reset de Busca no estado vazio
  const btnResetSearch = document.getElementById('btn-reset-search');
  if (btnResetSearch) {
    btnResetSearch.addEventListener('click', () => {
      searchInput.value = '';
      searchClearBtn.classList.add('hidden');
      document.getElementById('filter-all').click();
      loadInitialShowcase();
    });
  }

  // --------------------------------------------------------------------------
  // Modal de Detalhes do Filme & Avaliação
  // --------------------------------------------------------------------------
  const modalBackdrop = document.getElementById('movie-modal-backdrop');
  const modalCloseBtn = document.getElementById('modal-close-btn');

  const modalPoster = document.getElementById('modal-poster');
  const modalTitle = document.getElementById('modal-title');
  const modalYear = document.getElementById('modal-year');
  const modalRated = document.getElementById('modal-rated');
  const modalRuntime = document.getElementById('modal-runtime');
  const modalType = document.getElementById('modal-type');
  const modalGenres = document.getElementById('modal-genres');
  const modalPlot = document.getElementById('modal-plot');
  const modalDirector = document.getElementById('modal-director');
  const modalActors = document.getElementById('modal-actors');
  const modalAwards = document.getElementById('modal-awards');
  const modalBoxoffice = document.getElementById('modal-boxoffice');
  const modalScoreImdb = document.getElementById('modal-score-imdb');
  const modalScoreMeta = document.getElementById('modal-score-meta');
  const modalBtnFav = document.getElementById('modal-btn-fav');
  const modalFavText = document.getElementById('modal-fav-text');

  // Review widgets inside modal
  const modalStarsWidget = document.getElementById('modal-stars-widget');
  const modalRatingText = document.getElementById('modal-selected-rating-text');
  const userReviewForm = document.getElementById('user-review-form');
  const userReviewText = document.getElementById('user-review-text');
  const reviewsContainer = document.getElementById('reviews-container');

  let currentModalRating = 0;

  async function openMovieModal(imdbID) {
    modalBackdrop.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    // Placeholder temporário
    modalTitle.textContent = 'Carregando detalhes...';
    modalPlot.textContent = 'Buscando informações completas na OMDb API...';

    const movie = await fetchMovieById(imdbID);
    if (!movie) {
      showToast('Não foi possível carregar os detalhes do filme.', 'warning');
      closeMovieModal();
      return;
    }

    currentModalMovie = movie;

    // Preenche dados do modal
    modalTitle.textContent = movie.Title;
    modalPoster.src = movie.Poster && movie.Poster !== 'N/A' ? movie.Poster : 'assets/images/interstellar.jpg';
    modalYear.textContent = movie.Year;
    modalRated.textContent = movie.Rated;
    modalRuntime.textContent = movie.Runtime;
    modalType.textContent = movie.Type === 'series' ? 'Série' : 'Filme';
    modalPlot.textContent = movie.Plot;
    modalDirector.textContent = movie.Director;
    modalActors.textContent = movie.Actors;
    modalAwards.textContent = movie.Awards || 'N/A';
    modalBoxoffice.textContent = movie.BoxOffice || 'N/A';
    modalScoreImdb.textContent = movie.imdbRating || '-';
    modalScoreMeta.textContent = movie.Metascore || '-';

    // Gêneros
    modalGenres.innerHTML = '';
    if (movie.Genre) {
      movie.Genre.split(',').forEach((g) => {
        const tag = document.createElement('span');
        tag.className = 'genre-tag';
        tag.textContent = g.trim();
        modalGenres.appendChild(tag);
      });
    }

    // Botão Favorito dentro do modal
    updateModalFavButton();
    modalBtnFav.onclick = () => {
      toggleFavorite(movie);
      updateModalFavButton();
      // Atualiza também o card se estiver na tela
      renderMovies(applyFilter(activeMoviesList));
    };

    // Avaliação prévia do usuário
    currentModalRating = getUserRating(movie.imdbID) || 0;
    renderModalStars(currentModalRating);

    // Carrega avaliações salvas
    loadModalReviews(movie.imdbID);
    userReviewText.value = '';
  }

  function updateModalFavButton() {
    if (!currentModalMovie) return;
    const fav = isFavorite(currentModalMovie.imdbID);
    modalFavText.textContent = fav ? 'Remover dos Favoritos' : 'Salvar nos Favoritos';
    modalBtnFav.classList.toggle('btn-primary', fav);
    modalBtnFav.classList.toggle('btn-outline', !fav);
  }

  function closeMovieModal() {
    modalBackdrop.classList.add('hidden');
    document.body.style.overflow = '';
    currentModalMovie = null;
  }

  if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeMovieModal);
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeMovieModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modalBackdrop.classList.contains('hidden')) {
      closeMovieModal();
    }
  });

  // Estrelas Interativas no Modal
  const modalStarElements = modalStarsWidget.querySelectorAll('.star-interactive');
  modalStarElements.forEach((star) => {
    star.addEventListener('mouseenter', () => {
      const val = parseInt(star.getAttribute('data-rating'), 10);
      modalStarElements.forEach((s, idx) => {
        s.classList.toggle('hovered', idx < val);
      });
    });

    modalStarsWidget.addEventListener('mouseleave', () => {
      modalStarElements.forEach((s) => s.classList.remove('hovered'));
    });

    star.addEventListener('click', () => {
      const val = parseInt(star.getAttribute('data-rating'), 10);
      currentModalRating = val;
      renderModalStars(val);
      if (currentModalMovie) {
        setUserRating(currentModalMovie.imdbID, val);
        showToast(`⭐ Você deu nota ${val}/5 para "${currentModalMovie.Title}"`, 'success');
      }
    });
  });

  function renderModalStars(rating) {
    modalStarElements.forEach((s, idx) => {
      s.classList.toggle('selected', idx < rating);
    });
    modalRatingText.textContent = rating > 0 ? `${rating} de 5 estrelas` : 'Toque nas estrelas para avaliar';
  }

  // Envio de Crítica / Resenha no Modal
  if (userReviewForm) {
    userReviewForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!currentModalMovie) return;

      const comment = userReviewText.value.trim();
      if (!currentModalRating && !comment) {
        showToast('Por favor, selecione as estrelas ou escreva um comentário.', 'warning');
        return;
      }

      saveReview(currentModalMovie.imdbID, currentModalMovie.Title, currentModalRating || 5, comment || 'Gostei muito deste filme!');
      showToast('🎉 Sua avaliação foi publicada com sucesso no LexCine!', 'success');
      userReviewText.value = '';
      loadModalReviews(currentModalMovie.imdbID);

      // Atualiza nota nos cards
      renderMovies(applyFilter(activeMoviesList));
    });
  }

  function loadModalReviews(imdbID) {
    reviewsContainer.innerHTML = '';
    const reviews = getReviews(imdbID);

    if (reviews.length === 0) {
      reviewsContainer.innerHTML = '<p class="text-muted" style="font-size: 0.85rem; font-style: italic;">Seja o primeiro a avaliar este filme!</p>';
      return;
    }

    reviews.forEach((r) => {
      const item = document.createElement('div');
      item.className = 'review-card-item';
      item.innerHTML = `
        <div class="review-item-header">
          <span class="review-item-user">${r.user}</span>
          <span class="review-item-stars">${'★'.repeat(r.score)}</span>
        </div>
        <p class="review-item-comment">${r.comment}</p>
        <span class="text-muted" style="font-size: 0.72rem; align-self: flex-end;">${r.date}</span>
      `;
      reviewsContainer.appendChild(item);
    });
  }

  // --------------------------------------------------------------------------
  // Notificações Toast
  // --------------------------------------------------------------------------
  function showToast(message, type = 'info', duration = 3200) {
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

  // --------------------------------------------------------------------------
  // Paginação Global
  // --------------------------------------------------------------------------
  const ITEMS_PER_PAGE = 12;
  let currentPage = 1;
  let fullMovieList = []; // todos os filmes da categoria atual (cache)

  // Renderiza filmes da página atual
  function renderPage(page) {
    currentPage = page;
    const start = (page - 1) * ITEMS_PER_PAGE;
    const end = start + ITEMS_PER_PAGE;
    const pageMovies = fullMovieList.slice(start, end);
    renderMovies(pageMovies);
    renderPagination();
    // Scroll suave até o catálogo
    const catalogSection = document.querySelector('.catalog-header-bar');
    if (catalogSection) {
      catalogSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // Cria / atualiza a barra de paginação
  function renderPagination() {
    let paginationEl = document.getElementById('pagination-bar');

    const totalPages = Math.ceil(fullMovieList.length / ITEMS_PER_PAGE);

    // Remove paginação se só há 1 página
    if (totalPages <= 1) {
      if (paginationEl) paginationEl.remove();
      return;
    }

    if (!paginationEl) {
      paginationEl = document.createElement('div');
      paginationEl.id = 'pagination-bar';
      paginationEl.className = 'pagination-bar';
      const catalogSection = document.querySelector('.movies-catalog-section');
      if (catalogSection) catalogSection.after(paginationEl);
    }

    paginationEl.innerHTML = '';

    // Botão Anterior
    const prevBtn = document.createElement('button');
    prevBtn.className = `pagination-btn ${currentPage === 1 ? 'disabled' : ''}`;
    prevBtn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg> Anterior`;
    prevBtn.disabled = currentPage === 1;
    prevBtn.addEventListener('click', () => { if (currentPage > 1) renderPage(currentPage - 1); });
    paginationEl.appendChild(prevBtn);

    // Números de páginas
    const pageNumbers = document.createElement('div');
    pageNumbers.className = 'pagination-numbers';

    // Lógica de janela: mostra máx 7 botões com reticências
    let pages = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages = [1];
      if (currentPage > 3) pages.push('...');
      for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) {
        pages.push(i);
      }
      if (currentPage < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }

    pages.forEach((p) => {
      if (p === '...') {
        const dots = document.createElement('span');
        dots.className = 'pagination-dots';
        dots.textContent = '…';
        pageNumbers.appendChild(dots);
      } else {
        const btn = document.createElement('button');
        btn.className = `pagination-num ${p === currentPage ? 'active' : ''}`;
        btn.textContent = p;
        btn.addEventListener('click', () => renderPage(p));
        pageNumbers.appendChild(btn);
      }
    });

    paginationEl.appendChild(pageNumbers);

    // Info: "Página X de Y  (N filmes)"
    const info = document.createElement('span');
    info.className = 'pagination-info';
    const start = (currentPage - 1) * ITEMS_PER_PAGE + 1;
    const end = Math.min(currentPage * ITEMS_PER_PAGE, fullMovieList.length);
    info.textContent = `Página ${currentPage} de ${totalPages} · ${start}–${end} de ${fullMovieList.length} filmes`;
    paginationEl.appendChild(info);

    // Botão Próxima
    const nextBtn = document.createElement('button');
    nextBtn.className = `pagination-btn ${currentPage === totalPages ? 'disabled' : ''}`;
    nextBtn.innerHTML = `Próxima <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>`;
    nextBtn.disabled = currentPage === totalPages;
    nextBtn.addEventListener('click', () => { if (currentPage < totalPages) renderPage(currentPage + 1); });
    paginationEl.appendChild(nextBtn);
  }

  // Remove paginação (ex: ao buscar)
  function clearPagination() {
    const el = document.getElementById('pagination-bar');
    if (el) el.remove();
    fullMovieList = [];
    currentPage = 1;
  }

  // --------------------------------------------------------------------------
  // Sidebar: Categorias de Filmes
  // --------------------------------------------------------------------------

  // Listas expandidas — cada categoria tem ~60 títulos (5 páginas de 12)
  const CATEGORY_TITLES = {
    oscar: [
      'Parasite', 'Oppenheimer', 'Everything Everywhere All at Once', 'CODA', 'Nomadland',
      'Green Book', 'The Shape of Water', 'Moonlight', 'Spotlight', 'Birdman',
      'Argo', '12 Years a Slave', 'The Artist', 'The King\'s Speech', 'La La Land',
      'Manchester by the Sea', 'The Revenant', 'Mad Max: Fury Road', 'Whiplash', 'Boyhood',
      'Gravity', 'Her', 'American Hustle', 'Nebraska', 'The Grand Budapest Hotel',
      'Dallas Buyers Club', 'Blue Jasmine', 'Philomena', 'The Wolf of Wall Street', 'No Country for Old Men',
      'There Will Be Blood', 'The Departed', 'Crash', 'Million Dollar Baby', 'The Aviator',
      'Sideways', 'Mystic River', 'The Pianist', 'Chicago', 'A Beautiful Mind',
      'Gladiator', 'American Beauty', 'Titanic', 'Schindler\'s List', 'Silence of the Lambs',
      'Goodfellas', 'Rain Man', 'The Last Emperor', 'Platoon', 'Amadeus',
      'Gandhi', 'Lawrence of Arabia', 'Ben-Hur', 'Casablanca', 'Gone with the Wind',
      'Bohemian Rhapsody', 'Darkest Hour', 'The Favourite', 'Roma', 'Vice'
    ],
    high: [
      'The Shawshank Redemption', 'The Godfather', 'The Dark Knight', 'The Godfather Part II', 'Schindler\'s List',
      '12 Angry Men', 'The Lord of the Rings: The Return of the King', 'Pulp Fiction', 'Fight Club', 'Forrest Gump',
      'Inception', 'The Lord of the Rings: The Fellowship of the Ring', 'Goodfellas', 'Interstellar', 'The Matrix',
      'Casablanca', 'Parasite', 'City of God', 'The Silence of the Lambs', 'Saving Private Ryan',
      'Spirited Away', 'Rear Window', 'The Usual Suspects', 'The Lion King', 'American History X',
      'Once Upon a Time in the West', 'Alien', 'Psycho', 'The Prestige', 'The Departed',
      'Whiplash', 'Memento', 'Gladiator', 'The Green Mile', 'Apocalypse Now',
      'Full Metal Jacket', 'The Pianist', 'Cinema Paradiso', 'Oldboy', 'The Intouchables',
      'Avengers: Infinity War', 'Coco', 'WALL-E', 'Requiem for a Dream', 'Blade Runner',
      '2001: A Space Odyssey', 'Heat', 'Die Hard', 'Toy Story', 'Up',
      'Inside Out', 'A Clockwork Orange', 'How to Train Your Dragon', 'Spider-Man: Into the Spider-Verse', 'Shutter Island',
      'Life Is Beautiful', 'Grave of the Fireflies', 'Seven Samurai', 'Pan\'s Labyrinth', 'Das Boot'
    ],
    low: [
      'Manos: The Hands of Fate', 'Plan 9 from Outer Space', 'Troll 2', 'The Room', 'Birdemic',
      'Disaster Movie', 'Epic Movie', 'Sharknado', 'Batman & Robin', 'Jack and Jill',
      'Battlefield Earth', 'Catwoman', 'Gigli', 'From Justin to Kelly', 'Glitter',
      'Jaws 3-D', 'Speed 2: Cruise Control', 'Highlander II: The Quickening', 'Son of the Mask', 'Staying Alive',
      'Blues Brothers 2000', 'Superman IV: The Quest for Peace', 'Grease 2', 'Dirty Dancing: Havana Nights', 'Mortal Kombat: Annihilation',
      'Street Fighter', 'Double Dragon', 'Movie 43', 'Not Another Teen Movie', 'Date Movie',
      'Meet the Spartans', 'Scary Movie 5', 'A Haunted House', 'InAPPropriate Comedy', 'The Wicker Man',
      'The Happening', 'Swept Away', 'Bratz', 'Superbabies: Baby Geniuses 2', 'Norm of the North',
      'Gotti', 'Morbius', 'Alone in the Dark', 'Dragonball Evolution', 'The Last Airbender',
      'Transformers: The Last Knight', 'Dark Crimes', 'The Snowman', 'Slender Man', 'Paul Blart: Mall Cop 2',
      'Grown Ups 2', 'Boo 2! A Madea Halloween', 'A Madea Family Funeral', 'Little Italy', 'A Thousand Words',
      'Darkness Falls', 'House of the Dead', 'BloodRayne', 'In the Name of the King', 'Postal'
    ],
    action: [
      'Mad Max: Fury Road', 'The Dark Knight', 'Gladiator', 'The Matrix', 'Terminator 2: Judgment Day',
      'Die Hard', 'John Wick', 'Top Gun: Maverick', 'Mission: Impossible – Fallout', 'Casino Royale',
      'Avengers: Endgame', 'Kill Bill: Volume 1', 'Speed', 'Heat', 'First Blood',
      'The Raid: Redemption', 'Nobody', 'Extraction', 'Atomic Blonde', 'Baby Driver',
      'Edge of Tomorrow', 'Upgrade', 'Sicario', 'Black Hawk Down', 'Collateral',
      'True Lies', 'The Rock', 'Face/Off', 'Con Air', 'Air Force One',
      'RoboCop', 'Total Recall', 'Lethal Weapon', 'Point Break', 'Under Siege',
      'Hard Boiled', 'The Professional', 'Desperado', 'Predator', 'Commando',
      'Beverly Hills Cop', 'Running Man', 'The Last Boy Scout', 'Mission: Impossible', 'Ghost Protocol',
      'Rogue Nation', 'John Wick: Chapter 2', 'John Wick: Chapter 3', 'John Wick: Chapter 4', 'The Equalizer',
      'Taken', 'The Expendables', 'Jack Reacher', 'Crouching Tiger Hidden Dragon', 'Ip Man',
      'Ong-Bak', 'The Man from Nowhere', 'I Saw the Devil', 'Dunkirk', 'Ambulance'
    ],
    drama: [
      'The Shawshank Redemption', 'The Godfather', 'Schindler\'s List', 'Forrest Gump', 'A Beautiful Mind',
      'Good Will Hunting', 'American Beauty', 'The Green Mile', 'The Truman Show', 'Cast Away',
      'Philadelphia', 'Rain Man', 'Ordinary People', 'Kramer vs. Kramer', '12 Angry Men',
      'Joker', 'Moonlight', 'Manchester by the Sea', 'Whiplash', 'La La Land',
      'Brokeback Mountain', 'Requiem for a Dream', 'American History X', 'Crash', 'Million Dollar Baby',
      'The Pursuit of Happyness', 'The Revenant', 'Into the Wild', 'Prisoners', 'Boyhood',
      'Spotlight', 'The Big Short', 'Dallas Buyers Club', 'Milk', 'Hotel Rwanda',
      'The Elephant Man', 'Amadeus', 'Doubt', 'Atonement', 'Mystic River',
      'Zodiac', 'Capote', 'City of God', 'Pan\'s Labyrinth', 'Life is Beautiful',
      'Amour', 'A Separation', 'Incendies', 'In the Mood for Love', 'Yi Yi',
      'Raise the Red Lantern', 'Lincoln', 'Nixon', 'Gandhi', 'Lawrence of Arabia',
      'Network', 'All the President\'s Men', 'Serpico', 'Dog Day Afternoon', 'Chinatown'
    ],
    horror: [
      'The Shining', 'Psycho', 'The Exorcist', 'Halloween', 'A Nightmare on Elm Street',
      'Friday the 13th', 'The Texas Chain Saw Massacre', 'Rosemary\'s Baby', 'Alien', 'The Thing',
      'Jaws', 'Poltergeist', 'Carrie', 'The Amityville Horror', 'The Birds',
      'Get Out', 'Hereditary', 'Midsommar', 'A Quiet Place', 'It',
      'The Babadook', 'The Witch', 'It Follows', 'Annihilation', 'Us',
      'The Conjuring', 'Sinister', 'Insidious', 'The Others', 'Doctor Sleep',
      'Paranormal Activity', 'The Purge', 'Don\'t Breathe', 'Lights Out', 'Hush',
      'The Autopsy of Jane Doe', 'Bone Tomahawk', 'The Strangers', 'Drag Me to Hell', '1408',
      'Pearl', 'X', 'Barbarian', 'Talk to Me', 'Smile',
      'M3GAN', 'Terrifier 2', 'The Black Phone', 'Longlegs', 'Possessor',
      'Nope', 'Men', 'Speak No Evil', 'Suspiria', 'Martyrs',
      'High Tension', 'Inside', 'Rec', 'The Wailing', 'A Tale of Two Sisters'
    ],
    kids: [
      'Toy Story', 'Toy Story 2', 'Toy Story 3', 'Toy Story 4', 'Finding Nemo',
      'Finding Dory', 'Up', 'WALL-E', 'Inside Out', 'Coco',
      'Soul', 'Ratatouille', 'The Incredibles', 'The Incredibles 2', 'Monsters Inc.',
      'The Lion King', 'Frozen', 'Frozen II', 'Moana', 'Encanto',
      'Zootopia', 'Tangled', 'Aladdin', 'The Little Mermaid', 'Beauty and the Beast',
      'Cinderella', 'Snow White', 'Sleeping Beauty', 'Mulan', 'Bambi',
      'My Neighbor Totoro', 'Spirited Away', 'Princess Mononoke', 'Castle in the Sky', 'Kiki\'s Delivery Service',
      'Howl\'s Moving Castle', 'Ponyo', 'The Secret World of Arrietty', 'Wolfwalkers', 'The Breadwinner',
      'Shrek', 'Shrek 2', 'Madagascar', 'Ice Age', 'Kung Fu Panda',
      'How to Train Your Dragon', 'How to Train Your Dragon 2', 'The Croods', 'Megamind', 'Despicable Me',
      'Hotel Transylvania', 'Puss in Boots', 'The Mitchells vs. the Machines', 'Turning Red', 'Brave',
      'E.T. the Extra-Terrestrial', 'Home Alone', 'Paddington', 'Paddington 2', 'Matilda'
    ],
  };

  const sidebarItems = document.querySelectorAll('.sidebar-item[data-category]');
  let activeSidebarCategory = 'all';

  // Mobile sidebar toggle
  const btnSidebarToggle = document.getElementById('btn-sidebar-toggle');
  const categoriesSidebar = document.getElementById('categories-sidebar');
  let sidebarOverlay = null;

  function openSidebar() {
    categoriesSidebar.classList.add('sidebar-open');
    sidebarOverlay = document.createElement('div');
    sidebarOverlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:199;backdrop-filter:blur(4px);';
    sidebarOverlay.addEventListener('click', closeSidebar);
    document.body.appendChild(sidebarOverlay);
  }

  function closeSidebar() {
    categoriesSidebar.classList.remove('sidebar-open');
    if (sidebarOverlay) {
      sidebarOverlay.remove();
      sidebarOverlay = null;
    }
  }

  if (btnSidebarToggle) {
    btnSidebarToggle.addEventListener('click', () => {
      categoriesSidebar.classList.contains('sidebar-open') ? closeSidebar() : openSidebar();
    });
  }

  // Carrega categoria com paginação
  async function loadCategory(category) {
    // Permite recarregar 'all' sempre
    if (activeSidebarCategory === category && category !== 'all') return;

    activeSidebarCategory = category;

    // Atualiza visual da sidebar
    sidebarItems.forEach((item) => item.classList.remove('active'));
    const activeBtn = document.querySelector(`.sidebar-item[data-category="${category}"]`);
    if (activeBtn) activeBtn.classList.add('active', 'loading');

    if (window.innerWidth <= 900) closeSidebar();

    if (category === 'all') {
      clearPagination();
      filterPills.forEach((p) => p.classList.remove('active'));
      document.getElementById('filter-all').classList.add('active');
      currentFilter = 'all';
      if (activeBtn) activeBtn.classList.remove('loading');
      loadInitialShowcase();
      return;
    }

    const titles = CATEGORY_TITLES[category];
    const label = activeBtn ? activeBtn.querySelector('span:nth-child(2)').textContent : category;
    const totalTitles = titles.length;

    showLoading(true);
    catalogHeading.textContent = label;
    catalogSubheading.textContent = `Carregando ${totalTitles} filmes — via OMDb API...`;
    currentSearchQuery = '';

    filterPills.forEach((p) => p.classList.remove('active'));
    document.getElementById('filter-all').classList.add('active');
    currentFilter = 'all';
    clearPagination();

    // Busca todos os filmes em paralelo (lotes de 6 para não sobrecarregar)
    const results = [];
    const BATCH = 6;
    for (let i = 0; i < titles.length; i += BATCH) {
      const batch = titles.slice(i, i + BATCH);
      const fetched = await Promise.all(batch.map((t) => fetchMovieByTitle(t)));
      fetched.forEach((m) => { if (m) results.push(m); });
      // Atualiza subheading com progresso
      catalogSubheading.textContent = `Carregando... ${Math.min(i + BATCH, titles.length)} de ${titles.length} filmes`;
    }

    fullMovieList = results;
    activeMoviesList = results;
    showLoading(false);
    catalogSubheading.textContent = `${results.length} filmes encontrados — Página ${1} de ${Math.ceil(results.length / ITEMS_PER_PAGE)}`;
    currentPage = 1;
    renderPage(1);

    if (activeBtn) activeBtn.classList.remove('loading');

    // Atualiza badge
    const badge = document.getElementById('cat-all-count');
    if (badge) badge.textContent = results.length;
  }

  sidebarItems.forEach((item) => {
    item.addEventListener('click', () => {
      loadCategory(item.getAttribute('data-category'));
    });
  });

  // Initialization
  loadInitialShowcase();
});

