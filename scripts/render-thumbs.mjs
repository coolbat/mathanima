// Render the template library thumbnails with the real neon renderer.
//   node scripts/render-thumbs.mjs [chrome-path]
// Starts a static server for the repository, opens it in headless Chrome,
// draws every template at 720 × 1280, crops the art to 3:4 and saves
// public/thumbs/<id>.webp at 240 × 320.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const chrome = process.argv[2] || process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };
// A moment of each animation that reads well as a still.
const MOMENT = { dragon: 1.8, jellyfish: 1.3, galaxy: 3.4, torusknot: 2.6, crescent: 1.2, aurora: 2.4, 'galaxy-collision': 8 };

const page = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/public/fonts/fonts.css"><body><script type="module">
import { createRenderer } from '/public/lib/renderer.js';
import { defaultProject } from '/public/lib/project.js';
import { TEMPLATES } from '/public/lib/templates.js';
const moment = ${JSON.stringify(MOMENT)};
const canvas = Object.assign(document.createElement('canvas'), { width: 720, height: 1280 });
const out = Object.assign(document.createElement('canvas'), { width: 240, height: 320 });
const result = {};
for (const template of TEMPLATES) {
  const renderer = createRenderer(canvas);
  const project = { ...defaultProject(template.id), title: '', showFormula: false, intro: false, trails: true };
  const t = moment[template.id] ?? 3;
  for (let k = 10; k >= 0; k--) renderer.draw(project, t - k / 60, { elapsed: t - k / 60 });
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 240, 320);
  ctx.drawImage(canvas, 0, 160, 720, 960, 0, 0, 240, 320);
  result[template.id] = out.toDataURL('image/webp', .84);
}
window.__thumbs = result;
</script>`;

const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  if (path === '/__thumbs.html') { response.writeHead(200, { 'Content-Type': 'text/html' }); response.end(page); return; }
  const file = normalize(join(root, path));
  if (!file.startsWith(root)) { response.writeHead(403); response.end(); return; }
  try {
    const body = await readFile(file);
    response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
    response.end(body);
  } catch { response.writeHead(404); response.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port, debug = 9400 + Math.floor(Math.random() * 400);
const profile = '/tmp/fv-thumbs-' + process.pid;
const browser = spawn(chrome, ['--headless=new', '--remote-debugging-port=' + debug, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  let target;
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(250);
    try { target = (await (await fetch('http://127.0.0.1:' + debug + '/json')).json()).find(entry => entry.type === 'page'); } catch {}
  }
  if (!target) throw new Error('Chrome did not start: ' + chrome);
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(resolve => ws.addEventListener('open', resolve, { once: true }));
  let id = 0; const pending = new Map();
  ws.addEventListener('message', ({ data }) => { const msg = JSON.parse(data); pending.get(msg.id)?.(msg); pending.delete(msg.id); });
  const send = (method, params = {}) => new Promise(resolve => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', { url: 'http://127.0.0.1:' + port + '/__thumbs.html' });
  let thumbs;
  for (let i = 0; i < 240 && !thumbs; i++) {
    await sleep(500);
    thumbs = (await send('Runtime.evaluate', { expression: 'window.__thumbs', returnByValue: true })).result?.result?.value;
  }
  if (!thumbs) throw new Error('Rendering timed out');
  await mkdir(join(root, 'public/thumbs'), { recursive: true });
  let bytes = 0;
  for (const [name, url] of Object.entries(thumbs)) {
    const data = Buffer.from(url.split(',')[1], 'base64');
    bytes += data.length;
    await writeFile(join(root, 'public/thumbs', name + '.webp'), data);
  }
  console.log('wrote ' + Object.keys(thumbs).length + ' thumbnails, ' + Math.round(bytes / 1024) + ' KB');
  ws.close();
} finally {
  browser.kill();
  server.close();
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
