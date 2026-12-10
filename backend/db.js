import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
// Carrega .env da raiz do projeto (desenvolvimento local) ou variáveis do Easypanel
dotenv.config({ path: resolve(__dirname, '../.env') });
dotenv.config();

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

/**
 * Cria todas as tabelas em português no MySQL caso ainda não existam
 */
export async function initDatabase() {
  const conn = await pool.getConnection();
  try {
    // 1. Perfis de Usuários
    await conn.query(`
      CREATE TABLE IF NOT EXISTS perfis_usuario (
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
        funcao ENUM('user', 'moderator', 'super_admin') DEFAULT 'user',
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await conn.query(`
      INSERT IGNORE INTO perfis_usuario (id, usuario, nome_exibicao, email, funcao, biografia)
      VALUES
        (UUID(), '@flaviohub7', 'Flávio (Super Admin)', 'flaviohub7@gmail.com', 'super_admin', 'Criador e Administrador Principal do DevCine')
    `);

    await conn.query(`DELETE FROM perfis_usuario WHERE usuario IN ('@admin', 'admin')`);
    await conn.query(`UPDATE perfis_usuario SET funcao = 'super_admin' WHERE usuario IN ('@flaviohub7', 'flaviohub7')`);

    // 2. Avaliações e Críticas
    await conn.query(`
      CREATE TABLE IF NOT EXISTS avaliacoes_usuario (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        usuario VARCHAR(100) NOT NULL,
        filme_id VARCHAR(64) NOT NULL,
        titulo_filme VARCHAR(255),
        poster_filme TEXT,
        nota DECIMAL(3,1) NOT NULL,
        texto_avaliacao TEXT,
        curtidas INT DEFAULT 0,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        INDEX idx_avaliacoes_filme (filme_id),
        INDEX idx_avaliacoes_usuario (usuario)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // 3. Favoritos / Watchlist
    await conn.query(`
      CREATE TABLE IF NOT EXISTS favoritos_usuario (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        usuario VARCHAR(100) NOT NULL,
        filme_id VARCHAR(64) NOT NULL,
        titulo_filme VARCHAR(255),
        poster_filme TEXT,
        tipo_midia VARCHAR(30) DEFAULT 'movie',
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        UNIQUE KEY uniq_usuario_filme (usuario, filme_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // 4. Mensagens do Chat
    await conn.query(`
      CREATE TABLE IF NOT EXISTS mensagens_chat (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        usuario_remetente VARCHAR(100) NOT NULL,
        usuario_destinatario VARCHAR(100) NOT NULL,
        mensagem TEXT NOT NULL,
        lida TINYINT(1) DEFAULT 0,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        INDEX idx_chat_dupla (usuario_remetente, usuario_destinatario, criado_em)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // 5. Posts do BlogFilm
    await conn.query(`
      CREATE TABLE IF NOT EXISTS posts_blog (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        titulo VARCHAR(255) NOT NULL,
        resumo TEXT,
        conteudo TEXT NOT NULL,
        categoria VARCHAR(60) DEFAULT 'Geral',
        usuario_autor VARCHAR(100) NOT NULL,
        imagem_url TEXT,
        curtidas INT DEFAULT 0,
        comentarios INT DEFAULT 0,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // 6. Locações 72h
    await conn.query(`
      CREATE TABLE IF NOT EXISTS locacoes_usuario (
        id VARCHAR(100) PRIMARY KEY,
        usuario VARCHAR(100) NOT NULL,
        imdb_id VARCHAR(64) NOT NULL,
        titulo VARCHAR(255) NOT NULL,
        poster TEXT,
        preco DECIMAL(10,2) DEFAULT 6.90,
        alugado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        expira_em TIMESTAMP NOT NULL,
        status ENUM('active', 'returned', 'refunded') DEFAULT 'active',
        INDEX idx_locacoes_usuario (usuario)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // 7. Carteira Digital
    await conn.query(`
      CREATE TABLE IF NOT EXISTS carteiras_usuario (
        usuario VARCHAR(100) PRIMARY KEY,
        saldo DECIMAL(10,2) DEFAULT 50.00,
        transacoes JSON,
        atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // 8. Assinaturas DevCine Pass
    await conn.query(`
      CREATE TABLE IF NOT EXISTS assinaturas_usuario (
        usuario VARCHAR(100) PRIMARY KEY,
        plano_id VARCHAR(40) NOT NULL,
        plano_nome VARCHAR(120) NOT NULL,
        preco DECIMAL(10,2) DEFAULT 0.00,
        metodo_pagamento VARCHAR(60) DEFAULT 'Carteira',
        status VARCHAR(30) DEFAULT 'active',
        assinado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        expira_em TIMESTAMP NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    console.log('[DevCine API] Tabelas MySQL em português verificadas/criadas com sucesso.');
  } finally {
    conn.release();
  }
}
