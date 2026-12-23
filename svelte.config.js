import adapter from '@sveltejs/adapter-vercel'
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte'

/**
 * The API origin the browser opens the live stream on. It is read when the app is built, so that the
 * Content-Security-Policy lets the page talk to it and to nothing else.
 */
function apiOrigin() {
  try {
    return process.env.PUBLIC_API_URL ? new URL(process.env.PUBLIC_API_URL).origin : ''
  } catch {
    return ''
  }
}
const api = apiOrigin()

/**
 * adapter-vercel copies the server's node_modules as symlinks, which Windows allows only in Developer Mode. On a
 * Windows machine outside Vercel the build stops after the app itself, which is all `vite preview` needs.
 * Vercel and CI build on Linux and get the real adapter.
 * @type {import('@sveltejs/kit').Adapter}
 */
const previewOnly = { name: 'preview-only', adapt: () => {} }

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: process.platform === 'win32' && !process.env.VERCEL ? previewOnly : adapter(),
    csp: {
      mode: 'auto',
      directives: {
        'default-src': ['self'],
        // zxing-wasm compiles its WebAssembly module in the page when the phone has no BarcodeDetector.
        'script-src': ['self', 'wasm-unsafe-eval'],
        'style-src': ['self', 'unsafe-inline'],
        'img-src': ['self', 'data:', 'blob:'],
        'font-src': ['self'],
        'connect-src': api ? ['self', api] : ['self'],
        'media-src': ['self', 'blob:'],
        'worker-src': ['self', 'blob:'],
        'manifest-src': ['self'],
        'frame-ancestors': ['none'],
        'base-uri': ['none'],
        'form-action': ['self'],
        'object-src': ['none'],
      },
    },
  },
}

export default config
