process.env.DATABASE_URL ??= 'postgresql://aina:aina@localhost:5432/aina_test';
process.env.JWT_SECRET ??= 'test-only-jwt-secret';
// Intentionally fake all-zeros test key (must be 64 hex chars).
process.env.ENCRYPTION_KEY ??=
  '0000000000000000000000000000000000000000000000000000000000000000';
process.env.LOG_LEVEL ??= 'silent';
