# Database Migrations (`backend/migrations/`)

Ordered MySQL 8.0+ (`InnoDB`, `utf8mb4`, `utf8mb4_unicode_ci`) schema migrations.

| Version | Up Migration | Down Migration | Scope |
|---|---|---|---|
| `0001` | `0001_init_schema_migrations.up.sql` | `0001_init_schema_migrations.down.sql` | `schema_migrations` version tracking |
| `0002` | `0002_organization_and_users.up.sql` | `0002_organization_and_users.down.sql` | `faculties`, `departments`, `offices`, `users`, `refresh_tokens`, `password_reset_tokens` |
| `0003` | `0003_services_and_workflows.up.sql` | `0003_services_and_workflows.down.sql` | `document_services`, `service_workflow_stages` |
| `0004` | `0004_applications_and_history.up.sql` | `0004_applications_and_history.down.sql` | `application_sequences`, `applications`, `application_stages`, `application_items`, `application_files`, `application_messages`, `application_history`, `application_drafts` |
| `0005` | `0005_communication_and_system.up.sql` | `0005_communication_and_system.down.sql` | `notifications`, `notices`, `contact_messages`, `settings`, `audit_logs` |

See `../docs/DATABASE_SCHEMA.md` for full entity documentation and execution instructions.
