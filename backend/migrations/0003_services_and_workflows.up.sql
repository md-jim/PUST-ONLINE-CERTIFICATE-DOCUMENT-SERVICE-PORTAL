-- Phase 1B Migration 0003 (UP): Document services catalog and workflow templates
-- Target: MySQL 8.0+ (InnoDB, utf8mb4_unicode_ci)

CREATE TABLE document_services (
  slug VARCHAR(100) NOT NULL,
  category ENUM('academic', 'student', 'special', 'management') NOT NULL,
  name_en VARCHAR(200) NOT NULL,
  name_bn VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  required_documents JSON NOT NULL,
  fee DECIMAL(12,2) NULL,
  processing_time VARCHAR(150) NULL,
  delivery_method VARCHAR(150) NULL,
  eligibility TEXT NULL,
  max_quantity INT NOT NULL DEFAULT 1,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (slug),
  KEY idx_document_services_cat_active (category, active),
  CONSTRAINT chk_document_services_fee
    CHECK (fee IS NULL OR fee >= 0),
  CONSTRAINT chk_document_services_max_qty
    CHECK (max_quantity >= 1),
  CONSTRAINT chk_document_services_active
    CHECK (active IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE service_workflow_stages (
  service_slug VARCHAR(100) NOT NULL,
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
  PRIMARY KEY (service_slug, position),
  UNIQUE KEY uq_service_workflow_stage_once (service_slug, stage_id),
  KEY idx_service_workflow_office (office_id),
  CONSTRAINT fk_service_workflow_service
    FOREIGN KEY (service_slug) REFERENCES document_services (slug)
    ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT fk_service_workflow_office
    FOREIGN KEY (office_id) REFERENCES offices (id)
    ON DELETE SET NULL ON UPDATE RESTRICT,
  CONSTRAINT chk_service_workflow_pos
    CHECK (position >= 0),
  CONSTRAINT chk_service_workflow_first_stage
    CHECK (position <> 0 OR stage_id = 'submission')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
