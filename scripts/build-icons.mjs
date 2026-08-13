/**
 * Rasterises public/icons/icon.svg into every icon the web, iOS and Android
 * ask for. Run with: npm run icons
 */
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import pngToIco from 'png-to-ico'

const iconsDir = fileURLToPath(new URL('../public/icons/', import.meta.url))
const publicDir = fileURLToPath(new URL('../public/', import.meta.url))
const svg = await readFile(`${iconsDir}icon.svg`)

const BACKGROUND = { r: 7, g: 7, b: 12, alpha: 1 }

async function render(size) {
  return sharp(svg, { density: 400 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer()
}

async function write(size, name, dir = iconsDir) {
  const png = await render(size)
  await writeFile(`${dir}${name}`, png)
  console.log(`  ${name}  ${size}x${size}  ${(png.length / 1024).toFixed(1)}kB`)
  return png
}

/**
 * Maskable icons get cropped to a circle by Android launchers, so the artwork
 * has to sit inside the middle 80% with the background carrying the rest.
 */
async function writeMaskable(size, name) {
  const inner = Math.round(size * 0.68)
  const pad = Math.round((size - inner) / 2)
  const art = await sharp(svg, { density: 400 }).resize(inner, inner).png().toBuffer()
  const png = await sharp({
    create: { width: size, height: size, channels: 4, background: BACKGROUND },
  })
    .composite([{ input: art, top: pad, left: pad }])
    .png({ compressionLevel: 9 })
    .toBuffer()
  await writeFile(`${iconsDir}${name}`, png)
  console.log(`  ${name}  ${size}x${size} (maskable)  ${(png.length / 1024).toFixed(1)}kB`)
}

console.log('Building icons…')

// Browser favicons
await write(16, 'favicon-16.png')
await write(32, 'favicon-32.png')
await write(48, 'favicon-48.png')

// PWA manifest
await write(192, 'icon-192.png')
await write(256, 'icon-256.png')
await write(384, 'icon-384.png')
await write(512, 'icon-512.png')
await writeMaskable(192, 'icon-192-maskable.png')
await writeMaskable(512, 'icon-512-maskable.png')

/*
 * iOS Home Screen. 180 is the current iPhone size; 152 and 167 cover iPad and
 * iPad Pro. iOS composites these onto its own rounded-rect mask and does NOT
 * respect transparency — it fills transparent pixels with black — so the
 * source already has an opaque background.
 */
await write(120, 'apple-touch-icon-120.png')
await write(152, 'apple-touch-icon-152.png')
await write(167, 'apple-touch-icon-167.png')
await write(180, 'apple-touch-icon.png')

// favicon.ico at the site root, where legacy browsers look for it unprompted.
const ico = await pngToIco([
  await render(16),
  await render(32),
  await render(48),
])
await writeFile(`${publicDir}favicon.ico`, ico)
console.log(`  favicon.ico  16/32/48  ${(ico.length / 1024).toFixed(1)}kB`)

console.log('Done.')
