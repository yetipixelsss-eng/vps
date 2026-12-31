export function requireIsolatedTestDatabaseUrl(
  env: NodeJS.ProcessEnv = process.env,
): string {
  const testDatabaseUrl = env.TEST_DATABASE_URL?.trim();
  if (!testDatabaseUrl) {
    throw new Error('TEST_DATABASE_URL is required; refusing to use DATABASE_URL');
  }

  let testUrl: URL;
  try {
    testUrl = new URL(testDatabaseUrl);
  } catch {
    throw new Error('TEST_DATABASE_URL must be a valid PostgreSQL URL');
  }

  if (testUrl.protocol !== 'postgres:' && testUrl.protocol !== 'postgresql:') {
    throw new Error('TEST_DATABASE_URL must use the postgres or postgresql protocol');
  }

  const testDatabaseName = decodeURIComponent(testUrl.pathname.replace(/^\/+/, ''));
  if (!testDatabaseName.toLowerCase().includes('test')) {
    throw new Error('TEST_DATABASE_URL must target a database with "test" in its name');
  }

  const applicationDatabaseUrl = env.DATABASE_URL?.trim();
  if (applicationDatabaseUrl) {
    let applicationUrl: URL;
    try {
      applicationUrl = new URL(applicationDatabaseUrl);
    } catch {
      throw new Error('DATABASE_URL must be valid to verify test database isolation');
    }

    const applicationDatabaseName = decodeURIComponent(
      applicationUrl.pathname.replace(/^\/+/, ''),
    );
    const sameDatabase =
      testUrl.hostname.toLowerCase() === applicationUrl.hostname.toLowerCase() &&
      (testUrl.port || '5432') === (applicationUrl.port || '5432') &&
      testDatabaseName.toLowerCase() === applicationDatabaseName.toLowerCase();
    if (sameDatabase) {
      throw new Error(
        'TEST_DATABASE_URL must target a database separate from DATABASE_URL',
      );
    }
  }

  return testDatabaseUrl;
}
