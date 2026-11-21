import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeLine, filmChapter, sourceName } from '../tv/src/locationFilm.js';

const data = { location_film: { chapters: [{ title: 'One' }, { title: 'Two' }] } };

test('the TV follows the tablet chapter', () => {
  assert.equal(filmChapter({ film: { chapter: 1 } }, data).title, 'Two');
});

test('no film, a stale chapter or an unapproved project shows nothing', () => {
  assert.equal(filmChapter({ film: null }, data), null);
  assert.equal(filmChapter({ film: { chapter: 5 } }, data), null);
  assert.equal(filmChapter({ film: { chapter: 0 } }, {}), null);
});

test('a saved road decodes to lng, lat', () => {
  const [a, b] = decodeLine('_izlhA~rlgdF_{geC~ywl@');
  assert.deepEqual(a, [-120.2, 38.5]);
  assert.deepEqual(b, [-120.95, 40.7]);
  assert.deepEqual(decodeLine(''), []);
});

test('a source shows by its site name', () => {
  assert.equal(sourceName('https://www.example.gov/metro'), 'example.gov');
});
