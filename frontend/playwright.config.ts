import { defineConfig } from "@playwright/test";

const PORT = 3100;
/** Set this to test an app that is already running, such as the Docker container. */
const RUNNING_APP = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: RUNNING_APP ?? `http://127.0.0.1:${PORT}` },
  webServer: RUNNING_APP
    ? undefined
    : {
        command: `npm run build && uv run --directory ../backend uvicorn app.main:create_app --factory --port ${PORT}`,
        url: `http://127.0.0.1:${PORT}/api/health`,
        // The blank key overrides .env, so tests can never call the real AI.
        env: { PRELEGAL_DB_PATH: "data/e2e.db", OPENAI_API_KEY: "" },
        timeout: 180_000,
      },
});
