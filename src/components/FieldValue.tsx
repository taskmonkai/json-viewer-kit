import { useId, useMemo, useRef, useState } from 'react';
import type { DisplayFormat, LayoutConfig } from '../types';
import { getFieldConfig } from '../utils/config';
import { isPlainObject, resolveFormat } from '../utils/format';
import { childPath, itemPath } from '../utils/path';
import { downloadElementAsPdf } from '../utils/pdf';

/** Stops runaway recursion on cyclic or absurdly deep data. */
const MAX_RENDER_DEPTH = 64;
export const DEFAULT_PAGE_SIZE = 25;
/** Accordions get a search box when they have more entries than this. */
export const ACCORDION_SEARCH_THRESHOLD = 5;

interface Ctx {
  config: LayoutConfig;
  depth: number;
  pageSize: number;
}

export interface FieldValueProps {
  value: unknown;
  path: string;
  config: LayoutConfig;
  /** Rendered inside a table cell: 'auto' containers become compact JSON instead of nested blocks. */
  inline?: boolean;
  depth?: number;
  /** Entries shown before a "Show more" button; 0 shows all. */
  pageSize?: number;
}

/** Renders `value` (found at `path`) using the format configured for that path. */
export function FieldValue({
  value,
  path,
  config,
  inline = false,
  depth = 0,
  pageSize = DEFAULT_PAGE_SIZE,
}: FieldValueProps): JSX.Element | null {
  const ctx: Ctx = { config, depth, pageSize };
  if (depth > MAX_RENDER_DEPTH) return <JsonBlock value={value} inline />;

  const field = getFieldConfig(config, path);
  const configured = field.format;
  if (
    inline &&
    (configured ?? 'auto') === 'auto' &&
    (Array.isArray(value) || isPlainObject(value))
  ) {
    return <JsonBlock value={value} inline />;
  }

  const format = resolveFormat(configured, value);
  switch (format) {
    case 'hidden':
      return null;
    case 'json':
      return <JsonBlock value={value} inline={inline} />;
    case 'table':
      return Array.isArray(value) ? (
        <ArrayTable items={value} path={path} ctx={ctx} />
      ) : (
        <ObjectTable obj={value as Record<string, unknown>} path={path} ctx={ctx} />
      );
    case 'matrix':
      return <ObjectMatrix obj={value as Record<string, unknown>} path={path} ctx={ctx} />;
    case 'accordion':
      return (
        <Accordion value={value as unknown[] | Record<string, unknown>} path={path} ctx={ctx} />
      );
    case 'card':
      return Array.isArray(value) ? (
        <CardGrid items={value} path={path} ctx={ctx} />
      ) : (
        <ObjectCard obj={value as Record<string, unknown>} path={path} ctx={ctx} />
      );
    case 'list':
      return Array.isArray(value) ? (
        <ArrayList items={value} path={path} ctx={ctx} />
      ) : (
        <ObjectList obj={value as Record<string, unknown>} path={path} ctx={ctx} />
      );
    default:
      return <Primitive value={value} format={format} alt={field.label} />;
  }
}

/** Renders a nested value one level deeper, carrying the context along. */
function Child({
  value,
  path,
  ctx,
  inline,
}: {
  value: unknown;
  path: string;
  ctx: Ctx;
  inline?: boolean;
}): JSX.Element | null {
  return (
    <FieldValue
      value={value}
      path={path}
      config={ctx.config}
      depth={ctx.depth + 1}
      pageSize={ctx.pageSize}
      inline={inline}
    />
  );
}

export function fieldLabel(config: LayoutConfig, path: string, key: string): string {
  return getFieldConfig(config, path).label || key;
}

const BLOCK_FORMATS = new Set<DisplayFormat>([
  'table',
  'matrix',
  'accordion',
  'card',
  'list',
  'json',
]);

