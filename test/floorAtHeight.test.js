import assert from 'node:assert/strict';
import { test } from 'node:test';
import { floorAtHeight } from '../tv/src/scene3d/model.js';

const part = { box: { min: { y: 0 } }, size: { y: 100 } };

test('a height maps to the floor band drawn on the tower', () => {
  assert.equal(floorAtHeight(part, 10, 7.1), 1);
  assert.equal(floorAtHeight(part, 10, 15.2), 1);
  assert.equal(floorAtHeight(part, 10, 15.4), 2);
  assert.equal(floorAtHeight(part, 10, 89.9), 10);
});

test('the base and roof are not floors', () => {
  assert.equal(floorAtHeight(part, 10, 3), null);
  assert.equal(floorAtHeight(part, 10, 95), null);
});
