// Exports the ad pieces of design/anuncios/anuncio.html with headless Chrome/Edge over the DevTools Protocol
// (Node's built-in WebSocket, no new dependency) and ffmpeg.
//   node design/anuncios/exportar.mjs            -> video, cover and the 6 static images
//   node design/anuncios/exportar.mjs video      -> only the video
//   node design/anuncios/exportar.mjs imagens    -> only the cover and the static images
//   node design/anuncios/exportar.mjs quadro 3.5 -> one video frame at t = 3.5 s, saved in QUADRO_DIR or the temp folder
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync, renameSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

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
const browserPath = BROWSERS.find((b) => b && existsSync(b));
if (!browserPath) throw new Error("Chrome or Edge not found (set CHROME_PATH)");
if (typeof WebSocket === "undefined") throw new Error("Node 22 or newer is needed (built-in WebSocket)");

const PORT = 9300 + Math.floor(Math.random() * 500);
const MAX_VIDEO_BYTES = 8 * 1024 * 1024;
const MAX_IMAGE_BYTES = 500 * 1024;
const STATICS = ["equilibrio", "rotacao", "estatisticas"].flatMap((m) => [[`${m}-feed`, 1080, 1350], [`${m}-stories`, 1080, 1920]]);
const pageUrl = (query) => `${pathToFileURL(join(root, "anuncio.html")).href}?${query}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- tiny CDP client ----------
async function launch() {
  const profile = mkdtempSync(join(tmpdir(), "sacou-anuncio-"));
  const proc = spawn(browserPath, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
    "--allow-file-access-from-files", "--no-first-run", "--no-default-browser-check", `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`, "--window-size=1080,1920", "about:blank"], { stdio: "ignore" });
  let target;
  for (let i = 0; i < 100 && !target; i++) {
    await sleep(100);
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find((t) => t.type === "page");
    } catch { /* browser still starting */ }
  }
  if (!target) throw new Error("could not reach the browser DevTools endpoint");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let next = 0;
  const pending = new Map();
  const waiters = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(`${msg.error.message}`)); else res(msg.result);
    } else if (msg.method) {
      for (const w of waiters.filter((w) => w.method === msg.method)) { waiters.splice(waiters.indexOf(w), 1); w.res(msg.params); }
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const id = ++next; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  const once = (method) => new Promise((res) => waiters.push({ method, res }));
  const close = async () => { try { await send("Browser.close"); } catch { /* already closing */ } ws.close(); await sleep(500); proc.kill(); try { rmSync(profile, { recursive: true, force: true }); } catch { /* locked on Windows */ } };
  await send("Page.enable");
  await send("Runtime.enable");
  return { send, once, close };
}

async function open(cdp, query, width, height) {
  await cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  const loaded = cdp.once("Page.loadEventFired");
  await cdp.send("Page.navigate", { url: pageUrl(query) });
  await loaded;
  const r = await cdp.send("Runtime.evaluate", { expression: "window.ready", awaitPromise: true, returnByValue: true });
  if (!r.result || r.result.value < 4) throw new Error(`fonts not loaded on ${query} (${JSON.stringify(r.result)})`);
}
const shot = async (cdp) => Buffer.from((await cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64");

/** Re-encodes a PNG as 24-bit RGB (no alpha) with ffmpeg, like the store pieces. */
function toRgb(file) {
  const tmp = `${file}.tmp.png`;
  execFileSync("ffmpeg", ["-y", "-v", "error", "-i", file, "-pix_fmt", "rgb24", "-compression_level", "100", tmp]);
  renameSync(tmp, file);
  return statSync(file).size;
}

async function exportImages(cdp) {
  for (const [id, w, h] of [["capa", 1080, 1920], ...STATICS]) {
    await open(cdp, `peca=${id}`, w, h);
    const file = join(out, `${id}.png`);
    writeFileSync(file, await shot(cdp));
    const size = toRgb(file);
    console.log(`${id}.png ${w}x${h} ${(size / 1024).toFixed(0)} KB${size > MAX_IMAGE_BYTES ? "  <-- over 500 KB" : ""}`);
  }
}

async function exportFrame(cdp, t) {
  await open(cdp, "peca=video", 1080, 1920);
  await cdp.send("Runtime.evaluate", { expression: `render(${t})` });
  const file = join(process.env.QUADRO_DIR || tmpdir(), `quadro-${t}.png`);
  writeFileSync(file, await shot(cdp));
  console.log(file);
}

async function exportVideo(cdp) {
  await open(cdp, "peca=video", 1080, 1920);
  const { result } = await cdp.send("Runtime.evaluate", { expression: "[DURATION, FPS]", returnByValue: true });
  const [duration, fps] = result.value;
  const frames = Math.round(duration * fps);
  const file = join(out, "anuncio-15s.mp4");
  const ff = spawn("ffmpeg", ["-y", "-v", "error",
    "-f", "image2pipe", "-framerate", String(fps), "-c:v", "png", "-i", "-",
    "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
    "-map", "0:v", "-map", "1:a", "-t", String(duration),
    "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", "-profile:v", "high", "-r", String(fps),
    "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", file], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((res, rej) => ff.on("close", (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}`)))));
  for (let i = 0; i < frames; i++) {
    await cdp.send("Runtime.evaluate", { expression: `render(${(i / fps).toFixed(5)})` });
    const png = await shot(cdp);
    if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once("drain", r));
    if (i % 60 === 0) process.stdout.write(`frame ${i}/${frames}\n`);
  }
  ff.stdin.end();
  await done;
  const size = statSync(file).size;
  console.log(`anuncio-15s.mp4 ${duration}s ${frames} frames ${(size / 1024 / 1024).toFixed(2)} MB${size > MAX_VIDEO_BYTES ? "  <-- over 8 MB" : ""}`);
}

const [mode = "tudo", arg] = process.argv.slice(2);
const cdp = await launch();
try {
  if (mode === "quadro") await exportFrame(cdp, Number(arg));
  if (mode === "tudo" || mode === "imagens") await exportImages(cdp);
  if (mode === "tudo" || mode === "video") await exportVideo(cdp);
} finally {
  await cdp.close();
}
