import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

const VALID_SCHEMA_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

export type NumberedDocumentPrefix =
  | 'RFQ'
  | 'CSR'
  | 'QTN'
  | 'ORD'
  | 'SUP'
  | 'DEV'
  | 'IPC';

/**
 * PostgreSQL connection pool for Supabase PostgreSQL via DATABASE_URL,
 * automatically targeting the configured DATABASE_SCHEMA (defaults to 'public').
 */
@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly pool: Pool;
  private readonly schema: string;

  constructor(private readonly config: ConfigService) {
    const connectionString = this.config.get<string>('DATABASE_URL')?.trim();
    if (!connectionString || connectionString.includes('[YOUR-')) {
      throw new Error(
        'DATABASE_URL is not configured. Set your Supabase PostgreSQL connection URI in backend/.env.',
      );
    }

    const schema = (this.config.get<string>('DATABASE_SCHEMA') || 'public').trim();
    if (!VALID_SCHEMA_RE.test(schema)) {
      throw new Error(
        `Invalid DATABASE_SCHEMA "${schema}". Use letters, numbers, and underscores only.`,
      );
    }
    this.schema = schema;

    const sslEnabled = this.config.get<boolean>('databaseSsl', true);
    const caCert = this.config
      .get<string>('databaseCaCert')
      ?.replace(/\\n/g, '\n')
      .trim();

    this.pool = new Pool({
      connectionString,
      ssl: sslEnabled
        ? { rejectUnauthorized: true, ...(caCert ? { ca: caCert } : {}) }
        : false,
      max: 20,
      min: 1,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 8_000,
    });
    this.pool.on('error', (error) => {
      this.logger.error('Unexpected error from an idle PostgreSQL client', error.message);
    });
  }

  async onModuleInit(): Promise<void> {
    await this.query('SELECT 1');
    this.logger.log(`Supabase PostgreSQL pool connected (schema: ${this.schema})`);
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }

  getSchema(): string {
    return this.schema;
  }

  async nextDocumentSequence(
    client: PoolClient,
    prefix: NumberedDocumentPrefix,
    year = 0,
  ): Promise<number> {
    const result = await client.query<{ last_value: string }>(
      `INSERT INTO document_number_counters (prefix, document_year, last_value)
       VALUES ($1, $2, 1)
       ON CONFLICT (prefix, document_year)
       DO UPDATE SET last_value = document_number_counters.last_value + 1
       RETURNING last_value`,
      [prefix, year],
    );
    const nextValue = Number(result.rows[0]?.last_value);
    if (!Number.isSafeInteger(nextValue) || nextValue < 1) {
      throw new Error(`Failed to allocate a document number for ${prefix}`);
    }
    return nextValue;
  }

  async query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params: unknown[] = [],
  ): Promise<QueryResult<T>> {
    if (this.schema !== 'public') {
      return this.transaction((client) => client.query<T>(sql, params));
    }

    const client = await this.pool.connect();
    try {
      return await client.query<T>(sql, params);
    } finally {
      client.release();
    }
  }

  async transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    let discardClient = false;
    try {
      await client.query('BEGIN');
      if (this.schema !== 'public') {
        await client.query(`SET LOCAL search_path TO "${this.schema}", public`);
      }
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        discardClient = true;
        this.logger.error(
          'Failed to roll back PostgreSQL transaction',
          rollbackError instanceof Error ? rollbackError.message : String(rollbackError),
        );
      }
      throw error;
    } finally {
      client.release(discardClient ? new Error('Transaction rollback failed') : undefined);
    }
  }

  async ping(): Promise<boolean> {
    try {
      await this.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }
}
