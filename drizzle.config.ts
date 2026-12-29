import { defineConfig } from "drizzle-kit";

// Only used to generate migrations. scripts/migrate.ts applies them.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
});
