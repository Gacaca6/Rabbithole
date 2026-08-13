/**
 * Generates apple-touch-startup-image PNGs.
 *
 * iOS only shows a native launch image when a <link> exists whose media query
 * matches the device *exactly* — there is no scaling fallback, you get a blank
 * screen instead. So each supported device needs its own file, in each colour
 * scheme. Backgrounds are flat (no gradient) so these compress to a few KB.
 *
 * Run with: npm run splash
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const outDir = fileURLToPath(new URL('../public/splash/', import.meta.url))
const iconPath = fileURLToPath(new URL('../public/icons/icon.svg', import.meta.url))

/** width/height in CSS px, plus device pixel ratio. Portrait only — the app is portrait-locked. */
const DEVICES = [
  { w: 375, h: 667, dpr: 2, name: 'iphone-se' },
  { w: 414, h: 736, dpr: 3, name: 'iphone-8-plus' },
  { w: 375, h: 812, dpr: 3, name: 'iphone-x' },
  { w: 414, h: 896, dpr: 2, name: 'iphone-xr' },
  { w: 414, h: 896, dpr: 3, name: 'iphone-xs-max' },
  { w: 390, h: 844, dpr: 3, name: 'iphone-12' },
  { w: 428, h: 926, dpr: 3, name: 'iphone-12-pro-max' },
  { w: 393, h: 852, dpr: 3, name: 'iphone-14-pro' },
  { w: 430, h: 932, dpr: 3, name: 'iphone-14-pro-max' },
  { w: 402, h: 874, dpr: 3, name: 'iphone-16-pro' },
  { w: 440, h: 956, dpr: 3, name: 'iphone-16-pro-max' },
]

const SCHEMES = [
  { id: 'dark', bg: { r: 0, g: 0, b: 0, alpha: 1 } },
  { id: 'light', bg: { r: 255, g: 255, b: 255, alpha: 1 } },
]

await mkdir(outDir, { recursive: true })

const links = []

for (const device of DEVICES) {
  const width = device.w * device.dpr
  const height = device.h * device.dpr
  // The icon occupies a quarter of the narrow edge, centred.
  const iconSize = Math.round(width * 0.26)

  for (const scheme of SCHEMES) {
    const icon = await sharp(iconPath, { density: 400 })
      .resize(iconSize, iconSize)
      .png()
      .toBuffer()

    const png = await sharp({
      create: { width, height, channels: 4, background: scheme.bg },
    })
      .composite([
        {
          input: icon,
          top: Math.round(height / 2 - iconSize / 2),
          left: Math.round(width / 2 - iconSize / 2),
        },
      ])
      .png({ compressionLevel: 9, palette: true })
      .toBuffer()

    const file = `${device.name}-${scheme.id}.png`
    await writeFile(`${outDir}${file}`, png)

    links.push(
      `    <link rel="apple-touch-startup-image" href="/splash/${file}" ` +
        `media="(prefers-color-scheme: ${scheme.id}) and (device-width: ${device.w}px) and ` +
        `(device-height: ${device.h}px) and (-webkit-device-pixel-ratio: ${device.dpr}) and ` +
        `(orientation: portrait)" />`,
    )
    console.log(`  ${file}  ${width}x${height}  ${(png.length / 1024).toFixed(1)}kB`)
  }
}

console.log('\nPaste these into index.html:\n')
console.log(links.join('\n'))
