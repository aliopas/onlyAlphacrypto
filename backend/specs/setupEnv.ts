/**
 * Minimal environment for the test run.
 *
 * src/config/env.ts exits the process when a required variable is missing, which used to
 * take the whole suite down before a single assertion ran. These are placeholders: the unit
 * tests here only touch pure functions, nothing connects to Postgres, Redis or a model.
 */
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ||= 'postgresql://user:pass@localhost:5432/onlyalpha_test';
process.env.JWT_SECRET ||= 'test-only-secret-that-is-long-enough-32';
process.env.OPENROUTER_API_KEY ||= 'test-openrouter-key';
process.env.MORALIS_API_KEY ||= 'test-moralis-key';
process.env.GLM_API_KEY ||= 'test-glm-key';
process.env.BINNS_SECRET_KEY ||= 'test-binns-secret';
process.env.BINNS_API_KEY ||= 'test-binns-key';
