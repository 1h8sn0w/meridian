import { defineConfig, loadEnv } from 'vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { sitemap } from './sitemap.ts'

export default defineConfig(({ mode }) => {
  const stack =
    loadEnv(mode, process.cwd(), 'STACK_').STACK_URL || 'http://localhost'
  return {
    envPrefix: ['PUBLIC_', 'BUILD_COMMIT', 'BUILD_VERSION'],
    optimizeDeps: { exclude: ['@powersync/web'] },
    worker: { format: 'es' },
    server: {
      proxy: {
        '^/(auth|rest|sync)/': {
          target: stack,
          changeOrigin: true,
          secure: false,
          headers: { origin: stack },
        },
      },
    },
    plugins: [
      tanstackRouter({ target: 'react', autoCodeSplitting: true }),
      tailwindcss(),
      viteReact(),
      sitemap(),
    ],
  }
})
