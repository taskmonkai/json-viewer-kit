import type { DisplayFormat, FieldKind } from '../types';

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function getKind(value: unknown): FieldKind {
  if (Array.isArray(value)) return 'array';
  if (value === null || value === undefined) return 'null';
  switch (typeof value) {
    case 'object':
      return 'object';
    case 'string':
      return 'string';
    case 'number':
    case 'bigint':
      return 'number';
    case 'boolean':
      return 'boolean';
    default:
      return 'mixed';
  }
}

/** Kind shared by all values; nulls are ignored unless every value is null. */
export function mergeKinds(kinds: Iterable<FieldKind>): FieldKind {
  let merged: FieldKind | null = null;
  for (const kind of kinds) {
    if (kind === 'null') continue;
    if (merged === null) merged = kind;
    else if (merged !== kind) return 'mixed';
  }
  return merged ?? 'null';
}

const CONTAINER_FORMATS: Record<'array' | 'object', DisplayFormat[]> = {
  array: ['auto', 'table', 'card', 'list', 'accordion', 'json', 'hidden'],
  object: ['auto', 'card', 'table', 'matrix', 'accordion', 'list', 'json', 'hidden'],
};
const PRIMITIVE_FORMATS: DisplayFormat[] = [
  'auto',
  'text',
  'badge',
  'link',
  'image',
  'date',
  'json',
  'hidden',
];
const ALL_FORMATS: DisplayFormat[] = [
  'auto',
  'table',
  'matrix',
  'accordion',
  'card',
  'list',
  'text',
  'badge',
  'link',
  'image',
  'date',
  'json',
  'hidden',
];

/** Formats that make sense for a field of the given kind (offered by the configurator). */
export function formatsForKind(kind: FieldKind): DisplayFormat[] {
  if (kind === 'array' || kind === 'object') return CONTAINER_FORMATS[kind];
  if (kind === 'mixed') return ALL_FORMATS;
  return PRIMITIVE_FORMATS;
}

/** The format 'auto' resolves to for this value. */
export function inferFormat(value: unknown): Exclude<DisplayFormat, 'auto'> {
  if (Array.isArray(value)) {
    return value.length > 0 && value.every(isPlainObject) ? 'table' : 'list';
  }
  if (isPlainObject(value)) {
    if (!isCollectionLike([value])) return 'card';
    const flat = Object.values(value).every((entry) =>
      Object.values(entry as Record<string, unknown>).every(
        (v) => !Array.isArray(v) && !isPlainObject(v),
      ),
    );
    return flat ? 'matrix' : 'accordion';
  }
  return 'text';
}

const ID_KEY = /^(\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/** Whether every value of every object is itself an object (so the keys could be grouped). */
export function canBeCollection(objects: Array<Record<string, unknown>>): boolean {
  let entries = 0;
  for (const obj of objects) {
    for (const v of Object.values(obj)) {
      if (!isPlainObject(v)) return false;
      entries++;
    }
  }
  return entries > 0;
}

/**
 * Heuristic for objects used as maps/collections, e.g. `{ "1042": {...}, "1043": {...} }` or
 * `{ "Store B": { "ndcg": 0.2 }, "Store C": { "ndcg": 0.1 } }`: all values are objects of a similar
 * shape (each has at least half of all the keys seen), and the keys look like IDs (2+ entries)
 * or there are at least 3 entries.
 */
export function isCollectionLike(objects: Array<Record<string, unknown>>): boolean {
  if (!canBeCollection(objects)) return false;
  const keys = objects.flatMap((o) => Object.keys(o));
  const idKeys = keys.every((k) => ID_KEY.test(k));
  if (keys.length < (idKeys ? 2 : 3)) return false;

  const values = objects.flatMap((o) => Object.values(o)) as Array<Record<string, unknown>>;
  const union = new Set<string>();
  for (const v of values) for (const k of Object.keys(v)) union.add(k);
  return values.every((v) => Object.keys(v).length * 2 >= union.size);
}

/**
 * Turns the configured format into one that can actually render `value`: 'auto' is inferred, and
 * container formats on primitives (or primitive formats on containers) fall back to the inferred one.
 */
export function resolveFormat(
  configured: DisplayFormat | undefined,
  value: unknown,
): Exclude<DisplayFormat, 'auto'> {
  const format = configured ?? 'auto';
  if (format === 'auto') return inferFormat(value);
  if (format === 'hidden' || format === 'json') return format;
  const kind = getKind(value);
  if (kind === 'array' || kind === 'object') {
    return CONTAINER_FORMATS[kind].includes(format) ? format : inferFormat(value);
  }
  return PRIMITIVE_FORMATS.includes(format) ? format : 'text';
}

export const FORMAT_LABELS: Record<DisplayFormat, string> = {
  auto: 'Auto',
  table: 'Table',
  matrix: 'Matrix',
  accordion: 'Accordion',
  card: 'Card',
  list: 'List',
  text: 'Text',
  badge: 'Badge',
  link: 'Link',
  image: 'Image',
  date: 'Date',
  json: 'Raw JSON',
  hidden: 'Hidden',
};
