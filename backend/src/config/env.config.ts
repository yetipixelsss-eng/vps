export interface AppEnv {
  nodeEnv: string;
  port: number;
  apiPrefix: string;
  frontendUrl: string;
  trustProxyHops: number;
  databaseUrl: string;
  databaseSsl: boolean;
  databaseCaCert: string;
  databaseSchema: string;
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
  supabaseStorageBucket: string;
  supabasePublicBucket: string;
  supabasePrivateBucket: string;
  jwtAccessSecret: string;
  jwtAccessExpiresIn: string;
  jwtRefreshExpiresIn: string;
  totpEncryptionKey: string;
}

const PLACEHOLDER_SECRET_RE = /^(change[-_ ]?me|your[-_ ]|placeholder|replace[-_ ]?(me|with)|example)/i;

export const parseDurationToSeconds = (value: string): number => {
  const match = /^([1-9][0-9]*)(s|m|h|d)$/i.exec(value.trim());
  if (!match) {
    throw new Error(
      'JWT_REFRESH_EXPIRES_IN must be a positive duration such as 30m, 12h, or 7d.',
    );
  }

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multiplier = unit === 's' ? 1 : unit === 'm' ? 60 : unit === 'h' ? 3600 : 86400;
  const seconds = amount * multiplier;

  if (!Number.isSafeInteger(seconds)) {
    throw new Error('JWT_REFRESH_EXPIRES_IN is too large.');
  }

  return seconds;
};

/**
 * Validate security-critical environment variables before Nest creates providers.
 * Values are never included in validation errors to avoid leaking secrets to logs.
 */
export const validateAppEnv = (
  config: Record<string, unknown>,
): Record<string, unknown> => {
  const databaseUrl = String(config.DATABASE_URL ?? '').trim();
  if (!databaseUrl || databaseUrl.includes('[YOUR-')) {
    throw new Error('DATABASE_URL is required and must contain a real database connection string.');
  }

  const trustProxyHops = Number(config.TRUST_PROXY_HOPS ?? 0);
  if (!Number.isSafeInteger(trustProxyHops) || trustProxyHops < 0) {
    throw new Error('TRUST_PROXY_HOPS must be a non-negative integer.');
  }

  const accessSecret = String(config.JWT_ACCESS_SECRET ?? '').trim();
  if (accessSecret.length < 32 || PLACEHOLDER_SECRET_RE.test(accessSecret)) {
    throw new Error(
      'JWT_ACCESS_SECRET is required, must be at least 32 characters, and must not be a placeholder.',
    );
  }

  const supabaseUrl = String(config.SUPABASE_URL ?? '').trim();
  const serviceRoleKey = String(config.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
  if (Boolean(supabaseUrl) !== Boolean(serviceRoleKey)) {
    throw new Error(
      'Configure both SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to enable Supabase, or leave both empty.',
    );
  }
  if (
    supabaseUrl.includes('[YOUR-') ||
    (serviceRoleKey && (serviceRoleKey.length < 20 || PLACEHOLDER_SECRET_RE.test(serviceRoleKey)))
  ) {
    throw new Error(
      'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must contain real Supabase project credentials, not placeholders.',
    );
  }

  const refreshExpiresIn = String(config.JWT_REFRESH_EXPIRES_IN ?? '7d');
  parseDurationToSeconds(refreshExpiresIn);

  const totpKey = String(config.TOTP_ENCRYPTION_KEY ?? '').trim();
  if (totpKey && (totpKey.length < 32 || PLACEHOLDER_SECRET_RE.test(totpKey))) {
    throw new Error(
      'TOTP_ENCRYPTION_KEY must be at least 32 characters and must not be a placeholder when configured.',
    );
  }

  return config;
};

export const loadAppEnv = (): AppEnv => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  apiPrefix: process.env.API_PREFIX ?? 'api/v1',
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:3000',
  trustProxyHops: Number(process.env.TRUST_PROXY_HOPS ?? 0),
  databaseUrl: process.env.DATABASE_URL ?? '',
  databaseSsl: process.env.DATABASE_SSL !== 'false',
  databaseCaCert: process.env.DATABASE_CA_CERT ?? '',
  databaseSchema: process.env.DATABASE_SCHEMA || 'public',
  supabaseUrl: process.env.SUPABASE_URL ?? '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  supabaseStorageBucket: process.env.SUPABASE_STORAGE_BUCKET ?? 'vps-public-assets',
  supabasePublicBucket:
    process.env.SUPABASE_PUBLIC_BUCKET ??
    process.env.SUPABASE_STORAGE_BUCKET ??
    'vps-public-assets',
  supabasePrivateBucket: process.env.SUPABASE_PRIVATE_BUCKET ?? 'vps-private-docs',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? '',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',
  totpEncryptionKey: process.env.TOTP_ENCRYPTION_KEY ?? '',
});
