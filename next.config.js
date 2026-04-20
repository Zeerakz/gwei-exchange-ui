// NOTE: PWA disabled - using custom minimal sw.js registered manually
// This prevents workbox from precaching 1000+ files causing retry loops

/** @type {import('next').NextConfig} */
const nextConfig = {
    // SECURITY FIX: Remove all env variables from here
    // Variables are automatically available via process.env in server-side code
    // Only NEXT_PUBLIC_* variables are exposed to the client (via env.mjs)

    // Remove publicRuntimeConfig - not needed with env.mjs validation
    // publicRuntimeConfig: {},

    // Remove env object entirely - SECURITY RISK!
    // Server-only variables (no NEXT_PUBLIC_ prefix) are accessed via process.env
    // Client-safe variables (NEXT_PUBLIC_ prefix) are handled by env.mjs
    // env: {},

    // Other Next.js configuration
    reactStrictMode: true,

    // Turbopack config (default bundler in Next.js 16 for dev)
    // Production build uses --webpack flag (see package.json scripts)
    turbopack: {
        resolveAlias: {
            // Node.js built-in modules: provide empty modules for browser/client builds
            // Required for Turnkey SDK packages that import these at top level
            fs: { browser: './src/lib/empty-module.ts' },
            net: { browser: './src/lib/empty-module.ts' },
            tls: { browser: './src/lib/empty-module.ts' },
        },
    },

    // Image optimization - allow external token logo domains
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 's2.coinmarketcap.com',
            },
            {
                protocol: 'https',
                hostname: 'assets.coingecko.com',
            },
            {
                protocol: 'https',
                hostname: 'raw.githubusercontent.com',
            },
            {
                protocol: 'https',
                hostname: 'placehold.co',
            },
        ],
    },

    // Webpack config for Turnkey v5.x ESM modules
    webpack: (config, { isServer }) => {
        if (!isServer) {
            // Transpile Turnkey packages to handle ESM exports
            config.resolve.fallback = {
                ...config.resolve.fallback,
                fs: false,
                net: false,
                tls: false,
                // @turnkey/core conditionally imports React Native modules (mobile storage, passkey stamper)
                // These are unused in web — stub them out to prevent build warnings
                '@turnkey/react-native-passkey-stamper': false,
                '@react-native-async-storage/async-storage': false,
                'react-native-keychain': false,
            }
        }

        // Add rule to handle @turnkey packages
        config.module.rules.push({
            test: /\.mjs$/,
            include: /node_modules/,
            type: 'javascript/auto',
        })

        return config
    },

    // Transpile Turnkey packages for ESM compatibility
    transpilePackages: [
        '@turnkey/sdk-browser',
        '@turnkey/sdk-react',
        '@turnkey/react-wallet-kit',
        '@turnkey/crypto',
        '@turnkey/encoding',
        '@turnkey/http',
        '@turnkey/viem',
        '@turnkey/wallet-stamper',
        '@peculiar/asn1-schema',
    ],

    // SECURITY: Add comprehensive security headers
    async headers() {
        return [
            {
                // Apply security headers to all routes
                source: '/:path*',
                headers: [
                    {
                        key: 'X-DNS-Prefetch-Control',
                        value: 'on'
                    },
                    {
                        key: 'Strict-Transport-Security',
                        value: 'max-age=63072000; includeSubDomains; preload'
                    },
                    {
                        key: 'X-Frame-Options',
                        value: 'SAMEORIGIN'
                    },
                    {
                        key: 'X-Content-Type-Options',
                        value: 'nosniff'
                    },
                    {
                        key: 'X-XSS-Protection',
                        value: '1; mode=block'
                    },
                    {
                        key: 'Referrer-Policy',
                        value: 'strict-origin-when-cross-origin'
                    },
                    {
                        key: 'Permissions-Policy',
                        value: 'camera=(), microphone=(), geolocation=()'
                    },
                    {
                        key: 'Content-Security-Policy',
                        value: [
                            "default-src 'self'",
                            "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://accounts.google.com https://appleid.cdn-apple.com https://connect.facebook.net",
                            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
                            "font-src 'self' https://fonts.gstatic.com data:",
                            "img-src 'self' data: blob: https: http:",
                            "connect-src 'self' https://api.gwei.exchange wss://api.gwei.exchange https://rpc.monad.xyz https://*.alchemy.com https://api.turnkey.com https://authproxy.turnkey.com https://*.turnkey.com https://accounts.google.com https://appleid.apple.com https://graph.facebook.com https://discord.com https://*.coinmarketcap.com",
                            "frame-src 'self' blob: https://accounts.google.com https://appleid.apple.com https://www.facebook.com https://discord.com",
                            "worker-src 'self' blob:",
                            "object-src 'none'",
                            "base-uri 'self'",
                            "form-action 'self'",
                            "frame-ancestors 'self'",
                        ].join('; ')
                    },
                ],
            },
            {
                // TradingView charting library - long cache (immutable bundles)
                source: '/static/charting_library/:path*',
                headers: [
                    {
                        key: 'Cache-Control',
                        value: 'public, max-age=31536000, immutable'
                    },
                ],
            },
            {
                // API routes with CORS
                source: '/api/:path*',
                headers: [
                    {
                        key: 'Access-Control-Allow-Credentials',
                        value: 'true'
                    },
                    {
                        key: 'Access-Control-Allow-Origin',
                        value: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
                    },
                    {
                        key: 'Access-Control-Allow-Methods',
                        value: 'GET, POST, PUT, DELETE, OPTIONS'
                    },
                    {
                        key: 'Access-Control-Allow-Headers',
                        value: 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
                    },
                ],
            },
        ]
    },
}

module.exports = nextConfig
