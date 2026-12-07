// Génère les icônes PWA PNG (192, 512, maskable 512) sans dépendance.
// Logo : disque vert #0B5D4B, point or, arc or, repère blanc.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(OUT, { recursive: true });

const VERT = [0x0b, 0x5d, 0x4b, 0xff];
const OR = [0xf2, 0xb1, 0x34, 0xff];
const CREME = [0xfa, 0xf8, 0xf2, 0xff];
const TRANSPARENT = [0, 0, 0, 0];

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function render(size, maskable = false) {
  const scale = size / 48;
  const px = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / scale;
      const v = (y + 0.5) / scale;
      const i = (y * size + x) * 4;
      let color = TRANSPARENT;

      if (maskable || Math.hypot(u - 24, v - 24) <= 22) {
        color = VERT;
        // point or
        if (Math.hypot(u - 15, v - 32) <= 4) color = OR;
        // arc or : rayon ~12, angles 140°→322° (coordonnées écran, y vers le bas)
        const dx = u - 24;
        const dy = v - 24;
        const r = Math.hypot(dx, dy);
        const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
        const norm = ((ang % 360) + 360) % 360;
        if (r >= 10.5 && r <= 13.5 && norm >= 140 && norm <= 322) color = OR;
        // repère blanc + trou vert (centre ~31,13)
        if (Math.hypot(u - 31, v - 12.5) <= 4.2) color = CREME;
        if (Math.hypot(u - 31, v - 12.5) <= 1.9) color = VERT;
      }
      px[i] = color[0];
      px[i + 1] = color[1];
      px[i + 2] = color[2];
      px[i + 3] = color[3];
    }
  }

  // Scanlines : filtre 0 + RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  return png;
}

writeFileSync(join(OUT, 'icon-192.png'), render(192));
writeFileSync(join(OUT, 'icon-512.png'), render(512));
writeFileSync(join(OUT, 'icon-maskable-512.png'), render(512, true));
console.log('Icônes générées dans', OUT);
