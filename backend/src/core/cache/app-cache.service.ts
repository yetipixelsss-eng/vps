import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const REDIS_CACHE_CLIENT = Symbol('REDIS_CACHE_CLIENT');

export interface RedisCacheClient {
  status: string;
  connect(): Promise<void>;
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: 'EX', ttlSeconds: number): Promise<unknown>;
  del(key: string): Promise<number>;
  incr(key: string): Promise<number>;
  quit(): Promise<unknown>;
  disconnect(): void;
  on(event: 'error', listener: (error: Error) => void): unknown;
  on(event: 'ready', listener: () => void): unknown;
}

interface CacheEntry {
  value: string;
  expiresAt: number;
}

@Injectable()
export class AppCacheService implements OnModuleInit, OnModuleDestroy {
  private static readonly WORKSPACE_GENERATION_KEY = 'workspace:cache:generation';
  private readonly logger = new Logger(AppCacheService.name);
  private readonly localCache = new Map<string, CacheEntry>();
  private readonly categoryTtlSeconds: number;
  private readonly workspaceTtlSeconds: number;
  private localWorkspaceGeneration = 0;

  constructor(
    config: ConfigService,
    @Optional()
    @Inject(REDIS_CACHE_CLIENT)
    private readonly redis?: RedisCacheClient,
  ) {
    this.categoryTtlSeconds = config.get<number>('categoryCacheTtlSeconds', 60);
    this.workspaceTtlSeconds = config.get<number>('workspaceCacheTtlSeconds', 60);
    this.redis?.on('error', (error) => {
      this.logger.warn(`Redis cache connection error: ${error.message}`);
    });
    this.redis?.on('ready', () => {
      this.logger.log('Redis cache connected and ready.');
    });
  }

  onModuleInit(): void {
    if (!this.redis || this.redis.status !== 'wait') return;
    void this.redis.connect().catch((error: unknown) => {
      this.logger.warn(`Redis cache connection failed: ${this.errorMessage(error)}`);
    });
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.redis) return;
    if (this.redis.status === 'ready') {
      try {
        await this.redis.quit();
      } catch (error) {
        this.logger.warn(`Redis cache shutdown failed: ${this.errorMessage(error)}`);
        this.redis.disconnect();
      }
      return;
    }
    this.redis.disconnect();
  }

  async get<T>(
    key: string,
    localFallbackTtlSeconds = this.categoryTtlSeconds,
  ): Promise<T | null> {
    if (!this.redis || this.redis.status !== 'ready') {
      return this.getLocal<T>(key);
    }

    let serialized: string | null;
    try {
      serialized = await this.redis.get(key);
    } catch (error) {
      this.logger.warn(`Redis cache read failed; using local cache or PostgreSQL: ${this.errorMessage(error)}`);
      return this.getLocal<T>(key);
    }
    if (serialized === null) {
      this.localCache.delete(key);
      return null;
    }

    const value = this.deserialize<T>(key, serialized);
    if (!value.valid) {
      await this.deleteRemote(key);
      return null;
    }
    this.remember(key, serialized, localFallbackTtlSeconds);
    return value.value;
  }

  async set<T>(
    key: string,
    value: T,
    ttlSeconds = this.categoryTtlSeconds,
  ): Promise<void> {
    let serialized: string | undefined;
    try {
      serialized = JSON.stringify(value);
    } catch (error) {
      this.logger.warn(`Cache value could not be serialized: ${this.errorMessage(error)}`);
      return;
    }
    if (serialized === undefined) {
      this.logger.warn('Cache value could not be serialized to JSON.');
      return;
    }

    this.remember(key, serialized, ttlSeconds);
    if (!this.redis || this.redis.status !== 'ready') return;

    try {
      await this.redis.set(key, serialized, 'EX', ttlSeconds);
    } catch (error) {
      this.logger.warn(`Redis cache write failed; retaining local value: ${this.errorMessage(error)}`);
    }
  }

  async delete(key: string): Promise<void> {
    this.localCache.delete(key);
    await this.deleteRemote(key);
  }

  async getWorkspaceGeneration(): Promise<number> {
    if (!this.redis || this.redis.status !== 'ready') {
      return this.localWorkspaceGeneration;
    }

    try {
      const value = await this.redis.get(AppCacheService.WORKSPACE_GENERATION_KEY);
      if (value === null) return this.localWorkspaceGeneration;
      const generation = Number(value);
      if (!Number.isSafeInteger(generation) || generation < 0) {
        this.logger.warn('Invalid workspace cache generation in Redis; using local generation.');
        return this.localWorkspaceGeneration;
      }
      return Math.max(this.localWorkspaceGeneration, generation);
    } catch (error) {
      this.logger.warn(`Redis generation read failed; using local generation: ${this.errorMessage(error)}`);
      return this.localWorkspaceGeneration;
    }
  }

  async bumpWorkspaceGeneration(): Promise<void> {
    this.localWorkspaceGeneration += 1;
    if (!this.redis || this.redis.status !== 'ready') return;

    try {
      const generation = await this.redis.incr(AppCacheService.WORKSPACE_GENERATION_KEY);
      this.localWorkspaceGeneration = Math.max(
        this.localWorkspaceGeneration,
        generation,
      );
    } catch (error) {
      this.logger.warn(`Redis generation update failed; using local generation: ${this.errorMessage(error)}`);
    }
  }

  private async deleteRemote(key: string): Promise<void> {
    if (!this.redis || this.redis.status !== 'ready') return;
    try {
      await this.redis.del(key);
    } catch (error) {
      this.logger.warn(`Redis cache invalidation failed: ${this.errorMessage(error)}`);
    }
  }

  private getLocal<T>(key: string): T | null {
    const localEntry = this.localCache.get(key);
    if (!localEntry) return null;
    if (localEntry.expiresAt <= Date.now()) {
      this.localCache.delete(key);
      return null;
    }

    const value = this.deserialize<T>(key, localEntry.value);
    return value.valid ? value.value : null;
  }

  private remember(
    key: string,
    value: string,
    ttlSeconds = this.categoryTtlSeconds,
  ): void {
    this.localCache.delete(key);
    this.localCache.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1_000,
    });
    if (this.localCache.size > 500) {
      const oldestKey = this.localCache.keys().next().value;
      if (oldestKey !== undefined) this.localCache.delete(oldestKey);
    }
  }

  getWorkspaceTtlSeconds(): number {
    return this.workspaceTtlSeconds;
  }

  private deserialize<T>(
    key: string,
    serialized: string,
  ): { valid: true; value: T } | { valid: false; value: null } {
    try {
      return { valid: true, value: JSON.parse(serialized) as T };
    } catch (error) {
      this.logger.warn(`Invalid JSON removed from cache key "${key}": ${this.errorMessage(error)}`);
      this.localCache.delete(key);
      return { valid: false, value: null };
    }
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
