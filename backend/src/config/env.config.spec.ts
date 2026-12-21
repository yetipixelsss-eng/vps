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

  it('requires both Supabase URL and Service Role key when Supabase is enabled', () => {
    expect(() =>
      validateAppEnv({ ...validEnvironment, SUPABASE_URL: 'https://project.supabase.co' }),
    ).toThrow(/Configure both SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY/);
  });

  it('accepts Supabase being disabled when both values are empty', () => {
    expect(
      validateAppEnv({
        ...validEnvironment,
        SUPABASE_URL: '',
        SUPABASE_SERVICE_ROLE_KEY: '',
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
