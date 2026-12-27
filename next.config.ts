import type { NextConfig } from "next";

const config: NextConfig = {
  // The home directory may contain other lockfiles; pin the root to this project.
  turbopack: { root: import.meta.dirname },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      // Pastes are unlisted: keep them out of search engines.
      { source: "/p/:id", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    ];
  },
};

export default config;
