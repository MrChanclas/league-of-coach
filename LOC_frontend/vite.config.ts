import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const pkg = JSON.parse(
  readFileSync(fileURLToPath(new URL('./package.json', import.meta.url)), 'utf-8'),
) as { version: string }

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const cfAnalyticsToken = loadEnv(mode, process.cwd(), 'VITE_').VITE_CF_ANALYTICS_TOKEN?.trim()

  return {
    plugins: [
      react(),
      {
        // Cloudflare Web Analytics (cookieless). Injected into index.html at
        // build time, and only when a token is set: dev and forks load nothing.
        name: 'cloudflare-web-analytics',
        transformIndexHtml: () =>
          cfAnalyticsToken
            ? [
                {
                  tag: 'script',
                  attrs: {
                    defer: true,
                    src: 'https://static.cloudflareinsights.com/beacon.min.js',
                    'data-cf-beacon': JSON.stringify({ token: cfAnalyticsToken }),
                  },
                  injectTo: 'body',
                },
              ]
            : [],
      },
    ],
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
  }
})
