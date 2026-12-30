import { build } from 'esbuild'
import {
  mkdirSync,
  copyFileSync,
  readdirSync,
  existsSync,
  readFileSync,
} from 'node:fs'
import { gzipSync } from 'node:zlib'
mkdirSync('dist', { recursive: true })
for (const f of readdirSync('static')) copyFileSync('static/' + f, 'dist/' + f)
copyFileSync('data/catalog.json', 'dist/catalog.json')
const opts = { bundle: true, minify: true, charset: 'utf8' }
await build({
  ...opts,
  entryPoints: ['server/main.ts'],
  platform: 'node',
  format: 'esm',
  target: 'node22',
  outfile: 'dist/server.mjs',
})
if (!process.argv.includes('--only-server'))
  await build({
    ...opts,
    entryPoints: ['src/main.tsx'],
    jsx: 'automatic',
    define: {
      __CATALOG_PACK__: JSON.stringify(
        existsSync('data/extension.json')
          ? gzipSync(readFileSync('data/extension.json'), {
              level: 7,
            }).toString('base64')
          : '',
      ),
    },
    target: 'chrome116',
    outfile: 'dist/atlas.js',
  })
