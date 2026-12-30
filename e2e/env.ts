export const baseURL = "http://localhost:3100";
export const allowedEmail = "allowed@example.com";
export const strangerEmail = "stranger@example.com";
/** A user can run only one debate at a time, so every test gets its own user. */
export const testerEmails = Array.from({ length: 2000 }, (_, i) => `tester-${i}@example.com`);
/** Has a discussion with broken data, so its page fails. */
export const brokenEmail = "broken@example.com";
export const databasePort = 3102;
export const openRouterPort = 3101;

// Next.js also reads .env.local, but values set here win. So a test never uses real keys.
export const testEnv = {
  AUTH_URL: baseURL,
  AUTH_SECRET: "test-secret-test-secret-test-secret-1234",
  AUTH_GOOGLE_ID: "test.apps.googleusercontent.com",
  AUTH_GOOGLE_SECRET: "test",
  ALLOWED_EMAILS: [allowedEmail, strangerEmail, brokenEmail, ...testerEmails].join(","),
  DATABASE_URL: `postgres://postgres:postgres@127.0.0.1:${databasePort}/postgres?sslmode=disable`,
  // The database in memory has one session for all connections, so they must not overlap.
  DATABASE_POOL_SIZE: "1",
  OPENROUTER_API_KEY: "test-openrouter-key",
  OPENROUTER_BASE_URL: `http://127.0.0.1:${openRouterPort}`,
};
