import { paraglideVitePlugin } from '@inlang/paraglide-js'
import { sveltekit } from '@sveltejs/kit/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'
import { i18n } from './i18n.config.js'

export default defineConfig({
  plugins: [tailwindcss(), sveltekit(), paraglideVitePlugin(i18n)],
  server: { port: 3015, strictPort: true },
  preview: { port: 3015, strictPort: true },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
