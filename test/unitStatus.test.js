import assert from 'node:assert/strict';
import { test } from 'node:test';
import { forBuyers, legendStatuses, normalizeUnitStatus, unitStatusOf, withUnitStatuses } from '../tv/src/unitStatus.js';
import { placePhoto } from '../tv/src/placePhoto.js';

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

test('hide_sold: sold and booked become unavailable and leave the legend', () => {
  const data = { hide_sold: true, towers: [{ id: 1, units: [{ unit_no: 'A1', status: 'sold' }, { unit_no: 'A2', status: 'booked' }, { unit_no: 'A3', status: 'available' }] }] };
  const shown = forBuyers(data);
  assert.deepEqual(shown.towers[0].units.map((u) => u.status), ['unavailable', 'unavailable', 'available']);
  assert.deepEqual(legendStatuses(shown.towers[0].units, { hideSold: true }), ['available', 'hold']);
  const off = { ...data, hide_sold: false };
  assert.equal(forBuyers(off), off);
  assert.deepEqual(legendStatuses(data.towers[0].units), ['available', 'hold', 'booked', 'sold']);
});

test('placePhoto: builder photo first, else a satellite view only with a token', () => {
  assert.equal(placePhoto({ photo: 'https://x/p.jpg', lat: 1, lng: 2 }, 'tk'), 'https://x/p.jpg');
  assert.equal(placePhoto({ lat: 17.4, lng: 78.3 }, null), null);
  assert.match(placePhoto({ lat: 17.4, lng: 78.3 }, 'tk'), /satellite-streets-v12\/static\/pin-l\+c9a45c\(78\.30000,17\.40000\)/);
});
