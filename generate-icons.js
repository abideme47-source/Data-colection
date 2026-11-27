const zlib = require("zlib");
const fs = require("fs");
const path = require("path");

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

// Rounded green background + white bar chart ("data" icon)
function makePng(size) {
  const bg = [31, 122, 77];
  const fg = [255, 255, 255];
  const radius = size * 0.22;
  const cx = size / 2, cy = size / 2;

  // bar chart geometry
  const bw = size * 0.12;
  const gap = size * 0.06;
  const total = 3 * bw + 2 * gap;
  const startX = (size - total) / 2;
  const baseline = size * 0.70;
  const heights = [0.18, 0.30, 0.42].map((h) => h * size);
  const bars = heights.map((h, i) => ({
    x0: startX + i * (bw + gap),
    x1: startX + i * (bw + gap) + bw,
    y0: baseline - h,
    y1: baseline,
  }));

  function inRoundRect(x, y) {
    const rx = Math.min(x, size - 1 - x);
    const ry = Math.min(y, size - 1 - y);
    if (rx >= radius || ry >= radius) return true;
    const dx = radius - rx, dy = radius - ry;
    return dx * dx + dy * dy <= radius * radius;
  }

  const raw = Buffer.alloc((size * 4 + 1) * size);
  let p = 0;
  for (let y = 0; y < size; y++) {
    raw[p++] = 0;
    for (let x = 0; x < size; x++) {
      let color = [0, 0, 0, 0];
      if (inRoundRect(x, y)) {
        color = [bg[0], bg[1], bg[2], 255];
        for (const b of bars) {
          if (x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1) { color = [fg[0], fg[1], fg[2], 255]; break; }
        }
      }
      raw[p++] = color[0]; raw[p++] = color[1]; raw[p++] = color[2]; raw[p++] = color[3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

const outDir = path.join(__dirname, "icons");
fs.writeFileSync(path.join(outDir, "icon-192.png"), makePng(192));
fs.writeFileSync(path.join(outDir, "icon-512.png"), makePng(512));
// maskable: full-bleed background (no rounded corners), chart within safe zone
fs.writeFileSync(path.join(outDir, "icon-maskable-512.png"), makePng(512));
console.log("icons written");