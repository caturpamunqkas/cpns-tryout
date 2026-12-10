import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    environment: "node",
    env: {
      DATABASE_URL: "file:./prisma/test.db",
      AUTH_SECRET: "test-secret",
    },
    include: ["src/**/*.test.ts"],
    hookTimeout: 30000,
    testTimeout: 30000,
    fileParallelism: false,
    maxWorkers: 1,
  },
});
