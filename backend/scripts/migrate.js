const fs = require('node:fs');
const path = require('node:path');
const { Pool } = require('pg');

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

async function seedDefaultAccounts(client) {
  let bcrypt;
  try {
    bcrypt = require('bcryptjs');
  } catch {
    return;
  }

  const existingInternal = await client.query(
    `SELECT id FROM companies WHERE company_type = 'INTERNAL' AND company_name = $1 LIMIT 1`,
    ['Variant Products Sourcing Inc.'],
  );
  let internalCompanyId = existingInternal.rows[0]?.id;
  if (!internalCompanyId) {
    const inserted = await client.query(
      `INSERT INTO companies (company_type, company_name, country, website, is_active)
       VALUES ('INTERNAL', 'Variant Products Sourcing Inc.', 'India', 'https://vps-sourcing.com', true)
       RETURNING id`,
    );
    internalCompanyId = inserted.rows[0].id;
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@vps-sourcing.com';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@12345!';
  const superAdminRole = await client.query(`SELECT id FROM roles WHERE code = 'super_admin' LIMIT 1`);
  if (superAdminRole.rowCount > 0) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await client.query(
      `INSERT INTO users (
        role_id, company_id, full_name, email, password_hash,
        email_verified, is_active, is_approved, terms_accepted_at, privacy_accepted_at
      )
      VALUES ($1, $2, 'Tushar Kumar Arya', $3, $4, true, true, true, NOW(), NOW())
      ON CONFLICT (email) DO NOTHING`,
      [superAdminRole.rows[0].id, internalCompanyId, adminEmail, passwordHash],
    );
  }
}

async function run() {
  const shouldSeed = process.argv.includes('--seed');
  const schema = (process.env.DATABASE_SCHEMA || 'public').trim();
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(schema)) {
    throw new Error(`Invalid DATABASE_SCHEMA "${schema}"`);
  }

  const caCert = process.env.DATABASE_CA_CERT?.replace(/\\n/g, '\n').trim();
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl:
      process.env.DATABASE_SSL !== 'false'
        ? { rejectUnauthorized: true, ...(caCert ? { ca: caCert } : {}) }
        : false,
  });

  const client = await pool.connect();
  try {
    if (schema !== 'public') {
      await client.query(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
    }

    await client.query(`
      CREATE TABLE IF NOT EXISTS "${schema}".schema_migrations (
        filename   TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const migrationsDir = path.resolve(__dirname, '../supabase/migrations');
    const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();

    for (const file of files) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(`SET LOCAL search_path TO "${schema}", public`);
        const existing = await client.query(
          `SELECT 1 FROM "${schema}".schema_migrations WHERE filename = $1`,
          [file],
        );
        if (existing.rowCount > 0) {
          await client.query('COMMIT');
          console.log(`Skipping already applied migration: ${file}`);
          continue;
        }

        await client.query(sql);
        await client.query(
          `INSERT INTO "${schema}".schema_migrations (filename) VALUES ($1)`,
          [file],
        );
        await client.query('COMMIT');
        console.log(`Applied migration (${schema}): ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }

    if (shouldSeed) {
      const seedPath = path.resolve(__dirname, '../supabase/seed.sql');
      const seedSql = fs.existsSync(seedPath)
        ? fs.readFileSync(seedPath, 'utf8')
        : null;
      await client.query('BEGIN');
      try {
        await client.query(`SET LOCAL search_path TO "${schema}", public`);
        if (seedSql) await client.query(seedSql);
        await seedDefaultAccounts(client);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
      if (seedSql) {
        console.log(`Applied idempotent seed (${schema}): supabase/seed.sql`);
      }
      console.log('Verified default internal company & Super Admin account');
    }
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
