-- 006_pending_2fa_secret.sql
-- Stage unverified TOTP secrets until confirmed so repeated setup calls cannot overwrite an active 2FA secret

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS pending_two_factor_secret TEXT;
