{
const $ = i => document.getElementById(i), { CAUSES, judge } = self.PM;
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
let cases = self.CASES.map(c => ({ ...c, src: `photos/${c.id}.jpg`, v: judge(c.exam, c.defence) })), cur = cases[0], mode = 'die', raf = 0, busy = false, road = null, n = 0;
try { road = new self.RoadScene($('gl')); } catch (e) { $('stage').textContent = 'This browser cannot show the 3D road.'; }

const STAGE = { patch: ['The hole is filled from above', 'Looks fixed', 'Rain and traffic return', 'The cause is still there', 'The pothole is back'], fix: ['The damaged road is opened up', 'The cause is repaired', 'The road is rebuilt', 'Rain and traffic return', 'The road holds'] };
function setTime(p) { // 0..1 along the chosen story
  $('time').value = Math.round(p * 100); const c = CAUSES[cur.v.cause], open = cur.v.cause === 'undetermined';
  $('stage').textContent = mode === 'die' ? c.story[Math.min(4, Math.floor(p * 4.999))] : open ? c[mode] : STAGE[mode][Math.min(4, Math.floor(p * 4.999))];
  if (!road) return;
  if (mode === 'die') { road.patch = 0; road.fixed = false; road.tDmg = p; }
  else if (mode === 'patch') { road.fixed = false; const back = Math.max(0, (p - .45) / .55); road.patch = Math.min(1, p / .2) * (1 - Math.min(1, back * 1.15)); road.tDmg = road.dmg = 1; road.build(); }
  else { road.fixed = p > .3; road.patch = 0; road.tDmg = road.dmg = Math.max(0, 1 - Math.max(0, p - .15) / .45); road.build(); }
}
function playing(on) { $('play').className = on ? 'on' : ''; $('play').setAttribute('aria-label', on ? 'Pause' : 'Play'); }
function gauge(v, x) { $('gauge').style.setProperty('--v', v); $('gauge').firstChild.textContent = x; }
function stop() { cancelAnimationFrame(raf); raf = 0; playing(false); }
// Playback runs only when the visitor asks for it (a tab or Play), so it plays even with reduced motion.
// The scene's ambient motion (rain, camera sway, the rolling wheel) stays still in that case. The first step shows at once.
function play() { stop(); const t0 = performance.now(), D = 6500; playing(true); setTime(0); const step = now => { const p = Math.max(0, Math.min(1, (now - t0) / D)); setTime(p); if (p < 1) raf = requestAnimationFrame(step); else stop(); }; raf = requestAnimationFrame(step); }
function setMode(m, go) { mode = m; document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m)); go ? play() : (stop(), setTime(m === 'die' ? 1 : 0)); }

