const { test } = require('node:test'); const a = require('node:assert'); const api = require('../api/autopsy.js');
const run = async (method, body, ip = Math.random()) => { const out = {}; await api({ method, headers: { 'x-forwarded-for': String(ip) }, body }, { setHeader() {}, end(s) { out.body = JSON.parse(s); }, set statusCode(c) { out.code = c; } }); return out; };
const img = '/9j/' + 'A'.repeat(40);
test('works through key, input, model fallback and output', async () => {
  delete process.env.GEMINI_API_KEY; a.equal((await run('POST', { image: img, stage: 'examiner' })).code, 503);
  process.env.GEMINI_API_KEY = 'x'; a.equal((await run('GET')).code, 405);
  a.equal((await run('POST', { image: 'nope', stage: 'examiner' })).code, 400); a.equal((await run('POST', { image: img, stage: 'other' })).code, 400); a.equal((await run('POST', '{bad')).code, 400);
  const urls = []; global.fetch = async (u, o) => { urls.push(u); a.equal(o.headers['x-goog-api-key'], 'x'); return urls.length === 1 ? new Response('', { status: 404 }) : Response.json({ candidates: [{ content: { parts: [{ text: '```json\n{"evidence":[]}\n```' }] } }] }); };
  a.deepEqual(await run('POST', { image: img, stage: 'defence', exam: {} }), { code: 200, body: { evidence: [] } }); a.equal(urls.length, 2); a.ok(!urls[0].includes('key='));
  global.fetch = async () => new Response('', { status: 429 }); a.equal((await run('POST', { image: img, stage: 'examiner' })).body.error, 'busy');
  global.fetch = async () => Response.json({}); a.equal((await run('POST', { image: img, stage: 'examiner' })).body.error, 'unreadable');
  let n = 0; global.fetch = async () => ++n === 1 ? new Response('', { status: 503 }) : Response.json({ candidates: [{ content: { parts: [{ text: '{"ok":1}' }] } }] }); a.deepEqual((await run('POST', { image: img, stage: 'examiner' })).body, { ok: 1 }); a.equal(n, 2);
  global.fetch = async () => new Response('', { status: 503 }); const all = await run('POST', { image: img, stage: 'examiner' }); a.equal(all.code, 503); a.equal(all.body.error, 'busy');
  let t = 0; global.fetch = async (u, o) => { if (++t === 1) throw new DOMException('timed out', 'TimeoutError'); return Response.json({ candidates: [{ content: { parts: [{ text: '{"ok":2}' }] } }] }); }; a.deepEqual((await run('POST', { image: img, stage: 'examiner' })).body, { ok: 2 });
  global.fetch = async () => { throw new DOMException('timed out', 'TimeoutError'); }; a.equal((await run('POST', { image: img, stage: 'examiner' })).code, 504);
  global.fetch = async (u, o) => { const g = JSON.parse(o.body).generationConfig; a.equal(g.responseMimeType, 'application/json'); a.equal(g.thinkingConfig.thinkingLevel, 'low'); return new Response('', { status: 400 }); }; a.equal((await run('POST', { image: img, stage: 'examiner' })).body.error, 'ai');
  const tried = []; global.fetch = async u => { tried.push(u.match(/models\/([^:]+)/)[1]); return new Response('', { status: 503 }); }; await run('POST', { image: img, stage: 'examiner' }); a.deepEqual(tried, ['gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite']);
  let last; for (let i = 0; i < 13; i++) last = await run('POST', { image: 'nope' }, 'same'); a.equal(last.code, 429);
});
