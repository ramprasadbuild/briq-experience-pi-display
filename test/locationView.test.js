import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mapView } from '../tv/src/locationView.js';

const all = [{ id: 'a', category: 'work' }, { id: 'b', category: 'transit' }, { id: 'c', category: 'work' }];

test('with no filter everything stays and the focus is unchanged', () => {
  assert.deepEqual(mapView(all, null, null, 1), { places: all, poi: 1 });
});

test('a category keeps its places and moves the focus index', () => {
  const v = mapView(all, null, 'work', 2);
  assert.deepEqual(v.places.map((p) => p.id), ['a', 'c']);
  assert.equal(v.poi, 1);
});

test('a focus outside the category is cleared', () => {
  assert.equal(mapView(all, null, 'work', 1).poi, null);
});

test('a film chapter decides the places', () => {
  assert.deepEqual(mapView(all, new Set(['b']), 'work', null).places.map((p) => p.id), ['b']);
});
