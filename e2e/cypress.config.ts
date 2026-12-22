import { defineConfig } from "cypress";

export default defineConfig({
  e2e: {
    baseUrl: process.env.CYPRESS_BASE_URL ?? "http://localhost:5173",
    supportFile: "cypress/support/e2e.ts",
    video: false,
    // The API itself (not through Vite), for test-only routes.
    expose: { apiUrl: process.env.API_URL ?? "http://127.0.0.1:3000" },
  },
});
