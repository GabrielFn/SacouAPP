// Renders each piece of design/loja/gerador.html with headless Chrome/Edge, then rewrites the PNGs as 24-bit (no alpha).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { deflateSync, inflateSync } from "node:zlib";

const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, "export");
mkdirSync(out, { recursive: true });
const BROWSERS = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];
const browser = BROWSERS.find((b) => b && existsSync(b));
if (!browser) throw new Error("Chrome or Edge not found (set CHROME_PATH)");

const PORTRAIT = [1080, 1920];
const PIECES = [
  ...["01", "02", "03", "04", "05", "06", "07", "08", "reserva-eu"].map((id) => [id, ...PORTRAIT]),
  ["destaque", 1024, 500],
];

function crc32(buf) {
  let crc = ~0;
  for (const b of buf) {
    let c = (crc ^ b) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return ~crc >>> 0;
}
function chunk(type, data) {
  const t = Buffer.from(type);
  const len = Buffer.alloc(4);
  const crc = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}

/** Rewrites an 8-bit RGBA or RGB PNG as RGB (colour type 2), dropping alpha. */
function toRgb(file) {
  const png = readFileSync(file);
  let pos = 8;
  let w = 0;
  let h = 0;
  let ctype = 0;
  const idat = [];
  while (pos < png.length) {
    const len = png.readUInt32BE(pos);
    const type = png.toString("latin1", pos + 4, pos + 8);
    const data = png.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      ctype = data[9];
    }
    if (type === "IDAT") idat.push(data);
    pos += 12 + len;
  }
  const bpp = ctype === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[y * stride + x - bpp] : 0;
      const b = y ? px[(y - 1) * stride + x] : 0;
      const c = x >= bpp && y ? px[(y - 1) * stride + x - bpp] : 0;
      const p = a + b - c;
      const pa = Math.abs(p - a);
      const pb = Math.abs(p - b);
      const pc = Math.abs(p - c);
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      const pred = [0, a, b, (a + b) >> 1, paeth][f];
      px[y * stride + x] = (line[x] + pred) & 0xff;
    }
  }
  const rgb = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let k = 0; k < 3; k++) rgb[y * (w * 3 + 1) + 1 + x * 3 + k] = px[y * stride + x * bpp + k];
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  writeFileSync(
    file,
    Buffer.concat([png.subarray(0, 8), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(rgb, { level: 9 })), chunk("IEND", Buffer.alloc(0))]),
  );
  return { w, h };
}

for (const [id, w, h] of PIECES) {
  const file = join(out, `${id}.png`);
  const url = `${pathToFileURL(join(root, "gerador.html")).href}?id=${id}`;
  execFileSync(
    browser,
    ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", "--allow-file-access-from-files",
      "--virtual-time-budget=4000", `--window-size=${w},${h}`, `--screenshot=${file}`, url],
    { stdio: "ignore" },
  );
  const dims = toRgb(file);
  console.log(`${id}.png ${dims.w}x${dims.h} ${(statSync(file).size / 1024).toFixed(0)} KB`);
}
