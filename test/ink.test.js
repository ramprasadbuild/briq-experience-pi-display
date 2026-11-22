import assert from 'node:assert/strict';
import test from 'node:test';
import { LocalRelay } from '../src/relay.js';
import { inkPoints, inkReducer } from '../tv/src/ink.js';
import { quiet } from './helpers.js';

const start = { ink: 'start', id: 1, c: '#FFFFFF', w: 6, p: [1, 2] };

test('the TV follows a drawing: start, add, undo, clear, and a resend', () => {
  let s = inkReducer([], start);
  s = inkReducer(s, { ink: 'add', id: 1, p: [3, 4] });
  assert.deepEqual(s[0].p, [1, 2, 3, 4]);
  assert.deepEqual(inkReducer(s, { ink: 'undo' }), []);
  assert.deepEqual(inkReducer(s, { ink: 'clear' }), []);
  assert.deepEqual(inkReducer(s, { ink: 'sync', strokes: [] }), []);
});

test('a malformed pencil frame changes nothing', () => {
  const s = inkReducer([], start);
  assert.equal(inkReducer(s, { ink: 'add', id: 1, p: [1] }), s);
  assert.equal(inkReducer(s, { ink: 'start', id: 2, c: 'url(x)', w: 6, p: [1, 2] }), s);
  assert.equal(inkReducer(s, { ink: 'other' }), s);
});

test('a lone tap draws a dot', () => {
  assert.equal(inkPoints([5, 6]).split(' ').length, 2);
});

test('the relay forwards pencil frames but never replays them', () => {
  const relay = new LocalRelay({ getRelayKey: () => 'k', log: quiet });
  const present = { cmd: 'present', slug: 'p' };
  const kiosk = { v: 2, slug: 'p', chapter: 'home' };
  relay.inject(present, 'lan');
  relay.inject(kiosk, 'lan');
  relay.inject(start, 'lan');
  assert.deepEqual(relay.replayFrames().map((f) => JSON.parse(f).state), [present, kiosk]);
});
