import { defineConfig } from "prisma/config";

try {
  process.loadEnvFile();
} catch {
  // No .env file: the variables come from the environment (Docker, hosting).
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // `prisma generate` does not connect, so a missing URL must not break the install.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
