// Connection settings shared by the app and the scripts in /scripts.
// Use DATABASE_URL (mysql://user:password@host:port/database) or the separate MYSQL_* variables.
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

export function connectionOptions(env = process.env) {
  const url = env.DATABASE_URL ? new URL(env.DATABASE_URL) : null;
  const host = url ? url.hostname : env.MYSQL_HOST || '127.0.0.1';
  const base = url
    ? {
        host,
        port: Number(url.port || 3306),
        user: decodeURIComponent(url.username),
        password: decodeURIComponent(url.password),
        database: decodeURIComponent(url.pathname.replace(/^\//, '')) || 'invitation',
      }
    : {
        host,
        port: Number(env.MYSQL_PORT || 3306),
        user: env.MYSQL_USER || 'root',
        password: env.MYSQL_PASSWORD || '',
        database: env.MYSQL_DATABASE || 'invitation',
      };
  // Cloud databases (TiDB Cloud, Aiven, PlanetScale...) require TLS. A local MySQL usually has none.
  const useTls = env.MYSQL_SSL ? env.MYSQL_SSL === 'true' : !LOCAL_HOSTS.has(host);
  return {
    ...base,
    ssl: useTls ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
    // MySQL 8 may send its login key without TLS. That is safe on this computer, so it is allowed only there.
    ...(LOCAL_HOSTS.has(host) && !useTls ? { allowPublicKeyRetrieval: true } : {}),
    charset: 'utf8mb4_unicode_ci',
    timezone: 'Z',
  };
}
