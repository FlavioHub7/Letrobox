-- ============================================================================
-- DevCine — Arquitetura Multi-Tenant (MySQL 8+ / InnoDB / utf8mb4)
-- Tabelas principais: empresa, usuario, usuario_empresa
-- Isolamento de dados por tenant via empresa_id nas tabelas operacionais
-- ============================================================================

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET time_zone = "+00:00";

-- ----------------------------------------------------------------------------
-- 1. Tabela `empresa` (Tenant / Organização)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `empresa` (
  `id` CHAR(36) NOT NULL,
  `nome` VARCHAR(150) NOT NULL,
  `slug` VARCHAR(100) NOT NULL,
  `cnpj` VARCHAR(18) DEFAULT NULL,
  `email_contato` VARCHAR(255) DEFAULT NULL,
  `plano` ENUM('starter', 'pro', 'enterprise') NOT NULL DEFAULT 'enterprise',
  `ativo` TINYINT(1) NOT NULL DEFAULT 1,
  `criado_em` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `atualizado_em` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_empresa_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Tenant padrão (DevCine)
INSERT IGNORE INTO `empresa` (`id`, `nome`, `slug`, `email_contato`, `plano`, `ativo`)
VALUES ('00000000-0000-4000-8000-000000000001', 'DevCine', 'devcine', 'contato@devcine.com', 'enterprise', 1);

-- ----------------------------------------------------------------------------
-- 2. Tabela `usuario` (Identidade Global do Usuário)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `usuario` (
  `id` CHAR(36) NOT NULL,
  `usuario` VARCHAR(100) NOT NULL,
  `nome_exibicao` VARCHAR(150) DEFAULT NULL,
  `email` VARCHAR(255) DEFAULT NULL,
  `senha_hash` VARCHAR(255) DEFAULT NULL,
  `idade` INT DEFAULT NULL,
  `avatar_url` LONGTEXT,
  `banner_url` LONGTEXT,
  `biografia` TEXT,
  `filmes_favoritos` TEXT,
  `ativo` TINYINT(1) NOT NULL DEFAULT 1,
  `criado_em` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `atualizado_em` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_usuario_handle` (`usuario`),
  INDEX `idx_usuario_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ----------------------------------------------------------------------------
-- 3. Tabela `usuario_empresa` (Vínculo N:N Multi-Tenant + Papel/RBAC)
--    Um usuário pode pertencer a várias empresas com papéis diferentes
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `usuario_empresa` (
  `id` CHAR(36) NOT NULL,
  `usuario_id` CHAR(36) NOT NULL,
  `empresa_id` CHAR(36) NOT NULL,
  `funcao` ENUM('user', 'moderator', 'admin', 'super_admin') NOT NULL DEFAULT 'user',
  `ativo` TINYINT(1) NOT NULL DEFAULT 1,
  `criado_em` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `atualizado_em` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_usuario_empresa` (`usuario_id`, `empresa_id`),
  INDEX `idx_ue_empresa` (`empresa_id`),
  CONSTRAINT `fk_ue_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuario` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ue_empresa` FOREIGN KEY (`empresa_id`) REFERENCES `empresa` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ----------------------------------------------------------------------------
-- 4. Migração segura de `perfis_usuario` -> `usuario` + `usuario_empresa`
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `usuario` (
  `id`, `usuario`, `nome_exibicao`, `email`, `senha_hash`,
  `idade`, `avatar_url`, `banner_url`, `biografia`, `filmes_favoritos`,
  `criado_em`, `atualizado_em`
)
SELECT
  `id`, `usuario`, `nome_exibicao`, `email`, `senha_hash`,
  `idade`, `avatar_url`, `banner_url`, `biografia`, `filmes_favoritos`,
  `criado_em`, `atualizado_em`
FROM `perfis_usuario`
WHERE `usuario` NOT IN ('@admin', 'admin');

INSERT IGNORE INTO `usuario_empresa` (`id`, `usuario_id`, `empresa_id`, `funcao`, `ativo`)
SELECT
  UUID(),
  u.`id`,
  '00000000-0000-4000-8000-000000000001',
  COALESCE(p.`funcao`, 'user'),
  1
FROM `usuario` u
LEFT JOIN `perfis_usuario` p ON p.`id` = u.`id`;

-- Garante papel super_admin para o criador @flaviohub7 no tenant padrão
UPDATE `usuario_empresa` ue
INNER JOIN `usuario` u ON u.`id` = ue.`usuario_id`
SET ue.`funcao` = 'super_admin'
WHERE u.`usuario` IN ('@flaviohub7', 'flaviohub7')
  AND ue.`empresa_id` = '00000000-0000-4000-8000-000000000001';
