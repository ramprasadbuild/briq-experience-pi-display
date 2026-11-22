import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filmSubtitle } from '../tv/src/locationFilm.js';

test('the TV shows the Hindi line only while Hindi is on and one exists', () => {
  const ch = { subtitle: 'English', subtitle_hi: 'हिंदी' };
  assert.equal(filmSubtitle(ch, 'hi'), 'हिंदी');
  assert.equal(filmSubtitle(ch, 'en'), 'English');
  assert.equal(filmSubtitle({ subtitle: 'English' }, 'hi'), 'English');
});
