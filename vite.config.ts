import { defineConfig, type Plugin } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Vite dev-server middleware that rewrites root-level OIDC discovery paths
 * to the Better Auth handler. TanStack Start file-based routing ignores
 * dot-prefixed directories (`.well-known/`), so these paths are intercepted
 * here and forwarded to the oauth-provider endpoints under `/api/auth/`.
 *
 * Production uses the same rewrite in `scripts/serve.mjs`.
 */
function wellKnownRewrite(): Plugin {
  const REWRITES: Record<string, string> = {
    '/.well-known/openid-configuration':
      '/api/auth/.well-known/openid-configuration',
    '/.well-known/oauth-authorization-server':
      '/api/auth/.well-known/oauth-authorization-server',
    '/oauth2/end-session': '/api/auth/oauth2/end-session',
  }
  return {
    name: 'klui-well-known-rewrite',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url) {
          const url = new URL(req.url, 'http://localhost')
          const target = REWRITES[url.pathname]
          if (target) {
            req.url = target + url.search
          }
        }
        next()
      })
    },
  }
}

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  server: {
    port: 3004,
    host: '0.0.0.0',
  },
  plugins: [tailwindcss(), tanstackStart(), viteReact(), wellKnownRewrite()],
})
