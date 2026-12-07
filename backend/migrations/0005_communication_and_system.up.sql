-- Phase 1B Migration 0005 (UP): Notifications, notices, contact messages, settings, and audit logs
-- Target: MySQL 8.0+ (InnoDB, utf8mb4_unicode_ci)

CREATE TABLE notifications (
  id VARCHAR(64) NOT NULL,
  recipient_id VARCHAR(64) NOT NULL,
  recipient_kind ENUM('student', 'staff') NOT NULL,
  type VARCHAR(64) NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  title_key VARCHAR(255) NULL,
  message_key VARCHAR(255) NULL,
  params_json JSON NULL,
  application_id VARCHAR(64) NULL,
  read_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_notifications_recipient_unread (recipient_id, read_at, created_at DESC),
  KEY idx_notifications_app (application_id),
  CONSTRAINT fk_notifications_recipient
    FOREIGN KEY (recipient_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT fk_notifications_app
    FOREIGN KEY (application_id) REFERENCES applications (id)
    ON DELETE SET NULL ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notices (
  id VARCHAR(64) NOT NULL,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(80) NOT NULL,
  summary TEXT NOT NULL,
  publish_date DATE NOT NULL,
  attachment_name VARCHAR(255) NULL,
  attachment_key VARCHAR(512) NULL,
  published TINYINT(1) NOT NULL DEFAULT 0,
  created_by VARCHAR(64) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_notices_pub_date (published, publish_date DESC),
  KEY idx_notices_category_date (category, publish_date DESC),
  CONSTRAINT fk_notices_creator
    FOREIGN KEY (created_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE RESTRICT,
  CONSTRAINT chk_notices_published
    CHECK (published IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE contact_messages (
  id VARCHAR(64) NOT NULL,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_contact_messages_created (created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE settings (
  setting_key VARCHAR(64) NOT NULL,
  value_json JSON NOT NULL,
  updated_by VARCHAR(64) NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (setting_key),
  CONSTRAINT fk_settings_updater
    FOREIGN KEY (updated_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  actor_id VARCHAR(64) NULL,
  actor_name VARCHAR(200) NOT NULL,
  actor_role VARCHAR(40) NULL,
  action VARCHAR(255) NOT NULL,
  action_key VARCHAR(255) NULL,
  params_json JSON NULL,
  application_id VARCHAR(64) NULL,
  prev_status VARCHAR(40) NULL,
  new_status VARCHAR(40) NULL,
  details TEXT NOT NULL,
  entity_type VARCHAR(64) NULL,
  entity_id VARCHAR(100) NULL,
  PRIMARY KEY (id),
  KEY idx_audit_logs_at (at DESC),
  KEY idx_audit_logs_app_at (application_id, at DESC),
  KEY idx_audit_logs_actor_at (actor_id, at DESC),
  KEY idx_audit_logs_entity (entity_type, entity_id),
  CONSTRAINT fk_audit_logs_actor
    FOREIGN KEY (actor_id) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE RESTRICT,
  CONSTRAINT fk_audit_logs_app
    FOREIGN KEY (application_id) REFERENCES applications (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
