/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Mantine ships ESM; nothing special required for Next 16 App Router.
  experimental: {
    optimizePackageImports: ['@mantine/core', '@mantine/hooks'],
  },
};

export default nextConfig;
