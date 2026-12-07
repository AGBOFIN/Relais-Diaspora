// Génère les icônes PWA PNG (192, 512, maskable 512) sans dépendance :
// fond slate-900, lettre « R » blanche en bitmap 5×7, padding safe-zone
// pour la variante maskable. Usage : node scripts/gen-pwa-icons.mjs
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')

// --- PNG minimal (IHDR + IDAT + IEND, filter 0 par scanline) ---
const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1)
    raw[row] = 0 // filter None
    rgba.copy(raw, row + 1, y * size * 4, (y + 1) * size * 4)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// --- Dessin ---
const BG = [15, 23, 42, 255] // slate-900 (#0f172a)
const FG = [248, 250, 252, 255] // slate-50

// Lettre « R » en bitmap 5×7
const GLYPH = [
  '11110',
  '10001',
  '10001',
  '11110',
  '10100',
  '10010',
  '10001',
]

function render(size, glyphRatio) {
  const px = Buffer.alloc(size * size * 4)
  for (let i = 0; i < size * size; i++) px.set(BG, i * 4)

  // Glyphe centré, hauteur = size * glyphRatio
  const glyphH = Math.round(size * glyphRatio)
  const cell = Math.round(glyphH / 7)
  const glyphW = cell * 5
  const ox = Math.round((size - glyphW) / 2)
  const oy = Math.round((size - glyphH) / 2)

  for (let gy = 0; gy < 7; gy++) {
    for (let gx = 0; gx < 5; gx++) {
      if (GLYPH[gy][gx] !== '1') continue
      for (let dy = 0; dy < cell; dy++) {
        for (let dx = 0; dx < cell; dx++) {
          const x = ox + gx * cell + dx
          const y = oy + gy * cell + dy
          if (x >= 0 && x < size && y >= 0 && y < size) px.set(FG, (y * size + x) * 4)
        }
      }
    }
  }
  return png(size, px)
}

// Icônes classiques : glyphe ~55 % — maskable : ~42 % (safe zone 80 %).
writeFileSync(join(OUT, 'pwa-192.png'), render(192, 0.55))
writeFileSync(join(OUT, 'pwa-512.png'), render(512, 0.55))
writeFileSync(join(OUT, 'pwa-maskable-512.png'), render(512, 0.42))
console.log('Icônes écrites dans', OUT)
