-- 002_auth_rbac_audit.sql
-- Roles (9 BRD roles), 1-to-many Companies <-> Users, Sessions, and Audit Logs

CREATE TABLE IF NOT EXISTS roles (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  description TEXT,
  permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_internal BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS companies (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_type       TEXT NOT NULL CHECK (company_type IN ('BUYER', 'INTERNAL')),
  company_name       TEXT NOT NULL,
  business_type      TEXT CHECK (
    business_type IS NULL OR business_type IN (
      'Importer',
      'Wholesaler',
      'Retailer',
      'Distributor',
      'Brand Owner',
      'Interior Designer',
      'Hospitality Business',
      'Other'
    )
  ),
  country            TEXT NOT NULL,
  website            TEXT,
  address            TEXT,
  product_interest   TEXT,
  account_manager_id UUID,
  internal_notes     TEXT,
  is_active          BOOLEAN NOT NULL DEFAULT true,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_companies_type ON companies (company_type);
CREATE INDEX IF NOT EXISTS idx_companies_name ON companies (company_name);

-- 1-to-many: a company can have multiple authorized user accounts (BRD §7.3)
CREATE TABLE IF NOT EXISTS users (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id                   UUID NOT NULL REFERENCES roles(id),
  company_id                UUID REFERENCES companies(id) ON DELETE SET NULL,
  full_name                 TEXT NOT NULL,
  email                     TEXT NOT NULL UNIQUE,
  phone                     TEXT,
  password_hash             TEXT NOT NULL,
  email_verified            BOOLEAN NOT NULL DEFAULT false,
  email_verification_token  TEXT,
  password_reset_token      TEXT,
  password_reset_expires_at TIMESTAMPTZ,
  is_active                 BOOLEAN NOT NULL DEFAULT true,
  is_approved               BOOLEAN NOT NULL DEFAULT true,
  failed_login_attempts     INT NOT NULL DEFAULT 0,
  locked_until              TIMESTAMPTZ,
  two_factor_enabled        BOOLEAN NOT NULL DEFAULT false,
  two_factor_secret         TEXT,
  terms_accepted_at         TIMESTAMPTZ,
  privacy_accepted_at       TIMESTAMPTZ,
  last_login_at             TIMESTAMPTZ,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_role_id ON users (role_id);
CREATE INDEX IF NOT EXISTS idx_users_company_id ON users (company_id);

ALTER TABLE companies
  DROP CONSTRAINT IF EXISTS fk_companies_account_manager,
  ADD CONSTRAINT fk_companies_account_manager
    FOREIGN KEY (account_manager_id) REFERENCES users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS user_sessions (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL,
  user_agent         TEXT,
  ip_address         TEXT,
  expires_at         TIMESTAMPTZ NOT NULL,
  revoked_at         TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions (user_id);

-- Audit log for sensitive changes and security events (BRD §3.2 & §21.3)
CREATE TABLE IF NOT EXISTS activity_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role    TEXT,
  action        TEXT NOT NULL,
  entity_type   TEXT NOT NULL,
  entity_id     TEXT,
  metadata      JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_actor ON activity_logs (actor_user_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_entity ON activity_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs (created_at DESC);
