export const ROOT_PATH = '$';
export const ITEM_KEY = '[]';
/** Path segment standing for every key of a collection-like object, as `[]` does for arrays. */
export const ANY_KEY = '*';

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/** Path of `key` inside the object at `parent`: `$.name`, or `$["first name"]` for odd keys. */
export function childPath(parent: string, key: string): string {
  return IDENTIFIER.test(key) ? `${parent}.${key}` : `${parent}[${JSON.stringify(key)}]`;
}

/** Path shared by every item of the array at `parent`. */
export function itemPath(parent: string): string {
  return `${parent}${ITEM_KEY}`;
}

/** Path shared by every value of the collection-like object at `parent`: `$.queries.*`. */
export function anyKeyPath(parent: string): string {
  return `${parent}.${ANY_KEY}`;
}

const WILDCARD_TOKEN = `.${ANY_KEY}`;
const TOKEN = /\.\*|\.[A-Za-z_$][A-Za-z0-9_$]*|\[\]|\["(?:[^"\\]|\\.)*"\]/y;

/** Splits a path after `$` into segments (`.a`, `["a b"]`, `[]`, `.*`), or null if malformed. */
export function tokenizePath(path: string): string[] | null {
  if (!path.startsWith(ROOT_PATH)) return null;
  const tokens: string[] = [];
  TOKEN.lastIndex = ROOT_PATH.length;
  while (TOKEN.lastIndex < path.length) {
    const start = TOKEN.lastIndex;
    const m = TOKEN.exec(path);
    if (!m || m.index !== start) return null;
    tokens.push(m[0]);
  }
  return tokens;
}

export function isWildcardToken(token: string): boolean {
  return token === WILDCARD_TOKEN;
}

/** Whether a concrete path matches a pattern; `.*` in the pattern matches any one object key. */
export function matchesPattern(pattern: string[], path: string[]): boolean {
  if (pattern.length !== path.length) return false;
  return pattern.every((t, i) => t === path[i] || (isWildcardToken(t) && path[i] !== ITEM_KEY));
}
