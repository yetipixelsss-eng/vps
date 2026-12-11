import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

const VALID_SCHEMA_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

/**
 * PostgreSQL connection pool for Supabase PostgreSQL via DATABASE_URL,
 * automatically targeting the configured DATABASE_SCHEMA (defaults to 'public').
 */
@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly pool: Pool;
  private readonly schema: string;
  private readonly initializedClients = new WeakSet<PoolClient>();

  constructor(private readonly config: ConfigService) {
    const connectionString = this.config.get<string>('DATABASE_URL')?.trim();
    if (!connectionString || connectionString.includes('[YOUR-')) {
      throw new Error(
        'DATABASE_URL is not configured. Paste your Supabase Session Pooler URI into backend/.env.',
      );
    }

    const schema = (this.config.get<string>('DATABASE_SCHEMA') || 'public').trim();
    if (!VALID_SCHEMA_RE.test(schema)) {
      throw new Error(
        `Invalid DATABASE_SCHEMA "${schema}". Use letters, numbers, and underscores only.`,
      );
    }
    this.schema = schema;

    const sslEnabled = this.config.get<string>('DATABASE_SSL') !== 'false';

    this.pool = new Pool({
      connectionString,
      ssl: sslEnabled ? { rejectUnauthorized: false } : false,
      max: 20,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 8_000,
    });
  }

  async onModuleInit(): Promise<void> {
    const ok = await this.ping();
    if (ok) {
      this.logger.log(`Supabase PostgreSQL pool connected (schema: ${this.schema})`);
    } else {
      this.logger.warn('Supabase PostgreSQL pool could not connect on startup');
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }

  getSchema(): string {
    return this.schema;
  }

  private async acquireClient(): Promise<PoolClient> {
    const client = await this.pool.connect();
    if (this.schema !== 'public' && !this.initializedClients.has(client)) {
      await client.query(`SET search_path TO "${this.schema}", public`);
      this.initializedClients.add(client);
    }
    return client;
  }

  async query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params: unknown[] = [],
  ): Promise<QueryResult<T>> {
    const client = await this.acquireClient();
    try {
      return await client.query<T>(sql, params);
    } finally {
      client.release();
    }
  }

  async transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.acquireClient();
    try {
      await client.query('BEGIN');
      if (this.schema !== 'public') {
        await client.query(`SET LOCAL search_path TO "${this.schema}", public`);
      }
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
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
