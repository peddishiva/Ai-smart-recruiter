/** @type {import('next').NextConfig} */
module.exports = {
  devIndicators: false,
  serverExternalPackages: [
    'pdfjs-dist',
    'word-extractor',
    'yauzl',
    'saxes',
    'onnxruntime-node',
    '@huggingface/tokenizers',
  ],
  outputFileTracingIncludes: {
    '/api/jobs/**': [
      './src/server/engine/*.mjs',
      './node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',
      './node_modules/@tesseract.js-data/eng/**',
      './node_modules/tesseract.js/**',
      './node_modules/tesseract.js-core/**',
      './node_modules/@napi-rs/canvas*/**',
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
          },
        ],
      },
    ];
  },
};
