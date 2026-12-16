import express from 'express';
import cors from 'cors';
import nodemailer from 'nodemailer';
import { randomUUID, randomInt, createHash } from 'crypto';
import { pool, initDatabase, DEFAULT_TENANT_ID, SEEDED_TENANTS, getTenantPool } from './db.js';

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

// Mapeadores para manter 100% de compatibilidade com o frontend
const mapProfile = (r) => r && ({
  id: r.id,
  empresa_id: r.empresa_id || DEFAULT_TENANT_ID,
  username: r.usuario,
  display_name: r.nome_exibicao,
  displayName: r.nome_exibicao,
  email: r.email,
  age: r.idade,
  avatar_url: r.avatar_url,
  avatarUrl: r.avatar_url,
  banner_url: r.banner_url,
  bannerUrl: r.banner_url,
  bio: r.biografia,
  favorite_movies: r.filmes_favoritos,
  favoriteMovies: r.filmes_favoritos,
  role: r.funcao || 'user',
  active: r.ativo !== undefined ? Boolean(r.ativo) : true,
  status: Number(r.ativo) === 0 ? 'inactive' : 'active',
  created_at: r.criado_em,
  updated_at: r.atualizado_em
});

const mapReview = (r) => r && ({
  id: r.id,
  username: r.usuario,
  movie_id: r.filme_id,
  movie_title: r.titulo_filme,
  movie_poster: r.poster_filme,
  rating: Number(r.nota),
  review_text: r.texto_avaliacao,
  likes_count: r.curtidas,
  created_at: r.criado_em
});

const mapFavorite = (r) => r && ({
  id: r.id,
  username: r.usuario,
  movie_id: r.filme_id,
  movie_title: r.titulo_filme,
  movie_poster: r.poster_filme,
  media_type: r.tipo_midia,
  created_at: r.criado_em
});

const mapChat = (r) => r && ({
  id: r.id,
  sender_username: r.usuario_remetente,
  receiver_username: r.usuario_destinatario,
  message: r.mensagem,
  is_read: Boolean(r.lida),
  created_at: r.criado_em
});

const mapBlog = (r) => r && ({
  id: r.id,
  title: r.titulo,
  excerpt: r.resumo,
  content: r.conteudo,
  category: r.categoria,
  author_username: r.usuario_autor,
  image_url: r.imagem_url,
  likes_count: r.curtidas,
  comments_count: r.comentarios,
  created_at: r.criado_em
});

const mapRental = (r) => r && ({
  id: r.id,
  username: r.usuario,
  imdb_id: r.imdb_id,
  title: r.titulo,
  poster: r.poster,
  price: Number(r.preco),
  rented_at: r.alugado_em,
  expires_at: r.expira_em,
  status: r.status
});

// Healthcheck
app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'mysql', architecture: 'multi-tenant', idioma: 'pt-BR', timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

async function isHandleSuperAdmin(rawHandle, empresaId = DEFAULT_TENANT_ID) {
  if (!rawHandle) return false;
  const clean = String(rawHandle).trim().toLowerCase().replace(/^@/, '');
  if (clean === 'flaviohub7' || clean === 'admin') return true;
  try {
    const [rows] = await pool.query(
      `SELECT ue.funcao
         FROM usuario_empresa ue
         INNER JOIN usuario u ON u.id = ue.usuario_id
        WHERE LOWER(REPLACE(u.usuario, '@', '')) = ?
          AND ue.empresa_id = ?
          AND ue.ativo = 1
          AND u.ativo = 1
        LIMIT 1`,
      [clean, empresaId]
    );
    return rows[0]?.funcao === 'super_admin';
  } catch (_) {
    return false;
  }
}

async function isHandleBaseAdmin(rawHandle, empresaId) {
  if (!rawHandle || !empresaId) return false;
  if (await isHandleSuperAdmin(rawHandle, empresaId)) return true;
  const clean = String(rawHandle).trim().toLowerCase().replace(/^@/, '');
  try {
    const [rows] = await pool.query(
      `SELECT ue.funcao
         FROM usuario_empresa ue
         INNER JOIN usuario u ON u.id = ue.usuario_id
         INNER JOIN empresa e ON e.id = ue.empresa_id
        WHERE LOWER(REPLACE(u.usuario, '@', '')) = ?
          AND ue.empresa_id = ?
          AND ue.ativo = 1
          AND u.ativo = 1
          AND e.ativo = 1
          AND e.somente_super_admin = 0
        LIMIT 1`,
      [clean, empresaId]
    );
    return rows[0]?.funcao === 'admin' || rows[0]?.funcao === 'super_admin';
  } catch (_) {
    return false;
  }
}

// ── MIDDLEWARE MULTI-BASES / MULTI-TENANT (Resolve empresa + pool dedicado) ──
async function resolveTenant(req, res, next) {
  try {
    const rawTenant = String(
      req.headers['x-tenant-id'] ||
      req.headers['x-empresa-id'] ||
      req.query.empresa_id ||
      req.query.tenant ||
      ''
    ).trim();

    const rawUser = String(
      req.headers['x-user-handle'] ||
      req.query.username ||
      ''
    ).trim();

    let empresa = null;
    if (rawTenant) {
      const [rows] = await pool.query(
        'SELECT * FROM empresa WHERE (id = ? OR LOWER(slug) = LOWER(?) OR LOWER(db_name) = LOWER(?)) AND ativo = 1 LIMIT 1',
        [rawTenant, rawTenant, rawTenant]
      );
      empresa = rows[0] || null;

      // Separação Matriz: apenas Super Admin pode acessar unidade com somente_super_admin = 1
      if (empresa && Number(empresa.somente_super_admin) === 1) {
        const allowed = rawUser ? await isHandleSuperAdmin(rawUser, empresa.id) : false;
        if (!allowed) {
          return res.status(403).json({
            error: 'Acesso à DevCine Matriz restrito a usuários Super Admin.'
          });
        }
      }
    }

    if (!empresa) {
      const wantPublicDefault = rawUser && !(await isHandleSuperAdmin(rawUser, DEFAULT_TENANT_ID));
      const fallbackSlug = wantPublicDefault ? 'devcine-iraja' : 'devcine';
      const [rows] = await pool.query(
        'SELECT * FROM empresa WHERE slug = ? AND ativo = 1 LIMIT 1',
        [fallbackSlug]
      );
      empresa = rows[0] || {
        id: DEFAULT_TENANT_ID,
        nome: 'DevCine Matriz',
        slug: 'devcine',
        db_name: 'devcine',
        somente_super_admin: 1
      };
    }

    req.empresa = empresa;
    req.empresaId = empresa.id;
    req.tenantPool = await getTenantPool(empresa);
    next();
  } catch (_) {
    req.empresa = { id: DEFAULT_TENANT_ID, nome: 'DevCine Matriz', slug: 'devcine', db_name: 'devcine', somente_super_admin: 1 };
    req.empresaId = DEFAULT_TENANT_ID;
    req.tenantPool = pool;
    next();
  }
}

