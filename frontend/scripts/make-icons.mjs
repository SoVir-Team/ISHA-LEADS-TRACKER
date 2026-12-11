// Renders the app icons and iPhone/iPad launch screens from the master artwork in brand/.
// Run after changing anything in brand/:  npm run icons -w frontend
import sharp from 'sharp'
import { mkdirSync, readFileSync } from 'node:fs'
import { splashScreens } from '../src/lib/splashScreens.js'

const brand = (f) => readFileSync(new URL(`../brand/${f}`, import.meta.url))
const pub = (f) => new URL(`../public/${f}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const IVORY = '#faf7f0'

async function png(svg, size, file) {
  await sharp(svg, { density: 300 }).resize(size, size).png({ compressionLevel: 9 }).toFile(pub(file))
  console.log('  ', file)
}

console.log('Icons')
await png(brand('icon.svg'), 512, 'pwa-512x512.png')
await png(brand('icon.svg'), 192, 'pwa-192x192.png')
await png(brand('icon.svg'), 180, 'apple-touch-icon.png') // iOS rounds the corners itself
await png(brand('icon-maskable.svg'), 512, 'maskable-512x512.png') // Android crops to its own shape
await png(brand('icon-small.svg'), 64, 'favicon-64.png')

console.log('Launch screens')
mkdirSync(pub('splash'), { recursive: true })
const mark = brand('splash-mark.svg')
for (const [href] of splashScreens) {
  const [w, h] = href.match(/(\d+)x(\d+)/).slice(1).map(Number)
  const size = Math.round(Math.min(w, h) * 0.56)
  const art = await sharp(mark, { density: 72 * (size / 1000) * 4 }).resize(size, size).png().toBuffer()
  // The mark's ink sits a little below its canvas centre, so lift it to sit optically centred.
  const top = Math.round((h - size) / 2 - size * 0.075)
  await sharp({ create: { width: w, height: h, channels: 3, background: IVORY } })
    .composite([{ input: art, left: Math.round((w - size) / 2), top }])
    .png({ compressionLevel: 9 })
    .toFile(pub(href.slice(1)))
}
console.log(`   ${splashScreens.length} screens`)
