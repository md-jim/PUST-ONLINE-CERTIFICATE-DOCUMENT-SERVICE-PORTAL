-- Phase 1B Migration 0004 (DOWN): Drop application domain tables

DROP TABLE IF EXISTS application_drafts;
DROP TABLE IF EXISTS application_history;
DROP TABLE IF EXISTS application_messages;
DROP TABLE IF EXISTS application_files;
DROP TABLE IF EXISTS application_items;
DROP TABLE IF EXISTS application_stages;
DROP TABLE IF EXISTS applications;
DROP TABLE IF EXISTS application_sequences;
