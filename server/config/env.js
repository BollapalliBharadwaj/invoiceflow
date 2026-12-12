import 'dotenv/config';
const env = process.env;
function origin(key, fallback) {
  const url = new URL(env[key] || fallback);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.href !== url.origin + '/' ||
    (env.NODE_ENV === 'production' && url.protocol !== 'https:')
  )
    throw new Error('Invalid origin for ' + key);
  return url.origin;
}
export const config = {
  port: Number(env.PORT || 5000),
  client: origin('CLIENT_URL', 'http://localhost:5173'),
  server: origin('PUBLIC_SERVER_URL', 'http://localhost:5000'),
  secret: env.JWT_SECRET,
  expiry: env.JWT_EXPIRES_IN || '7d',
  proxyHops: Number(env.TRUST_PROXY_HOPS || 0),
};
export function requireSecret() {
  if (!config.secret || Buffer.byteLength(config.secret) < 32)
    throw new Error('Set JWT_SECRET to at least 32 random bytes.');
}
