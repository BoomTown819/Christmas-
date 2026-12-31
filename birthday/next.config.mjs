/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Birthday lists now live inside Our Christmas. Old links keep working by forwarding there.
  async redirects() {
    const home = 'https://our-christmas-khaki.vercel.app';
    return [
      { source: '/b/:slug', destination: `${home}/birthday/b/:slug`, permanent: false },
      { source: '/my-list', destination: `${home}/birthday`, permanent: false },
      { source: '/start', destination: `${home}/login?next=/birthday`, permanent: false },
      { source: '/', destination: `${home}/?tab=birthday`, permanent: false },
      { source: '/:path((?!_next|icon|apple-touch|manifest).*)', destination: `${home}/?tab=birthday`, permanent: false },
    ];
  },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Frame-Options', value: 'DENY' },
      ],
    }];
  },
};
export default nextConfig;
