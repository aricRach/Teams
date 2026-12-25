import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeDocument, encodeFields } from './firestore-value';

test('decodes typed REST values, with timestamps as { seconds } and fields overriding the doc id', () => {
  const decoded = decodeDocument({
    name: 'projects/p/databases/(default)/documents/groups/g1/players/doc1',
    fields: {
      id: { stringValue: 'player-1' },
      createdAt: { timestampValue: '2026-12-23T22:30:00.123Z' },
      score: { integerValue: '3' },
      goals: { arrayValue: { values: [{ mapValue: { fields: { timerMs: { integerValue: '60000' } } } }] } },
      isGuest: { booleanValue: true },
      voidedBy: { nullValue: null },
    },
  });
  assert.deepEqual(decoded, {
    id: 'player-1',
    createdAt: { seconds: Date.parse('2026-12-23T22:30:00Z') / 1000 },
    score: 3,
    goals: [{ timerMs: 60000 }],
    isGuest: true,
    voidedBy: null,
  });
});

test('encodes values for writes: dates as timestamps, whole numbers as integers, undefined left out', () => {
  assert.deepEqual(encodeFields({
    createdAt: new Date('2026-12-24T18:30:00Z'), score: 2, ratio: 0.5, name: 'Dan', voidedBy: null, sessionId: undefined,
    goals: [{ timerMs: 60000, type: 'player_goal' }],
  }), {
    createdAt: { timestampValue: '2026-12-24T18:30:00.000Z' },
    score: { integerValue: '2' },
    ratio: { doubleValue: 0.5 },
    name: { stringValue: 'Dan' },
    voidedBy: { nullValue: null },
    goals: { arrayValue: { values: [{ mapValue: { fields: { timerMs: { integerValue: '60000' }, type: { stringValue: 'player_goal' } } } }] } },
  });
});
