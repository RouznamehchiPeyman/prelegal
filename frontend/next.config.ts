import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static files in out/, served by the FastAPI backend.
  output: "export",
  // Emit /page/index.html rather than /page.html, which the backend can serve.
  trailingSlash: true,
};

export default nextConfig;
