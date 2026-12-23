/**
 * Paraglide options, shared by the Vite plugin and `pnpm i18n`.
 * English is the base locale and the only one without a prefix; Arabic lives under /ar (Paraglide's default URL
 * patterns). Nothing looks at the browser's language or at cookies: a visitor sees English until they press the
 * switch.
 * @type {{ project: string, outdir: string, strategy: ['url', 'baseLocale'] }}
 */
export const i18n = {
  project: './project.inlang',
  outdir: './src/lib/paraglide',
  strategy: ['url', 'baseLocale'],
}
