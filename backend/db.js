import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
// Carrega .env da raiz do projeto (desenvolvimento local) ou variáveis do Easypanel
dotenv.config({ path: resolve(__dirname, '../.env') });
dotenv.config();

export const DEFAULT_TENANT_ID = '00000000-0000-4000-8000-000000000001';
export const DEFAULT_TENANT_SLUG = 'devcine';

function createPoolConfig() {
  if (process.env.DATABASE_URL) {
    const parsed = new URL(process.env.DATABASE_URL);
    return {
      host: parsed.hostname,
      port: Number(parsed.port || 3306),
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, ''),
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      timezone: 'Z',
      allowPublicKeyRetrieval: true
    };
  }
  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'admin',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'devcine',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    timezone: 'Z',
    allowPublicKeyRetrieval: true
  };
}

export const pool = mysql.createPool(createPoolConfig());

async function ensureTenantColumn(conn, tableName) {
  const [cols] = await conn.query(
    `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = ?
        AND COLUMN_NAME = 'empresa_id'`,
    [tableName]
  );
  if (cols.length === 0) {
    await conn.query(
      `ALTER TABLE \`${tableName}\`
         ADD COLUMN \`empresa_id\` CHAR(36) NOT NULL DEFAULT '${DEFAULT_TENANT_ID}' AFTER \`id\`,
         ADD INDEX \`idx_${tableName}_empresa\` (\`empresa_id\`)`
    ).catch(async () => {
      // Fallback caso a tabela não tenha coluna `id` (ex: carteiras_usuario / assinaturas_usuario)
      await conn.query(
        `ALTER TABLE \`${tableName}\`
           ADD COLUMN \`empresa_id\` CHAR(36) NOT NULL DEFAULT '${DEFAULT_TENANT_ID}',
           ADD INDEX \`idx_${tableName}_empresa\` (\`empresa_id\`)`
      );
    });
  }
}

/**
 * Cria e organiza todas as tabelas em arquitetura Multi-Tenant no MySQL:
 * - empresa (tenant)
 * - usuario (identidade global)
 * - usuario_empresa (vínculo N:N + RBAC por empresa)
 * + tabelas operacionais isoladas por empresa_id
 */
