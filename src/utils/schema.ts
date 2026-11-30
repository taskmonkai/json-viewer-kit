import type { FieldKind, FieldSchema, LayoutConfig } from '../types';
import { canBeCollection, getKind, isCollectionLike, isPlainObject, mergeKinds } from './format';
import { ANY_KEY, ITEM_KEY, ROOT_PATH, anyKeyPath, childPath, itemPath } from './path';

/** Max array items / collection entries sampled per field when discovering fields. */
const MAX_SAMPLED_ITEMS = 200;
/** Guards against pathological nesting. */
const MAX_DEPTH = 32;

/**
 * Lists every distinct field path in `data`, parents before children, in key order of first
 * appearance. Items of an array are merged into a single `[]` path, and values of a
 * collection-like object into a single `*` path, so their keys are listed once.
 *
 * `config` is only read for `collection` overrides on object fields.
 */
export function collectSchema(data: unknown, config?: LayoutConfig): FieldSchema[] {
  const out: FieldSchema[] = [];
  visit([data], ROOT_PATH, null, ROOT_PATH, 0, config, out);
  return out;
}

function visit(
  values: unknown[],
  path: string,
  parentPath: string | null,
  key: string,
  depth: number,
  config: LayoutConfig | undefined,
  out: FieldSchema[],
): void {
  const kind: FieldKind = mergeKinds(values.map(getKind));
  const sample = values.find((v) => v !== null && v !== undefined) ?? null;
  const field: FieldSchema = { path, parentPath, key, depth, kind, sample };
  out.push(field);
  if (depth >= MAX_DEPTH) return;

  const arrays = values.filter(Array.isArray) as unknown[][];
  if (arrays.length > 0) {
    const items = arrays.flatMap((a) => a.slice(0, MAX_SAMPLED_ITEMS));
    if (items.length > 0) visit(items, itemPath(path), path, ITEM_KEY, depth + 1, config, out);
  }

  const objects = values.filter(isPlainObject);
  if (objects.length === 0) return;

  if (canBeCollection(objects)) {
    const auto = isCollectionLike(objects);
    const active = config?.fields[path]?.collection ?? auto;
    field.grouping = { active, auto };
    if (active) {
      const entries = objects.flatMap((o) => Object.values(o).slice(0, MAX_SAMPLED_ITEMS));
      visit(entries, anyKeyPath(path), path, ANY_KEY, depth + 1, config, out);
      return;
    }
  }

  const keys = new Set<string>();
  for (const obj of objects) for (const k of Object.keys(obj)) keys.add(k);
  for (const k of keys) {
    const childValues = objects.filter((o) => k in o).map((o) => o[k]);
    visit(childValues, childPath(path, k), path, k, depth + 1, config, out);
  }
}
