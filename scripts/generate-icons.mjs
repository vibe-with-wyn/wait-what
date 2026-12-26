import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

// Minimal CRC32 + PNG encoder using built-in node:zlib (zero external image deps)
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function hexToRgba(hex, a = 255) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255, a];
}

function blendPixel(buf, width, height, x, y, r, g, b, alpha) {
  if (x < 0 || y < 0 || x >= width || y >= height || alpha <= 0) return;
  const idx = (y * width + x) * 4;
  const a = Math.min(1, alpha);
  const inv = 1 - a;
  buf[idx] = Math.round(r * a + buf[idx] * inv);
  buf[idx + 1] = Math.round(g * a + buf[idx + 1] * inv);
  buf[idx + 2] = Math.round(b * a + buf[idx + 2] * inv);
  buf[idx + 3] = 255;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}

function drawRoundedRect(buf, size, rx, ry, rw, rh, radius, color) {
  const [r, g, b] = color;
  const x0 = Math.max(0, Math.floor(rx - 2));
  const y0 = Math.max(0, Math.floor(ry - 2));
  const x1 = Math.min(size - 1, Math.ceil(rx + rw + 2));
  const y1 = Math.min(size - 1, Math.ceil(ry + rh + 2));

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const cx = Math.max(rx + radius, Math.min(rx + rw - radius, px));
      const cy = Math.max(ry + radius, Math.min(ry + rh - radius, py));
      const d = Math.hypot(px - cx, py - cy) - radius;
      const cov = Math.max(0, Math.min(1, 0.5 - d));
      if (cov > 0) blendPixel(buf, size, size, x, y, r, g, b, cov);
    }
  }
}

function drawStrokeSegment(buf, size, x1, y1, x2, y2, thickness, color) {
  const [r, g, b] = color;
  const half = thickness / 2;
  const pad = Math.ceil(half + 2);
  const minX = Math.max(0, Math.floor(Math.min(x1, x2) - pad));
  const maxX = Math.min(size - 1, Math.ceil(Math.max(x1, x2) + pad));
  const minY = Math.max(0, Math.floor(Math.min(y1, y2) - pad));
  const maxY = Math.min(size - 1, Math.ceil(Math.max(y1, y2) + pad));

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const d = distToSegment(x + 0.5, y + 0.5, x1, y1, x2, y2) - half;
      const cov = Math.max(0, Math.min(1, 0.5 - d));
      if (cov > 0) blendPixel(buf, size, size, x, y, r, g, b, cov);
    }
  }
}

function renderIcon(size, maskable = false) {
  const buf = Buffer.alloc(size * size * 4);
  const bg = hexToRgba('#111110');
  const frame = hexToRgba('#262420');
  const inkLight = hexToRgba('#F9F8F4');
  const persimmon = hexToRgba('#FF7849');

  // Fill background
  for (let i = 0; i < size * size; i++) {
    buf[i * 4] = bg[0];
    buf[i * 4 + 1] = bg[1];
    buf[i * 4 + 2] = bg[2];
    buf[i * 4 + 3] = 255;
  }

  const inset = maskable ? size * 0.16 : size * 0.08;
  const innerSize = size - inset * 2;
  const stroke = Math.max(2, size * 0.072);

  // Crisp subtle editorial inner border (architectural corners, no capsule)
  if (!maskable) {
    drawRoundedRect(buf, size, inset, inset, innerSize, innerSize, size * 0.14, frame);
    const borderW = Math.max(2, size * 0.014);
    drawRoundedRect(
      buf,
      size,
      inset + borderW,
      inset + borderW,
      innerSize - borderW * 2,
      innerSize - borderW * 2,
      size * 0.13,
      bg
    );
  }

  // Draw crisp architectural "W" mark on the left-center
  const s = (v) => inset + innerSize * v;
  const wTop = s(0.28);
  const wBot = s(0.71);
  const wMid = s(0.45);

  const p1 = [s(0.16), wTop];
  const p2 = [s(0.27), wBot];
  const p3 = [s(0.39), wMid];
  const p4 = [s(0.51), wBot];
  const p5 = [s(0.62), wTop];

  drawStrokeSegment(buf, size, p1[0], p1[1], p2[0], p2[1], stroke, inkLight);
  drawStrokeSegment(buf, size, p2[0], p2[1], p3[0], p3[1], stroke, inkLight);
  drawStrokeSegment(buf, size, p3[0], p3[1], p4[0], p4[1], stroke, inkLight);
  drawStrokeSegment(buf, size, p4[0], p4[1], p5[0], p5[1], stroke, inkLight);

  // Draw editorial "?" exclamation-question accent in Signal Persimmon on right
  const qx = s(0.79);
  drawStrokeSegment(buf, size, s(0.71), s(0.31), s(0.84), s(0.31), stroke * 0.92, persimmon);
  drawStrokeSegment(buf, size, s(0.84), s(0.31), s(0.84), s(0.47), stroke * 0.92, persimmon);
  drawStrokeSegment(buf, size, s(0.84), s(0.47), qx, s(0.51), stroke * 0.92, persimmon);
  drawStrokeSegment(buf, size, qx, s(0.51), qx, s(0.57), stroke * 0.92, persimmon);

  // Crisp square editorial period dot (zero sparkle, zero generic circle)
  const dotSize = stroke * 1.05;
  drawRoundedRect(
    buf,
    size,
    qx - dotSize / 2,
    s(0.68) - dotSize / 2,
    dotSize,
    dotSize,
    size * 0.015,
    persimmon
  );

  return encodePNG(size, size, buf);
}

const specs = [
  { file: 'icon-180.png', size: 180, maskable: false },
  { file: 'icon-192.png', size: 192, maskable: false },
  { file: 'icon-512.png', size: 512, maskable: false },
  { file: 'icon-512-maskable.png', size: 512, maskable: true },
];

for (const spec of specs) {
  const png = renderIcon(spec.size, spec.maskable);
  fs.writeFileSync(path.join(outDir, spec.file), png);
  console.log(`Generated public/icons/${spec.file} (${png.length} bytes)`);
}

// Also write crisp SVG favicon in public/favicon.svg
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <rect width="64" height="64" rx="10" fill="#111110"/>
  <rect x="3" y="3" width="58" height="58" rx="8" stroke="#262420" stroke-width="1.5"/>
  <path d="M12 20L18.5 44L25.5 29L32.5 44L39 20" stroke="#F9F8F4" stroke-width="4.5" stroke-linecap="square" stroke-linejoin="miter"/>
  <path d="M44 21H52V31L48.5 33.5V37" stroke="#FF7849" stroke-width="4.2" stroke-linecap="square" stroke-linejoin="miter"/>
  <rect x="46.2" y="41.5" width="4.6" height="4.6" rx="1" fill="#FF7849"/>
</svg>
`;
fs.writeFileSync(path.resolve(process.cwd(), 'public', 'favicon.svg'), svg);
console.log('Generated public/favicon.svg');
