import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: '/r/:code', destination: '/annual-homeownership-review.html?token=:code' }];
  },
};

export default nextConfig;
