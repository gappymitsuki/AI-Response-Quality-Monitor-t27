/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@gappy/core', '@gappy/db', '@gappy/ui'],
};

module.exports = nextConfig;
