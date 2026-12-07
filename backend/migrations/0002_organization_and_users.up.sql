-- Phase 1B Migration 0002 (UP): Organization units, users, and auth token tables
-- Target: MySQL 8.0+ (InnoDB, utf8mb4_unicode_ci)

CREATE TABLE faculties (
  id VARCHAR(64) NOT NULL,
  name VARCHAR(200) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_faculties_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE departments (
  id VARCHAR(64) NOT NULL,
  faculty_id VARCHAR(64) NOT NULL,
  name VARCHAR(200) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_departments_name (name),
  KEY idx_departments_faculty (faculty_id),
  CONSTRAINT fk_departments_faculty
    FOREIGN KEY (faculty_id) REFERENCES faculties (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE offices (
  id VARCHAR(64) NOT NULL,
  faculty_id VARCHAR(64) NULL,
  name VARCHAR(200) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_offices_name (name),
  KEY idx_offices_faculty (faculty_id),
  CONSTRAINT fk_offices_faculty
    FOREIGN KEY (faculty_id) REFERENCES faculties (id)
    ON DELETE SET NULL ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE users (
  id VARCHAR(64) NOT NULL,
  role ENUM('student', 'super_admin', 'department_officer', 'office_officer') NOT NULL,
  name VARCHAR(200) NOT NULL,
  email VARCHAR(255) NOT NULL,
  mobile VARCHAR(32) NULL,
  password_hash VARCHAR(255) NOT NULL,
  roll VARCHAR(40) NULL,
  registration VARCHAR(60) NULL,
  department_id VARCHAR(64) NULL,
  office_id VARCHAR(64) NULL,
  degree VARCHAR(150) NULL,
  session VARCHAR(60) NULL,
  father_name VARCHAR(200) NULL,
  mother_name VARCHAR(200) NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_roll (roll),
  UNIQUE KEY uq_users_registration (registration),
  KEY idx_users_role_active (role, active),
  KEY idx_users_department (department_id),
  KEY idx_users_office (office_id),
  CONSTRAINT fk_users_department
    FOREIGN KEY (department_id) REFERENCES departments (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_users_office
    FOREIGN KEY (office_id) REFERENCES offices (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_users_student_identity
    CHECK (role <> 'student' OR (roll IS NOT NULL AND registration IS NOT NULL AND department_id IS NOT NULL)),
  CONSTRAINT chk_users_dept_officer_scope
    CHECK (role <> 'department_officer' OR (department_id IS NOT NULL AND office_id IS NULL)),
  CONSTRAINT chk_users_office_officer_scope
    CHECK (role <> 'office_officer' OR (office_id IS NOT NULL AND department_id IS NULL)),
  CONSTRAINT chk_users_super_admin_scope
    CHECK (role <> 'super_admin' OR (department_id IS NULL AND office_id IS NULL)),
  CONSTRAINT chk_users_active_flag
    CHECK (active IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE refresh_tokens (
  id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  revoked_at DATETIME(3) NULL,
  replaced_by_token_id VARCHAR(64) NULL,
  user_agent VARCHAR(255) NULL,
  ip_address VARCHAR(64) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_refresh_tokens_hash (token_hash),
  KEY idx_refresh_tokens_user (user_id, revoked_at),
  KEY idx_refresh_tokens_expires (expires_at),
  CONSTRAINT fk_refresh_tokens_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT fk_refresh_tokens_replaced_by
    FOREIGN KEY (replaced_by_token_id) REFERENCES refresh_tokens (id)
    ON DELETE SET NULL ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE password_reset_tokens (
  id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  used_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_password_reset_tokens_hash (token_hash),
  KEY idx_password_reset_tokens_user (user_id, used_at),
  KEY idx_password_reset_tokens_expires (expires_at),
  CONSTRAINT fk_password_reset_tokens_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
