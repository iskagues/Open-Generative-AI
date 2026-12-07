const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const root = __dirname;
const [,, outFile, fromS, toS, step] = process.argv;
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(d); }); }).listen(0, async () => {
  const port = srv.address().port;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); p.on('console', m => console.log('page:', m.text())); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(`http://127.0.0.1:${port}/index.html`); await p.waitForFunction('window.READY', null, { timeout: 60000 });
  await p.evaluate(w => setWords(w), JSON.parse(fs.readFileSync(path.join(root, '../words.json'))));
  const fps = 30, a = parseFloat(fromS), z = parseFloat(toS), st = parseFloat(step || 1 / fps);
  if (outFile.endsWith('.mp4')) {
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium', outFile], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let i = Math.round(a * fps); i < Math.round(z * fps); i++) {
      const d = await p.evaluate(t => renderFrame(t), i / fps);
      const buf = Buffer.from(d.split(',')[1], 'base64');
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (i % 60 === 0) console.log('frame', i, ((Date.now() - t0) / 1000).toFixed(0) + 's');
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
  } else { // stills
    fs.mkdirSync(outFile, { recursive: true });
    for (let t = a; t < z; t += st) { const d = await p.evaluate(t => renderFrame(t), t); fs.writeFileSync(path.join(outFile, `t${t.toFixed(2).padStart(6, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64')); }
  }
  await b.close(); srv.close();
});
