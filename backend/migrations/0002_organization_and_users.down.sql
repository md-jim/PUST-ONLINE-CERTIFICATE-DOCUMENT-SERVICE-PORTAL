-- Phase 1B Migration 0002 (DOWN): Drop auth tokens, users, and organization tables

DROP TABLE IF EXISTS password_reset_tokens;
DROP TABLE IF EXISTS refresh_tokens;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS offices;
DROP TABLE IF EXISTS departments;
DROP TABLE IF EXISTS faculties;
