import { describe, expect, it } from '@jest/globals';
import { requireIsolatedTestDatabaseUrl } from '../support/isolated-test-database';

describe('isolated PostgreSQL test database guard', () => {
  it('requires an explicit TEST_DATABASE_URL and never falls back to DATABASE_URL', () => {
    expect(() =>
      requireIsolatedTestDatabaseUrl({
        DATABASE_URL: 'postgres://app:secret@db.example.com/vps',
      }),
    ).toThrow('TEST_DATABASE_URL is required');
  });

  it('rejects malformed, non-PostgreSQL, and non-test database URLs', () => {
    expect(() =>
      requireIsolatedTestDatabaseUrl({
        TEST_DATABASE_URL: 'not-a-url',
      }),
    ).toThrow('valid PostgreSQL URL');

    expect(() =>
      requireIsolatedTestDatabaseUrl({
        TEST_DATABASE_URL: 'https://db.example.com/vps_test',
      }),
    ).toThrow('postgres or postgresql protocol');

    expect(() =>
      requireIsolatedTestDatabaseUrl({
        TEST_DATABASE_URL: 'postgres://app:secret@db.example.com/vps',
      }),
    ).toThrow('database with "test" in its name');
  });

  it('rejects the application database even if it is named as a test database', () => {
    expect(() =>
      requireIsolatedTestDatabaseUrl({
        DATABASE_URL: 'postgres://app:secret@db.example.com/vps_test',
        TEST_DATABASE_URL: 'postgres://test:secret@db.example.com:5432/vps_test',
      }),
    ).toThrow('separate from DATABASE_URL');
  });

  it('returns an explicitly configured, separately named test database URL', () => {
    const url = 'postgres://test:secret@test-db.example.com/vps_test';
    expect(
      requireIsolatedTestDatabaseUrl({
        DATABASE_URL: 'postgres://app:secret@db.example.com/vps',
        TEST_DATABASE_URL: url,
      }),
    ).toBe(url);
  });
});
