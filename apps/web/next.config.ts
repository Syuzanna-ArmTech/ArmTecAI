import type { NextConfig } from 'next';
import { apiOrigin } from './src/server/api-origin.mjs';
const config: NextConfig = {
  poweredByHeader: false,
  compress: true,
  images: { formats: ['image/avif', 'image/webp'] },
  distDir: process.env.ARMTEC_NEXT_DIST_DIR || '.next',
  async rewrites() {
    return {
      afterFiles: [
        {
          source: '/api/:path*',
          destination: `${apiOrigin()}/api/:path*`,
        },
      ],
    };
  },
  async headers() {
    return [
      {
        // These filenames are not hashed: revalidate after an hour, rather than
        // making future font/illustration corrections stale for a year.
        source: '/:asset(fonts|assets)/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=3600, must-revalidate' }],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Content-Security-Policy',
            // Next/React development diagnostics need eval; production does not.
            // The demo itself always uses its bounded AST interpreter.
            value: `default-src 'self'; script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`,
          },
        ],
      },
    ];
  },
};
export default config;
