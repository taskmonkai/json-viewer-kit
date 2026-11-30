# json-viewer-kit

React components for choosing **how each field of a JSON document is displayed**, and for rendering
the JSON with those choices. Example: show an array as a table, an object as a card, a status as a badge, a URL as a link.

- `JsonLayoutConfigurator` lists every field in a sample JSON. For each one you pick a display format and an optional label, and a live preview updates as you go. It outputs a plain, serializable `LayoutConfig`.
- `JsonLayoutViewer` renders any JSON of the same shape using a `LayoutConfig`.

The two components are separate, so you can build the config in an admin screen, save it (it's plain JSON), and pass it to the viewer anywhere else.

## Install

```bash
npm install json-viewer-kit
```

Peer dependencies: `react` and `react-dom` >= 17. Styles are injected automatically, so you don't need to import any CSS.

## Usage

```tsx
import { useState } from 'react';
import { JsonLayoutConfigurator, JsonLayoutViewer, type LayoutConfig } from 'json-viewer-kit';

function Admin({ sample }: { sample: unknown }) {
  const [config, setConfig] = useState<LayoutConfig>({ version: 1, fields: {} });
  return (
    <>
      <JsonLayoutConfigurator data={sample} value={config} onChange={setConfig} />
      <button onClick={() => save(config)}>Save layout</button>
    </>
  );
}

function Page({ data, config }: { data: unknown; config: LayoutConfig }) {
  return <JsonLayoutViewer data={data} config={config} />;
}
```

## The config format

```json
{
  "version": 1,
  "fields": {
    "$": { "label": "Company profile" },
    "$.website": { "format": "link" },
    "$.status": { "format": "badge" },
    "$.employees": { "format": "table" },
    "$.employees[].email": { "label": "E-mail" },
    "$.tags[]": { "format": "badge" },
    "$.internal": { "format": "hidden" }
  }
}
```

Paths don't include array indexes, so a single entry covers every item in an array:

| Path                | Meaning                                    |
| ------------------- | ------------------------------------------ |
| `$`                 | the root value                             |
| `$.users`           | the `users` key                            |
| `$.users[]`         | each item of `users`                       |
| `$.users[].email`   | the `email` key of each item of `users`    |
| `$["first name"]`   | keys that aren't plain identifiers         |
| `$.queries.*`       | each value of the collection `queries`     |
| `$.queries.*.score` | the `score` key of each value of `queries` |

A field with no entry uses `auto` and its raw key as the label.

### Collections (objects used as maps)

Objects like `{ "500100": {...}, "500107": {...} }` or `{ "Store B": {...}, "Store C": {...} }` are collections: every value has the same shape. The configurator detects them and lists their fields once under `*`, so one entry such as `$.queries.*.verdict` applies to every query, however many there are. An entry for a specific key, such as `$.queries["500100"].verdict`, overrides the `*` entry for that key only.

An object is detected as a collection when all of its values are objects with similar keys (each has at least half of all the keys seen), and it either has ID-like keys (numbers or UUIDs) and 2+ entries, or 3+ entries. To override detection, untick or tick **Group keys** in the configurator, which sets `"collection": false` or `true` on that field.

### Formats

| Format      | Applies to        | Renders as                                                                                                                                                                                                                                                               |
| ----------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `auto`      | any               | array of objects → table, other arrays → list, collection of flat objects → matrix, other collections → accordion, other objects → card, else text                                                                                                                       |
| `table`     | array             | one row per item, one column per key (a hidden item field also hides its column)                                                                                                                                                                                         |
| `table`     | object            | a two-column key / value table                                                                                                                                                                                                                                           |
| `matrix`    | object of objects | one row per key, one column per inner key, e.g. `{ "Store B": { "ndcg": 0.2 }, "Store C": { "ndcg": 0.1 } }`. Configure a whole column with a `*` entry (e.g. `$.sites.*.ndcg`). Without one, a column's label and visibility come from the first row that configures it |
| `accordion` | object / array    | one collapsible section per entry, closed by default; a section's content is only rendered once it's opened. With more than 5 entries, a search box filters sections by title and visible content (hidden fields aren't searched; every word must match)                 |
| `card`      | object            | a card of label / value pairs                                                                                                                                                                                                                                            |
| `card`      | array             | a grid of cards, one per item                                                                                                                                                                                                                                            |
| `list`      | array / object    | a bulleted list                                                                                                                                                                                                                                                          |
| `text`      | primitive         | plain text                                                                                                                                                                                                                                                               |
| `badge`     | primitive         | a pill (statuses, tags, enums)                                                                                                                                                                                                                                           |
| `link`      | string            | a hyperlink (only `http(s):`, `mailto:`, `tel:` and relative URLs)                                                                                                                                                                                                       |
| `image`     | string            | an `<img>` (only `http(s):`, `data:image/` and relative URLs)                                                                                                                                                                                                            |
| `date`      | string / number   | a localized date-time                                                                                                                                                                                                                                                    |
| `json`      | any               | pretty-printed raw JSON                                                                                                                                                                                                                                                  |
| `hidden`    | any               | not rendered                                                                                                                                                                                                                                                             |

If a format doesn't fit the value it's applied to, for example `table` on a string, the viewer falls back to the `auto` format instead of failing. The configurator only offers formats that suit each field's type. When a parent field is set to `hidden` or `json`, the settings on its children no longer have any effect, so the configurator greys those rows out.

## API

### `<JsonLayoutConfigurator />`

| Prop              | Type                             | Default   | Description                                          |
| ----------------- | -------------------------------- | --------- | ---------------------------------------------------- |
| `data`            | `unknown`                        | —         | Sample JSON whose fields are listed                  |
| `value`           | `LayoutConfig`                   | —         | Controlled config (use together with `onChange`)     |
| `defaultValue`    | `LayoutConfig`                   | empty     | Starting config when uncontrolled                    |
| `onChange`        | `(config: LayoutConfig) => void` | —         | Called on every change                               |
| `showPreview`     | `boolean`                        | `true`    | Show a live `JsonLayoutViewer` beside the field list |
| `showConfigJson`  | `boolean`                        | `false`   | Show the config JSON and a "Copy config" button      |
| `theme`           | `'light' \| 'dark'`              | `'light'` |                                                      |
| `className`, `id` | `string`                         | —         |                                                      |

### `<JsonLayoutViewer />`

| Prop              | Type                | Default                 | Description                                                                                                               |
| ----------------- | ------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `data`            | `unknown`           | —                       | JSON to render                                                                                                            |
| `config`          | `LayoutConfig`      | all auto                | Display configuration                                                                                                     |
| `title`           | `string`            | `config.fields.$.label` | Heading above the content                                                                                                 |
| `theme`           | `'light' \| 'dark'` | `'light'`               |                                                                                                                           |
| `pageSize`        | `number`            | `25`                    | Entries shown at first for long arrays and collections; a "Show more" button reveals the next batch. `0` shows everything |
| `className`, `id` | `string`            | —                       |                                                                                                                           |

### Helpers

- `createLayoutConfig(fields?)` builds a `LayoutConfig`.
- `updateFieldConfig(config, path, patch)` returns an updated copy and removes entries that are back to their defaults.
- `collectSchema(data, config?)` returns the field list (`FieldSchema[]`) that the configurator shows. `config` is only read for `collection` overrides.
- `getFieldConfig(config, path)` returns the settings that apply to a concrete path, merging matching `*` entries with the exact entry.
- `isCollectionLike(objects)` is the collection-detection heuristic.
- `inferFormat(value)` and `resolveFormat(format, value)` expose the format-resolution rules.

## Theming

Everything is scoped under `.jl-root`. To restyle, override the CSS variables (`--jl-bg`, `--jl-surface`, `--jl-fg`, `--jl-muted`, `--jl-border`, `--jl-accent`, `--jl-badge-bg`, `--jl-badge-fg`) through your own `className`.

## Development

```bash
npm install
npm run dev        # demo app at http://localhost:5173
npm test
npm run typecheck
npm run lint
npm run build      # dist/ (ESM + CJS + .d.ts)
```

## License

MIT

# json-viewer-kit
