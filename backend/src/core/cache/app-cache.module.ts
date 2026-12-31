import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { AppCacheService, REDIS_CACHE_CLIENT } from './app-cache.service';

@Global()
@Module({
  providers: [
    {
      provide: REDIS_CACHE_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = config.get<string>('redisUrl');
        if (!url) return undefined;

        return new Redis(url, {
          lazyConnect: true,
          enableOfflineQueue: false,
          maxRetriesPerRequest: 1,
          connectTimeout: 1_000,
          retryStrategy: (attempt) =>
            attempt > 3 ? null : Math.min(attempt * 200, 600),
        });
      },
    },
    AppCacheService,
  ],
  exports: [AppCacheService],
})
export class AppCacheModule {}
