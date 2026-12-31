import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AppCacheService,
  RedisCacheClient,
} from './app-cache.service';

const createConfig = (ttlSeconds = 60) =>
  ({
    get: jest.fn(() => ttlSeconds),
  }) as unknown as ConfigService;

const createRedisClient = (
  overrides: Partial<RedisCacheClient> = {},
): RedisCacheClient =>
  ({
    status: 'ready',
    connect: jest.fn().mockResolvedValue(undefined),
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    incr: jest.fn().mockResolvedValue(1),
    quit: jest.fn().mockResolvedValue('OK'),
    disconnect: jest.fn(),
    on: jest.fn(),
    ...overrides,
  }) as RedisCacheClient;

describe('AppCacheService', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('uses the bounded local cache and expires entries at the configured TTL', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const cache = new AppCacheService(createConfig(1));

    await cache.set('categories', [{ id: 'category-1' }]);
    await expect(cache.get('categories')).resolves.toEqual([
      { id: 'category-1' },
    ]);

    jest.advanceTimersByTime(1_001);
    await expect(cache.get('categories')).resolves.toBeNull();
  });

  it('falls back to local cached data and logs Redis read failures', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn');
    const redis = createRedisClient({
      get: jest.fn().mockRejectedValue(new Error('connection lost')),
      set: jest.fn().mockRejectedValue(new Error('connection lost')),
    });
    const cache = new AppCacheService(createConfig(), redis);

    await cache.set('categories', [{ id: 'category-1' }]);
    await expect(cache.get('categories')).resolves.toEqual([
      { id: 'category-1' },
    ]);

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Redis cache read failed; using local cache or PostgreSQL'),
    );
  });

  it('does not serve a stale local value after a shared cache invalidation', async () => {
    const redis = createRedisClient({
      get: jest.fn().mockResolvedValue(null),
    });
    const cache = new AppCacheService(createConfig(), redis);

    await cache.set('categories', [{ id: 'stale-category' }]);
    await expect(cache.get('categories')).resolves.toBeNull();
  });

  it('removes malformed shared-cache values and treats them as misses', async () => {
    const redis = createRedisClient({
      get: jest.fn().mockResolvedValue('{invalid json'),
    });
    const cache = new AppCacheService(createConfig(), redis);

    await expect(cache.get('categories')).resolves.toBeNull();
    expect(redis.del).toHaveBeenCalledWith('categories');
  });

  it('increments the shared workspace cache generation after writes', async () => {
    const redis = createRedisClient({
      get: jest.fn().mockResolvedValue('8'),
      incr: jest.fn().mockResolvedValue(9),
    });
    const cache = new AppCacheService(createConfig(), redis);

    await expect(cache.getWorkspaceGeneration()).resolves.toBe(8);
    await cache.bumpWorkspaceGeneration();
    await expect(cache.getWorkspaceGeneration()).resolves.toBe(9);

    expect(redis.incr).toHaveBeenCalledWith('workspace:cache:generation');
  });

  it('uses the local workspace generation when Redis is unavailable', async () => {
    const cache = new AppCacheService(createConfig());

    await cache.bumpWorkspaceGeneration();

    await expect(cache.getWorkspaceGeneration()).resolves.toBe(1);
  });
});