app.use('/api', resolveTenant);

// ── 0. EMPRESAS (TENANTS) & VÍNCULO USUÁRIO_EMPRESA ──────────────────────────
app.get('/api/empresas', async (req, res) => {
  try {
    const rawUser = String(req.headers['x-user-handle'] || req.query.username || '').trim();
    if (!rawUser) {
      return res.json([]);
    }
    const isSuper = await isHandleSuperAdmin(rawUser, DEFAULT_TENANT_ID);
    if (isSuper) {
      const [rows] = await pool.query(
        'SELECT * FROM empresa WHERE ativo = 1 ORDER BY somente_super_admin DESC, criado_em ASC'
      );
      return res.json(rows);
    }
    const cleanNoAt = rawUser.toLowerCase().replace(/^@/, '');
    const [rows] = await pool.query(
      `SELECT e.*, ue.funcao AS user_role
         FROM empresa e
         INNER JOIN usuario_empresa ue ON ue.empresa_id = e.id AND ue.ativo = 1
         INNER JOIN usuario u ON u.id = ue.usuario_id AND u.ativo = 1
        WHERE e.ativo = 1
          AND e.somente_super_admin = 0
          AND (LOWER(REPLACE(u.usuario, '@', '')) = ? OR LOWER(u.email) = ?)
        ORDER BY e.criado_em ASC`,
      [cleanNoAt, rawUser.toLowerCase()]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/empresas', async (req, res) => {
  try {
    const rawUser = String(req.headers['x-user-handle'] || req.query.username || '').trim();
    const allowed = rawUser ? await isHandleSuperAdmin(rawUser, DEFAULT_TENANT_ID) : false;
    if (!allowed) {
      return res.status(403).json({ error: 'Apenas Super Admin pode cadastrar novas bases.' });
    }
    const { nome, slug, db_name = null, generos_permitidos = null, cnpj = null, email_contato = null, plano = 'pro' } = req.body || {};
    if (!nome || !slug) return res.status(400).json({ error: 'nome e slug são obrigatórios' });
    const id = randomUUID();
    const cleanSlug = String(slug).toLowerCase().replace(/[^a-z0-9-]/g, '-');
    const cleanDbName = db_name
      ? String(db_name).replace(/[^a-zA-Z0-9_]/g, '')
      : `devcine_${cleanSlug.replace(/^devcine-/, '').replace(/-/g, '_')}`;
    await pool.query(
      'INSERT INTO empresa (id, nome, slug, db_name, generos_permitidos, cnpj, email_contato, plano, ativo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)',
      [
        id,
        String(nome).trim(),
        cleanSlug,
        cleanDbName,
        Array.isArray(generos_permitidos) ? JSON.stringify(generos_permitidos) : null,
        cnpj,
        email_contato,
        plano
      ]
    );
    const [rows] = await pool.query('SELECT * FROM empresa WHERE id = ? LIMIT 1', [id]);
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/empresas/:empresaId/usuarios', async (req, res) => {
  try {
    const empresaId = req.params.empresaId;
    const [rows] = await pool.query(
      `SELECT u.*, ue.empresa_id, ue.funcao
         FROM usuario_empresa ue
         INNER JOIN usuario u ON u.id = ue.usuario_id
        WHERE ue.empresa_id = ? AND ue.ativo = 1 AND u.ativo = 1
        ORDER BY u.criado_em DESC`,
      [empresaId]
    );
    res.json(rows.map(mapProfile));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function resolveUserAndEmpresaIds({ usuario_id, username, empresa_id, slug }) {
  let targetUserId = usuario_id || null;
  if (!targetUserId && username) {
    const rawTrim = String(username).trim();
    const cleanNoAt = rawTrim.toLowerCase().replace(/^@/, '');
    const [uRows] = await pool.query(
      "SELECT id FROM usuario WHERE LOWER(REPLACE(usuario, '@', '')) = ? OR LOWER(email) = ? LIMIT 1",
      [cleanNoAt, rawTrim.toLowerCase()]
    );
    targetUserId = uRows[0]?.id || null;

    // Fallback caso o usuário tenha acabado de ser criado na tabela legada `perfis_usuario`
    if (!targetUserId) {
      const [legacyRows] = await pool.query(
        "SELECT id, usuario, nome_exibicao, email, senha_hash, idade, avatar_url, banner_url, biografia, filmes_favoritos FROM perfis_usuario WHERE LOWER(REPLACE(usuario, '@', '')) = ? OR LOWER(email) = ? LIMIT 1",
        [cleanNoAt, rawTrim.toLowerCase()]
      ).catch(() => [[]]);
      const lp = legacyRows[0];
      if (lp) {
        await pool.query(
          `INSERT IGNORE INTO usuario (id, usuario, nome_exibicao, email, senha_hash, idade, avatar_url, banner_url, biografia, filmes_favoritos)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [lp.id, lp.usuario, lp.nome_exibicao, lp.email, lp.senha_hash, lp.idade, lp.avatar_url, lp.banner_url, lp.biografia, lp.filmes_favoritos]
        );
        targetUserId = lp.id;
      }
    }
  }

  let targetEmpresaId = empresa_id || null;
  let targetEmpresa = null;
  if (targetEmpresaId) {
    const [eRows] = await pool.query('SELECT * FROM empresa WHERE id = ? LIMIT 1', [targetEmpresaId]);
    targetEmpresa = eRows[0] || null;
  } else if (slug) {
    const [eRows] = await pool.query('SELECT * FROM empresa WHERE slug = ? LIMIT 1', [String(slug).trim()]);
    targetEmpresa = eRows[0] || null;
    targetEmpresaId = targetEmpresa?.id || null;
  }

  return { targetUserId, targetEmpresaId, targetEmpresa };
}

app.post('/api/usuario-empresa', async (req, res) => {
  try {
    const rawAdmin = String(req.headers['x-user-handle'] || req.query.username || '').trim();
    const { usuario_id, username, empresa_id, slug, funcao = 'user' } = req.body || {};
    const { targetUserId, targetEmpresaId, targetEmpresa } = await resolveUserAndEmpresaIds({
      usuario_id,
      username,
      empresa_id,
      slug
    });

    if (!targetUserId || !targetEmpresaId) {
      return res.status(400).json({ error: 'Usuário e base válidos são obrigatórios.' });
    }

    const isSuper = rawAdmin ? await isHandleSuperAdmin(rawAdmin, DEFAULT_TENANT_ID) : false;
    const isBaseAdmin = !isSuper && rawAdmin ? await isHandleBaseAdmin(rawAdmin, targetEmpresaId) : false;

    if (!isSuper && !isBaseAdmin) {
      return res.status(403).json({ error: 'Apenas Super Admin ou Admin desta base pode vincular usuários.' });
    }

    if (Number(targetEmpresa?.somente_super_admin) === 1 && funcao !== 'super_admin') {
      return res.status(403).json({ error: 'A DevCine Matriz aceita apenas vínculo Super Admin.' });
    }

    if (!isSuper && (funcao === 'admin' || funcao === 'super_admin')) {
      return res.status(403).json({ error: 'Apenas o Super Admin pode promover outros administradores.' });
    }

    const safeFuncao = isSuper ? (['user', 'moderator', 'admin', 'super_admin'].includes(funcao) ? funcao : 'user') : 'user';

    await pool.query(
      `INSERT INTO usuario_empresa (id, usuario_id, empresa_id, funcao, ativo)
       VALUES (?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE
         funcao = IF(? = 1, VALUES(funcao), funcao),
         ativo = 1`,
      [randomUUID(), targetUserId, targetEmpresaId, safeFuncao, isSuper ? 1 : 0]
    );
    res.json({ success: true, usuario_id: targetUserId, empresa_id: targetEmpresaId, slug: targetEmpresa?.slug, funcao: safeFuncao });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function handleUnlinkUserEmpresa(req, res) {
  try {
    const rawAdmin = String(req.headers['x-user-handle'] || req.query.username || '').trim();
    const source = { ...(req.query || {}), ...(req.body || {}) };
    const { targetUserId, targetEmpresaId, targetEmpresa } = await resolveUserAndEmpresaIds(source);
    if (!targetUserId || !targetEmpresaId) {
      return res.status(400).json({ error: 'Usuário e base válidos são obrigatórios.' });
    }

    const isSuper = rawAdmin ? await isHandleSuperAdmin(rawAdmin, DEFAULT_TENANT_ID) : false;
    const isBaseAdmin = !isSuper && rawAdmin ? await isHandleBaseAdmin(rawAdmin, targetEmpresaId) : false;
    if (!isSuper && !isBaseAdmin) {
      return res.status(403).json({ error: 'Apenas Super Admin ou Admin desta base pode desvincular usuários.' });
    }

    if (Number(targetEmpresa?.somente_super_admin) === 1) {
      const [uRows] = await pool.query('SELECT usuario FROM usuario WHERE id = ? LIMIT 1', [targetUserId]);
      if (String(uRows[0]?.usuario || '').toLowerCase() === '@flaviohub7') {
        return res.status(400).json({ error: 'O criador @flaviohub7 não pode ser desvinculado da Matriz.' });
      }
    }

    await pool.query(
      'DELETE FROM usuario_empresa WHERE usuario_id = ? AND empresa_id = ?',
      [targetUserId, targetEmpresaId]
    );
    res.json({ success: true, usuario_id: targetUserId, empresa_id: targetEmpresaId, slug: targetEmpresa?.slug });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

app.delete('/api/usuario-empresa', handleUnlinkUserEmpresa);
app.post('/api/usuario-empresa/unlink', handleUnlinkUserEmpresa);

// ── 1. USUÁRIOS / PERFIS (MULTI-TENANT: usuario + usuario_empresa) ───────────
app.get('/api/profiles', async (req, res) => {
  try {
    const rawUser = String(req.headers['x-user-handle'] || req.query.username || '').trim();
    const isSuper = rawUser ? await isHandleSuperAdmin(rawUser, DEFAULT_TENANT_ID) : false;
    const isMatriz = Number(req.empresa?.somente_super_admin) === 1;
    const [rows] = (isMatriz || isSuper)
      ? await pool.query(
          `SELECT u.*,
                  ? AS empresa_id,
                  COALESCE(
                    MAX(CASE WHEN ue.funcao = 'super_admin' THEN 'super_admin' END),
                    MAX(ue.funcao),
                    'user'
                  ) AS funcao
             FROM usuario u
             LEFT JOIN usuario_empresa ue ON ue.usuario_id = u.id AND ue.ativo = 1
            WHERE u.ativo = 1
            GROUP BY u.id
            ORDER BY u.criado_em DESC`,
          [req.empresaId]
        )
      : await pool.query(
          `SELECT u.*, ue.empresa_id, ue.funcao
             FROM usuario u
             INNER JOIN usuario_empresa ue ON ue.usuario_id = u.id
            WHERE ue.empresa_id = ? AND ue.ativo = 1 AND u.ativo = 1
            ORDER BY u.criado_em DESC`,
          [req.empresaId]
        );
    res.json(rows.map(mapProfile));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/profiles/:username', async (req, res) => {
  try {
    const raw = decodeURIComponent(req.params.username);
    const withAt = raw.startsWith('@') ? raw : `@${raw}`;
    const [rows] = await pool.query(
      `SELECT u.*, ue.empresa_id, ue.funcao
         FROM usuario u
         LEFT JOIN usuario_empresa ue ON ue.usuario_id = u.id AND ue.empresa_id = ?
        WHERE LOWER(u.usuario) = LOWER(?)
        LIMIT 1`,
      [req.empresaId, withAt]
    );
    res.json(mapProfile(rows[0]) || null);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function handleProfileStatusUpdate(req, res) {
  try {
    const rawAdmin = String(req.headers['x-user-handle'] || req.query.admin || '').trim();
    const isSuper = rawAdmin ? await isHandleSuperAdmin(rawAdmin, DEFAULT_TENANT_ID) : false;
    if (!isSuper) {
      return res.status(403).json({ error: 'Apenas Super Admin pode inativar ou reativar contas.' });
    }
    const rawTarget = decodeURIComponent(req.params.username || req.body?.username || '').trim();
    const cleanNoAt = rawTarget.toLowerCase().replace(/^@/, '');
    if (!cleanNoAt) return res.status(400).json({ error: 'Usuário obrigatório.' });
    if (cleanNoAt === 'flaviohub7' || cleanNoAt === 'admin') {
      return res.status(400).json({ error: 'A conta Super Admin principal não pode ser inativada.' });
    }
    const activeFlag = req.body?.active === false || req.body?.status === 'inactive' ? 0 : 1;
    await pool.query(
      "UPDATE usuario SET ativo = ? WHERE LOWER(REPLACE(usuario, '@', '')) = ?",
      [activeFlag, cleanNoAt]
    );
    await pool.query(
      `UPDATE usuario_empresa ue
       INNER JOIN usuario u ON u.id = ue.usuario_id
          SET ue.ativo = ?
        WHERE LOWER(REPLACE(u.usuario, '@', '')) = ?`,
      [activeFlag, cleanNoAt]
    );
    res.json({ success: true, username: `@${cleanNoAt}`, status: activeFlag ? 'active' : 'inactive' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function handleProfileDelete(req, res) {
  try {
    const rawAdmin = String(req.headers['x-user-handle'] || req.query.admin || '').trim();
    const isSuper = rawAdmin ? await isHandleSuperAdmin(rawAdmin, DEFAULT_TENANT_ID) : false;
    if (!isSuper) {
      return res.status(403).json({ error: 'Apenas Super Admin pode excluir contas.' });
    }
    const rawTarget = decodeURIComponent(req.params.username || req.body?.username || '').trim();
    const cleanNoAt = rawTarget.toLowerCase().replace(/^@/, '');
    if (!cleanNoAt) return res.status(400).json({ error: 'Usuário obrigatório.' });
    if (cleanNoAt === 'flaviohub7' || cleanNoAt === 'admin') {
      return res.status(400).json({ error: 'A conta Super Admin principal não pode ser excluída.' });
    }
    const [uRows] = await pool.query(
      "SELECT id FROM usuario WHERE LOWER(REPLACE(usuario, '@', '')) = ? LIMIT 1",
      [cleanNoAt]
    );
    const userId = uRows[0]?.id;
    if (userId) {
      await pool.query('DELETE FROM usuario WHERE id = ?', [userId]);
    }
    await pool.query("DELETE FROM perfis_usuario WHERE LOWER(REPLACE(usuario, '@', '')) = ?", [cleanNoAt]).catch(() => {});
    await pool.query(
      "DELETE FROM carteiras_usuario WHERE LOWER(REPLACE(usuario, '@', '')) IN (?, ?, ?)",
      [cleanNoAt, `__acl_${cleanNoAt}`, `__auth_${cleanNoAt}`]
    ).catch(() => {});
    await pool.query("DELETE FROM locacoes_usuario WHERE LOWER(REPLACE(usuario, '@', '')) = ?", [cleanNoAt]).catch(() => {});
    await pool.query("DELETE FROM assinaturas_usuario WHERE LOWER(REPLACE(usuario, '@', '')) = ?", [cleanNoAt]).catch(() => {});
    await pool.query("DELETE FROM favoritos_usuario WHERE LOWER(REPLACE(usuario, '@', '')) = ?", [cleanNoAt]).catch(() => {});
    await pool.query("DELETE FROM avaliacoes_usuario WHERE LOWER(REPLACE(usuario, '@', '')) = ?", [cleanNoAt]).catch(() => {});
    res.json({ success: true, deleted: `@${cleanNoAt}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

app.post('/api/admin/users/:username/reset-password', async (req, res) => {
  try {
    const rawAdmin = String(req.headers['x-user-handle'] || req.body?.adminUsername || '').trim();
    const isSuper = rawAdmin ? await isHandleSuperAdmin(rawAdmin, DEFAULT_TENANT_ID) : false;
    const isBaseAdm = !isSuper && rawAdmin ? await isHandleBaseAdmin(rawAdmin, req.empresaId) : false;
    if (!isSuper && !isBaseAdm) {
      return res.status(403).json({ error: 'Apenas Super Admin ou Admin da base pode redefinir senhas.' });
    }

    const rawTarget = decodeURIComponent(req.params.username || '').trim();
    const cleanNoAt = rawTarget.toLowerCase().replace(/^@/, '');
    const newPassword = String(req.body?.newPassword || '');
    if (!cleanNoAt || newPassword.length < 6) {
      return res.status(400).json({ error: 'Usuário e nova senha (mín. 6 caracteres) são obrigatórios.' });
    }

    const user = await resolveUserByIdentifier(cleanNoAt);
    if (!user) {
      return res.status(404).json({ error: 'Usuário não encontrado.' });
    }

    if (!isSuper) {
      const targetIsSuper = await isHandleSuperAdmin(cleanNoAt, DEFAULT_TENANT_ID);
      if (targetIsSuper) {
        return res.status(403).json({ error: 'Admin regional não pode redefinir senha de Super Admin.' });
      }
      const [linkRows] = await pool.query(
        'SELECT 1 FROM usuario_empresa WHERE usuario_id = ? AND empresa_id = ? AND ativo = 1 LIMIT 1',
        [user.id, req.empresaId]
      );
      if (!linkRows[0]) {
        return res.status(403).json({ error: 'Este usuário não pertence à sua base.' });
      }
    }

    const nextHash = hashPasswordSha256(newPassword);
    await pool.query('UPDATE usuario SET senha_hash = ? WHERE id = ?', [nextHash, user.id]);
    await pool.query(
      `INSERT INTO carteiras_usuario (usuario, saldo, transacoes)
       VALUES (?, 0, ?)
       ON DUPLICATE KEY UPDATE transacoes = VALUES(transacoes)`,
      [
        `__auth_${cleanNoAt}`,
        JSON.stringify([
          {
            type: 'user_auth',
            username: user.usuario,
            email: user.email || '',
            passwordHash: nextHash,
            accountStatus: Number(user.ativo) === 0 ? 'inactive' : 'active',
            updatedAt: new Date().toISOString()
          }
        ])
      ]
    );
    res.json({ success: true, username: user.usuario });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/profiles/:username/status', handleProfileStatusUpdate);
app.post('/api/profiles/status', handleProfileStatusUpdate);
app.delete('/api/profiles/:username', handleProfileDelete);
app.post('/api/profiles/delete', handleProfileDelete);

app.post('/api/profiles', async (req, res) => {
  try {
    const p = req.body || {};
    const rawUser = p.username || p.usuario;
    if (!rawUser) return res.status(400).json({ error: 'usuario é obrigatório' });
    const usuario = rawUser.startsWith('@') ? rawUser : `@${rawUser}`;
    const id = randomUUID();

    await pool.query(
      `INSERT INTO usuario
         (id, usuario, nome_exibicao, email, senha_hash, idade, avatar_url, banner_url, biografia, filmes_favoritos)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         nome_exibicao = COALESCE(VALUES(nome_exibicao), nome_exibicao),
         email = COALESCE(NULLIF(VALUES(email), ''), email),
         senha_hash = COALESCE(NULLIF(VALUES(senha_hash), ''), senha_hash),
         idade = COALESCE(VALUES(idade), idade),
         avatar_url = COALESCE(VALUES(avatar_url), avatar_url),
         banner_url = COALESCE(VALUES(banner_url), banner_url),
         biografia = COALESCE(VALUES(biografia), biografia),
         filmes_favoritos = COALESCE(VALUES(filmes_favoritos), filmes_favoritos)`,
      [
        id,
        usuario,
        p.display_name ?? p.displayName ?? p.nome_exibicao ?? p.name ?? usuario,
        p.email ?? '',
        p.password_hash ?? p.senha_hash ?? null,
        p.age ?? p.idade ? parseInt(p.age ?? p.idade, 10) : null,
        p.avatar_url ?? p.avatarUrl ?? p.avatar ?? null,
        p.banner_url ?? p.bannerUrl ?? null,
        p.bio ?? p.biografia ?? null,
        p.favorite_movies ?? p.favoriteMovies ?? p.filmes_favoritos ?? null
      ]
    );

    const [userRows] = await pool.query('SELECT id FROM usuario WHERE usuario = ? LIMIT 1', [usuario]);
    const userId = userRows[0]?.id || id;
    const resolvedRole = usuario.toLowerCase() === '@flaviohub7'
      ? 'super_admin'
      : (p.role ?? p.funcao ?? 'user');

    // Contas novas de usuários comuns NÃO são vinculadas a nenhuma base automaticamente;
    // aparecem sem bases até que o Super Admin realize o vínculo manualmente.
    if (resolvedRole === 'super_admin') {
      for (const t of SEEDED_TENANTS) {
        await pool.query(
          `INSERT INTO usuario_empresa (id, usuario_id, empresa_id, funcao, ativo)
           VALUES (?, ?, ?, 'super_admin', 1)
           ON DUPLICATE KEY UPDATE funcao = 'super_admin', ativo = 1`,
          [randomUUID(), userId, t.id]
        );
      }
    }

    const [rows] = await pool.query(
      `SELECT u.*,
              ue.empresa_id,
              COALESCE(ue.funcao, ?) AS funcao
         FROM usuario u
         LEFT JOIN usuario_empresa ue ON ue.usuario_id = u.id AND ue.ativo = 1
        WHERE u.id = ?
        ORDER BY (ue.funcao = 'super_admin') DESC
        LIMIT 1`,
      [resolvedRole, userId]
    );
    res.json(mapProfile(rows[0]) || null);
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
        'SELECT * FROM avaliacoes_usuario WHERE filme_id = ? ORDER BY criado_em DESC',
        [String(movieId)]
      );
      return res.json(rows.map(mapReview));
    }
    if (username) {
      const [rows] = await pool.query(
        'SELECT * FROM avaliacoes_usuario WHERE usuario = ? ORDER BY criado_em DESC',
        [String(username)]
      );
      return res.json(rows.map(mapReview));
    }
    const [rows] = await pool.query('SELECT * FROM avaliacoes_usuario ORDER BY criado_em DESC');
    res.json(rows.map(mapReview));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/reviews', async (req, res) => {
  try {
    const r = req.body || {};
    const [result] = await pool.query(
      `INSERT INTO avaliacoes_usuario (usuario, filme_id, titulo_filme, poster_filme, nota, texto_avaliacao)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        r.username ?? r.usuario,
        String(r.movie_id ?? r.movieId ?? r.filme_id),
        r.movie_title ?? r.movieTitle ?? r.titulo_filme ?? '',
        r.movie_poster ?? r.moviePoster ?? r.poster_filme ?? '',
        Number(r.rating ?? r.nota),
        r.review_text ?? r.reviewText ?? r.texto_avaliacao ?? ''
      ]
    );
    const [rows] = await pool.query('SELECT * FROM avaliacoes_usuario WHERE id = ?', [result.insertId]);
    res.status(201).json(mapReview(rows[0]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/reviews/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM avaliacoes_usuario WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 3. FAVORITOS ─────────────────────────────────────────────────────────────
app.get('/api/favorites/:username', async (req, res) => {
  try {
    const usuario = decodeURIComponent(req.params.username);
    const [rows] = await pool.query(
      'SELECT * FROM favoritos_usuario WHERE usuario = ? ORDER BY criado_em DESC',
      [usuario]
    );
    res.json(rows.map(mapFavorite));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/favorites', async (req, res) => {
  try {
    const f = req.body || {};
    const usuario = f.username ?? f.usuario;
    const filmeId = String(f.movie_id ?? f.filme_id);
    await pool.query(
      `INSERT INTO favoritos_usuario (usuario, filme_id, titulo_filme, poster_filme, tipo_midia)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         titulo_filme = VALUES(titulo_filme),
         poster_filme = VALUES(poster_filme),
         tipo_midia = VALUES(tipo_midia)`,
      [
        usuario,
        filmeId,
        f.movie_title ?? f.titulo_filme ?? '',
        f.movie_poster ?? f.poster_filme ?? '',
        f.media_type ?? f.tipo_midia ?? 'movie'
      ]
    );
    const [rows] = await pool.query(
      'SELECT * FROM favoritos_usuario WHERE usuario = ? AND filme_id = ? LIMIT 1',
      [usuario, filmeId]
    );
    res.json(mapFavorite(rows[0]) || null);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/favorites/:username/:movieId', async (req, res) => {
  try {
    await pool.query(
      'DELETE FROM favoritos_usuario WHERE usuario = ? AND filme_id = ?',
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
        `SELECT * FROM mensagens_chat
         WHERE (usuario_remetente = ? AND usuario_destinatario = ?)
            OR (usuario_remetente = ? AND usuario_destinatario = ?)
         ORDER BY criado_em ASC`,
        [String(user1), String(user2), String(user2), String(user1)]
      );
      return res.json(rows.map(mapChat));
    }
    const [rows] = await pool.query('SELECT * FROM mensagens_chat ORDER BY criado_em DESC');
    res.json(rows.map(mapChat));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/chat', async (req, res) => {
  try {
    const m = req.body || {};
    const [result] = await pool.query(
      'INSERT INTO mensagens_chat (usuario_remetente, usuario_destinatario, mensagem) VALUES (?, ?, ?)',
      [m.sender_username ?? m.usuario_remetente, m.receiver_username ?? m.usuario_destinatario, m.message ?? m.mensagem]
    );
    const [rows] = await pool.query('SELECT * FROM mensagens_chat WHERE id = ?', [result.insertId]);
    res.status(201).json(mapChat(rows[0]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/chat/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM mensagens_chat WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 5. BLOGFILM ──────────────────────────────────────────────────────────────
app.get('/api/blog', async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM posts_blog ORDER BY criado_em DESC');
    res.json(rows.map(mapBlog));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/blog', async (req, res) => {
  try {
    const b = req.body || {};
    const [result] = await pool.query(
      `INSERT INTO posts_blog (titulo, resumo, conteudo, categoria, usuario_autor, imagem_url)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        b.title ?? b.titulo,
        b.excerpt ?? b.resumo ?? '',
        b.content ?? b.conteudo,
        b.category ?? b.categoria ?? 'Geral',
        b.author_username ?? b.usuario_autor ?? '@admin',
        b.image_url ?? b.imagem_url ?? ''
      ]
    );
    const [rows] = await pool.query('SELECT * FROM posts_blog WHERE id = ?', [result.insertId]);
    res.status(201).json(mapBlog(rows[0]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/blog/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM posts_blog WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 6. CARTEIRA DIGITAL ──────────────────────────────────────────────────────
app.get('/api/wallets/:username', async (req, res) => {
  try {
    const usuario = decodeURIComponent(req.params.username);
    const [rows] = await pool.query('SELECT * FROM carteiras_usuario WHERE usuario = ? LIMIT 1', [usuario]);
    if (!rows[0]) return res.json(null);
    const row = rows[0];
    res.json({
      username: row.usuario,
      balance: Number(row.saldo),
      transactions: typeof row.transacoes === 'string' ? JSON.parse(row.transacoes) : (row.transacoes || []),
      updated_at: row.atualizado_em
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/wallets', async (req, res) => {
  try {
    const w = req.body || {};
    const txs = JSON.stringify(Array.isArray(w.transactions ?? w.transacoes) ? (w.transactions ?? w.transacoes).slice(0, 50) : []);
    await pool.query(
      `INSERT INTO carteiras_usuario (usuario, saldo, transacoes)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE
         saldo = VALUES(saldo),
         transacoes = VALUES(transacoes)`,
      [w.username ?? w.usuario, Number(w.balance ?? w.saldo) || 0, txs]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 7. LOCAÇÕES 72H ──────────────────────────────────────────────────────────
app.get('/api/rentals/:username', async (req, res) => {
  try {
    const usuario = decodeURIComponent(req.params.username);
    const [rows] = await pool.query(
      'SELECT * FROM locacoes_usuario WHERE usuario = ? ORDER BY alugado_em DESC',
      [usuario]
    );
    res.json(rows.map(mapRental));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/rentals', async (req, res) => {
  try {
    const r = req.body || {};
    const toMysqlDate = (iso) => new Date(iso || Date.now()).toISOString().slice(0, 19).replace('T', ' ');
    await pool.query(
      `INSERT INTO locacoes_usuario (id, usuario, imdb_id, titulo, poster, preco, alugado_em, expira_em, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         status = VALUES(status),
         expira_em = VALUES(expira_em)`,
      [
        String(r.id),
        String(r.username ?? r.usuario),
        String(r.imdb_id || ''),
        String(r.title ?? r.titulo ?? 'Filme sem título'),
        String(r.poster || ''),
        r.price !== undefined ? Number(r.price) : (r.preco !== undefined ? Number(r.preco) : 6.90),
        toMysqlDate(r.rented_at ?? r.alugado_em),
        toMysqlDate(r.expires_at ?? r.expira_em ?? Date.now() + 72 * 3600 * 1000),
        r.status || 'active'
      ]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 8. ASSINATURAS DEVCINE PASS ──────────────────────────────────────────────
app.post('/api/subscriptions', async (req, res) => {
  try {
    const s = req.body || {};
    const toMysqlDate = (iso) => new Date(iso || Date.now()).toISOString().slice(0, 19).replace('T', ' ');
    await pool.query(
      `INSERT INTO assinaturas_usuario (usuario, plano_id, plano_nome, preco, metodo_pagamento, status, assinado_em, expira_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         plano_id = VALUES(plano_id),
         plano_nome = VALUES(plano_nome),
         preco = VALUES(preco),
         metodo_pagamento = VALUES(metodo_pagamento),
         status = VALUES(status),
         assinado_em = VALUES(assinado_em),
         expira_em = VALUES(expira_em)`,
      [
        String(s.username ?? s.usuario ?? ''),
        String(s.planId ?? s.plano_id ?? 'padrao'),
        String(s.planName ?? s.plano_nome ?? 'Padrão Cinephile'),
        Number(s.price ?? s.preco) || 0,
        String(s.paymentMethod ?? s.metodo_pagamento ?? 'Carteira'),
        String(s.status || 'active'),
        toMysqlDate(s.startedAt ?? s.assinado_em),
        toMysqlDate(s.expiresAt ?? s.expira_em ?? Date.now() + 30 * 24 * 3600 * 1000)
      ]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 9. ESTATÍSTICAS GLOBAIS DO SUPER ADMIN (MATRIZ CONSOLIDA TODAS AS UNIDADES)
app.get('/api/admin/stats', async (req, res) => {
  try {
    const rawUser = String(req.headers['x-user-handle'] || req.query.username || '').trim();
    const isSuper = rawUser ? await isHandleSuperAdmin(rawUser, DEFAULT_TENANT_ID) : false;
    const isBaseAdmin = !isSuper && rawUser ? await isHandleBaseAdmin(rawUser, req.empresaId) : false;
    if (!isSuper && !isBaseAdmin) {
      return res.status(403).json({ error: 'Painel Admin restrito a Super Admin ou Admin da base.' });
    }
    const isMatriz = isSuper && Number(req.empresa?.somente_super_admin) === 1;
    const [profileRows] = await pool.query(
      `SELECT u.*,
              COALESCE(
                MAX(CASE WHEN ue.funcao = 'super_admin' THEN 'super_admin' END),
                MAX(CASE WHEN ue.funcao = 'admin' THEN 'admin' END),
                MAX(ue.funcao),
                'user'
              ) AS funcao
         FROM usuario u
         LEFT JOIN usuario_empresa ue ON ue.usuario_id = u.id AND (ue.ativo = 1 OR u.ativo = 0)
        WHERE (? = 1 OR u.ativo = 1)
        GROUP BY u.id
        ORDER BY u.criado_em DESC`,
      [isSuper ? 1 : 0]
    );
    const [linkRows] = await pool.query(
      `SELECT ue.usuario_id, ue.funcao, e.slug
         FROM usuario_empresa ue
         INNER JOIN empresa e ON e.id = ue.empresa_id
        WHERE ue.ativo = 1 AND e.ativo = 1`
    );
    const linksByUserId = new Map();
    const adminLinksByUserId = new Map();
    linkRows.forEach((lr) => {
      if (!linksByUserId.has(lr.usuario_id)) linksByUserId.set(lr.usuario_id, []);
      linksByUserId.get(lr.usuario_id).push(lr.slug);
      if (lr.funcao === 'admin' || lr.funcao === 'super_admin') {
        if (!adminLinksByUserId.has(lr.usuario_id)) adminLinksByUserId.set(lr.usuario_id, []);
        adminLinksByUserId.get(lr.usuario_id).push(lr.slug);
      }
    });
    const [rentalRows] = isMatriz
      ? await pool.query('SELECT * FROM locacoes_usuario ORDER BY alugado_em DESC')
      : await req.tenantPool.query(
          'SELECT * FROM locacoes_usuario WHERE empresa_id = ? ORDER BY alugado_em DESC',
          [req.empresaId]
        );
    const [subRows] = isMatriz
      ? await pool.query('SELECT * FROM assinaturas_usuario ORDER BY assinado_em DESC')
      : await req.tenantPool.query(
          'SELECT * FROM assinaturas_usuario WHERE empresa_id = ? ORDER BY assinado_em DESC',
          [req.empresaId]
        );
    const [walletRows] = isMatriz
      ? await pool.query('SELECT * FROM carteiras_usuario')
      : await req.tenantPool.query(
          'SELECT * FROM carteiras_usuario WHERE empresa_id = ?',
          [req.empresaId]
        );

    const rentals = rentalRows.map(mapRental);
    const rentalRevenue = rentals
      .filter((r) => r.status !== 'refunded')
      .reduce((acc, r) => acc + (Number(r.price) || 0), 0);
    const subscriptionRevenue = subRows
      .filter((s) => s.status === 'active')
      .reduce((acc, s) => acc + (Number(s.preco) || 0), 0);

    const activeRentals = rentals.filter((r) => r.status === 'active').length;
    const returnedRentals = rentals.filter((r) => r.status === 'returned').length;
    const refundedRentals = rentals.filter((r) => r.status === 'refunded').length;
    const activeSubscribers = subRows.filter((s) => s.status === 'active').length;

    const countByMovie = {};
    rentals.forEach((r) => {
      const key = r.title || r.imdb_id;
      countByMovie[key] = (countByMovie[key] || 0) + 1;
    });
    const topMovies = Object.entries(countByMovie)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([title, count]) => ({ title, count }));

    const subByUser = new Map(subRows.map((s) => [String(s.usuario || '').replace(/^@/, '').toLowerCase(), s]));
    const walletByUser = new Map(walletRows.map((w) => [String(w.usuario || '').replace(/^@/, '').toLowerCase(), Number(w.saldo) || 0]));
    const rentalsCountByUser = {};
    rentals.forEach((r) => {
      const u = String(r.username || '').replace(/^@/, '').toLowerCase();
      rentalsCountByUser[u] = (rentalsCountByUser[u] || 0) + 1;
    });

    const profiles = profileRows.map((p) => {
      const clean = String(p.usuario || '').replace(/^@/, '').toLowerCase();
      const sub = subByUser.get(clean);
      const linkedTenants = p.funcao === 'super_admin'
        ? SEEDED_TENANTS.map((t) => t.slug)
        : (linksByUserId.get(p.id) || []);
      const adminTenants = p.funcao === 'super_admin'
        ? SEEDED_TENANTS.map((t) => t.slug)
        : (adminLinksByUserId.get(p.id) || []);
      return {
        id: p.id,
        username: `@${clean}`,
        displayName: p.nome_exibicao || clean,
        email: p.email || '',
        avatarUrl: p.avatar_url || '',
        role: p.funcao || 'user',
        status: Number(p.ativo) === 0 ? 'inactive' : 'active',
        linkedTenants,
        adminTenants,
        createdAt: p.criado_em,
        rentalsCount: rentalsCountByUser[clean] || 0,
        walletBalance: walletByUser.has(clean) ? walletByUser.get(clean) : null,
        planName: sub && sub.status === 'active' ? sub.plano_nome : null
      };
    });

    res.json({
      totalProfiles: profiles.length,
      profiles,
      totalRentals: rentals.length,
      rentalRevenue: Math.round(rentalRevenue * 100) / 100,
      subscriptionRevenue: Math.round(subscriptionRevenue * 100) / 100,
      totalRevenue: Math.round((rentalRevenue + subscriptionRevenue) * 100) / 100,
      activeSubscribers,
      activeRentals,
      returnedRentals,
      refundedRentals,
      topMovies,
      recentRentals: rentals.slice(0, 25).map((r) => ({
        ...r,
        userHandle: r.username?.startsWith('@') ? r.username : `@${r.username}`
      }))
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 10. RECUPERAÇÃO DE SENHA COM CÓDIGO POR E-MAIL ───────────────────────────
function hashPasswordSha256(password) {
  return createHash('sha256').update(`devcine:${String(password || '')}`).digest('hex');
}

function hashResetCode(handle, code) {
  return createHash('sha256').update(`devcine_reset:${String(handle).toLowerCase()}:${String(code).trim()}`).digest('hex');
}

function maskEmailAddress(email) {
  const clean = String(email || '').trim();
  const [local, domain] = clean.split('@');
  if (!local || !domain) return clean;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

async function resolveUserByIdentifier(identifier) {
  const raw = String(identifier || '').trim().toLowerCase();
  if (!raw) return null;
  const cleanNoAt = raw.replace(/^@/, '');
  const withAt = `@${cleanNoAt}`;
  const [rows] = await pool.query(
    `SELECT * FROM usuario
      WHERE LOWER(usuario) = ? OR LOWER(usuario) = ? OR LOWER(email) = ?
      LIMIT 1`,
    [withAt, cleanNoAt, raw]
  );
  return rows[0] || null;
}

async function sendPasswordResetEmail({ toEmail, displayName, username, code }) {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #141312; color: #f5f5f4; padding: 28px; border-radius: 16px; border: 1px solid #292524;">
      <h2 style="margin: 0 0 10px; color: #fbbf24;">DevCine — Redefinição de Senha</h2>
      <p style="color: #d6d3d1; font-size: 14px; line-height: 1.5;">
        Olá, <strong>${displayName || username}</strong>! Recebemos uma solicitação para redefinir a senha da sua conta (<strong>${username}</strong>).
      </p>
      <div style="margin: 22px 0; padding: 18px; border-radius: 12px; background: #1c1917; border: 1px solid #44403c; text-align: center;">
        <div style="font-size: 12px; color: #a8a29e; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 6px;">Seu código de confirmação</div>
        <div style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #fafaf9;">${code}</div>
      </div>
      <p style="color: #a8a29e; font-size: 13px; line-height: 1.5;">
        Este código expira em <strong>15 minutos</strong>. Se você não solicitou a redefinição, ignore este e-mail com segurança.
      </p>
    </div>
  `;

  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    const smtpUser = String(process.env.SMTP_USER).trim();
    const isGmail = smtpUser.toLowerCase().endsWith('@gmail.com') && !process.env.SMTP_HOST;
    const transporter = nodemailer.createTransport(
      isGmail
        ? {
            service: 'gmail',
            auth: { user: smtpUser, pass: process.env.SMTP_PASS }
          }
        : {
            host: process.env.SMTP_HOST || 'smtp.gmail.com',
            port: Number(process.env.SMTP_PORT || 465),
            secure: process.env.SMTP_SECURE !== undefined
              ? process.env.SMTP_SECURE === 'true'
              : Number(process.env.SMTP_PORT || 465) === 465,
            auth: { user: smtpUser, pass: process.env.SMTP_PASS }
          }
    );
    await transporter.sendMail({
      from: process.env.SMTP_FROM || `"DevCine" <${smtpUser}>`,
      to: toEmail,
      subject: 'DevCine — Código de confirmação para redefinir sua senha',
      text: `Seu código de confirmação DevCine é: ${code} (válido por 15 minutos).`,
      html
    });
    return { sent: true, provider: 'smtp' };
  }

  if (process.env.RESEND_API_KEY) {
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: process.env.SMTP_FROM || 'DevCine <onboarding@resend.dev>',
        to: [toEmail],
        subject: 'DevCine — Código de confirmação para redefinir sua senha',
        html
      })
    });
    if (!resendRes.ok) {
      const errText = await resendRes.text().catch(() => '');
      throw new Error(`Resend HTTP ${resendRes.status}: ${errText}`);
    }
    return { sent: true, provider: 'resend' };
  }

  return { sent: false, smtpNotConfigured: true };
}

app.post('/api/auth/forgot-password', async (req, res) => {
  try {
    const identifier = String(req.body?.identifier || '').trim();
    if (!identifier) {
      return res.status(400).json({ error: 'Informe seu nome de usuário ou e-mail cadastrado.' });
    }

    const user = await resolveUserByIdentifier(identifier);
    if (!user) {
      return res.status(404).json({ error: 'Nenhuma conta encontrada com este usuário ou e-mail.' });
    }
    if (Number(user.ativo) === 0) {
      return res.status(403).json({ error: 'Esta conta está inativa e não pode redefinir a senha.' });
    }

    const requestedEmail = String(req.body?.email || '').trim();
    const dbEmail = String(user.email || '').trim();
    const targetEmail = (dbEmail && dbEmail.includes('@')) ? dbEmail : requestedEmail;
    if (!targetEmail || !targetEmail.includes('@')) {
      return res.status(400).json({ error: 'Informe um e-mail válido para receber o código.' });
    }

    const handle = String(user.usuario || '').replace(/^@/, '').toLowerCase();
    const code = String(randomInt(100000, 1000000));
    const expiresAt = Date.now() + 15 * 60 * 1000;
    const resetEntry = [
      {
        type: 'password_reset',
        handle,
        email: targetEmail,
        codeHash: hashResetCode(handle, code),
        expiresAt,
        createdAt: new Date().toISOString()
      }
    ];

    await pool.query(
      `INSERT INTO carteiras_usuario (usuario, saldo, transacoes)
       VALUES (?, 0, ?)
       ON DUPLICATE KEY UPDATE transacoes = VALUES(transacoes)`,
      [`__reset_${handle}`, JSON.stringify(resetEntry)]
    );

    const mailResult = await sendPasswordResetEmail({
      toEmail: targetEmail,
      displayName: user.nome_exibicao,
      username: user.usuario,
      code
    });

    res.json({
      success: true,
      emailSent: Boolean(mailResult.sent),
      smtpNotConfigured: Boolean(mailResult.smtpNotConfigured),
      provider: mailResult.provider || 'none',
      maskedEmail: maskEmailAddress(targetEmail),
      username: user.usuario,
      expiresInMinutes: 15
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function validateStoredResetCode(handle, code) {
  const [resetRows] = await pool.query(
    'SELECT transacoes FROM carteiras_usuario WHERE usuario = ? LIMIT 1',
    [`__reset_${handle}`]
  );
  let txs = resetRows[0]?.transacoes || [];
  if (typeof txs === 'string') {
    try { txs = JSON.parse(txs); } catch (_) { txs = []; }
  }
  const entry = Array.isArray(txs) ? txs.find((t) => t && t.type === 'password_reset') : null;
  if (!entry) {
    return { valid: false, error: 'Nenhum código ativo encontrado. Solicite um novo código.' };
  }
  if (Date.now() > Number(entry.expiresAt || 0)) {
    return { valid: false, error: 'O código expirou. Solicite um novo código de confirmação.' };
  }
  if (entry.codeHash !== hashResetCode(handle, code)) {
    return { valid: false, error: 'Código de confirmação incorreto.' };
  }
  return { valid: true };
}

app.post('/api/auth/verify-reset-code', async (req, res) => {
  try {
    const identifier = String(req.body?.identifier || '').trim();
    const code = String(req.body?.code || '').trim();
    if (!identifier || !code) {
      return res.status(400).json({ error: 'Informe sua conta e o código de 6 dígitos.' });
    }
    const user = await resolveUserByIdentifier(identifier);
    if (!user) {
      return res.status(404).json({ error: 'Conta não encontrada.' });
    }
    const handle = String(user.usuario || '').replace(/^@/, '').toLowerCase();
    const check = await validateStoredResetCode(handle, code);
    if (!check.valid) {
      return res.status(400).json({ error: check.error });
    }
    res.json({ success: true, username: user.usuario });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const identifier = String(req.body?.identifier || '').trim();
    const code = String(req.body?.code || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!identifier || !code || newPassword.length < 6) {
      return res.status(400).json({ error: 'Informe usuário/e-mail, código de 6 dígitos e nova senha (mín. 6 caracteres).' });
    }

    const user = await resolveUserByIdentifier(identifier);
    if (!user) {
      return res.status(404).json({ error: 'Conta não encontrada.' });
    }
    const handle = String(user.usuario || '').replace(/^@/, '').toLowerCase();

    const check = await validateStoredResetCode(handle, code);
    if (!check.valid) {
      return res.status(400).json({ error: check.error });
    }

    const nextHash = hashPasswordSha256(newPassword);
    await pool.query('UPDATE usuario SET senha_hash = ? WHERE id = ?', [nextHash, user.id]);

    const authEntry = [
      {
        type: 'user_auth',
        username: user.usuario,
        email: user.email || '',
        passwordHash: nextHash,
        accountStatus: 'active',
        updatedAt: new Date().toISOString()
      }
    ];
    await pool.query(
      `INSERT INTO carteiras_usuario (usuario, saldo, transacoes)
       VALUES (?, 0, ?)
       ON DUPLICATE KEY UPDATE transacoes = VALUES(transacoes)`,
      [`__auth_${handle}`, JSON.stringify(authEntry)]
    );
    await pool.query(
      'UPDATE carteiras_usuario SET transacoes = ? WHERE usuario = ?',
      ['[]', `__reset_${handle}`]
    );

    res.json({
      success: true,
      username: user.usuario,
      message: 'Senha redefinida com sucesso!'
    });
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
