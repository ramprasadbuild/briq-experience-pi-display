import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exploreTab } from '../tv/src/unitExplore.js';

test('the TV follows the Explore tab on the unit level', () => {
  assert.equal(exploreTab({ level: 'unit', explore_tab: 'plan' }), 'plan');
});

test('no tab away from the unit level, when closed, or for an unknown tab like cost', () => {
  assert.equal(exploreTab({ level: 'floor', explore_tab: 'plan' }), null);
  assert.equal(exploreTab({ level: 'unit', explore_tab: null }), null);
  assert.equal(exploreTab({ level: 'unit', explore_tab: 'cost' }), null);
  assert.equal(exploreTab(undefined), null);
});
