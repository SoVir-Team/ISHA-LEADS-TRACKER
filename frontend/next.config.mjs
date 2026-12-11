// Static export: Netlify serves plain files from out/, and /api/* goes to the
// existing Express function (see netlify.toml). No server runtime needed.
const isDev = process.env.NODE_ENV !== 'production'

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  images: { unoptimized: true },
  reactStrictMode: true,
  trailingSlash: true, // pages export as folder/index.html, so /leads/new and /leads/new/ both work
  // During `next dev`, forward API calls to the local Express server (ignored by the static export).
  ...(isDev && {
    async rewrites() {
      return [{ source: '/api/:path*', destination: 'http://localhost:5000/api/:path*' }]
    },
  }),
}

export default nextConfig
