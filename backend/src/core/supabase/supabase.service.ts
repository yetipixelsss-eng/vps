import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Server-side Supabase client using the Service Role key for
 * Storage buckets (product images, RFQ files, export docs) and Auth helpers.
 */
@Injectable()
export class SupabaseService {
  private readonly logger = new Logger(SupabaseService.name);
  private readonly client: SupabaseClient<any, any, any> | null = null;
  private readonly publicBucket: string;
  private readonly privateBucket: string;
  private readonly schema: string;

  constructor(private readonly config: ConfigService) {
    const url = this.config.get<string>('SUPABASE_URL')?.trim();
    const serviceRoleKey = this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY')?.trim();

    this.publicBucket =
      this.config.get<string>('SUPABASE_PUBLIC_BUCKET')?.trim() ||
      this.config.get<string>('SUPABASE_STORAGE_BUCKET', 'vps-public-assets').trim();
    this.privateBucket = this.config
      .get<string>('SUPABASE_PRIVATE_BUCKET', 'vps-private-docs')
      .trim();
    this.schema = (this.config.get<string>('DATABASE_SCHEMA') || 'public').trim();

    if (url && serviceRoleKey) {
      this.client = createClient(url, serviceRoleKey, {
        db: { schema: this.schema },
        auth: { autoRefreshToken: false, persistSession: false },
      });
      this.logger.log(
        `Supabase client initialized (schema: ${this.schema}, publicBucket: ${this.publicBucket}, privateBucket: ${this.privateBucket})`,
      );
    } else {
      this.logger.warn(
        'Supabase server client inactive; configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to enable it.',
      );
    }
  }

  isConfigured(): boolean {
    return this.client !== null;
  }

  getClient(): SupabaseClient<any, any, any> {
    if (!this.client) {
      throw new Error(
        'Supabase client is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.',
      );
    }
    return this.client;
  }

  getDefaultBucket(): string {
    return this.publicBucket;
  }

  getPublicBucket(): string {
    return this.publicBucket;
  }

  getPrivateBucket(): string {
    return this.privateBucket;
  }

  getSchema(): string {
    return this.schema;
  }
}
