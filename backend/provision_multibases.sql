-- ============================================================================
-- DevCine — Provisionamento Multi-Bases (Database-per-Tenant)
-- Rode este script com usuário ROOT no MySQL / phpMyAdmin caso queira
-- criar os bancos físicos separados para cada unidade da rede DevCine.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `devcine_iraja`  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS `devcine_olaria` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS `devcine_ramos`  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- Concede acesso ao usuário `admin` da API Node.js em todas as bases `devcine_*`
GRANT ALL PRIVILEGES ON `devcine_iraja`.*  TO 'admin'@'%';
GRANT ALL PRIVILEGES ON `devcine_olaria`.* TO 'admin'@'%';
GRANT ALL PRIVILEGES ON `devcine_ramos`.*  TO 'admin'@'%';
FLUSH PRIVILEGES;
