import express from 'express';
import cors from 'cors';
import { randomUUID } from 'crypto';
import { pool, initDatabase } from './db.js';

const app = express();
const PORT = Number(process.env.PORT || 3000);

const allowedOrigins = (process.env.CORS_ORIGIN || '*')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(cors({
  origin: allowedOrigins.includes('*') ? true : allowedOrigins,
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));

// Healthcheck (usado pelo Easypanel e verificação de status)
app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'mysql', timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// ── 1. PERFIS DE USUÁRIOS ────────────────────────────────────────────────────
app.get('/api/profiles', async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM user_profiles ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/profiles/:username', async (req, res) => {
  try {
    const raw = decodeURIComponent(req.params.username);
    const withAt = raw.startsWith('@') ? raw : `@${raw}`;
    const [rows] = await pool.query(
      'SELECT * FROM user_profiles WHERE LOWER(username) = LOWER(?) LIMIT 1',
      [withAt]
    );
    res.json(rows[0] || null);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/profiles', async (req, res) => {
  try {
    const p = req.body || {};
    if (!p.username) return res.status(400).json({ error: 'username é obrigatório' });
    const username = p.username.startsWith('@') ? p.username : `@${p.username}`;
    const id = randomUUID();

    await pool.query(
      `INSERT INTO user_profiles
         (id, username, display_name, email, age, avatar_url, banner_url, bio, favorite_movies, role)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         display_name = COALESCE(VALUES(display_name), display_name),
         email = COALESCE(NULLIF(VALUES(email), ''), email),
         age = COALESCE(VALUES(age), age),
         avatar_url = COALESCE(VALUES(avatar_url), avatar_url),
         banner_url = COALESCE(VALUES(banner_url), banner_url),
         bio = COALESCE(VALUES(bio), bio),
         favorite_movies = COALESCE(VALUES(favorite_movies), favorite_movies),
         role = COALESCE(VALUES(role), role)`,
      [
        id,
        username,
        p.display_name ?? p.displayName ?? p.name ?? username,
        p.email ?? '',
        p.age ? parseInt(p.age, 10) : null,
        p.avatar_url ?? p.avatarUrl ?? p.avatar ?? null,
        p.banner_url ?? p.bannerUrl ?? null,
        p.bio ?? null,
        p.favorite_movies ?? p.favoriteMovies ?? null,
        p.role ?? 'user'
      ]
    );

    const [rows] = await pool.query('SELECT * FROM user_profiles WHERE username = ? LIMIT 1', [username]);
    res.json(rows[0] || null);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 2. AVALIAÇÕES / REVIEWS ──────────────────────────────────────────────────
app.get('/api/reviews', async (req, res) => {
  try {
    const { movieId, username } = req.query;
    if (movieId) {
      const [rows] = await pool.query(
        'SELECT * FROM user_reviews WHERE movie_id = ? ORDER BY created_at DESC',
        [String(movieId)]
      );
      return res.json(rows);
    }
    if (username) {
      const [rows] = await pool.query(
        'SELECT * FROM user_reviews WHERE username = ? ORDER BY created_at DESC',
        [String(username)]
      );
      return res.json(rows);
    }
    const [rows] = await pool.query('SELECT * FROM user_reviews ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/reviews', async (req, res) => {
  try {
    const r = req.body || {};
    const [result] = await pool.query(
      `INSERT INTO user_reviews (username, movie_id, movie_title, movie_poster, rating, review_text)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        r.username,
        String(r.movie_id ?? r.movieId),
        r.movie_title ?? r.movieTitle ?? '',
        r.movie_poster ?? r.moviePoster ?? '',
        Number(r.rating),
        r.review_text ?? r.reviewText ?? ''
      ]
    );
    const [rows] = await pool.query('SELECT * FROM user_reviews WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/reviews/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM user_reviews WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 3. FAVORITOS ─────────────────────────────────────────────────────────────
app.get('/api/favorites/:username', async (req, res) => {
  try {
    const username = decodeURIComponent(req.params.username);
    const [rows] = await pool.query(
      'SELECT * FROM user_favorites WHERE username = ? ORDER BY created_at DESC',
      [username]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/favorites', async (req, res) => {
  try {
    const f = req.body || {};
    await pool.query(
      `INSERT INTO user_favorites (username, movie_id, movie_title, movie_poster, media_type)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         movie_title = VALUES(movie_title),
         movie_poster = VALUES(movie_poster),
         media_type = VALUES(media_type)`,
      [
        f.username,
        String(f.movie_id),
        f.movie_title || '',
        f.movie_poster || '',
        f.media_type || 'movie'
      ]
    );
    const [rows] = await pool.query(
      'SELECT * FROM user_favorites WHERE username = ? AND movie_id = ? LIMIT 1',
      [f.username, String(f.movie_id)]
    );
    res.json(rows[0] || null);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/favorites/:username/:movieId', async (req, res) => {
  try {
    await pool.query(
      'DELETE FROM user_favorites WHERE username = ? AND movie_id = ?',
      [decodeURIComponent(req.params.username), String(req.params.movieId)]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 4. CHAT DIRETO ───────────────────────────────────────────────────────────
app.get('/api/chat', async (req, res) => {
  try {
    const { user1, user2 } = req.query;
    if (user1 && user2) {
      const [rows] = await pool.query(
        `SELECT * FROM chat_messages
         WHERE (sender_username = ? AND receiver_username = ?)
            OR (sender_username = ? AND receiver_username = ?)
         ORDER BY created_at ASC`,
        [String(user1), String(user2), String(user2), String(user1)]
      );
      return res.json(rows);
    }
    const [rows] = await pool.query('SELECT * FROM chat_messages ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/chat', async (req, res) => {
  try {
    const m = req.body || {};
    const [result] = await pool.query(
      'INSERT INTO chat_messages (sender_username, receiver_username, message) VALUES (?, ?, ?)',
      [m.sender_username, m.receiver_username, m.message]
    );
    const [rows] = await pool.query('SELECT * FROM chat_messages WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/chat/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM chat_messages WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 5. BLOGFILM ──────────────────────────────────────────────────────────────
app.get('/api/blog', async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM blog_posts ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/blog', async (req, res) => {
  try {
    const b = req.body || {};
    const [result] = await pool.query(
      `INSERT INTO blog_posts (title, excerpt, content, category, author_username, image_url)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [b.title, b.excerpt || '', b.content, b.category || 'Geral', b.author_username || '@admin', b.image_url || '']
    );
    const [rows] = await pool.query('SELECT * FROM blog_posts WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/blog/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM blog_posts WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 6. CARTEIRA DIGITAL ──────────────────────────────────────────────────────
app.get('/api/wallets/:username', async (req, res) => {
  try {
    const username = decodeURIComponent(req.params.username);
    const [rows] = await pool.query('SELECT * FROM user_wallets WHERE username = ? LIMIT 1', [username]);
    if (!rows[0]) return res.json(null);
    const row = rows[0];
    res.json({
      ...row,
      balance: Number(row.balance),
      transactions: typeof row.transactions === 'string' ? JSON.parse(row.transactions) : (row.transactions || [])
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/wallets', async (req, res) => {
  try {
    const w = req.body || {};
    const txs = JSON.stringify(Array.isArray(w.transactions) ? w.transactions.slice(0, 50) : []);
    await pool.query(
      `INSERT INTO user_wallets (username, balance, transactions)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE
         balance = VALUES(balance),
         transactions = VALUES(transactions)`,
      [w.username, Number(w.balance) || 0, txs]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 7. LOCAÇÕES 72H ──────────────────────────────────────────────────────────
app.get('/api/rentals/:username', async (req, res) => {
  try {
    const username = decodeURIComponent(req.params.username);
    const [rows] = await pool.query(
      'SELECT * FROM user_rentals WHERE username = ? ORDER BY rented_at DESC',
      [username]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/rentals', async (req, res) => {
  try {
    const r = req.body || {};
    const toMysqlDate = (iso) => new Date(iso || Date.now()).toISOString().slice(0, 19).replace('T', ' ');
    await pool.query(
      `INSERT INTO user_rentals (id, username, imdb_id, title, poster, price, rented_at, expires_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         status = VALUES(status),
         expires_at = VALUES(expires_at)`,
      [
        String(r.id),
        String(r.username),
        String(r.imdb_id || ''),
        String(r.title || 'Filme sem título'),
        String(r.poster || ''),
        Number(r.price) || 6.90,
        toMysqlDate(r.rented_at),
        toMysqlDate(r.expires_at || Date.now() + 72 * 3600 * 1000),
        r.status || 'active'
      ]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

initDatabase()
  .then(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`[DevCine API] Rodando em http://0.0.0.0:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('[DevCine API] Falha ao inicializar banco MySQL:', err);
    process.exit(1);
  });
