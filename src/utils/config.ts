import type { FieldConfig, LayoutConfig } from '../types';
import { isWildcardToken, matchesPattern, tokenizePath } from './path';

export function createLayoutConfig(fields: Record<string, FieldConfig> = {}): LayoutConfig {
  return { version: 1, fields };
}

export const EMPTY_CONFIG: LayoutConfig = createLayoutConfig();

/**
 * Returns a new config with `patch` merged into the entry for `path`. Entries that end up with
 * only default values are removed so the config stays minimal.
 */
export function updateFieldConfig(
  config: LayoutConfig,
  path: string,
  patch: Partial<FieldConfig>,
): LayoutConfig {
  const merged: FieldConfig = { ...config.fields[path], ...patch };
  const cleaned: FieldConfig = {};
  if (merged.format && merged.format !== 'auto') cleaned.format = merged.format;
  if (merged.label && merged.label.trim() !== '') cleaned.label = merged.label;
  if (typeof merged.collection === 'boolean') cleaned.collection = merged.collection;

  const fields = { ...config.fields };
  if (Object.keys(cleaned).length === 0) delete fields[path];
  else fields[path] = cleaned;
  return { ...config, fields };
}

interface WildcardEntry {
  tokens: string[];
  wildcards: number;
  field: FieldConfig;
}

const wildcardCache = new WeakMap<LayoutConfig['fields'], WildcardEntry[]>();

/** Config entries whose path contains `*`, least specific (most wildcards) first. */
function wildcardEntries(fields: LayoutConfig['fields']): WildcardEntry[] {
  let entries = wildcardCache.get(fields);
  if (!entries) {
    entries = [];
    for (const [path, field] of Object.entries(fields)) {
      const tokens = tokenizePath(path);
      const wildcards = tokens?.filter(isWildcardToken).length ?? 0;
      if (tokens && wildcards > 0) entries.push({ tokens, wildcards, field });
    }
    entries.sort((a, b) => b.wildcards - a.wildcards);
    wildcardCache.set(fields, entries);
  }
  return entries;
}

const NO_FIELD: FieldConfig = {};

/**
 * Settings that apply to the field at a concrete `path` (e.g. `$.queries["42"].score`): every
 * matching wildcard entry (`$.queries.*.score`) merged, more specific entries winning, then the
 * exact entry on top.
 */
export function getFieldConfig(config: LayoutConfig, path: string): FieldConfig {
  const exact = config.fields[path];
  const entries = wildcardEntries(config.fields);
  if (entries.length === 0) return exact ?? NO_FIELD;
  const tokens = tokenizePath(path);
  if (!tokens) return exact ?? NO_FIELD;

  let merged: FieldConfig | null = null;
  for (const entry of entries) {
    if (matchesPattern(entry.tokens, tokens)) merged = { ...(merged ?? {}), ...entry.field };
  }
  if (!merged) return exact ?? NO_FIELD;
  return exact ? { ...merged, ...exact } : merged;
}
