-- One database for the whole app (runs on MySQL 8 or TiDB Cloud).
-- Apply it with: npm run db:setup
-- Timestamps the app writes are ISO-8601 strings, so they sort and compare as text.

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  email VARCHAR(254) NOT NULL DEFAULT '',
  phone VARCHAR(40) NOT NULL DEFAULT '',
  provider VARCHAR(20) NOT NULL,
  role VARCHAR(10) NOT NULL DEFAULT 'user',
  plan VARCHAR(10) NOT NULL DEFAULT 'free',
  plan_until VARCHAR(32) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at VARCHAR(32) NOT NULL,
  last_login_at VARCHAR(32) NULL,
  admin_notes TEXT NOT NULL,
  password_hash TEXT NULL,
  is_demo TINYINT NOT NULL DEFAULT 0,
  password_is_temp TINYINT NOT NULL DEFAULT 0,
  KEY users_email_idx (email),
  KEY users_phone_idx (phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS invitations (
  id VARCHAR(64) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  template_id VARCHAR(100) NOT NULL,
  data LONGTEXT NOT NULL,
  type VARCHAR(10) NOT NULL,
  slug VARCHAR(200) NULL,
  created_at VARCHAR(32) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'draft',
  is_demo TINYINT NOT NULL DEFAULT 0,
  suspended_reason TEXT NULL,
  last_edited_by_admin TINYINT NOT NULL DEFAULT 0,
  updated_at VARCHAR(32) NULL,
  UNIQUE KEY invitations_slug_idx (slug),
  KEY invitations_owner_idx (owner_id),
  KEY invitations_template_idx (template_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS guests (
  id VARCHAR(64) PRIMARY KEY,
  invitation_id VARCHAR(64) NOT NULL,
  name VARCHAR(200) NOT NULL,
  phone VARCHAR(40) NOT NULL DEFAULT '',
  email VARCHAR(254) NULL,
  code VARCHAR(32) NULL,
  rsvp_status VARCHAR(20) NOT NULL DEFAULT 'pending',
  party_size INT NULL,
  rsvp_message TEXT NULL,
  max_party_size INT NULL,
  opened_at VARCHAR(32) NULL,
  responded_at VARCHAR(32) NULL,
  revoked TINYINT NOT NULL DEFAULT 0,
  UNIQUE KEY guests_code_idx (code),
  KEY guests_invitation_idx (invitation_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_log (
  id VARCHAR(64) PRIMARY KEY,
  admin_id VARCHAR(64) NOT NULL,
  action VARCHAR(100) NOT NULL,
  target_type VARCHAR(50) NOT NULL,
  target_id VARCHAR(100) NOT NULL,
  details LONGTEXT NOT NULL,
  created_at VARCHAR(32) NOT NULL,
  KEY audit_created_idx (created_at),
  KEY audit_target_idx (target_type, target_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS app_secrets (
  name VARCHAR(100) PRIMARY KEY,
  value TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS phone_otp_issues (
  phone VARCHAR(40) PRIMARY KEY,
  issued_at VARCHAR(32) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS template_settings (
  id VARCHAR(100) PRIMARY KEY,
  enabled TINYINT NOT NULL DEFAULT 1,
  tier VARCHAR(10) NOT NULL DEFAULT 'free'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS custom_templates (
  id VARCHAR(100) PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  category VARCHAR(50) NOT NULL,
  description TEXT NOT NULL,
  colors TEXT NOT NULL,
  html LONGTEXT NOT NULL,
  created_at VARCHAR(32) NOT NULL,
  updated_at VARCHAR(32) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS custom_template_assets (
  template_id VARCHAR(100) NOT NULL,
  path VARCHAR(500) NOT NULL,
  content_type VARCHAR(100) NOT NULL,
  data LONGBLOB NOT NULL,
  PRIMARY KEY (template_id, path)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS invitation_music (
  id VARCHAR(64) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  name VARCHAR(200) NOT NULL,
  content_type VARCHAR(100) NOT NULL,
  size INT NOT NULL,
  data LONGBLOB NOT NULL,
  created_at VARCHAR(32) NOT NULL,
  KEY invitation_music_owner_idx (owner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
  id VARCHAR(100) PRIMARY KEY,
  invitation_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  package_code VARCHAR(20) NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'LKR',
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  slip_data LONGTEXT NOT NULL,
  slip_name VARCHAR(255) NOT NULL,
  slip_type VARCHAR(100) NOT NULL,
  admin_note TEXT NULL,
  reviewed_by VARCHAR(64) NULL,
  reviewed_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY payments_invitation_idx (invitation_id),
  KEY payments_user_idx (user_id),
  KEY payments_status_idx (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Anonymous payment records kept after a customer's data (or an invitation) is deleted.
CREATE TABLE IF NOT EXISTS payment_archive (
  reference VARCHAR(100) PRIMARY KEY,
  package_code VARCHAR(20) NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  currency CHAR(3) NOT NULL,
  status VARCHAR(20) NOT NULL,
  paid_at DATETIME NOT NULL,
  reviewed_at DATETIME NULL,
  archived_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