export async function initDatabase() {
  const conn = await pool.getConnection();
  try {
    // 1. Empresa (Tenant)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS empresa (
        id CHAR(36) PRIMARY KEY,
        nome VARCHAR(150) NOT NULL,
        slug VARCHAR(100) UNIQUE NOT NULL,
        cnpj VARCHAR(18) DEFAULT NULL,
        email_contato VARCHAR(255) DEFAULT NULL,
        plano ENUM('starter', 'pro', 'enterprise') NOT NULL DEFAULT 'enterprise',
        ativo TINYINT(1) NOT NULL DEFAULT 1,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await conn.query(
      `INSERT IGNORE INTO empresa (id, nome, slug, email_contato, plano, ativo)
       VALUES (?, 'DevCine', ?, 'contato@devcine.com', 'enterprise', 1)`,
      [DEFAULT_TENANT_ID, DEFAULT_TENANT_SLUG]
    );

    // 2. Usuário (Identidade Global)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS usuario (
        id CHAR(36) PRIMARY KEY,
        usuario VARCHAR(100) UNIQUE NOT NULL,
        nome_exibicao VARCHAR(150),
        email VARCHAR(255),
        senha_hash VARCHAR(255),
        idade INT NULL,
        avatar_url LONGTEXT,
        banner_url LONGTEXT,
        biografia TEXT,
        filmes_favoritos TEXT,
        ativo TINYINT(1) NOT NULL DEFAULT 1,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL,
        INDEX idx_usuario_email (email)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // 3. Vínculo Usuário ↔ Empresa (Multi-Tenant + Papel/RBAC)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS usuario_empresa (
        id CHAR(36) PRIMARY KEY,
        usuario_id CHAR(36) NOT NULL,
        empresa_id CHAR(36) NOT NULL,
        funcao ENUM('user', 'moderator', 'admin', 'super_admin') NOT NULL DEFAULT 'user',
        ativo TINYINT(1) NOT NULL DEFAULT 1,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL,
        UNIQUE KEY uniq_usuario_empresa (usuario_id, empresa_id),
        INDEX idx_ue_empresa (empresa_id),
        CONSTRAINT fk_ue_usuario FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE,
        CONSTRAINT fk_ue_empresa FOREIGN KEY (empresa_id) REFERENCES empresa(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Migração automática caso a tabela legada `perfis_usuario` exista
    const [legacyTables] = await conn.query(
      `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'perfis_usuario'`
    );
    if (legacyTables.length > 0) {
      await conn.query(`DELETE FROM perfis_usuario WHERE usuario IN ('@admin', 'admin')`);
      await conn.query(`
        INSERT IGNORE INTO usuario (
          id, usuario, nome_exibicao, email, senha_hash,
          idade, avatar_url, banner_url, biografia, filmes_favoritos,
          criado_em, atualizado_em
        )
        SELECT
          id, usuario, nome_exibicao, email, senha_hash,
          idade, avatar_url, banner_url, biografia, filmes_favoritos,
          criado_em, atualizado_em
        FROM perfis_usuario
        WHERE usuario NOT IN ('@admin', 'admin')
      `);

      await conn.query(
        `INSERT IGNORE INTO usuario_empresa (id, usuario_id, empresa_id, funcao, ativo)
         SELECT UUID(), u.id, ?, COALESCE(p.funcao, 'user'), 1
           FROM usuario u
           LEFT JOIN perfis_usuario p ON p.id = u.id`,
        [DEFAULT_TENANT_ID]
      );
    }

    // Garante o criador @flaviohub7 como super_admin no tenant padrão
    await conn.query(`
      INSERT IGNORE INTO usuario (id, usuario, nome_exibicao, email, biografia)
      VALUES (UUID(), '@flaviohub7', 'Flávio (Super Admin)', 'flaviohub7@gmail.com', 'Criador e Administrador Principal do DevCine')
    `);
    await conn.query(
      `INSERT IGNORE INTO usuario_empresa (id, usuario_id, empresa_id, funcao, ativo)
       SELECT UUID(), id, ?, 'super_admin', 1
         FROM usuario
        WHERE usuario = '@flaviohub7'`,
      [DEFAULT_TENANT_ID]
    );
    await conn.query(
      `UPDATE usuario_empresa ue
       INNER JOIN usuario u ON u.id = ue.usuario_id
          SET ue.funcao = 'super_admin'
        WHERE u.usuario IN ('@flaviohub7', 'flaviohub7')
          AND ue.empresa_id = ?`,
      [DEFAULT_TENANT_ID]
    );

    // 4. Avaliações e Críticas (Multi-Tenant)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS avaliacoes_usuario (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        empresa_id CHAR(36) NOT NULL DEFAULT '${DEFAULT_TENANT_ID}',
        usuario VARCHAR(100) NOT NULL,
        filme_id VARCHAR(64) NOT NULL,
        titulo_filme VARCHAR(255),
        poster_filme TEXT,
        nota DECIMAL(3,1) NOT NULL,
        texto_avaliacao TEXT,
        curtidas INT DEFAULT 0,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        INDEX idx_avaliacoes_empresa (empresa_id),
        INDEX idx_avaliacoes_filme (filme_id),
        INDEX idx_avaliacoes_usuario (usuario)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // 5. Favoritos / Watchlist (Multi-Tenant)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS favoritos_usuario (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        empresa_id CHAR(36) NOT NULL DEFAULT '${DEFAULT_TENANT_ID}',
        usuario VARCHAR(100) NOT NULL,
        filme_id VARCHAR(64) NOT NULL,
        titulo_filme VARCHAR(255),
        poster_filme TEXT,
        tipo_midia VARCHAR(30) DEFAULT 'movie',
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        INDEX idx_favoritos_empresa (empresa_id),
        UNIQUE KEY uniq_usuario_filme (usuario, filme_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // 6. Mensagens do Chat (Multi-Tenant)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS mensagens_chat (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        empresa_id CHAR(36) NOT NULL DEFAULT '${DEFAULT_TENANT_ID}',
        usuario_remetente VARCHAR(100) NOT NULL,
        usuario_destinatario VARCHAR(100) NOT NULL,
        mensagem TEXT NOT NULL,
        lida TINYINT(1) DEFAULT 0,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        INDEX idx_chat_empresa (empresa_id),
        INDEX idx_chat_dupla (usuario_remetente, usuario_destinatario, criado_em)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // 7. Posts do BlogFilm (Multi-Tenant)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS posts_blog (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        empresa_id CHAR(36) NOT NULL DEFAULT '${DEFAULT_TENANT_ID}',
        titulo VARCHAR(255) NOT NULL,
        resumo TEXT,
        conteudo TEXT NOT NULL,
        categoria VARCHAR(60) DEFAULT 'Geral',
        usuario_autor VARCHAR(100) NOT NULL,
        imagem_url TEXT,
        curtidas INT DEFAULT 0,
        comentarios INT DEFAULT 0,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        INDEX idx_blog_empresa (empresa_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // 8. Locações (Multi-Tenant)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS locacoes_usuario (
        id VARCHAR(100) PRIMARY KEY,
        empresa_id CHAR(36) NOT NULL DEFAULT '${DEFAULT_TENANT_ID}',
        usuario VARCHAR(100) NOT NULL,
        imdb_id VARCHAR(64) NOT NULL,
        titulo VARCHAR(255) NOT NULL,
        poster TEXT,
        preco DECIMAL(10,2) DEFAULT 6.90,
        alugado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        expira_em TIMESTAMP NOT NULL,
        status ENUM('active', 'returned', 'refunded') DEFAULT 'active',
        INDEX idx_locacoes_empresa (empresa_id),
        INDEX idx_locacoes_usuario (usuario)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // 9. Carteira Digital (Multi-Tenant)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS carteiras_usuario (
        usuario VARCHAR(100) PRIMARY KEY,
        empresa_id CHAR(36) NOT NULL DEFAULT '${DEFAULT_TENANT_ID}',
        saldo DECIMAL(10,2) DEFAULT 50.00,
        transacoes JSON,
        atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL,
        INDEX idx_carteiras_empresa (empresa_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // 10. Assinaturas DevCine Pass (Multi-Tenant)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS assinaturas_usuario (
        usuario VARCHAR(100) PRIMARY KEY,
        empresa_id CHAR(36) NOT NULL DEFAULT '${DEFAULT_TENANT_ID}',
        plano_id VARCHAR(40) NOT NULL,
        plano_nome VARCHAR(120) NOT NULL,
        preco DECIMAL(10,2) DEFAULT 0.00,
        metodo_pagamento VARCHAR(60) DEFAULT 'Carteira',
        status VARCHAR(30) DEFAULT 'active',
        assinado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        expira_em TIMESTAMP NOT NULL,
        INDEX idx_assinaturas_empresa (empresa_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Garante coluna empresa_id em tabelas já existentes no MySQL
    const tenantTables = [
      'avaliacoes_usuario',
      'favoritos_usuario',
      'mensagens_chat',
      'posts_blog',
      'locacoes_usuario',
      'carteiras_usuario',
      'assinaturas_usuario'
    ];
    for (const tbl of tenantTables) {
      await ensureTenantColumn(conn, tbl);
    }

    console.log('[DevCine API] Arquitetura Multi-Tenant (empresa, usuario, usuario_empresa) verificada/migrada com sucesso.');
  } finally {
    conn.release();
  }
}
