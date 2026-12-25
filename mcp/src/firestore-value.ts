/** A value as the Firestore REST API returns it: one typed key, e.g. `{ integerValue: '3' }`. */
export interface FirestoreValue {
  nullValue?: null;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
  stringValue?: string;
  bytesValue?: string;
  referenceValue?: string;
  geoPointValue?: { latitude: number; longitude: number };
  arrayValue?: { values?: FirestoreValue[] };
  mapValue?: { fields?: Record<string, FirestoreValue> };
}

export interface FirestoreDocument {
  /** Full resource name: projects/<p>/databases/(default)/documents/<path>. */
  name: string;
  fields?: Record<string, FirestoreValue>;
}

/**
 * A plain JS value. Timestamps become `{ seconds }`, the shape the app's utils read from
 * the client SDK's Timestamp (`match.createdAt.seconds`), so they work unchanged.
 */
export function decodeValue(value: FirestoreValue): unknown {
  if ('timestampValue' in value) return { seconds: Math.floor(Date.parse(value.timestampValue!) / 1000) };
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('arrayValue' in value) return (value.arrayValue!.values ?? []).map(decodeValue);
  if ('mapValue' in value) return decodeFields(value.mapValue!.fields);
  if ('stringValue' in value) return value.stringValue;
  if ('booleanValue' in value) return value.booleanValue;
  if ('referenceValue' in value) return value.referenceValue;
  if ('bytesValue' in value) return value.bytesValue;
  if ('geoPointValue' in value) return value.geoPointValue;
  return null;
}

export function decodeFields(fields: Record<string, FirestoreValue> = {}): Record<string, unknown> {
  const decoded: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) decoded[key] = decodeValue(value);
  return decoded;
}

/** The document's fields plus `id` (the last segment of its name), like `{ id: doc.id, ...doc.data() }` in the app. */
export function decodeDocument<T>(document: FirestoreDocument): T & { id: string } {
  const id = document.name.slice(document.name.lastIndexOf('/') + 1);
  return { id, ...decodeFields(document.fields) } as T & { id: string };
}

/** A JS value in the REST API's typed shape. Dates become timestamps; undefined fields are left out. */
export function encodeValue(value: unknown): FirestoreValue {
  if (value === null || value === undefined) return { nullValue: null };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeValue) } };
  return { mapValue: { fields: encodeFields(value as Record<string, unknown>) } };
}

export function encodeFields(fields: Record<string, unknown>): Record<string, FirestoreValue> {
  const encoded: Record<string, FirestoreValue> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) encoded[key] = encodeValue(value);
  }
  return encoded;
}
