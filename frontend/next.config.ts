import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

/** `next dev` passes API calls to the backend, which must be running on port 8000. */
const development: NextConfig = {
  rewrites: async () => [
    { source: "/api/:path*", destination: "http://127.0.0.1:8000/api/:path*" },
  ],
};

const production: NextConfig = {
  // Static files in out/, served by the FastAPI backend.
  output: "export",
  // Emit /page/index.html rather than /page.html, which the backend can serve.
  trailingSlash: true,
};

export default function config(phase: string): NextConfig {
  return phase === PHASE_DEVELOPMENT_SERVER ? development : production;
}
