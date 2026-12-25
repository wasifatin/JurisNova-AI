/** @type {import('next').NextConfig} */
const nextConfig = {
  ...(process.env.STANDALONE_BUILD === "1" ? { output: "standalone" } : {}),
  images: { unoptimized: process.env.STANDALONE_BUILD === "1" },
  typescript: {
    ignoreBuildErrors: false,
  },
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: (process.env.API_ORIGIN || "http://127.0.0.1:8000") + "/api/v1/:path*",
      },
    ];
  },
};

export default nextConfig;
