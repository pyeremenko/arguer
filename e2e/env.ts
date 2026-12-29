export const baseURL = "http://localhost:3100";
export const allowedEmail = "allowed@example.com";

// Next.js also reads .env.local, but values set here win. So a test never uses real keys.
export const testEnv = {
  AUTH_URL: baseURL,
  AUTH_SECRET: "test-secret-test-secret-test-secret-1234",
  AUTH_GOOGLE_ID: "test.apps.googleusercontent.com",
  AUTH_GOOGLE_SECRET: "test",
  ALLOWED_EMAILS: allowedEmail,
  DATABASE_URL: "postgres://nobody@127.0.0.1:1/none",
  OPENROUTER_API_KEY: "",
};