function show(c, go) {
  cur = c; const v = c.v, k = CAUSES[v.cause]; document.documentElement.style.setProperty('--k', k.color);
  $('img').src = c.src; $('img').alt = c.title + ', road photo with evidence marked'; $('ctitle').textContent = c.title;
  $('boxes').replaceChildren(...v.evidence.map(e => { const i = el('i', e.refuted ? 'no' : ''); const [a, b, x, y] = e.box; i.style.cssText = `left:${a * 100}%;top:${b * 100}%;width:${(x - a) * 100}%;height:${(y - b) * 100}%`; i.append(el('b', '', e.id)); return i; }));
  $('cause').textContent = k.name; $('alias').textContent = v.cause === 'undetermined' ? (v.isDamage && v.suspects[0]?.score ? `Closest suspect: ${CAUSES[v.suspects[0].cause].name}, ${v.suspects[0].score}%` : k.alias) : `Likely killer: ${k.alias}`;
  gauge(v.confidence, v.cause === 'undetermined' ? '?' : v.confidence + '%'); $('conf').textContent = v.cause === 'undetermined' ? v.reason : 'Confidence shown is after the defence.'; $('sum').textContent = v.summary;
  $('ev').replaceChildren(...(v.evidence.length ? v.evidence.map(e => { const l = el('li', e.refuted ? 'no' : ''), d = el('div'); d.append(el('strong', '', e.label), e.refuted ? e.note + ' Struck out by the defence.' : e.note); l.append(el('b', '', e.id), d); return l; }) : [el('li', '', 'None found.')]));
  $('sus').replaceChildren(...(v.suspects.length ? v.suspects.map(s => { const d = el('div', 'su'), h = el('div'); d.style.setProperty('--c', CAUSES[s.cause].color); h.append(el('span', '', CAUSES[s.cause].name), el('span', '', s.score ? s.score + '%' : 'No evidence')); const b = el('i'); b.style.setProperty('--v', s.score); d.append(h, b, el('p', '', s.why)); return d; }) : [el('p', '', 'Nobody could be accused.')]));
  $('def').textContent = v.defence.objection || 'The defence had no objection.'; $('pen').textContent = v.agrees ? 'The defence points at the same suspect, so nothing is deducted.' : v.penalty ? `Lowers the leading suspect by ${v.penalty} points.` : '';
  $('tests').replaceChildren(...k.tests.map(t => el('li', '', t))); $('pat').textContent = k.patch; $('fixt').textContent = k.fix;
  road?.set(v.cause, v.evidence.length); setMode('die', go); thumbs();
}
function thumbs() { $('thumbs').replaceChildren(...cases.map(c => { const b = el('button', 'th'); b.setAttribute('aria-pressed', c === cur); const i = el('img'); i.src = c.src; i.alt = ''; const r = el('span', 'pic'); r.append(i); b.append(r, el('span', 'cap', c.title)); b.disabled = busy; b.onclick = () => show(c, true); return b; })); }
function board() {
  const by = {}; cases.forEach(c => (by[c.v.cause] ??= []).push(c)); const list = Object.entries(by).sort((a, b) => (a[0] === 'undetermined') - (b[0] === 'undetermined') || b[1].length - a[1].length), solved = cases.length - (by.undetermined?.length || 0), top = list[0];
  $('bsum').textContent = `${solved} of ${cases.length} cases have a likely cause.` + (top && top[0] !== 'undetermined' && top[1].length > 1 && top[1].length > (list[1]?.[0] !== 'undetermined' ? list[1]?.[1].length || 0 : 0) ? ` ${CAUSES[top[0]].name} leads with ${top[1].length}.` : '');
  $('cards').replaceChildren(...list.map(([k, cs], n) => {
    const d = el('article', 'disc'), f = el('div', 'face'), bg = el('img', 'bg'), t = el('div', 'txt'), o = el('div', 'orbit'), open = c => { if (busy) return; show(c, true); scrollTo({ top: 0, behavior: 'smooth' }); };
    d.style.cssText = `--c:${CAUSES[k].color};--n:${Math.min(cs.length, 4)};--share:${cs.length / cases.length * 100};--d:${-n * 1.3}s`;
    bg.src = cs[0].src; bg.alt = ''; t.append(el('b', '', cs.length), el('h3', '', CAUSES[k].alias), el('p', '', CAUSES[k].name)); f.append(bg, el('i', 'glare'), t);
    const shown = cs.slice(0, 6); o.append(...shown.map((c, j) => { const s = el('span', 'sat'), b = el('button'), i = el('img'); s.style.setProperty('--a', j * 360 / shown.length + n * 47 - 60 + 'deg'); i.src = c.src; i.alt = ''; b.setAttribute('aria-label', 'Open ' + c.title); b.title = c.title; b.append(i); b.onclick = () => open(c); s.append(b); return s; }));
    d.append(el('i', 'ring'), f, o);
    d.onpointermove = e => { if (e.pointerType !== 'mouse') return; const r = d.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; d.style.setProperty('--ry', x * 34 + 'deg'); d.style.setProperty('--rx', -y * 34 + 'deg'); d.style.setProperty('--gx', x * 100 + 50 + '%'); d.style.setProperty('--gy', y * 100 + 50 + '%'); };
    d.onpointerleave = () => { for (const q of ['--rx', '--ry']) d.style.setProperty(q, '0deg'); }; return d; }));
}

