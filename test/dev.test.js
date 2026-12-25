// The local server serves only the public files and never the key, the code or anything outside the folder.
const { test } = require('node:test'); const a = require('node:assert'); const http = require('node:http'); const path = require('node:path');
const { spawn } = require('node:child_process');

function start() {
  const port = 41000 + Math.floor(Math.random() * 9000);
  const proc = spawn(process.execPath, [path.join(__dirname, '..', 'dev.js')], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  return new Promise((ok, fail) => { proc.stdout.on('data', d => { if (String(d).includes('Open')) ok({ port, proc }); }); proc.on('exit', c => fail(new Error('dev.js exited ' + c))); });
}
// Raw paths, so that "/../" reaches the server as typed.
const get = (port, p, method = 'GET') => new Promise((ok, fail) => { const q = http.request({ host: '127.0.0.1', port, path: p, method }, r => { let b = ''; r.on('data', c => { b += c; }); r.on('end', () => ok({ code: r.statusCode, type: r.headers['content-type'], body: b })); }); q.on('error', fail); q.end(); });

test('serves the page and its files', async t => {
  const { port, proc } = await start(); t.after(() => proc.kill());
  const home = await get(port, '/'); a.equal(home.code, 200); a.match(home.type, /text\/html/); a.match(home.body, /Pothole Postmortem/);
  for (const [p, type] of [['/style.css', /css/], ['/app.js', /javascript/], ['/shared.js', /javascript/], ['/photos/puddle.jpg', /jpeg/], ['/vendor/three.min.js', /javascript/], ['/index.html?x=1', /html/]]) {
    const r = await get(port, p); a.equal(r.code, 200, p); a.match(r.type, type, p);
  }
});

test('never serves secrets, source or files outside the folder', async t => {
  const { port, proc } = await start(); t.after(() => proc.kill());
  for (const p of ['/.env', '/.env.example', '/api/autopsy.js', '/dev.js', '/package.json', '/test/dev.test.js', '/../package.json', '/%2e%2e/package.json', '/photos/../dev.js', '/photos/..%2fdev.js', '/vendor/../.env', '/photos/', '//etc/passwd', '/photos/missing.jpg']) {
    const r = await get(port, p); a.equal(r.code, 404, p); a.doesNotMatch(r.body, /GEMINI|require\(/, p);
  }
  a.equal((await get(port, '/api/autopsy', 'GET')).code, 405);
});
