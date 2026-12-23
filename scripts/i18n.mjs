// Compiles the messages into src/lib/paraglide with the same options as the Vite plugin, for the tools that do
// not run Vite (svelte-check, eslint). `pnpm dev` and `pnpm build` compile on their own.
import { compile } from '@inlang/paraglide-js'
import { i18n } from '../i18n.config.js'

await compile(i18n)
