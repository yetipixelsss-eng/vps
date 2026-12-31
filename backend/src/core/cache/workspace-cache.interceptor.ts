import { createHash } from 'node:crypto';
import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Request } from 'express';
import { from, map, mergeMap, Observable, of, tap } from 'rxjs';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { AppCacheService } from './app-cache.service';

interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

@Injectable()
export class WorkspaceCacheInterceptor implements NestInterceptor {
  constructor(private readonly cache: AppCacheService) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;
    if (!user) return next.handle();

    if (request.method.toUpperCase() === 'GET') {
      return from(this.cache.getWorkspaceGeneration()).pipe(
        mergeMap((generation) => {
          const cacheKey = this.cacheKey(request, user, generation);
          const ttlSeconds = this.cache.getWorkspaceTtlSeconds();
          return from(this.cache.get<unknown>(cacheKey, ttlSeconds)).pipe(
            mergeMap((cached) => {
              if (cached !== null) return of(cached);
              return next.handle().pipe(
                tap((response) => {
                  if (this.isJsonValue(response)) {
                    void this.cache.set(cacheKey, response, ttlSeconds);
                  }
                }),
              );
            }),
          );
        }),
      );
    }

    return next.handle().pipe(
      mergeMap((response) =>
        from(this.cache.bumpWorkspaceGeneration()).pipe(map(() => response)),
      ),
    );
  }

  private cacheKey(
    request: AuthenticatedRequest,
    user: AuthenticatedUser,
    generation: number,
  ): string {
    const requestHash = createHash('sha256')
      .update(
        JSON.stringify([
          user.id,
          user.role,
          user.companyId,
          request.originalUrl || request.url,
        ]),
      )
      .digest('hex');
    return `workspace:data:v1:${generation}:${requestHash}`;
  }

  private isJsonValue(value: unknown): boolean {
    if (value === null || typeof value !== 'object') return false;
    if (Array.isArray(value)) return true;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  }
}
