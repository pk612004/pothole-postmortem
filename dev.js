// Local server without dependencies: node dev.js, then open http://localhost:3000
const http = require('http'), fs = require('fs'), path = require('path');
try { for (const l of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/); if (m && m[2] && !process.env[m[1]]) process.env[m[1]] = m[2]; } } catch {}
const api = require('./api/autopsy.js');
const PUBLIC = /^\/(index\.html|style\.css|(shared|cases|scene|app)\.js|(photos|vendor)\/[\w.-]+)$/;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg' };
http.createServer((q, s) => {
  const u = q.url.split('?')[0];
  if (u === '/api/autopsy') { let b = ''; q.on('data', c => { b += c; if (b.length > 3e6) q.destroy(); }); q.on('end', () => { q.body = b; api(q, s); }); return; }
  const f = u === '/' ? '/index.html' : u;
  if (!PUBLIC.test(f)) { s.statusCode = 404; return s.end('Not found'); }
  fs.readFile(path.join(__dirname, f), (e, d) => { if (e) { s.statusCode = 404; return s.end('Not found'); } s.setHeader('Content-Type', T[path.extname(f)] || 'text/plain'); s.end(d); });
}).listen(process.env.PORT || 3000, '127.0.0.1', () => console.log('Open http://localhost:' + (process.env.PORT || 3000)));
