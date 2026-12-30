import { readFile, readdir, writeFile, rm } from 'node:fs/promises'
import { URL } from 'node:url'
import { render } from '../.prerender/entry-server.js'

const path = new URL('../dist/index.html', import.meta.url)
const assets = await readdir(new URL('../dist/assets/', import.meta.url))
const fontPreloads = [
  'unbounded-cyrillic-500-normal-',
  'golos-text-cyrillic-400-normal-',
]
  .map((prefix) => {
    const file = assets.find(
      (name) => name.startsWith(prefix) && name.endsWith('.woff2'),
    )
    if (!file) throw new Error(`Missing critical font: ${prefix}`)
    return `<link rel="preload" href="./assets/${file}" as="font" type="font/woff2" crossorigin>`
  })
  .join('\n')
const html = (await readFile(path, 'utf8')).replace(
  '</head>',
  `${fontPreloads}\n</head>`,
)
if (!html.includes('<div id="root"></div>'))
  throw new Error('Missing render target')
await writeFile(
  path,
  html.replace(
    '<div id="root"></div>',
    () => `<div id="root">${render()}</div>`,
  ),
)
await rm(new URL('../.prerender/', import.meta.url), {
  recursive: true,
  force: true,
})
