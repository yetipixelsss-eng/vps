-- Expire buyer email-verification tokens 24 hours after account creation.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email_verification_expires_at TIMESTAMPTZ;

UPDATE users
SET email_verification_expires_at = created_at + interval '24 hours'
WHERE email_verification_token IS NOT NULL
  AND email_verification_expires_at IS NULL;
