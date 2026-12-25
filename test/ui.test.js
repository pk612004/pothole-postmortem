// Opens the real page in headless Chrome or Edge and uses it like a visitor would. No AI calls are made.
// Skipped when no browser is found; set CHROME_PATH to point at one.
const { test } = require('node:test'); const a = require('node:assert'); const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const { spawn } = require('node:child_process');

const BROWSERS = [process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
const browser = BROWSERS.find(p => p && fs.existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function open(t) {
  const port = 41000 + Math.floor(Math.random() * 9000), cdpPort = port + 1, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-ui-'));
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'dev.js')], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok, fail) => { server.stdout.on('data', d => String(d).includes('Open') && ok()); server.on('exit', c => fail(new Error('dev.js exited ' + c))); });
  const chrome = spawn(browser, ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', '--no-default-browser-check', `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  t.after(async () => { chrome.kill(); server.kill(); await sleep(500); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} });
  let url; for (let i = 0; i < 60 && !url; i++) { try { url = (await (await fetch(`http://127.0.0.1:${cdpPort}/json`)).json()).find(x => x.type === 'page')?.webSocketDebuggerUrl; } catch {} if (!url) await sleep(250); }
  a.ok(url, 'browser did not start');
  const ws = new WebSocket(url); await new Promise(r => { ws.onopen = r; });
  let id = 0; const wait = new Map(), errors = [], requests = [];
  ws.onmessage = m => { const d = JSON.parse(m.data);
    if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); }
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map(x => x.value ?? x.description).join(' '));
    if (d.method === 'Network.requestWillBeSent') requests.push(d.params.request.url); };
  t.after(() => ws.close());
  const send = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const js = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(x + ': ' + r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
  await send('Runtime.enable'); await send('Network.enable');
  const go = async (w, h, motion = 'no-preference') => { await js('delete window.PMAPP'); await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: motion }] }); await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 }); await send('Page.navigate', { url: `http://localhost:${port}/` }); for (let i = 0; i < 40 && !(await js('!!window.PMAPP').catch(() => false)); i++) await sleep(250); await sleep(400); };
  const frames = (n = 3) => js(`new Promise(r => { let k = ${n}; const f = () => --k ? requestAnimationFrame(f) : r(); requestAnimationFrame(f); })`);
  return { js, go, frames, errors, requests };
}

test('the page works like a visitor expects', { skip: !browser && 'no Chrome or Edge found (set CHROME_PATH)', timeout: 90000 }, async t => {
  const { js, go, frames, errors, requests } = await open(t);
  await go(1600, 900);
  const text = id => js(`document.getElementById('${id}').textContent`);

  // First sample case is shown with its evidence, and the 3D road is running.
  a.equal(await js(`document.querySelectorAll('#thumbs .th').length`), 8);
  a.equal(await text('ctitle'), 'The long puddle');
  a.equal(await text('cause'), 'Trapped water');
  a.match(await js(`document.querySelector('#gauge b').textContent`), /^\d+%$/);
  a.equal(await js(`document.querySelectorAll('#boxes i').length`), await js(`document.querySelectorAll('#ev li').length`));
  a.ok(await js('!!PMAPP.road'), '3D road did not start');

  // Opening a weak case leaves it open.
  await js(`[...document.querySelectorAll('#thumbs .th')].find(b => b.textContent.includes('The cold case')).click()`);
  a.equal(await text('cause'), 'Undetermined'); a.equal(await js(`document.querySelector('#gauge b').textContent`), '?');
  a.equal(await js(`document.querySelector('#thumbs .th[aria-pressed=true]').textContent`), 'The cold case');

  // Timeline tabs, play button and slider.
  await js(`[...document.querySelectorAll('#thumbs .th')][1].click()`);
  await js(`document.querySelector('.tabs [data-m=patch]').click()`);
  a.equal(await js(`document.querySelector('.tabs [data-m=patch]').getAttribute('aria-pressed')`), 'true');
  a.equal(await js(`document.querySelector('.tabs [data-m=die]').getAttribute('aria-pressed')`), 'false');
  await js(`const r = document.getElementById('time'); r.value = 0; r.dispatchEvent(new Event('input'))`); // dragging stops the tab's own playback
  a.equal(await text('stage'), 'The hole is filled from above');
  a.equal(await js(`document.getElementById('play').getAttribute('aria-label')`), 'Play');
  await js(`document.getElementById('play').click()`); await sleep(300);
  a.equal(await js(`document.getElementById('play').getAttribute('aria-label')`), 'Pause');
  await js(`document.getElementById('play').click()`);
  a.equal(await js(`document.getElementById('play').getAttribute('aria-label')`), 'Play');

  // Case file and board match the cases.
  a.ok(await js(`document.querySelectorAll('#tests li').length`) >= 3);
  a.equal(await js(`document.querySelectorAll('#cards .disc').length`), await js(`new Set(PMAPP.cases().map(c => c.v.cause)).size`));
  a.match(await text('bsum'), /of 8 cases have a likely cause/);

  // Copying the report gives feedback either way.
  await js(`document.getElementById('copy').click()`); await sleep(200);
  a.match(await text('copy'), /Copied|blocked/);

  // Scrolling turns the road, fills the progress bar and reveals the cards.
  await js(`scrollTo(0, document.documentElement.scrollHeight)`); await frames(); await sleep(1200);
  a.equal(await js('PMAPP.road.scroll'), 1);
  a.ok(await js('PMAPP.road.page') > .98);
  a.match(await js(`document.getElementById('prog').style.transform`), /scaleX\((1|0\.9\d*)\)/);
  a.ok(await js(`document.querySelectorAll('.reveal.in').length`) >= 4);

  // Opening a case from the board brings it up top.
  await js(`document.querySelector('#cards .sat button').click()`); await sleep(2000);
  a.ok(await js('scrollY') < 50);

  // With reduced motion, ambient motion stays still, but a story the visitor asks for still plays.
  await go(1600, 900, 'reduce');
  a.ok(await js('PMAPP.road.still'), 'ambient motion should be still');
  await js(`document.querySelector('.tabs [data-m=fix]').click()`); await sleep(300);
  a.equal(await js(`document.getElementById('play').getAttribute('aria-label')`), 'Pause');
  a.equal(await text('stage'), 'The damaged road is opened up');
  a.equal(await js(`getComputedStyle(document.querySelector('.reveal')).opacity`), '1');

  // Phone width: nothing spills sideways.
  await go(390, 844);
  a.ok(await js('document.documentElement.scrollWidth <= innerWidth'), 'page is wider than the phone');
  a.equal(await js(`document.querySelectorAll('#thumbs .th').length`), 8);

  a.deepEqual(errors, [], 'page errors');
  a.equal(requests.filter(u => u.includes('/api/')).length, 0, 'the sample cases must not call the AI');
});
