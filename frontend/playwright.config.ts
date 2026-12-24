import { defineConfig } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: `http://localhost:${PORT}` },
  webServer: {
    command: `npm run build && npm start -- --port ${PORT}`,
    port: PORT,
    timeout: 180_000,
  },
});
