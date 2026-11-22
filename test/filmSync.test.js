import assert from 'node:assert/strict';
import test from 'node:test';
import { filmSync, SEEK_COOLDOWN_MS, SEEK_HUNG_MS, seekHung } from '../tv/src/filmSync.js';

test('a seek counts as hung only after the full wait', () => {
  assert.equal(seekHung(null, 50_000), false);
  assert.equal(seekHung(1000, 1000 + SEEK_HUNG_MS - 1), false);
  assert.equal(seekHung(1000, 1000 + SEEK_HUNG_MS), true);
});

const base = { current: 10, want: 10, playing: true, seeking: false, rate: 1, now: 100_000, lastSeekAt: 0, seekCostS: 1 };

test('in step, nothing changes', () => {
  assert.deepEqual(filmSync(base), { seekTo: null, rate: 1 });
});

test('a small gap is closed by speed, never by a seek', () => {
  const behind = filmSync({ ...base, want: 11 });
  assert.equal(behind.seekTo, null);
  assert.ok(behind.rate > 1 && behind.rate <= 1.08);
  const ahead = filmSync({ ...base, want: 9 });
  assert.equal(ahead.seekTo, null);
  assert.ok(ahead.rate < 1 && ahead.rate >= 0.92);
});

test('a large gap seeks ahead by what the seek costs', () => {
  assert.equal(filmSync({ ...base, want: 30 }).seekTo, 31);
});

test('a seek in progress or just finished is never interrupted by another', () => {
  assert.equal(filmSync({ ...base, want: 30, seeking: true }).seekTo, null);
  assert.equal(filmSync({ ...base, want: 30, lastSeekAt: base.now - SEEK_COOLDOWN_MS + 1 }).seekTo, null);
  assert.equal(filmSync({ ...base, want: 30, lastSeekAt: base.now - SEEK_COOLDOWN_MS }).seekTo, 31);
});

test('paused, the frame matches the tablet exactly', () => {
  assert.equal(filmSync({ ...base, playing: false, want: 10.5 }).seekTo, 10.5);
  assert.equal(filmSync({ ...base, playing: false, want: 10.1 }).seekTo, null);
});
