import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hiddenZoneIds, masterPlanFor, modelUrl, zonesInPhase } from '../tv/src/masterplan/pack.js';

const own = { masterplan: { model_url: 'https://cdn.example/site.glb', zones: [{ id: 'x', match: 'X_', name: 'X', kind: 'plots', blurb: '', phase: 'future' }] } };

test('a project with hotspots uses its own model', () => {
  const pack = masterPlanFor(own);
  assert.equal(pack.model, 'https://cdn.example/site.glb');
  assert.equal(pack.ambient, null);
  assert.equal(pack.zones[0].unit.many, 'plots');
});

test('a project without hotspots keeps the sample', () => {
  assert.equal(masterPlanFor({}).id, 'township');
});

test('future zones leave the model until switched on', () => {
  const { zones } = masterPlanFor(own);
  assert.deepEqual(hiddenZoneIds(zones, false), ['x']);
  assert.equal(zonesInPhase(zones, true).length, 1);
});

test('a bundled model gets the base path and a full link does not', () => {
  assert.equal(modelUrl('models/a.glb', '/tv/'), '/tv/models/a.glb');
  assert.equal(modelUrl('https://cdn.example/a.glb', '/tv/'), 'https://cdn.example/a.glb');
  assert.equal(modelUrl('/media/a.glb', '/tv/'), '/media/a.glb');
});
