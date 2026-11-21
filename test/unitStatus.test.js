import assert from 'node:assert/strict';
import { test } from 'node:test';
import { legendStatuses, normalizeUnitStatus, unitStatusOf, withUnitStatuses } from '../tv/src/unitStatus.js';

test('the five statuses pass through; EOI is a hold; unknown is never available', () => {
  for (const st of ['available', 'hold', 'booked', 'sold', 'blocked']) assert.equal(normalizeUnitStatus(st), st);
  assert.equal(normalizeUnitStatus('eoi'), 'hold');
  for (const raw of ['', 'mystery', null, undefined, 7]) assert.equal(normalizeUnitStatus(raw), 'blocked');
});

test('the exact status wins over the public one', () => {
  assert.equal(unitStatusOf({ status: 'sold', display_status: 'booked' }), 'booked');
});

test('a project is normalised without changing the input', () => {
  const data = { towers: [{ units: [{ unit_no: '1', status: 'eoi' }] }] };
  assert.equal(withUnitStatuses(data).towers[0].units[0].status, 'hold');
  assert.equal(data.towers[0].units[0].status, 'eoi');
  assert.deepEqual(withUnitStatuses({ slug: 'x' }), { slug: 'x' });
});

test('a live status from the tablet replaces saved content and updates the counts', () => {
  const data = { availability: { total: 2, available: 2 }, towers: [{ available: 2, units: [{ unit_no: 'A-1', status: 'available' }, { unit_no: 'A-2', status: 'available' }] }] };
  const out = withUnitStatuses(data, { 'A-1': 'hold' });
  assert.equal(out.towers[0].units[0].status, 'hold');
  assert.equal(out.towers[0].available, 1);
  assert.equal(out.availability.available, 1);
  assert.equal(data.towers[0].units[0].status, 'available');
});

test('the legend adds Booked and Blocked only when present', () => {
  assert.deepEqual(legendStatuses([{ status: 'available' }]), ['available', 'hold', 'sold']);
  assert.deepEqual(legendStatuses([{ status: 'booked' }, { status: 'blocked' }]), ['available', 'hold', 'booked', 'sold', 'blocked']);
});
