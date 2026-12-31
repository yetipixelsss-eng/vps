import { afterAll, describe, expect, it } from '@jest/globals';
import { Pool } from 'pg';
import { requireIsolatedTestDatabaseUrl } from '../support/isolated-test-database';

const pool = new Pool({
  connectionString: requireIsolatedTestDatabaseUrl(),
  max: 1,
});

afterAll(async () => {
  await pool.end();
});

describe('isolated PostgreSQL connection', () => {
  it('connects only to the explicitly configured test database', async () => {
    const result = await pool.query<{ database_name: string }>(
      'SELECT current_database() AS database_name',
    );

    expect(result.rows[0].database_name.toLowerCase()).toContain('test');
  });
});
