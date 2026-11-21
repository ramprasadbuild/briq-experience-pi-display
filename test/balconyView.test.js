import assert from 'node:assert/strict';
import { test } from 'node:test';
import { balconyView, floorBand } from '../tv/src/balconyView.js';
import { exploreTab } from '../tv/src/unitExplore.js';

const data = { balcony_views: { 7: { 'north east': { upper: 'u.webp' } } } };
const tower = { id: 7, total_floors: 30 };

test('bands match the tablet', () => {
  assert.deepEqual([1, 10, 11, 20, 21, 30, 99].map((f) => floorBand(f, 30)), ['lower', 'lower', 'middle', 'middle', 'upper', 'upper', 'upper']);
});

test('the TV shows the band the tablet picked', () => {
  assert.deepEqual(balconyView({ balcony_band: 'upper' }, data, tower, { floor: 2, facing: 'North  East' }), { band: 'upper', label: 'Upper', url: 'u.webp' });
});

test('a missing band or facing shows no image, never another view', () => {
  assert.equal(balconyView({ balcony_band: 'lower' }, data, tower, { floor: 2, facing: 'North East' }).url, null);
  assert.equal(balconyView({ balcony_band: 'upper' }, data, tower, { floor: 2, facing: 'West' }).url, null);
});

test('balcony is a tab the TV follows', () => {
  assert.equal(exploreTab({ level: 'unit', explore_tab: 'balcony' }), 'balcony');
});
