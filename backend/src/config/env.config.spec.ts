import { parseDurationToSeconds, validateAppEnv } from './env.config';

describe('environment configuration validation', () => {
  const validEnvironment = {
    DATABASE_URL: 'postgresql://user:password@localhost:5432/vps',
    JWT_ACCESS_SECRET: 'a-valid-random-access-secret-with-32-chars',
    JWT_REFRESH_EXPIRES_IN: '7d',
  };

  it('accepts a valid critical configuration', () => {
    expect(validateAppEnv(validEnvironment)).toBe(validEnvironment);
  });

  it.each(['0', 0, '1', 2])('accepts a valid trusted proxy hop count: %s', (hops) => {
    expect(validateAppEnv({ ...validEnvironment, TRUST_PROXY_HOPS: hops })).toBeTruthy();
  });

  it.each(['-1', '1.5', 'many'])('rejects an invalid trusted proxy hop count: %s', (hops) => {
    expect(() =>
      validateAppEnv({ ...validEnvironment, TRUST_PROXY_HOPS: hops }),
    ).toThrow(/TRUST_PROXY_HOPS must be a non-negative integer/);
  });

  it.each(['http://redis.example', 'not-a-url'])(
    'rejects an invalid Redis URL: %s',
    (url) => {
      expect(() =>
        validateAppEnv({ ...validEnvironment, REDIS_URL: url }),
      ).toThrow(/REDIS_URL must be a valid/);
    },
  );

  it('accepts a Redis URL and rejects an invalid category cache TTL', () => {
    expect(
      validateAppEnv({
        ...validEnvironment,
        REDIS_URL: 'rediss://cache.example:6379',
        CATEGORY_CACHE_TTL_SECONDS: '120',
      }),
    ).toBeTruthy();

    expect(() =>
      validateAppEnv({
        ...validEnvironment,
        CATEGORY_CACHE_TTL_SECONDS: '0',
      }),
    ).toThrow(/CATEGORY_CACHE_TTL_SECONDS must be an integer/);
  });

  it('requires TLS for Redis in production', () => {
    expect(() =>
      validateAppEnv({
        ...validEnvironment,
        NODE_ENV: 'production',
        REDIS_URL: 'redis://cache.example:6379',
        CLOUDINARY_CLOUD_NAME: 'vps-cloud',
        CLOUDINARY_API_KEY: '123456789012345',
        CLOUDINARY_API_SECRET: 'real-cloudinary-secret',
      }),
    ).toThrow(/REDIS_URL must use rediss:\/\/ in production/);
  });

  it('rejects workspace cache TTLs above five minutes', () => {
    expect(() =>
      validateAppEnv({
        ...validEnvironment,
        WORKSPACE_CACHE_TTL_SECONDS: '301',
      }),
    ).toThrow(/WORKSPACE_CACHE_TTL_SECONDS must be an integer between 1 and 300/);
  });

  it('rejects a missing JWT access secret', () => {
    expect(() =>
      validateAppEnv({ ...validEnvironment, JWT_ACCESS_SECRET: '' }),
    ).toThrow(/JWT_ACCESS_SECRET is required/);
  });

  it('rejects short and placeholder JWT access secrets', () => {
    expect(() =>
      validateAppEnv({ ...validEnvironment, JWT_ACCESS_SECRET: 'too-short' }),
    ).toThrow(/at least 32 characters/);

    expect(() =>
      validateAppEnv({
        ...validEnvironment,
        JWT_ACCESS_SECRET: 'change-me-access-secret-minimum-32-characters',
      }),
    ).toThrow(/must not be a placeholder/);

    expect(() =>
      validateAppEnv({
        ...validEnvironment,
        JWT_ACCESS_SECRET: 'replace-with-a-unique-random-secret-at-least-32-characters',
      }),
    ).toThrow(/must not be a placeholder/);
  });

  it('requires all Cloudinary credentials when Cloudinary is partially configured', () => {
    expect(() =>
      validateAppEnv({ ...validEnvironment, CLOUDINARY_CLOUD_NAME: 'cloud-name' }),
    ).toThrow(/Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET/);
  });

  it('accepts Cloudinary being disabled in development when all values are empty', () => {
    expect(
      validateAppEnv({
        ...validEnvironment,
        NODE_ENV: 'development',
        CLOUDINARY_CLOUD_NAME: '',
        CLOUDINARY_API_KEY: '',
        CLOUDINARY_API_SECRET: '',
      }),
    ).toBeTruthy();
  });

  it('requires Cloudinary credentials in production', () => {
    expect(() =>
      validateAppEnv({ ...validEnvironment, NODE_ENV: 'production' }),
    ).toThrow(/Cloudinary credentials are required when NODE_ENV is production/);
  });

  it('accepts complete Cloudinary credentials', () => {
    expect(
      validateAppEnv({
        ...validEnvironment,
        CLOUDINARY_CLOUD_NAME: 'vps-cloud',
        CLOUDINARY_API_KEY: '123456789012345',
        CLOUDINARY_API_SECRET: 'real-cloudinary-secret',
      }),
    ).toBeTruthy();
  });

  it('rejects an invalid refresh-token duration', () => {
    expect(() =>
      validateAppEnv({ ...validEnvironment, JWT_REFRESH_EXPIRES_IN: 'seven days' }),
    ).toThrow(/JWT_REFRESH_EXPIRES_IN must be/);
  });

  it.each([
    ['30s', 30],
    ['15m', 900],
    ['12h', 43200],
    ['7d', 604800],
  ])('converts refresh duration %s into seconds', (duration, expected) => {
    expect(parseDurationToSeconds(duration)).toBe(expected);
  });
});
