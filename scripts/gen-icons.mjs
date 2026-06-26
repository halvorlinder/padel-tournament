// Rasterize the app icon to the PNG sizes the PWA manifest + iOS need.
// Run with: node scripts/gen-icons.mjs
import { writeFile } from 'node:fs/promises'
import sharp from 'sharp'

// Full-bleed background so the icon works as a maskable icon (safe zone = center 80%).
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#0b3d2e"/>
  <circle cx="256" cy="256" r="150" fill="#d4f93a"/>
  <path d="M124 210 q132 56 264 0" fill="none" stroke="#0b3d2e" stroke-width="20" stroke-linecap="round"/>
  <path d="M124 302 q132 -56 264 0" fill="none" stroke="#0b3d2e" stroke-width="20" stroke-linecap="round"/>
</svg>`

const targets = [
  { file: 'public/pwa-192x192.png', size: 192 },
  { file: 'public/pwa-512x512.png', size: 512 },
  { file: 'public/apple-touch-icon.png', size: 180 },
]

for (const { file, size } of targets) {
  const png = await sharp(Buffer.from(svg)).resize(size, size).png().toBuffer()
  await writeFile(file, png)
  console.log(`wrote ${file} (${size}x${size})`)
}
