// POST { image: base64 JPEG, stage: 'examiner' | 'defence', exam? }. The key stays on the server.
const PM = require('../shared.js');
// Tried in order. The lite model is the fast last resort: in testing it answered in 1-4 s with the same evidence.
const MODELS = [...new Set([process.env.GEMINI_MODEL, 'gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite'].filter(Boolean))];
// Vercel stops the function at 60 s (vercel.json). Each model but the last gets a fixed share, so a slow
// or stuck model still leaves time for the next; the last gets whatever is left of 55 s.
const BUDGET = 55000, SHARE = [18000, 22000, 10000];
// Low thinking keeps answers fast; full thinking took 40-90 s per photo under load.
const CONFIG = { responseMimeType: 'application/json', thinkingConfig: { thinkingLevel: 'low' } };
const hits = new Map();
function limited(ip) { // Best effort: each server instance counts on its own.
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 60000);
  list.push(now); hits.set(ip, list); if (hits.size > 5000) hits.clear();
  return list.length > 12;
}
function parseJSON(text) {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('no JSON');
  return JSON.parse(text.slice(a, b + 1));
}
module.exports = async (req, res) => {
  const send = (code, body) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)); };
  if (req.method !== 'POST') return send(405, { error: 'method' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return send(503, { error: 'no_key' });
  if (limited(String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0])) return send(429, { error: 'busy' });
  let body; try { body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; } catch { return send(400, { error: 'bad_request' }); }
  const { image, stage, exam } = body || {};
  if (typeof image !== 'string' || image.length > 2500000 || !/^\/9j\/[A-Za-z0-9+/=]+$/.test(image) || !['examiner', 'defence'].includes(stage)) return send(400, { error: 'bad_request' });
  const prompt = stage === 'examiner' ? PM.examinerPrompt : PM.defencePrompt(exam);
  const started = Date.now(); let busy = false, slow = false, failed = false;
  // A model that is missing, overloaded, out of quota or too slow hands over to the next one.
  for (const [i, model] of MODELS.entries()) {
    const left = BUDGET - (Date.now() - started); if (left < 5000) break;
    let r;
    try {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, signal: AbortSignal.timeout(i < MODELS.length - 1 ? Math.min(SHARE[i] ?? 10000, left) : left),
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'image/jpeg', data: image } }, { text: prompt }] }], generationConfig: CONFIG })
      });
    } catch { slow = true; console.error('Gemini', model, 'timed out'); continue; }
    if (r.status === 404) continue;
    if ([429, 500, 503].includes(r.status)) { busy = true; console.error('Gemini', model, r.status); continue; }
    if (!r.ok) { failed = true; console.error('Gemini', model, r.status, (await r.text()).slice(0, 300)); continue; } // e.g. a model that rejects a setting
    try {
      const d = await r.json();
      return send(200, parseJSON((d.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('')));
    } catch { return send(502, { error: 'unreadable' }); }
  }
  return busy ? send(503, { error: 'busy' }) : slow ? send(504, { error: 'timeout' }) : send(502, { error: failed ? 'ai' : 'model' });
};
