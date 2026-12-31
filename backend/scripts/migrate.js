const fs = require('node:fs');
const path = require('node:path');
const { Pool } = require('pg');
const { loadEnvFile } = require('./load-env');

loadEnvFile(path.resolve(__dirname, '../.env'));

async function seedDefaultAccounts(client) {
  const bcrypt = require('bcryptjs');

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

  const superAdminRole = await client.query(`SELECT id FROM roles WHERE code = 'super_admin' LIMIT 1`);
  if (!superAdminRole.rowCount) {
    throw new Error('Cannot seed accounts: the super_admin role is missing.');
  }

  const existingSuperAdmin = await client.query(
    `SELECT id FROM users WHERE role_id = $1 LIMIT 1`,
    [superAdminRole.rows[0].id],
  );
  if (existingSuperAdmin.rowCount) return;

  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) {
    throw new Error(
      'No Super Admin exists. Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in backend/.env before seeding.',
    );
  }

  if (adminPassword.length < 12 || !/[A-Za-z]/.test(adminPassword) || !/[0-9]/.test(adminPassword)) {
    throw new Error('SEED_ADMIN_PASSWORD must be at least 12 characters and include a letter and a number.');
  }

  const passwordHash = await bcrypt.hash(adminPassword, 10);
  const inserted = await client.query(
    `INSERT INTO users (
      role_id, company_id, full_name, email, password_hash,
      email_verified, is_active, is_approved, terms_accepted_at, privacy_accepted_at
    )
    VALUES ($1, $2, $3, $4, $5, true, true, true, NOW(), NOW())
    ON CONFLICT (email) DO NOTHING
    RETURNING id`,
    [
      superAdminRole.rows[0].id,
      internalCompanyId,
      process.env.SEED_ADMIN_NAME?.trim() || 'VPS Seed Administrator',
      adminEmail,
      passwordHash,
    ],
  );
  if (!inserted.rowCount) {
    throw new Error('SEED_ADMIN_EMAIL is already used by a non-admin account.');
  }
}

async function run() {
  const shouldSeed = process.argv.includes('--seed');
  const shouldDryRun = process.argv.includes('--dry-run');
  if (shouldDryRun && !shouldSeed) {
    throw new Error('The --dry-run option requires --seed.');
  }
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
    if (shouldDryRun) {
      const migrationTable = await client.query(
        'SELECT to_regclass($1) AS table_name',
        [`"${schema}".schema_migrations`],
      );
      if (!migrationTable.rows[0].table_name) {
        throw new Error('Dry run requires an existing schema_migrations table; no schema changes were made.');
      }
    } else {
      if (schema !== 'public') {
        await client.query(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
      }

      await client.query(`
        CREATE TABLE IF NOT EXISTS "${schema}".schema_migrations (
          filename   TEXT PRIMARY KEY,
          applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
    }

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
        if (shouldDryRun) {
          throw new Error(`Dry run requires all migrations to be applied; pending migration: ${file}`);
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
      if (!fs.existsSync(seedPath)) {
        throw new Error(`Seed file not found: ${seedPath}`);
      }
      const seedSql = fs.readFileSync(seedPath, 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(`SET LOCAL search_path TO "${schema}", public`);
        await client.query(seedSql);
        await seedDefaultAccounts(client);
        if (shouldDryRun) {
          await client.query('ROLLBACK');
        } else {
          await client.query('COMMIT');
        }
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
      const seedAction = shouldDryRun ? 'Validated' : 'Applied';
      console.log(`${seedAction} idempotent seed (${schema}): supabase/seed.sql`);
      console.log(`${shouldDryRun ? 'Checked' : 'Verified'} internal company & Super Admin account`);
      if (shouldDryRun) {
        console.log('Dry run completed; the seed transaction was rolled back.');
      }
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
