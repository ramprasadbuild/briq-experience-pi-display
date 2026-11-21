import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareRows, MAX_COMPARE } from '../tv/src/compare.js';

const rows = [['Type', (c) => c.bhk], ['Price', (c) => c.price]];

test('differences only drops rows that are the same for every unit', () => {
  const cols = [{ bhk: '3 BHK', price: '₹1 Cr' }, { bhk: '3 BHK', price: '₹2 Cr' }];
  assert.deepEqual(compareRows(rows, cols, true).map(([l]) => l), ['Price']);
  assert.equal(compareRows(rows, cols, false).length, 2);
});

test('hidden prices look identical, so they cannot reveal a difference', () => {
  const cols = [{ bhk: '3 BHK', price: '—' }, { bhk: '2 BHK', price: '—' }];
  assert.deepEqual(compareRows(rows, cols, true).map(([l]) => l), ['Type']);
});

test('the TV shows up to four units', () => {
  assert.equal(MAX_COMPARE, 4);
});
