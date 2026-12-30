import { copyFileSync, mkdirSync } from 'node:fs'
mkdirSync('dist/catalog', { recursive: true })
for (const name of ['tools', 'lessons'])
  copyFileSync('data/' + name + '.json', 'dist/catalog/' + name + '.json')
