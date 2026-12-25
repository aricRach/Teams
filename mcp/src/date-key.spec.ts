import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dateKeyToIsoDate, isoDateToDateKey, israelDateTimeToDate, toIsraelDateKey, toIsraelTime } from './date-key';

test('a late-evening UTC time is already the next day in Israel', () => {
  assert.equal(toIsraelDateKey(new Date('2026-12-23T22:30:00Z')), '24-12-2026');
});

test('summer time (UTC+3) moves the day one hour earlier', () => {
  assert.equal(toIsraelDateKey(new Date('2026-07-23T21:30:00Z')), '24-07-2026');
  assert.equal(toIsraelTime(new Date('2026-07-23T21:30:00Z')), '00:30');
});

test('converts between YYYY-MM-DD and dd-mm-yyyy', () => {
  assert.equal(isoDateToDateKey('2026-12-24'), '24-12-2026');
  assert.equal(isoDateToDateKey('24/12/2026'), null);
  assert.equal(dateKeyToIsoDate('24-12-2026'), '2026-12-24');
});

test('an Israel wall-clock time becomes the right UTC instant, winter and summer', () => {
  assert.equal(israelDateTimeToDate('2026-12-24', '20:30')?.toISOString(), '2026-12-24T18:30:00.000Z');
  assert.equal(israelDateTimeToDate('2026-07-24', '20:30')?.toISOString(), '2026-07-24T17:30:00.000Z');
  assert.equal(israelDateTimeToDate('2026-12-24', '00:15')?.toISOString(), '2026-12-23T22:15:00.000Z');
  assert.equal(israelDateTimeToDate('2026-12-24', '25:00'), null);
});
