import { ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';
import { RoleCode } from '../../common/constants/roles.enum';
import { AppCacheService } from './app-cache.service';
import { WorkspaceCacheInterceptor } from './workspace-cache.interceptor';

const user = (id: string) => ({
  id,
  email: `${id}@example.com`,
  fullName: id,
  role: RoleCode.ADMIN,
  companyId: null,
});

const contextFor = (
  requestUser: ReturnType<typeof user> | undefined,
  method = 'GET',
  url = '/api/v1/operations/dashboard',
) =>
  ({
    switchToHttp: () => ({
      getRequest: () => ({
        method,
        originalUrl: url,
        user: requestUser,
      }),
    }),
  }) as ExecutionContext;

describe('WorkspaceCacheInterceptor', () => {
  let cache: {
    getWorkspaceGeneration: jest.Mock;
    getWorkspaceTtlSeconds: jest.Mock;
    get: jest.Mock;
    set: jest.Mock;
    bumpWorkspaceGeneration: jest.Mock;
  };
  let interceptor: WorkspaceCacheInterceptor;

  beforeEach(() => {
    cache = {
      getWorkspaceGeneration: jest.fn().mockResolvedValue(3),
      getWorkspaceTtlSeconds: jest.fn().mockReturnValue(10),
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      bumpWorkspaceGeneration: jest.fn().mockResolvedValue(undefined),
    };
    interceptor = new WorkspaceCacheInterceptor(cache as unknown as AppCacheService);
  });

  it('serves a user-scoped cached response without calling the controller', async () => {
    cache.get.mockResolvedValueOnce({ total: 4 });
    const handle = jest.fn(() => of({ total: 5 }));

    await expect(
      lastValueFrom(interceptor.intercept(contextFor(user('user-1')), { handle })),
    ).resolves.toEqual({ total: 4 });

    expect(handle).not.toHaveBeenCalled();
    expect(cache.get.mock.calls[0][0]).toMatch(
      /^workspace:data:v1:3:[a-f0-9]{64}$/,
    );
    expect(cache.get).toHaveBeenCalledWith(cache.get.mock.calls[0][0], 10);
  });

  it('uses different cache keys for different authenticated users', async () => {
    const handle = jest.fn(() => of({ total: 4 }));

    await lastValueFrom(
      interceptor.intercept(contextFor(user('user-1')), { handle }),
    );
    await lastValueFrom(
      interceptor.intercept(contextFor(user('user-2')), { handle }),
    );

    expect(cache.get.mock.calls[0][0]).not.toBe(cache.get.mock.calls[1][0]);
    expect(cache.set).toHaveBeenCalledTimes(2);
  });

  it('invalidates cached workspace responses after successful authenticated writes', async () => {
    const handle = jest.fn(() => of({ updated: true }));

    await expect(
      lastValueFrom(
        interceptor.intercept(
          contextFor(user('user-1'), 'PATCH', '/api/v1/orders/order-1'),
          { handle },
        ),
      ),
    ).resolves.toEqual({ updated: true });

    expect(cache.bumpWorkspaceGeneration).toHaveBeenCalledTimes(1);
  });

  it('does not cache public requests', async () => {
    const handle = jest.fn(() => of({ page: 'public' }));

    await expect(
      lastValueFrom(interceptor.intercept(contextFor(undefined), { handle })),
    ).resolves.toEqual({ page: 'public' });

    expect(cache.getWorkspaceGeneration).not.toHaveBeenCalled();
    expect(cache.get).not.toHaveBeenCalled();
  });
});