/** Whether `value` renders as a block (table, card, ...), so its key goes above it, not beside it. */
function isBlock(value: unknown, path: string, config: LayoutConfig): boolean {
  const nonEmpty = Array.isArray(value)
    ? value.length > 0
    : isPlainObject(value) && Object.keys(value).length > 0;
  return nonEmpty && BLOCK_FORMATS.has(resolveFormat(getFieldConfig(config, path).format, value));
}

function isHidden(config: LayoutConfig, path: string): boolean {
  return getFieldConfig(config, path).format === 'hidden';
}

/** Visible [key, path] pairs of an object, in key order. */
function visibleEntries(
  obj: Record<string, unknown>,
  path: string,
  config: LayoutConfig,
): Array<[string, string]> {
  return Object.keys(obj)
    .map((k): [string, string] => [k, childPath(path, k)])
    .filter(([, p]) => !isHidden(config, p));
}

/** How many of `total` entries to render, and a "Show more" button when some are left out. */
function usePage(total: number, pageSize: number): { limit: number; more: JSX.Element | null } {
  const [limit, setLimit] = useState(pageSize > 0 ? pageSize : Infinity);
  const remaining = total - limit;
  const more =
    remaining > 0 ? (
      <button
        type="button"
        className="jl-btn jl-more"
        onClick={() => setLimit((l) => l + pageSize)}
      >
        Show {Math.min(pageSize, remaining)} more ({remaining} not shown)
      </button>
    ) : null;
  return { limit, more };
}

function Empty({ text = 'Empty' }: { text?: string }): JSX.Element {
  return <span className="jl-empty">{text}</span>;
}

function JsonBlock({ value, inline }: { value: unknown; inline: boolean }): JSX.Element {
  let text: string;
  try {
    text = JSON.stringify(value, null, inline ? undefined : 2) ?? String(value);
  } catch {
    text = String(value);
  }
  return inline ? (
    <code className="jl-json-inline" title={text}>
      {text}
    </code>
  ) : (
    <pre className="jl-json">{text}</pre>
  );
}

