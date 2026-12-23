import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../public');
fs.mkdirSync(publicDir, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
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
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function blend(dst, r, g, b, a) {
  const alpha = clamp01(a);
  const inv = 1 - alpha;
  dst[0] = dst[0] * inv + r * alpha;
  dst[1] = dst[1] * inv + g * alpha;
  dst[2] = dst[2] * inv + b * alpha;
  dst[3] = 255;
}

// Signed distance to a rounded box centered at (cx, cy) with half-extents (bx, by) and radius r
function sdRoundBox(x, y, cx, cy, bx, by, r) {
  const qx = Math.abs(x - cx) - bx + r;
  const qy = Math.abs(y - cy) - by + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

// Signed distance to a clean geometric letter "B" normalized around (0, 0) in [-1, 1]
function sdLetterB(nx, ny) {
  // Left vertical stem
  const stem = sdRoundBox(nx, ny, -0.26, 0, 0.14, 0.52, 0.04);
  // Top bowl outer - inner
  const topOuter = sdRoundBox(nx, ny, 0.02, -0.25, 0.34, 0.27, 0.24);
  const topInner = sdRoundBox(nx, ny, 0.02, -0.25, 0.14, 0.10, 0.08);
  const topBowl = Math.max(topOuter, -topInner);
  // Bottom bowl outer - inner (slightly wider)
  const botOuter = sdRoundBox(nx, ny, 0.05, 0.23, 0.37, 0.29, 0.25);
  const botInner = sdRoundBox(nx, ny, 0.04, 0.23, 0.16, 0.11, 0.09);
  const botBowl = Math.max(botOuter, -botInner);

  return Math.min(stem, topBowl, botBowl);
}

function renderIcon(size, maskable = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const scale = maskable ? 0.78 : 1.0;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const u = (px + 0.5) / size; // 0..1
      const v = (py + 0.5) / size;

      // Warm cream gradient background
      const t = clamp01((u + v) * 0.5);
      const pixel = [
        255 * (1 - t) + 253 * t,
        251 * (1 - t) + 233 * t,
        242 * (1 - t) + 201 * t,
        255,
      ];

      // Transform into icon coordinates centered at (0.5, 0.5)
      const cx = (u - 0.5) / scale + 0.5;
      const cy = (v - 0.5) / scale + 0.5;
      const aa = 1.6 / (size * scale);

      // Decorative corner balls
      const corners = [
        { x: 0.21, y: 0.22, r: 0.068, rgb: [245, 158, 11] },
        { x: 0.79, y: 0.23, r: 0.058, rgb: [42, 157, 143] },
        { x: 0.22, y: 0.79, r: 0.054, rgb: [37, 99, 235] },
        { x: 0.79, y: 0.78, r: 0.068, rgb: [147, 51, 234] },
      ];
      for (const c of corners) {
        const d = Math.hypot(cx - c.x, cy - c.y) - c.r;
        const a = 1 - smoothstep(-aa, aa, d);
        if (a > 0) blend(pixel, c.rgb[0], c.rgb[1], c.rgb[2], a * 0.92);
      }

      // Soft drop shadow under main ball
      const dShadow = Math.hypot(cx - 0.5, cy - 0.53) - 0.335;
      const shadowA = (1 - smoothstep(-0.04, 0.05, dShadow)) * 0.18;
      if (shadowA > 0) blend(pixel, 24, 40, 66, shadowA);

      // Main 3D red Bingo ball
      const dBall = Math.hypot(cx - 0.5, cy - 0.495) - 0.33;
      const ballA = 1 - smoothstep(-aa, aa, dBall);
      if (ballA > 0) {
        const lightDist = Math.hypot(cx - 0.39, cy - 0.37) / 0.55;
        const hl = clamp01(1 - lightDist);
        const r = 185 + hl * 70;
        const g = 34 + hl * 82;
        const b = 46 + hl * 82;
        blend(pixel, r, g, b, ballA);

        // Glossy specular oval
        const specD = Math.hypot((cx - 0.40) * 1.1, (cy - 0.34) * 1.75) - 0.095;
        const specA = (1 - smoothstep(-0.02, 0.04, specD)) * 0.34 * ballA;
        if (specA > 0) blend(pixel, 255, 255, 255, specA);
      }

      // White inner disc
      const dInner = Math.hypot(cx - 0.5, cy - 0.495) - 0.205;
      const innerA = 1 - smoothstep(-aa, aa, dInner);
      if (innerA > 0) {
        blend(pixel, 255, 255, 255, innerA);
      }

      // Inner accent ring
      const dRing = Math.abs(Math.hypot(cx - 0.5, cy - 0.495) - 0.178) - 0.009;
      const ringA = (1 - smoothstep(-aa, aa, dRing)) * 0.25;
      if (ringA > 0) {
        blend(pixel, 230, 57, 70, ringA);
      }

      // Bold geometric "B"
      const bx = (cx - 0.5) / 0.19;
      const by = (cy - 0.495) / 0.19;
      const dB = sdLetterB(bx, by);
      const bA = 1 - smoothstep(-aa * 5, aa * 5, dB);
      if (bA > 0) {
        blend(pixel, 24, 40, 66, bA);
      }

      const idx = (py * size + px) * 4;
      rgba[idx] = Math.round(pixel[0]);
      rgba[idx + 1] = Math.round(pixel[1]);
      rgba[idx + 2] = Math.round(pixel[2]);
      rgba[idx + 3] = 255;
    }
  }

  return encodePng(size, size, rgba);
}

const targets = [
  { file: 'apple-touch-icon.png', size: 180, maskable: false },
  { file: 'pwa-192x192.png', size: 192, maskable: false },
  { file: 'pwa-512x512.png', size: 512, maskable: false },
  { file: 'pwa-maskable-512x512.png', size: 512, maskable: true },
];

for (const t of targets) {
  const png = renderIcon(t.size, t.maskable);
  fs.writeFileSync(path.join(publicDir, t.file), png);
  console.log(`Generated ${t.file} (${t.size}x${t.size}, ${png.length} bytes)`);
}
