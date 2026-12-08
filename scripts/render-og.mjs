// Render the homepages' share images (1200 × 630 JPEG) from site/og.html.
//   node scripts/render-og.mjs [chrome-path]
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const chrome = process.argv[2] || process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = createServer(async (request, response) => {
  const file = normalize(join(root, decodeURIComponent(new URL(request.url, 'http://x').pathname)));
  if (!file.startsWith(root)) { response.writeHead(403); response.end(); return; }
  try {
    const body = await readFile(file);
    response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
    response.end(body);
  } catch { response.writeHead(404); response.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port, debug = 9400 + Math.floor(Math.random() * 400);
const browser = spawn(chrome, ['--headless=new', '--remote-debugging-port=' + debug, '--user-data-dir=/tmp/fv-og-' + process.pid,
  '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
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
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
  await mkdir(join(root, 'public/og'), { recursive: true });
  for (const lang of ['en', 'zh']) {
    await send('Page.navigate', { url: 'http://127.0.0.1:' + port + '/site/og.html?lang=' + lang });
    let ready = false;
    for (let i = 0; i < 120 && !ready; i++) {
      await sleep(250);
      ready = (await send('Runtime.evaluate', { expression: 'document.title', returnByValue: true })).result?.result?.value === 'ready';
    }
    if (!ready) throw new Error('Share image did not render: ' + lang);
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 86, clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 } });
    const data = Buffer.from(shot.result.data, 'base64');
    await writeFile(join(root, 'public/og/home-' + lang + '.jpg'), data);
    console.log('wrote public/og/home-' + lang + '.jpg', Math.round(data.length / 1024) + ' KB');
  }
  ws.close();
} finally {
  browser.kill();
  server.close();
}
