process.env.DATABASE_URL ??= 'postgresql://aina:aina@localhost:5432/aina_test';
process.env.JWT_SECRET ??= 'test-only-jwt-secret';
// Intentionally fake all-zeros test key (must be 64 hex chars).
process.env.ENCRYPTION_KEY ??=
  '0000000000000000000000000000000000000000000000000000000000000000';
process.env.LOG_LEVEL ??= 'silent';
// Keep the health-check scheduler quiet during tests.
process.env.HEALTH_CHECK_INTERVAL_SECONDS ??= '0';
// Point at a closed port so Prometheus/Loki queries fail fast with 502.
process.env.PROMETHEUS_URL ??= 'http://127.0.0.1:59090';
process.env.LOKI_URL ??= 'http://127.0.0.1:59100';
