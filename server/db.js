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
 * Cria todas as tabelas necessárias no MySQL caso ainda não existam
 */
export async function initDatabase() {
  const conn = await pool.getConnection();
  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS user_profiles (
        id CHAR(36) PRIMARY KEY,
        username VARCHAR(100) UNIQUE NOT NULL,
        display_name VARCHAR(150),
        email VARCHAR(255),
        password_hash VARCHAR(255),
        age INT NULL,
        avatar_url LONGTEXT,
        banner_url LONGTEXT,
        bio TEXT,
        favorite_movies TEXT,
        role ENUM('user', 'moderator', 'super_admin') DEFAULT 'user',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await conn.query(`
      INSERT IGNORE INTO user_profiles (id, username, display_name, email, role, bio)
      VALUES
        (UUID(), '@admin', 'Super Admin (DevCine)', 'admin@devcine.com', 'super_admin', 'Administrador Global da Plataforma DevCine'),
        (UUID(), '@flaviohub7', 'Flávio (Super Admin)', 'flaviohub7@gmail.com', 'super_admin', 'Criador e Administrador Principal do DevCine')
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS user_reviews (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(100) NOT NULL,
        movie_id VARCHAR(64) NOT NULL,
        movie_title VARCHAR(255),
        movie_poster TEXT,
        rating DECIMAL(3,1) NOT NULL,
        review_text TEXT,
        likes_count INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        INDEX idx_reviews_movie (movie_id),
        INDEX idx_reviews_user (username)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS user_favorites (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(100) NOT NULL,
        movie_id VARCHAR(64) NOT NULL,
        movie_title VARCHAR(255),
        movie_poster TEXT,
        media_type VARCHAR(30) DEFAULT 'movie',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        UNIQUE KEY uniq_user_movie (username, movie_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS chat_messages (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        sender_username VARCHAR(100) NOT NULL,
        receiver_username VARCHAR(100) NOT NULL,
        message TEXT NOT NULL,
        is_read TINYINT(1) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        INDEX idx_chat_pair (sender_username, receiver_username, created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS blog_posts (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        excerpt TEXT,
        content TEXT NOT NULL,
        category VARCHAR(60) DEFAULT 'Geral',
        author_username VARCHAR(100) NOT NULL,
        image_url TEXT,
        likes_count INT DEFAULT 0,
        comments_count INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS user_rentals (
        id VARCHAR(100) PRIMARY KEY,
        username VARCHAR(100) NOT NULL,
        imdb_id VARCHAR(64) NOT NULL,
        title VARCHAR(255) NOT NULL,
        poster TEXT,
        price DECIMAL(10,2) DEFAULT 6.90,
        rented_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        status ENUM('active', 'returned', 'refunded') DEFAULT 'active',
        INDEX idx_rentals_user (username)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS user_wallets (
        username VARCHAR(100) PRIMARY KEY,
        balance DECIMAL(10,2) DEFAULT 50.00,
        transactions JSON,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    console.log('[DevCine API] Tabelas MySQL verificadas/criadas com sucesso.');
  } finally {
    conn.release();
  }
}
