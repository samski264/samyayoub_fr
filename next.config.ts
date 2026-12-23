import type { NextConfig } from "next";

const glslLoader = require.resolve("./glsl-loader.cjs");

const nextConfig: NextConfig = {
  reactStrictMode: false,
  turbopack: {
    rules: {
      "*.glsl": {
        loaders: [glslLoader],
        as: "*.js",
      },
    },
  },
  webpack(config) {
    config.module.rules.push({
      test: /\.glsl$/,
      type: "asset/source",
    });
    return config;
  },
  // Route navigations run React's <ViewTransition> (home ↔ standard + / Immatis).
  experimental: {
    viewTransition: true,
  },
  // Dev server opened from a phone on the local network.
  allowedDevOrigins: ["192.168.1.25", "10.0.0.199"],
  async rewrites() {
    return [
      {
        source: "/assets/:path*",
        destination: "/archives/assets/:path*",
      },
    ];
  },
  // Static media (images + clips) is content-stable, so cache it aggressively.
  // This guarantees each file is fetched once and reused for every repeated
  // instance in the marquees, instead of revalidating on each re-display
  // (the default for /public is `max-age=0`).
  async headers() {
    return [
      {
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/video/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
