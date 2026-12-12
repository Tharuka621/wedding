CREATE DATABASE IF NOT EXISTS invitation
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE invitation;

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL DEFAULT '',
  phone VARCHAR(40) NOT NULL DEFAULT '',
  provider ENUM('email', 'google', 'phone') NOT NULL,
  role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  plan ENUM('free', 'pro') NOT NULL DEFAULT 'free',
  plan_until DATETIME NULL,
  status ENUM('active', 'suspended') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL,
  last_login_at DATETIME NULL,
  admin_notes TEXT NOT NULL,
  password_hash TEXT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE KEY users_email_idx (email),
  KEY users_phone_idx (phone)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS invitations (
  id VARCHAR(64) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  template_id VARCHAR(100) NOT NULL,
  title VARCHAR(160) NOT NULL,
  custom_data JSON NOT NULL,
  type ENUM('common', 'personal') NOT NULL,
  slug VARCHAR(160) NULL UNIQUE,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NULL,
  status ENUM('draft', 'published', 'archived', 'suspended') NOT NULL DEFAULT 'draft',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  suspended_reason TEXT NULL,
  last_edited_by_admin BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT invitations_owner_fk FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS guests (
  id VARCHAR(64) PRIMARY KEY,
  invitation_id VARCHAR(64) NOT NULL,
  name VARCHAR(160) NOT NULL,
  phone VARCHAR(40) NOT NULL DEFAULT '',
  email VARCHAR(254) NULL,
  code VARCHAR(32) NULL UNIQUE,
  rsvp_status ENUM('pending', 'attending', 'not_attending', 'maybe') NOT NULL DEFAULT 'pending',
  party_size INT NULL,
  rsvp_message TEXT NULL,
  max_party_size INT NULL,
  opened_at DATETIME NULL,
  responded_at DATETIME NULL,
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT guests_invitation_fk FOREIGN KEY (invitation_id) REFERENCES invitations(id) ON DELETE CASCADE,
  KEY guests_invitation_idx (invitation_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payments (
  id VARCHAR(64) PRIMARY KEY,
  invitation_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  package_code ENUM('basic', 'standard', 'premium') NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'LKR',
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  slip_data LONGTEXT NOT NULL,
  slip_name VARCHAR(255) NOT NULL,
  slip_type VARCHAR(100) NOT NULL,
  admin_note TEXT NULL,
  reviewed_by VARCHAR(64) NULL,
  reviewed_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY payments_invitation_idx (invitation_id),
  KEY payments_status_idx (status),
  CONSTRAINT payments_invitation_fk FOREIGN KEY (invitation_id) REFERENCES invitations(id) ON DELETE CASCADE,
  CONSTRAINT payments_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS app_secrets (
  name VARCHAR(100) PRIMARY KEY,
  value TEXT NOT NULL
) ENGINE=InnoDB;

-- Anonymous payment records kept after a customer's data is deleted.
CREATE TABLE IF NOT EXISTS payment_archive (
  reference VARCHAR(64) PRIMARY KEY,
  package_code ENUM('basic', 'standard', 'premium') NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  currency CHAR(3) NOT NULL,
  status ENUM('pending', 'approved', 'rejected') NOT NULL,
  paid_at DATETIME NOT NULL,
  reviewed_at DATETIME NULL,
  archived_at DATETIME NOT NULL
) ENGINE=InnoDB;
