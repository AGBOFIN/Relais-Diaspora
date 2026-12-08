// Génère les icônes PWA à partir du logo de marque fourni.
import { deflateSync, inflateSync } from 'node:zlib';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const OUT = join(PUBLIC, 'icons');
mkdirSync(OUT, { recursive: true });

const CREME = [0xfa, 0xf8, 0xf2, 0xff];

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

function decodeLogo() {
  const png = readFileSync(join(PUBLIC, 'logo-relais-diaspora.png'));
  let offset = 8;
  let width;
  let height;
  const compressed = [];

  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.toString('ascii', offset + 4, offset + 8);
    const data = png.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8 || data[9] !== 6 || data[12] !== 0) {
        throw new Error('Le logo doit être un PNG non entrelacé en RGBA 8 bits.');
      }
    } else if (type === 'IDAT') {
      compressed.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += length + 12;
  }

  if (!width || !height || compressed.length === 0) {
    throw new Error('Impossible de lire le fichier logo PNG.');
  }

  const stride = width * 4;
  const raw = inflateSync(Buffer.concat(compressed));
  const pixels = Buffer.alloc(height * stride);
  let sourceOffset = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[sourceOffset++];
    const rowOffset = y * stride;
    for (let x = 0; x < stride; x++) {
      const value = raw[sourceOffset++];
      const left = x >= 4 ? pixels[rowOffset + x - 4] : 0;
      const above = y > 0 ? pixels[rowOffset + x - stride] : 0;
      const upperLeft = y > 0 && x >= 4 ? pixels[rowOffset + x - stride - 4] : 0;
      let predictor = 0;
      if (filter === 1) predictor = left;
      else if (filter === 2) predictor = above;
      else if (filter === 3) predictor = Math.floor((left + above) / 2);
      else if (filter === 4) {
        const base = left + above - upperLeft;
        const distances = [Math.abs(base - left), Math.abs(base - above), Math.abs(base - upperLeft)];
        predictor =
          distances[0] <= distances[1] && distances[0] <= distances[2]
            ? left
            : distances[1] <= distances[2]
              ? above
              : upperLeft;
      } else if (filter !== 0) {
        throw new Error(`Filtre PNG non pris en charge : ${filter}`);
      }
      pixels[rowOffset + x] = (value + predictor) & 0xff;
    }
  }
  return { width, height, pixels };
}

function sample(logo, x, y, channel) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(x0 + 1, logo.width - 1);
  const y1 = Math.min(y0 + 1, logo.height - 1);
  const fx = x - x0;
  const fy = y - y0;
  const top =
    logo.pixels[(y0 * logo.width + x0) * 4 + channel] * (1 - fx) +
    logo.pixels[(y0 * logo.width + x1) * 4 + channel] * fx;
  const bottom =
    logo.pixels[(y1 * logo.width + x0) * 4 + channel] * (1 - fx) +
    logo.pixels[(y1 * logo.width + x1) * 4 + channel] * fx;
  return top * (1 - fy) + bottom * fy;
}

function render(size, logo, maskable = false) {
  const logoSize = size * (maskable ? 0.62 : 0.8);
  const inset = (size - logoSize) / 2;
  const px = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      px[i] = CREME[0];
      px[i + 1] = CREME[1];
      px[i + 2] = CREME[2];
      px[i + 3] = 0xff;
      const logoX = (x + 0.5 - inset) / logoSize;
      const logoY = (y + 0.5 - inset) / logoSize;
      if (logoX < 0 || logoX >= 1 || logoY < 0 || logoY >= 1) continue;

      const sourceX = logoX * logo.width - 0.5;
      const sourceY = logoY * logo.height - 0.5;
      const clampedX = Math.max(0, Math.min(logo.width - 1, sourceX));
      const clampedY = Math.max(0, Math.min(logo.height - 1, sourceY));
      const alpha = sample(logo, clampedX, clampedY, 3) / 0xff;
      for (let channel = 0; channel < 3; channel++) {
        const color = sample(logo, clampedX, clampedY, channel);
        px[i + channel] = Math.round(color * alpha + CREME[channel] * (1 - alpha));
      }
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

const logo = decodeLogo();
writeFileSync(join(OUT, 'icon-192.png'), render(192, logo));
writeFileSync(join(OUT, 'icon-512.png'), render(512, logo));
writeFileSync(join(OUT, 'icon-maskable-512.png'), render(512, logo, true));
console.log('Icônes générées dans', OUT);
