-- Phase 1B Migration 0005 (DOWN): Drop communication and system tables

DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS settings;
DROP TABLE IF EXISTS contact_messages;
DROP TABLE IF EXISTS notices;
DROP TABLE IF EXISTS notifications;
