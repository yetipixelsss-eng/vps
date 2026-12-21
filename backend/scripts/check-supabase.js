const fs = require('node:fs');
const path = require('node:path');
const { Pool } = require('pg');
const { createClient } = require('@supabase/supabase-js');

const envPath = path.resolve(__dirname, '../.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex > 0) {
      const key = trimmed.slice(0, eqIndex).trim();
      const value = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, '');
      if (!(key in process.env)) process.env[key] = value;
    }
  }
}

const SYSTEM_SCHEMAS = [
  'pg_catalog',
  'information_schema',
  'auth',
  'storage',
  'realtime',
  'supabase_migrations',
  'supabase_functions',
  'vault',
  'extensions',
  'graphql',
  'graphql_public',
  'pgbouncer',
  'pgsodium',
  'pgsodium_masks',
  '_realtime',
  '_analytics',
  'net',
];

async function main() {
  const schema = (process.env.DATABASE_SCHEMA || 'public').trim();
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(schema)) {
    throw new Error(`Invalid DATABASE_SCHEMA "${schema}"`);
  }

  console.log(`--- Checking Supabase PostgreSQL Connection (target schema: ${schema}) ---`);
  const dbUrl = (process.env.DATABASE_URL || '').trim();
  if (!dbUrl || dbUrl.includes('[YOUR-')) {
    console.error(
      'DATABASE_URL is not configured yet.\nSet your Supabase PostgreSQL connection URI in backend/.env.',
    );
    process.exit(1);
  }

  const caCert = process.env.DATABASE_CA_CERT?.replace(/\\n/g, '\n').trim();
  const pool = new Pool({
    connectionString: dbUrl,
    ssl:
      process.env.DATABASE_SSL !== 'false'
        ? { rejectUnauthorized: true, ...(caCert ? { ca: caCert } : {}) }
        : false,
    connectionTimeoutMillis: 8000,
  });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SET LOCAL search_path TO "${schema}", public`);
    const info = await client.query(
      'SELECT current_database() AS db, current_user AS usr, current_schema() AS active_schema',
    );
    console.log('Supabase PostgreSQL connected:', info.rows[0]);

    const schemasRes = await client.query(
      `SELECT schema_name
       FROM information_schema.schemata
       WHERE schema_name <> ALL($1::text[])
         AND schema_name NOT LIKE 'pg_%'
       ORDER BY schema_name`,
      [SYSTEM_SCHEMAS],
    );
    console.log(
      'Available user schemas:',
      schemasRes.rows.map((r) => r.schema_name),
    );

    const tables = await client.query(
      `SELECT table_schema, table_name
       FROM information_schema.tables
       WHERE table_schema = $1
       ORDER BY table_name`,
      [schema],
    );
    console.log(
      `Tables in "${schema}":`,
      tables.rows.map((r) => r.table_name),
    );

    if (tables.rows.length > 0) {
      const cols = await client.query(
        `SELECT table_name, column_name, data_type
         FROM information_schema.columns
         WHERE table_schema = $1
         ORDER BY table_name, ordinal_position`,
        [schema],
      );
      console.log(`\nColumns in "${schema}":`);
      for (const c of cols.rows) {
        console.log(`  - ${c.table_name}.${c.column_name} (${c.data_type})`);
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }

  console.log('\n--- Checking Supabase Client ---');
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  if (!url || !key) {
    console.log('Supabase client skipped: SUPABASE_URL or key is empty in .env');
    return;
  }

  const supabase = createClient(url, key, {
    db: { schema },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: buckets, error } = await supabase.storage.listBuckets();
  if (error) {
    console.error('Supabase Storage check error:', error.message);
    process.exitCode = 1;
  } else {
    console.log(
      'Supabase Storage connected! Buckets:',
      (buckets || []).map((b) => b.name),
    );
  }
}

main().catch((err) => {
  console.error('Connection check failed:', err.message);
  process.exit(1);
});
