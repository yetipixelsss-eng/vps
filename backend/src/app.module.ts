import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { loadAppEnv, validateAppEnv } from './config/env.config';
import { AuditModule } from './core/audit/audit.module';
import { AppCacheModule } from './core/cache/app-cache.module';
import { WorkspaceCacheInterceptor } from './core/cache/workspace-cache.interceptor';
import { CloudinaryModule } from './core/cloudinary/cloudinary.module';
import { DatabaseModule } from './core/database/database.module';
import { MailModule } from './core/mail/mail.module';
import { StorageModule } from './core/storage/storage.module';
import { AuthModule } from './modules/auth/auth.module';
import { BuyersModule } from './modules/buyers/buyers.module';
import { CatalogueModule } from './modules/catalogue/catalogue.module';
import { CmsModule } from './modules/cms/cms.module';
import { HealthModule } from './modules/health/health.module';
import { OperationsModule } from './modules/operations/operations.module';
import { OrdersModule } from './modules/orders/orders.module';
import { QuotationsModule } from './modules/quotations/quotations.module';
import { RfqsModule } from './modules/rfqs/rfqs.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { SystemSettingsModule } from './modules/system-settings/system-settings.module';
import { UsersModule } from './modules/users/users.module';

/**
 * Root application module wiring rate limiting, global JWT + RBAC guards,
 * audit logging, PostgreSQL, Cloudinary Storage, Mail, and all BRD modules.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [loadAppEnv],
      validate: validateAppEnv,
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          ttl: Number(config.get('THROTTLE_TTL_SECONDS', 60)) * 1000,
          limit: Number(config.get('THROTTLE_LIMIT', 120)),
        },
      ],
    }),
    AppCacheModule,
    DatabaseModule,
    CloudinaryModule,
    StorageModule,
    MailModule,
    AuditModule,
    HealthModule,
    AuthModule,
    UsersModule,
    SuppliersModule,
    SystemSettingsModule,
    CatalogueModule,
    BuyersModule,
    RfqsModule,
    QuotationsModule,
    OrdersModule,
    CmsModule,
    OperationsModule,
  ],
  providers: [
    { provide: APP_INTERCEPTOR, useClass: WorkspaceCacheInterceptor },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
