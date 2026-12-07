-- Phase 1B Migration 0004 (UP): Applications, sequences, workflow snapshots, items, files, messages, history, drafts
-- Target: MySQL 8.0+ (InnoDB, utf8mb4_unicode_ci)

-- Monotonic sequence generator for collision-safe APP-0001 style application IDs.
-- Inside a submission transaction: INSERT INTO application_sequences () VALUES () and format LAST_INSERT_ID().
CREATE TABLE application_sequences (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE applications (
  id VARCHAR(64) NOT NULL,
  student_id VARCHAR(64) NOT NULL,
  department_id VARCHAR(64) NOT NULL,
  applicant_json JSON NOT NULL,
  academic_json JSON NOT NULL,
  status ENUM(
    'draft',
    'submitted',
    'department_review',
    'office_review',
    'final_approval',
    'correction_requested',
    'approved',
    'rejected',
    'ready_for_collection',
    'completed'
  ) NOT NULL,
  resume_status ENUM(
    'draft',
    'submitted',
    'department_review',
    'office_review',
    'final_approval',
    'correction_requested',
    'approved',
    'rejected',
    'ready_for_collection',
    'completed'
  ) NULL,
  stage_index INT NOT NULL DEFAULT 0,
  assigned_unit_type ENUM('department', 'office', 'authority') NULL,
  assigned_unit_id VARCHAR(64) NULL,
  assigned_unit_name VARCHAR(200) NULL,
  assigned_officer_id VARCHAR(64) NULL,
  next_office_id VARCHAR(64) NULL,
  student_replied TINYINT(1) NOT NULL DEFAULT 0,
  verification_json JSON NOT NULL,
  recommendation_json JSON NULL,
  processing_json JSON NULL,
  collection_json JSON NULL,
  payment_status ENUM('pending', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'pending',
  payment_amount DECIMAL(12,2) NULL,
  payment_currency CHAR(3) NOT NULL DEFAULT 'BDT',
  payment_method VARCHAR(100) NULL,
  payment_transaction_id VARCHAR(120) NULL,
  payment_json JSON NULL,
  version INT NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_applications_student_created (student_id, created_at DESC),
  KEY idx_applications_dept_status (department_id, status, created_at DESC),
  KEY idx_applications_unit_status (assigned_unit_type, assigned_unit_id, status),
  KEY idx_applications_officer_status (assigned_officer_id, status),
  KEY idx_applications_status_created (status, created_at DESC),
  KEY idx_applications_payment_status (payment_status),
  KEY idx_applications_next_office (next_office_id),
  CONSTRAINT fk_applications_student
    FOREIGN KEY (student_id) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_applications_department
    FOREIGN KEY (department_id) REFERENCES departments (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_applications_officer
    FOREIGN KEY (assigned_officer_id) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE RESTRICT,
  CONSTRAINT fk_applications_next_office
    FOREIGN KEY (next_office_id) REFERENCES offices (id)
    ON DELETE SET NULL ON UPDATE RESTRICT,
  CONSTRAINT chk_applications_stage_index
    CHECK (stage_index >= 0),
  CONSTRAINT chk_applications_version
    CHECK (version >= 1),
  CONSTRAINT chk_applications_student_replied
    CHECK (student_replied IN (0, 1)),
  CONSTRAINT chk_applications_payment_amount
    CHECK (payment_amount IS NULL OR payment_amount >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Immutable workflow stage snapshot copied when the application is submitted.
CREATE TABLE application_stages (
  application_id VARCHAR(64) NOT NULL,
  position INT NOT NULL,
  stage_id ENUM(
    'submission',
    'department_verification',
    'clearance',
    'office_processing',
    'final_approval',
    'document_preparation',
    'collection'
  ) NOT NULL,
  office_id VARCHAR(64) NULL,
  PRIMARY KEY (application_id, position),
  UNIQUE KEY uq_application_stages_stage (application_id, stage_id),
  KEY idx_application_stages_office (office_id),
  CONSTRAINT fk_application_stages_app
    FOREIGN KEY (application_id) REFERENCES applications (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_application_stages_office
    FOREIGN KEY (office_id) REFERENCES offices (id)
    ON DELETE SET NULL ON UPDATE RESTRICT,
  CONSTRAINT chk_application_stages_pos
    CHECK (position >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE application_items (
  application_id VARCHAR(64) NOT NULL,
  service_slug VARCHAR(100) NOT NULL,
  service_name_en VARCHAR(200) NOT NULL,
  service_name_bn VARCHAR(200) NOT NULL,
  quantity INT NOT NULL,
  unit_fee DECIMAL(12,2) NULL,
  PRIMARY KEY (application_id, service_slug),
  KEY idx_application_items_service (service_slug),
  CONSTRAINT fk_application_items_app
    FOREIGN KEY (application_id) REFERENCES applications (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_application_items_service
    FOREIGN KEY (service_slug) REFERENCES document_services (slug)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_application_items_qty
    CHECK (quantity >= 1),
  CONSTRAINT chk_application_items_fee
    CHECK (unit_fee IS NULL OR unit_fee >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE application_files (
  id VARCHAR(64) NOT NULL,
  application_id VARCHAR(64) NULL,
  name VARCHAR(255) NOT NULL,
  size_bytes BIGINT UNSIGNED NOT NULL,
  mime_type VARCHAR(120) NOT NULL,
  kind VARCHAR(40) NOT NULL DEFAULT '',
  storage_key VARCHAR(512) NOT NULL,
  uploaded_by VARCHAR(64) NOT NULL,
  added_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_application_files_app (application_id, added_at),
  KEY idx_application_files_uploader (uploaded_by),
  CONSTRAINT fk_application_files_app
    FOREIGN KEY (application_id) REFERENCES applications (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_application_files_uploader
    FOREIGN KEY (uploaded_by) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_application_files_size
    CHECK (size_bytes > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE application_messages (
  id VARCHAR(64) NOT NULL,
  application_id VARCHAR(64) NOT NULL,
  from_role ENUM('student', 'office') NOT NULL,
  sender_id VARCHAR(64) NULL,
  sender_name VARCHAR(200) NOT NULL,
  office_name VARCHAR(200) NULL,
  body TEXT NOT NULL,
  attachment_file_ids JSON NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_application_messages_app_created (application_id, created_at),
  KEY idx_application_messages_sender (sender_id),
  CONSTRAINT fk_application_messages_app
    FOREIGN KEY (application_id) REFERENCES applications (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_application_messages_sender
    FOREIGN KEY (sender_id) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Append-only workflow timeline (both public/student-visible status/progress and internal officer actions).
CREATE TABLE application_history (
  id VARCHAR(64) NOT NULL,
  application_id VARCHAR(64) NOT NULL,
  entry_type ENUM('status', 'progress', 'remark', 'assignment', 'forward', 'verification', 'payment') NOT NULL DEFAULT 'status',
  status ENUM(
    'draft',
    'submitted',
    'department_review',
    'office_review',
    'final_approval',
    'correction_requested',
    'approved',
    'rejected',
    'ready_for_collection',
    'completed'
  ) NOT NULL,
  prev_status ENUM(
    'draft',
    'submitted',
    'department_review',
    'office_review',
    'final_approval',
    'correction_requested',
    'approved',
    'rejected',
    'ready_for_collection',
    'completed'
  ) NULL,
  internal TINYINT(1) NOT NULL DEFAULT 0,
  by_kind ENUM('student', 'department', 'office', 'admin') NOT NULL,
  actor_id VARCHAR(64) NULL,
  actor_name VARCHAR(200) NOT NULL,
  actor_role VARCHAR(40) NULL,
  unit_id VARCHAR(64) NULL,
  note TEXT NOT NULL,
  remark TEXT NOT NULL,
  note_key VARCHAR(255) NULL,
  note_params JSON NULL,
  at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_application_history_app_at (application_id, at),
  KEY idx_application_history_unit (unit_id),
  KEY idx_application_history_actor (actor_id),
  CONSTRAINT fk_application_history_app
    FOREIGN KEY (application_id) REFERENCES applications (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_application_history_actor
    FOREIGN KEY (actor_id) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE RESTRICT,
  CONSTRAINT chk_application_history_internal
    CHECK (internal IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE application_drafts (
  student_id VARCHAR(64) NOT NULL,
  step INT NOT NULL DEFAULT 0,
  values_json JSON NOT NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (student_id),
  CONSTRAINT fk_application_drafts_student
    FOREIGN KEY (student_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT chk_application_drafts_step
    CHECK (step >= 0 AND step <= 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
