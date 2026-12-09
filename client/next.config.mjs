/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  reactCompiler: true,
  async rewrites() {
    const backendOrigin = (
      process.env.BACKEND_ORIGIN ||
      process.env.NEXT_PUBLIC_BACKEND_ORIGIN ||
      'https://server-jhza.vercel.app'
    ).replace(/\/+$/, '');

    return [
      {
        source: '/api/:path*',
        destination: `${backendOrigin}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
