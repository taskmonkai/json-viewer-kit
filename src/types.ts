export type Theme = 'light' | 'dark';

/**
 * How a field is displayed.
 *
 * - `auto`   – pick a format from the value's shape (array of objects → table, other arrays → list,
 *              collection-like object → matrix when its entries are flat, accordion otherwise,
 *              other objects → card, primitive → text).
 * - `table`  – array: one row per item, one column per item key. Object: a key / value table.
 * - `matrix` – object of objects (e.g. `{ "Store B": { "clicks": 3 }, "Store C": { "clicks": 5 } }`):
 *              one row per key, one column per inner key. Column labels and formats are shared by
 *              all rows: they come from the first row whose field is configured.
 * - `accordion` – object / array: one collapsible section per entry. A section's content is only
 *              rendered once it is opened, which keeps long collections fast.
 * - `card`   – object: a card of label / value pairs. Array: a grid of cards, one per item.
 * - `list`   – array: a bulleted list of items. Object: a bulleted list of `key: value`.
 * - `text`   – primitive rendered as plain text.
 * - `badge`  – primitive rendered as a pill (good for statuses, tags, enums).
 * - `link`   – string rendered as a hyperlink.
 * - `image`  – string rendered as an image (the value is the `src`).
 * - `date`   – string / number timestamp rendered as a localized date-time.
 * - `json`   – raw, pretty-printed JSON.
 * - `hidden` – not rendered at all.
 */
export type DisplayFormat =
  | 'auto'
  | 'table'
  | 'matrix'
  | 'accordion'
  | 'card'
  | 'list'
  | 'text'
  | 'badge'
  | 'link'
  | 'image'
  | 'date'
  | 'json'
  | 'hidden';

/** Shape of the values found at a path. `mixed` means the values disagree (e.g. string and object). */
export type FieldKind = 'array' | 'object' | 'string' | 'number' | 'boolean' | 'null' | 'mixed';

export interface FieldConfig {
  /** Display format. Default: 'auto'. */
  format?: DisplayFormat;
  /** Label shown instead of the raw key (card row label, table column header, card title). */
  label?: string;
  /**
   * Objects only: treat every key as an entry of one collection, so its fields are configured
   * once under `path.*` instead of once per key. Detected automatically when unset (see
   * `isCollectionLike`).
   */
  collection?: boolean;
}

/**
 * Maps field paths to display settings.
 *
 * Paths are JSONPath-like and index-free, so one entry applies to every item of an array:
 * - `$`                 the root value
 * - `$.users`           the `users` key of the root object
 * - `$.users[]`         every item of the `users` array
 * - `$.users[].email`   the `email` key of every item of `users`
 * - `$["first name"]`   keys that are not plain identifiers are quoted
 * - `$.queries.*`       every value of the collection-like object `queries`
 * - `$.queries.*.score` the `score` key of every value of `queries`
 *
 * An entry with `*` applies to every key it matches; an entry for a specific path such as
 * `$.queries["42"].score` overrides it for that one field.
 *
 * Fields without an entry use `format: 'auto'` and their key as label.
 */
export interface LayoutConfig {
  version: 1;
  fields: Record<string, FieldConfig>;
}

/** One distinct path found in a JSON document, as listed by the configurator. */
export interface FieldSchema {
  /** Normalized path, see LayoutConfig. */
  path: string;
  /** Path of the parent field, or null for the root. */
  parentPath: string | null;
  /** Key in the parent object, '[]' for array items, '$' for the root. */
  key: string;
  /** Nesting depth; the root is 0. */
  depth: number;
  kind: FieldKind;
  /** A sample value found at this path (first non-null one). */
  sample: unknown;
  /**
   * Set for objects whose values are all objects, which can be grouped as a collection.
   * `active`: children are listed once under `path.*`; `auto`: what detection chose.
   */
  grouping?: { active: boolean; auto: boolean };
}

export interface JsonLayoutViewerProps {
  /** The JSON data to render. */
  data: unknown;
  /** Display configuration, typically produced by JsonLayoutConfigurator. Default: all 'auto'. */
  config?: LayoutConfig;
  /** Title shown above the root value. */
  title?: string;
  /** Visual theme. Default: 'light'. */
  theme?: Theme;
  /**
   * Entries rendered at first for arrays and collections; a "Show more" button reveals the next
   * batch. 0 shows everything. Default: 25.
   */
  pageSize?: number;
  /** Additional class name applied to the root element. */
  className?: string;
  id?: string;
}

export interface JsonLayoutConfiguratorProps {
  /** Sample JSON whose fields are listed for configuration. */
  data: unknown;
  /** Controlled configuration. Pass together with onChange. */
  value?: LayoutConfig;
  /** Initial configuration when uncontrolled. */
  defaultValue?: LayoutConfig;
  /** Called with the new configuration on every change. */
  onChange?: (config: LayoutConfig) => void;
  /** Render a live JsonLayoutViewer preview next to the field list. Default: true. */
  showPreview?: boolean;
  /** Show the generated configuration JSON with a copy button. Default: false. */
  showConfigJson?: boolean;
  /** Visual theme. Default: 'light'. */
  theme?: Theme;
  /** Additional class name applied to the root element. */
  className?: string;
  id?: string;
}
