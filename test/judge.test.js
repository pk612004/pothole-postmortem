const { test } = require('node:test'); const a = require('node:assert');
const PM = require('../shared.js'); global.self = global; require('../cases.js');
const w = { kind: 'standing_water', note: 'x', box: [.1,.1,.5,.5] };
test('no evidence means undetermined', () => a.equal(PM.judge({ suspects: [{ cause: 'drainage', confidence: 99 }] }, {}).cause, 'undetermined'));
test('one kind of evidence caps at 60', () => a.equal(PM.judge({ evidence: [w], suspects: [{ cause: 'drainage', confidence: 99 }] }, {}).confidence, 60));
test('evidence cannot support an unrelated cause', () => a.equal(PM.judge({ evidence: [w], suspects: [{ cause: 'fatigue', confidence: 90 }] }, {}).cause, 'undetermined'));
test('refuted evidence is dropped', () => a.equal(PM.judge({ evidence: [w], suspects: [{ cause: 'drainage', confidence: 90 }] }, { refuted: [1] }).cause, 'undetermined'));
test('strong defence lowers confidence', () => a.equal(PM.judge({ evidence: [w], suspects: [{ cause: 'drainage', confidence: 90 }] }, { strength: 50 }).confidence, 50));
test('bad boxes, unknown kinds and junk are ignored', () => { a.equal(PM.judge({ evidence: [{ kind: 'aliens', box: [0,0,1,1] }, { kind: 'standing_water', box: [1,1,0,0] }, null], suspects: 'x' }, null).evidence.length, 0); PM.judge(null, null); });
test('a tie is not a verdict', () => a.equal(PM.judge({ evidence: [{ kind: 'damp_surface', box: [0,0,1,1] }], suspects: [{ cause: 'joint', confidence: 60 }, { cause: 'drainage', confidence: 58 }] }, {}).cause, 'undetermined'));
test('demo cases', () => { const r = Object.fromEntries(self.CASES.map(c => { const j = PM.judge(c.exam, c.defence); return [c.id, j.cause + ' ' + j.confidence]; })); console.log(r); a.match(r.cold, /^undetermined/); a.match(r.edge ?? r.shoulder, /^edge/); });
test('a defence that agrees costs nothing', () => { const e = { evidence: [w], suspects: [{ cause: 'drainage', confidence: 60 }] }; a.equal(PM.judge(e, { alternative: 'drainage', strength: 90 }).confidence, 60); a.equal(PM.judge(e, { alternative: 'joint', strength: 90 }).confidence, 42); });
test('the defence is told who is accused', () => { const p = PM.defencePrompt({ evidence: [w], suspects: [{ cause: 'fatigue', confidence: 90 }, { cause: 'drainage', confidence: 40 }] }); a.match(p, /blamed "drainage/); PM.defencePrompt(null); });
test('long text never stops inside a word', () => { const t = PM.judge({ summary: 'word '.repeat(300) }, {}).summary; a.match(t, /word…$/); a.match(PM.judge({ summary: 'One sentence here. '.repeat(40) }, {}).summary, /here\.$/); });
test('a weak leader stays open', () => a.equal(PM.judge({ evidence: [{ kind: 'linear_crack', box: [.3,.7,.5,.8] }], suspects: [{ cause: 'utility', confidence: 30 }] }, { alternative: 'utility', strength: 55 }).cause, 'undetermined'));
test("Gemini's box_2d is read as [ymin, xmin, ymax, xmax] out of 1000", () => {
  const box = e => PM.judge({ evidence: [{ kind: 'standing_water', ...e }], suspects: [] }, {}).evidence[0]?.box;
  a.deepEqual(box({ box_2d: [862, 193, 969, 329] }), [.193, .862, .329, .969]);
  a.deepEqual(box({ box: [805, 268, 910, 518] }), [.268, .805, .518, .91]); // values above 1 under "box" are Gemini's format too
  a.deepEqual(box({ box: [.1, .2, .5, .6] }), [.1, .2, .5, .6]); // the sample cases' own format is unchanged
  a.deepEqual(box({ box_2d: [[709, 747, 1000, 1000], [741, 107, 1000, 785]] }), [.107, .709, 1, 1]); // several boxes: their union
  a.equal(box({ box_2d: [[752, 756, 827, 856]] })[0], .756);
  a.equal(box({ box_2d: [500, 500, 500, 900] }), undefined); a.equal(box({ box_2d: 'x' }), undefined);
});
test('a live answer in Gemini format reaches a verdict', () => a.equal(PM.judge({ evidence: [{ kind: 'standing_water', box_2d: [862, 193, 969, 329] }, { kind: 'water_held_at_edge', box_2d: [530, 560, 930, 980] }], suspects: [{ cause: 'drainage', confidence: 70 }] }, {}).cause, 'drainage'));
test('heavy vehicles alone cannot convict', () => { const v = PM.judge({ evidence: [{ kind: 'heavy_vehicles', box: [.1,.1,.5,.5] }], suspects: [{ cause: 'fatigue', confidence: 70 }] }, {}); a.equal(v.cause, 'undetermined'); a.equal(v.suspects[0].score, 30);
  a.equal(PM.judge({ evidence: [{ kind: 'heavy_vehicles', box: [.1,.1,.5,.5] }, { kind: 'map_cracking', box: [.5,.5,.9,.9] }], suspects: [{ cause: 'fatigue', confidence: 70 }] }, {}).confidence, 70); });