function ArrayTable({ items, path, ctx }: { items: unknown[]; path: string; ctx: Ctx }) {
  const { limit, more } = usePage(items.length, ctx.pageSize);
  if (items.length === 0) return <Empty />;
  const itemP = itemPath(path);
  const columns: string[] = [];
  const seen = new Set<string>();
  let hasValueColumn = false;
  for (const item of items) {
    if (!isPlainObject(item)) {
      hasValueColumn = true;
      continue;
    }
    for (const k of Object.keys(item)) {
      if (!seen.has(k)) {
        seen.add(k);
        columns.push(k);
      }
    }
  }
  const visibleColumns = columns
    .filter((c) => !isHidden(ctx.config, childPath(itemP, c)))
    .map((c) => {
      const path = childPath(itemP, c);
      return { key: c, path, subKeys: subColumns(items, c, path, ctx.config) };
    });
  const grouped = visibleColumns.some((c) => c.subKeys);
  const valueLabel = fieldLabel(ctx.config, itemP, 'Value');

  return (
    <div className="jl-table-scroll">
      <table className={grouped ? 'jl-table jl-grouped-table' : 'jl-table'}>
        <thead>
          <tr>
            {visibleColumns.map((c) =>
              c.subKeys ? (
                <th key={c.key} scope="colgroup" colSpan={c.subKeys.length}>
                  {fieldLabel(ctx.config, c.path, c.key)}
                </th>
              ) : (
                <th key={c.key} scope="col" rowSpan={grouped ? 2 : undefined}>
                  {fieldLabel(ctx.config, c.path, c.key)}
                </th>
              ),
            )}
            {hasValueColumn && (
              <th scope="col" rowSpan={grouped ? 2 : undefined}>
                {valueLabel}
              </th>
            )}
          </tr>
          {grouped && (
            <tr>
              {visibleColumns.flatMap((c) =>
                (c.subKeys ?? []).map((sub) => (
                  <th key={`${c.key}.${sub}`} scope="col">
                    {fieldLabel(ctx.config, childPath(c.path, sub), sub)}
                  </th>
                )),
              )}
            </tr>
          )}
        </thead>
        <tbody>
          {items.slice(0, limit).map((item, i) => {
            const obj = isPlainObject(item) ? item : null;
            return (
              <tr key={i}>
                {visibleColumns.map((c) => {
                  if (c.subKeys) {
                    const cell = obj ? obj[c.key] : null;
                    const inner = isPlainObject(cell) ? cell : null;
                    return c.subKeys.map((sub) => (
                      <td key={`${c.key}.${sub}`}>
                        {inner && sub in inner ? (
                          <Child
                            value={inner[sub]}
                            path={childPath(c.path, sub)}
                            ctx={ctx}
                            inline
                          />
                        ) : null}
                      </td>
                    ));
                  }
                  return (
                    <td key={c.key}>
                      {obj && c.key in obj ? (
                        <Child value={obj[c.key]} path={c.path} ctx={ctx} inline />
                      ) : null}
                    </td>
                  );
                })}
                {hasValueColumn && (
                  <td>{obj ? null : <Child value={item} path={itemP} ctx={ctx} inline />}</td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {more}
    </div>
  );
}

/**
 * Sub-columns for column `key` of an array table, or null when it is not split. A column with no
 * format of its own is split when every row's value is a flat object (or absent / null), so
 * `{"L1": 0, "L2": 1}` shows as an "L1" and an "L2" column under one heading.
 */
function subColumns(
  items: unknown[],
  key: string,
  path: string,
  config: LayoutConfig,
): string[] | null {
  if ((getFieldConfig(config, path).format ?? 'auto') !== 'auto') return null;
  const subKeys: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (!isPlainObject(item)) continue;
    const v = item[key];
    if (v === null || v === undefined) continue;
    if (!isPlainObject(v)) return null;
    for (const [k, inner] of Object.entries(v)) {
      if (Array.isArray(inner) || isPlainObject(inner)) return null;
      if (!seen.has(k)) {
        seen.add(k);
        subKeys.push(k);
      }
    }
  }
  const visible = subKeys.filter((k) => !isHidden(config, childPath(path, k)));
  return visible.length > 0 ? visible : null;
}

function ObjectTable({ obj, path, ctx }: { obj: Record<string, unknown>; path: string; ctx: Ctx }) {
  const entries = visibleEntries(obj, path, ctx.config);
  const { limit, more } = usePage(entries.length, ctx.pageSize);
  if (entries.length === 0) return <Empty />;
  return (
    <div className="jl-table-scroll">
      <table className="jl-table jl-kv-table">
        <tbody>
          {entries.slice(0, limit).map(([k, p]) =>
            isBlock(obj[k], p, ctx.config) ? (
              <tr key={k}>
                <td colSpan={2} className="jl-block-cell">
                  <div className="jl-block-key">{fieldLabel(ctx.config, p, k)}</div>
                  <Child value={obj[k]} path={p} ctx={ctx} />
                </td>
              </tr>
            ) : (
              <tr key={k}>
                <th scope="row">{fieldLabel(ctx.config, p, k)}</th>
                <td>
                  <Child value={obj[k]} path={p} ctx={ctx} />
                </td>
              </tr>
            ),
          )}
        </tbody>
      </table>
      {more}
    </div>
  );
}

/**
 * Object of objects as a grid: one row per key, one column per inner key. Every row has its own
 * path for each cell (`$.sites.storeB.clicks`, `$.sites.storeC.clicks`, ...). A wildcard entry
 * (`$.sites.*.clicks`) configures the whole column; otherwise a column's label and visibility
 * come from the first row that configures that column, and its format is the fallback for rows
 * without their own setting.
 */
function ObjectMatrix({
  obj,
  path,
  ctx,
}: {
  obj: Record<string, unknown>;
  path: string;
  ctx: Ctx;
}) {
  const rows = visibleEntries(obj, path, ctx.config);
  const { limit, more } = usePage(rows.length, ctx.pageSize);
  if (rows.length === 0) return <Empty />;

  const columns: string[] = [];
  const seen = new Set<string>();
  let hasValueColumn = false;
  for (const [k] of rows) {
    const row = obj[k];
    if (!isPlainObject(row)) {
      hasValueColumn = true;
      continue;
    }
    for (const c of Object.keys(row)) {
      if (!seen.has(c)) {
        seen.add(c);
        columns.push(c);
      }
    }
  }

  const isConfigured = (p: string) => Object.keys(getFieldConfig(ctx.config, p)).length > 0;
  /** Path whose config drives column `c`: the first row that configures it, else the first row. */
  const columnPath = (c: string): string => {
    let fallback: string | null = null;
    for (const [k, rowP] of rows) {
      const row = obj[k];
      if (!isPlainObject(row) || !(c in row)) continue;
      const p = childPath(rowP, c);
      if (isConfigured(p)) return p;
      fallback ??= p;
    }
    return fallback ?? childPath(rows[0][1], c);
  };
  const visibleColumns = columns
    .map((c) => ({ key: c, path: columnPath(c) }))
    .filter((c) => !isHidden(ctx.config, c.path));

  return (
    <div className="jl-table-scroll">
      <table className="jl-table jl-matrix-table">
        <thead>
          <tr>
            <td aria-hidden="true" />
            {visibleColumns.map((c) => (
              <th key={c.key} scope="col">
                {fieldLabel(ctx.config, c.path, c.key)}
              </th>
            ))}
            {hasValueColumn && <th scope="col">Value</th>}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, limit).map(([k, rowP]) => {
            const row = isPlainObject(obj[k]) ? (obj[k] as Record<string, unknown>) : null;
            return (
              <tr key={k}>
                <th scope="row">{fieldLabel(ctx.config, rowP, k)}</th>
                {visibleColumns.map((c) => {
                  const ownPath = childPath(rowP, c.key);
                  return (
                    <td key={c.key}>
                      {row && c.key in row ? (
                        <Child
                          value={row[c.key]}
                          path={isConfigured(ownPath) ? ownPath : c.path}
                          ctx={ctx}
                          inline
                        />
                      ) : null}
                    </td>
                  );
                })}
                {hasValueColumn && (
                  <td>{row ? null : <Child value={obj[k]} path={rowP} ctx={ctx} inline />}</td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {more}
    </div>
  );
}

interface SectionEntry {
  key: string;
  label: string;
  path: string;
  value: unknown;
}

/** One collapsible section per entry; a section's content is only rendered while it is open. */
function Accordion({
  value,
  path,
  ctx,
}: {
  value: unknown[] | Record<string, unknown>;
  path: string;
  ctx: Ctx;
}) {
  let entries: SectionEntry[];
  if (Array.isArray(value)) {
    const itemP = itemPath(path);
    const itemLabel = getFieldConfig(ctx.config, itemP).label || 'Item';
    entries = value.map((v, i) => ({
      key: String(i),
      label: `${itemLabel} ${i + 1}`,
      path: itemP,
      value: v,
    }));
  } else {
    entries = visibleEntries(value, path, ctx.config).map(([k, p]) => ({
      key: k,
      label: fieldLabel(ctx.config, p, k),
      path: p,
      value: value[k],
    }));
  }
  const searchable = entries.length > ACCORDION_SEARCH_THRESHOLD;
  const [query, setQuery] = useState('');
  const searching = searchable && query.trim() !== '';
  const searchId = useId();

  // Built once, on the first search, then reused while typing.
  const texts = useMemo(
    () =>
      searching
        ? entries.map((e) =>
            `${e.label}\n${searchableText(e.value, e.path, ctx.config, 0)}`.toLowerCase(),
          )
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `entries` derives from value/path/config
    [searching, value, path, ctx.config],
  );
  const terms = query.trim().toLowerCase().split(/\s+/);
  const shown =
    searching && texts
      ? entries.filter((_, i) => terms.every((t) => texts[i].includes(t)))
      : entries;

  const { limit, more } = usePage(shown.length, ctx.pageSize);
  if (entries.length === 0) return <Empty />;

  return (
    <div className="jl-accordion">
      {searchable && (
        <div className="jl-section-search">
          <label className="jl-visually-hidden" htmlFor={searchId}>
            Search {entries.length} sections
          </label>
          <input
            id={searchId}
            className="jl-input"
            type="search"
            placeholder={`Search ${entries.length} entries…`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {searching && (
            <span className="jl-muted" role="status">
              {shown.length} of {entries.length}
            </span>
          )}
        </div>
      )}
      {shown.slice(0, limit).map((e) => (
        <Section key={e.key} entry={e} ctx={ctx} />
      ))}
      {searching && shown.length === 0 && <Empty text="No matching entries" />}
      {more}
    </div>
  );
}

/** Text a viewer could see in `value`: primitive values, skipping hidden fields. */
function searchableText(value: unknown, path: string, config: LayoutConfig, depth: number): string {
  if (depth > MAX_RENDER_DEPTH) return '';
  const format = getFieldConfig(config, path).format;
  if (format === 'hidden') return '';
  if (format === 'json') {
    try {
      return JSON.stringify(value) ?? '';
    } catch {
      return '';
    }
  }
  if (Array.isArray(value)) {
    const itemP = itemPath(path);
    return value.map((v) => searchableText(v, itemP, config, depth + 1)).join('\n');
  }
  if (isPlainObject(value)) {
    return Object.keys(value)
      .map((k) => searchableText(value[k], childPath(path, k), config, depth + 1))
      .join('\n');
  }
  return value === null || value === undefined ? '' : String(value);
}

function Section({ entry, ctx }: { entry: SectionEntry; ctx: Ctx }) {
  const [open, setOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  return (
    <details className="jl-section" open={open}>
      <summary
        onClick={(e) => {
          e.preventDefault();
          setOpen((o) => !o);
        }}
      >
        {entry.label}
      </summary>
      {open && (
        <div className="jl-section-body">
          <div ref={contentRef}>
            <Child value={entry.value} path={entry.path} ctx={ctx} />
          </div>
          <div className="jl-pdf-actions">
            <button
              type="button"
              className="jl-btn"
              aria-label={`Download ${entry.label} as PDF`}
              onClick={() =>
                contentRef.current && downloadElementAsPdf(contentRef.current, entry.label)
              }
            >
              Download PDF
            </button>
          </div>
        </div>
      )}
    </details>
  );
}

function CardBody({ obj, path, ctx }: { obj: Record<string, unknown>; path: string; ctx: Ctx }) {
  const entries = visibleEntries(obj, path, ctx.config);
  if (entries.length === 0) return <Empty />;
  return (
    <dl className="jl-card-fields">
      {entries.map(([k, p]) => (
        <div
          key={k}
          className={
            isBlock(obj[k], p, ctx.config) ? 'jl-card-field jl-card-field-block' : 'jl-card-field'
          }
        >
          <dt>{fieldLabel(ctx.config, p, k)}</dt>
          <dd>
            <Child value={obj[k]} path={p} ctx={ctx} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ObjectCard({ obj, path, ctx }: { obj: Record<string, unknown>; path: string; ctx: Ctx }) {
  return (
    <div className="jl-card">
      <CardBody obj={obj} path={path} ctx={ctx} />
    </div>
  );
}

function CardGrid({ items, path, ctx }: { items: unknown[]; path: string; ctx: Ctx }) {
  const { limit, more } = usePage(items.length, ctx.pageSize);
  if (items.length === 0) return <Empty />;
  const itemP = itemPath(path);
  const itemFormat = getFieldConfig(ctx.config, itemP).format;
  return (
    <>
      <div className="jl-card-grid">
        {items.slice(0, limit).map((item, i) => (
          <div key={i} className="jl-card">
            {isPlainObject(item) && resolveFormat(itemFormat, item) === 'card' ? (
              <CardBody obj={item} path={itemP} ctx={ctx} />
            ) : (
              <Child value={item} path={itemP} ctx={ctx} />
            )}
          </div>
        ))}
      </div>
      {more}
    </>
  );
}

function ArrayList({ items, path, ctx }: { items: unknown[]; path: string; ctx: Ctx }) {
  const { limit, more } = usePage(items.length, ctx.pageSize);
  if (items.length === 0) return <Empty />;
  const itemP = itemPath(path);
  return (
    <>
      <ul className="jl-list">
        {items.slice(0, limit).map((item, i) => (
          <li key={i}>
            <Child value={item} path={itemP} ctx={ctx} />
          </li>
        ))}
      </ul>
      {more}
    </>
  );
}

function ObjectList({ obj, path, ctx }: { obj: Record<string, unknown>; path: string; ctx: Ctx }) {
  const entries = visibleEntries(obj, path, ctx.config);
  const { limit, more } = usePage(entries.length, ctx.pageSize);
  if (entries.length === 0) return <Empty />;
  return (
    <>
      <ul className="jl-list">
        {entries.slice(0, limit).map(([k, p]) => (
          <li key={k}>
            <span className="jl-list-key">{fieldLabel(ctx.config, p, k)}:</span>{' '}
            <Child value={obj[k]} path={p} ctx={ctx} />
          </li>
        ))}
      </ul>
      {more}
    </>
  );
}

/** Numbers show at most 2 decimal digits (0.3225666 → 0.32, 1.5 → 1.5, 3 → 3); other values as is. */
export function formatNumber(value: unknown): string {
  if (typeof value !== 'number' || Number.isInteger(value) || !Number.isFinite(value)) {
    return String(value);
  }
  const rounded = Math.round(value * 100) / 100;
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

const SAFE_URL = /^(https?:|mailto:|tel:|\/|\.{0,2}\/|#)/i;
const SAFE_IMAGE_URL = /^(https?:|data:image\/|\/|\.{0,2}\/)/i;

function Primitive({
  value,
  format,
  alt,
}: {
  value: unknown;
  format: Exclude<
    DisplayFormat,
    'auto' | 'hidden' | 'json' | 'table' | 'matrix' | 'accordion' | 'card' | 'list'
  >;
  alt?: string;
}): JSX.Element {
  if (value === null || value === undefined) return <span className="jl-null">—</span>;
  const text = String(value);
  const rounded = formatNumber(value);
  const full = rounded !== text ? text : undefined;

  switch (format) {
    case 'badge':
      return (
        <span className="jl-badge" title={full}>
          {rounded}
        </span>
      );
    case 'link':
      return typeof value === 'string' && SAFE_URL.test(value.trim()) ? (
        <a className="jl-link" href={value.trim()} target="_blank" rel="noopener noreferrer">
          {text}
        </a>
      ) : (
        <span className="jl-text">{text}</span>
      );
    case 'image':
      return typeof value === 'string' && SAFE_IMAGE_URL.test(value.trim()) ? (
        <img className="jl-image" src={value.trim()} alt={alt ?? ''} loading="lazy" />
      ) : (
        <span className="jl-text">{text}</span>
      );
    case 'date': {
      const date = typeof value === 'number' || typeof value === 'string' ? new Date(value) : null;
      return date && !Number.isNaN(date.getTime()) ? (
        <time className="jl-date" dateTime={date.toISOString()}>
          {date.toLocaleString()}
        </time>
      ) : (
        <span className="jl-text">{text}</span>
      );
    }
    default:
      return (
        <span className={`jl-text jl-${typeof value}`} title={full}>
          {rounded}
        </span>
      );
  }
}
