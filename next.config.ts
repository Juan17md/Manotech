import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  allowedDevOrigins: ['192.168.5.223', '100.71.35.40'],
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
