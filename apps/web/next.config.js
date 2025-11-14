/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@gappy/core', '@gappy/db', '@gappy/ui'],
  experimental: {
    serverActions: true,
  },
};

module.exports = nextConfig;
