-- Database: honeybee_db
-- Structure for business listings

CREATE DATABASE IF NOT EXISTS honeybee_db;
USE honeybee_db;

-- Core listings table
CREATE TABLE IF NOT EXISTS listing_master (
  id INT AUTO_INCREMENT PRIMARY KEY,
  business_name VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL,
  city VARCHAR(100) NOT NULL,
  address TEXT,
  phone VARCHAR(20),
  website VARCHAR(255),
  source VARCHAR(50),
  source_link TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_category (category),
  INDEX idx_city (city),
  INDEX idx_source (source),
  INDEX idx_created_at (created_at),
  UNIQUE KEY uix_name_phone (business_name, phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Verify table creation
DESCRIBE listing_master;
