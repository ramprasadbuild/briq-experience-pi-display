import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayRoute } from '../tv/src/locationDay.js';

const from = { lat: 17.4, lng: 78.3 };
const to = { lat: 17.5, lng: 78.4 };

test('an unmeasured trip draws a straight line', () => {
  assert.deepEqual(dayRoute({ from, to, line: null }), [[78.3, 17.4], [78.4, 17.5]]);
});

test('the first step, at home, has no road', () => {
  assert.deepEqual(dayRoute({ from: null, to, line: null }), []);
  assert.deepEqual(dayRoute(null), []);
});

test('a stored road is used as is', () => {
  const road = dayRoute({ from, to, line: '_ibE_seK_seK_seK' });
  assert.equal(road.length, 2);
  assert.notDeepEqual(road[0], [78.3, 17.4]);
});
