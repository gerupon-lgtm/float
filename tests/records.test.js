import test from 'node:test';
import assert from 'node:assert/strict';
import { ContinuousRun, ModeBook, MODES_KEY } from '../src/logic/modes.js';
import { DAILY_STAGES, dayKey, dailyPick } from '../src/logic/daily.js';
import { hitsGuess } from '../src/logic/guess.js';
import { depthFraction } from '../src/logic/physics.js';
import { STAGES } from '../src/content/stages.js';
import { CHALLENGES } from '../src/content/challenges.js';

const memory = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test('以前の版の記録を読み、消さずに新しい記録を足す（C-04）', () => {
  const st = memory({ [MODES_KEY]: JSON.stringify({ best: { 'float/free': 7 }, seen: { s1: 1 } }) }), b = new ModeBook(st);
  assert.deepEqual(b.addMarks('w1', { c: 1, f: true, g: false }), ['c', 'f']);
  assert.deepEqual(b.addMarks('w1', { c: 1, f: false }), []);
  assert.equal(b.addSong('n1', [5, 4, 2]), true);
  assert.equal(b.addSong('n1', [5, 4, 2]), false);
  const again = new ModeBook(st);
  assert.equal(again.best('float/free'), 7);
  assert.equal(again.seen('s1'), true);
  assert.deepEqual(again.marks('w1'), { c: 1, f: 1 });
  assert.deepEqual(again.songs('n1'), ['5,4,2']);
});
test('今日の航路：1回目の結果は、後の結果で書き換わらない', () => {
  const b = new ModeBook(memory());
  b.recordDaily('2026-12-31', 'ng'); b.recordDaily('2026-12-31', 'clear');
  assert.deepEqual(b.dailyOf('2026-12-31'), { first: 'ng', done: true });
  b.recordDaily('2027-01-01', 'clear'); b.recordDaily('2027-01-01', 'ng');
  assert.deepEqual(b.dailyOf('2027-01-01'), { first: 'clear', done: true });
  assert.deepEqual(b.dailyTotals(), { days: 2, first: 1 });
});
test('今日の航路：日本時間の0時に変わり、水の面だけを、40日で重ならずに一巡する', () => {
  assert.equal(dayKey(Date.parse('2026-12-31T14:59:59Z')), '2026-12-31');
  assert.equal(dayKey(Date.parse('2026-12-31T15:00:00Z')), '2027-01-01');
  assert.equal(dayKey(Date.parse('2026-12-31T15:00:00Z'), 1), '2026-12-31');
  for (const id of DAILY_STAGES) { assert.equal(STAGES.find(s => s.id === id).start, 'water'); assert.equal(CHALLENGES[id].length, 8); }
  const t0 = Date.parse('2026-12-31T03:00:00Z'), seen = new Set();
  for (let i = 0; i < 40; i++) { const p = dailyPick(dayKey(t0 + i * 86400000), id => CHALLENGES[id].length); assert.ok(CHALLENGES[p.id][p.q]); seen.add(`${p.id}/${p.q}`); }
  assert.equal(seen.size, 40);
});
test('予想：差が0.05以内なら的中', () => {
  const d = w => depthFraction(w, 'water');
  assert.equal(hitsGuess(d(35), 3.5), true);
  assert.equal(hitsGuess(d(35.5), 3.5), true);
  assert.equal(hitsGuess(d(35.5), 3.6), true);
  assert.equal(hitsGuess(d(35.6), 3.5), false);
  assert.equal(hitsGuess(d(35), 3.4), false);
});
test('途中再開：面とNGを引き継ぎ、範囲の外の記録は使わない', () => {
  const r = new ContinuousRun('normal', 15, { id: 'float', start: 0 }).resume({ position: 4, ng: 3 });
  assert.equal(r.position, 4); assert.equal(r.cleared, 4); assert.equal(r.left, 7);
  assert.equal(new ContinuousRun('normal', 15).resume({ position: 15, ng: 3 }).position, 0);
  assert.equal(new ContinuousRun('normal', 15).resume(null).ng, 0);
});
