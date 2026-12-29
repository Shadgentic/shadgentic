import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Workspace TypeScript packages used in the browser (the shared token engine).
  transpilePackages: ["@shadgentic/explorer", "@shadgentic/tokens"],
  partialPrefetching: true,
  // The components page moved into the documentation.
  // Each component, pattern and AI Element page as Markdown, at its own address plus .md.
  async rewrites() {
    return [
      { source: "/docs/components/:slug.md", destination: "/md/components/:slug" },
      { source: "/docs/patterns/:slug.md", destination: "/md/patterns/:slug" },
    ]
  },
  async redirects() {
    return [{ source: "/components", destination: "/docs/components", permanent: true }]
  },
  // Turbopack's filesystem cache served stylesheets from before globals.css changed, in development and in
  // Vercel builds (which keep .next/cache): the site's own theme values, the stage shadow and the beam went
  // missing in production. Without it every build compiles the stylesheet from the current file.
  experimental: {
    turbopackFileSystemCacheForDev: false,
    turbopackFileSystemCacheForBuild: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
