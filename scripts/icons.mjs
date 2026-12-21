// Draws the app icons in public/ from the boot logo: white boot on night blue.
//   bun scripts/icons.mjs
// The results are committed – run this again only when the logo or the colour changes.
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp' // comes with vite-imagetools
import { BOOT_PATH, BOOT_VIEWBOX } from '../src/components/brand/brand-paths.js'

const BACKGROUND = '#0b1838' // --c-night
const [bootX, bootY, bootSize] = BOOT_VIEWBOX.split(' ').map(Number)
const target = (name) => fileURLToPath(new URL(`../public/${name}`, import.meta.url))

/**
 * `share`: boot height as part of the icon, `radius`: corner radius as part of the icon,
 * `bold`: extra line width – the thin lines of the logo vanish in a browser tab.
 */
function icon({ share, radius = 0, bold = '' }) {
  const scale = (64 * share) / bootSize
  const offset = (64 - 64 * share) / 2
  const x = (offset - bootX * scale).toFixed(3)
  const y = (offset - bootY * scale).toFixed(3)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">` +
    (bold && `<style>${bold}{path{stroke:#fff;stroke-width:4}}</style>`) +
    `<rect width="64" height="64" rx="${64 * radius}" fill="${BACKGROUND}"/>` +
    `<path transform="translate(${x} ${y}) scale(${scale.toFixed(5)})" d="${BOOT_PATH}" fill="#fff"/></svg>`
  )
}

const png = (svg, size) =>
  sharp(Buffer.from(svg), { density: (72 * size) / 64 })
    .resize(size, size)
    .png({ compressionLevel: 9, palette: true })
    .toBuffer()

/** .ico container around PNG images (understood by everything since Windows Vista). */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length)
  header.writeUInt16LE(1, 2) // type: icon
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  images.forEach(({ size, data }, i) => {
    const entry = 6 + 16 * i
    header.writeUInt8(size, entry)
    header.writeUInt8(size, entry + 1)
    header.writeUInt16LE(1, entry + 4) // colour planes
    header.writeUInt16LE(32, entry + 6) // bits per pixel
    header.writeUInt32LE(data.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += data.length
  })
  return Buffer.concat([header, ...images.map(({ data }) => data)])
}

const large = icon({ share: 0.72, radius: 0.16 })
const tab = icon({ share: 0.78, radius: 0.16, bold: '@media (max-width:40px)' })
const tabBold = icon({ share: 0.78, radius: 0.16, bold: '@media all' })
const square = icon({ share: 0.66 }) // iOS rounds the corners itself
const maskable = icon({ share: 0.52 }) // Android may crop everything outside the middle 80 %

await writeFile(target('favicon.svg'), `${tab}\n`)
await writeFile(
  target('favicon.ico'),
  ico(
    await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(tabBold, size) }))),
  ),
)
await writeFile(target('apple-touch-icon.png'), await png(square, 180))
await writeFile(target('icon-192.png'), await png(large, 192))
await writeFile(target('icon-512.png'), await png(large, 512))
await writeFile(target('icon-maskable-512.png'), await png(maskable, 512))