// AI: the photo goes to /api/autopsy, which holds the key and calls Gemini.
const MSG = { no_key: 'The AI key is not set on this site yet. The sample cases still work.', busy: 'The AI is busy. Wait a minute and try again.', rate_limited: 'The AI is busy. Wait a minute and try again.', timeout: 'The AI took too long. Try again.', photo: 'That file could not be opened as a photo. Try a JPG or PNG.' };
async function ask(stage, b64, exam) {
  let r; try { r = await fetch('api/autopsy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: b64, stage, exam }) }); } catch { throw { code: 'net' }; }
  const d = await r.json().catch(() => ({ error: 'net' })); if (!r.ok) throw { code: d.error }; return d;
}
async function shrink(file) {
  let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw { code: 'photo' }; }
  const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return { url: c.toDataURL('image/jpeg', .85) };
}
async function open(file) {
  if (busy || !file) return; busy = true; $('pick').disabled = true; const back = cur; stop(); thumbs();
  try {
    const p = await shrink(file); $('img').src = p.url; $('boxes').replaceChildren(); $('scan').hidden = false; $('ctitle').textContent = 'New case'; $('cause').textContent = 'Investigating'; $('alias').textContent = 'The examiner is reading the photo'; $('conf').textContent = $('sum').textContent = ''; gauge(0, '…');
    const b64 = p.url.split(',')[1], exam = await ask('examiner', b64); let defence = {};
    if (exam?.is_road_damage !== false) { $('alias').textContent = 'The defence is looking for another explanation'; defence = await ask('defence', b64, exam); }
    const c = { id: 'new' + ++n, title: 'Your case ' + n, src: p.url, exam, defence, v: judge(exam, defence) }; if (c.v.isDamage) cases = [c, ...cases]; busy = false; show(c, true); board();
  } catch (e) { busy = false; show(back); $('conf').textContent = MSG[e?.code] || 'The photo could not be read this time. Try again.'; }
  finally { busy = false; $('scan').hidden = true; $('pick').disabled = false; $('pick').value = ''; thumbs(); }
}
$('pick').onchange = e => open(e.target.files[0]);
addEventListener('dragover', e => { e.preventDefault(); $('up').classList.add('over'); }); addEventListener('dragleave', () => $('up').classList.remove('over')); addEventListener('drop', e => { e.preventDefault(); $('up').classList.remove('over'); open(e.dataTransfer.files[0]); });
document.querySelectorAll('.tabs button').forEach(b => { b.onclick = () => setMode(b.dataset.m, true); });
$('play').onclick = () => raf ? stop() : play(); $('time').oninput = e => { stop(); setTime(e.target.value / 100); };
$('copy').onclick = async () => { const v = cur.v, k = CAUSES[v.cause]; const t = [`POTHOLE POSTMORTEM: ${cur.title}`, `Likely cause: ${k.name}` + (v.confidence ? ` (${v.confidence}% confidence, from one photo)` : ''), v.reason, v.summary, '', 'Evidence:', ...v.evidence.map(e => `${e.id}. ${e.label}: ${e.note}${e.refuted ? ' (struck out)' : ''}`), '', 'Defence: ' + v.defence.objection, '', 'Check on site:', ...k.tests.map(x => '- ' + x), '', 'Suggested repair: ' + k.fix, '', 'AI reading of a photo. Not verified on site.'].filter((x, i, a) => x !== undefined && !(x === '' && a[i - 1] === '')).join('\n'); try { await navigator.clipboard.writeText(t); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Copying is blocked here'; } setTimeout(() => { $('copy').textContent = 'Copy the report'; }, 1800); };
board(); show(cur);
// Scroll: one passive listener, work done once per frame. It turns the 3D road and fills the progress bar.
{ let tick = 0; const bar = $('prog');
  const onScroll = () => { if (tick) return; tick = requestAnimationFrame(() => { tick = 0; const y = scrollY, H = document.documentElement.scrollHeight - innerHeight, p = H > 0 ? Math.min(1, y / H) : 0;
    if (road) { road.scroll = Math.min(1, y / (innerHeight * .8)); road.page = p; } bar.style.transform = `scaleX(${p})`; }); };
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll();
  // Cards fade in once; the board's animations run only while it is on screen.
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.target.id === 'board') e.target.classList.toggle('live', e.isIntersecting); else if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.reveal,#board').forEach(x => io.observe(x));
}
self.PMAPP = { road, setTime, setMode, show, cases: () => cases };
}
