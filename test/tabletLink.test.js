import assert from 'node:assert/strict';
import test from 'node:test';
import { tabletMissing } from '../tv/src/tabletLink.js';

test('the TV offers its QR only when it knows no tablet is connected', () => {
  assert.equal(tabletMissing({ relay: { presenters: 0, viewers: 1 } }), true);
  assert.equal(tabletMissing({ relay: { presenters: 1, viewers: 1 } }), false);
  assert.equal(tabletMissing({}), false, 'no relay report yet');
  assert.equal(tabletMissing(null), false);
});

test('a presentation arriving through the cloud room is not a lost tablet', () => {
  assert.equal(tabletMissing({ relay: { presenters: 0, viewers: 1, source: 'cloud' } }), false);
  assert.equal(tabletMissing({ relay: { presenters: 0, viewers: 1, source: 'lan' } }), true);
});
