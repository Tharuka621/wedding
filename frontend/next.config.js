/** @type {import('next').NextConfig} */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const path = require('node:path');

const nextConfig = {
  turbopack: {
    root: path.resolve(__dirname),
  },
  // The MySQL driver uses Node.js networking and loads files at run time, so it is not bundled.
  serverExternalPackages: ['mysql2'],
};

module.exports = nextConfig;
