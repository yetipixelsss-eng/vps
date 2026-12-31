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
  redisUrl: string;
  categoryCacheTtlSeconds: number;
  workspaceCacheTtlSeconds: number;
  cloudinaryCloudName: string;
  cloudinaryApiKey: string;
  cloudinaryApiSecret: string;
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

  const redisUrl = String(config.REDIS_URL ?? '').trim();
  let redisProtocol = '';
  if (redisUrl) {
    try {
      const parsedRedisUrl = new URL(redisUrl);
      if (
        !parsedRedisUrl.hostname ||
        !['redis:', 'rediss:'].includes(parsedRedisUrl.protocol)
      ) {
        throw new Error();
      }
      redisProtocol = parsedRedisUrl.protocol;
    } catch {
      throw new Error('REDIS_URL must be a valid redis:// or rediss:// URL when configured.');
    }
  }
  if (
    String(config.NODE_ENV ?? 'development') === 'production' &&
    redisUrl &&
    redisProtocol !== 'rediss:'
  ) {
    throw new Error('REDIS_URL must use rediss:// in production.');
  }

  const categoryCacheTtlSeconds = Number(config.CATEGORY_CACHE_TTL_SECONDS ?? 60);
  if (
    !Number.isSafeInteger(categoryCacheTtlSeconds) ||
    categoryCacheTtlSeconds < 1 ||
    categoryCacheTtlSeconds > 86_400
  ) {
    throw new Error('CATEGORY_CACHE_TTL_SECONDS must be an integer between 1 and 86400.');
  }

  const workspaceCacheTtlSeconds = Number(config.WORKSPACE_CACHE_TTL_SECONDS ?? 60);
  if (
    !Number.isSafeInteger(workspaceCacheTtlSeconds) ||
    workspaceCacheTtlSeconds < 1 ||
    workspaceCacheTtlSeconds > 300
  ) {
    throw new Error('WORKSPACE_CACHE_TTL_SECONDS must be an integer between 1 and 300.');
  }

  const accessSecret = String(config.JWT_ACCESS_SECRET ?? '').trim();
  if (accessSecret.length < 32 || PLACEHOLDER_SECRET_RE.test(accessSecret)) {
    throw new Error(
      'JWT_ACCESS_SECRET is required, must be at least 32 characters, and must not be a placeholder.',
    );
  }

  const cloudinaryValues = [
    String(config.CLOUDINARY_CLOUD_NAME ?? '').trim(),
    String(config.CLOUDINARY_API_KEY ?? '').trim(),
    String(config.CLOUDINARY_API_SECRET ?? '').trim(),
  ];
  const configuredCloudinaryValues = cloudinaryValues.filter(Boolean).length;
  if (configuredCloudinaryValues > 0 && configuredCloudinaryValues < cloudinaryValues.length) {
    throw new Error(
      'Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET together, or leave all three empty.',
    );
  }
  if (String(config.NODE_ENV ?? 'development') === 'production' && !configuredCloudinaryValues) {
    throw new Error(
      'Cloudinary credentials are required when NODE_ENV is production.',
    );
  }
  if (
    cloudinaryValues.some(
      (value) => value.includes('[YOUR-') || (value && PLACEHOLDER_SECRET_RE.test(value)),
    )
  ) {
    throw new Error('Cloudinary credentials must be real values, not placeholders.');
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
  redisUrl: process.env.REDIS_URL?.trim() ?? '',
  categoryCacheTtlSeconds: Number(process.env.CATEGORY_CACHE_TTL_SECONDS ?? 60),
  workspaceCacheTtlSeconds: Number(process.env.WORKSPACE_CACHE_TTL_SECONDS ?? 60),
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME ?? '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY ?? '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET ?? '',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? '',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',
  totpEncryptionKey: process.env.TOTP_ENCRYPTION_KEY ?? '',
});
