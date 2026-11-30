import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import type {
  DisplayFormat,
  FieldSchema,
  JsonLayoutConfiguratorProps,
  LayoutConfig,
} from './types';
import { JsonLayoutViewer } from './JsonLayoutViewer';
import { collectSchema } from './utils/schema';
import { FORMAT_LABELS, formatsForKind, inferFormat } from './utils/format';
import { EMPTY_CONFIG, updateFieldConfig } from './utils/config';
import { ANY_KEY, ITEM_KEY, ROOT_PATH } from './utils/path';
import { injectStylesOnce } from './styles';

/**
 * Lists every field of `data` and lets the user pick a display format and label for each one.
 * The resulting LayoutConfig is reported through `onChange` and can be passed to JsonLayoutViewer.
 */
export function JsonLayoutConfigurator({
  data,
  value,
  defaultValue,
  onChange,
  showPreview = true,
  showConfigJson = false,
  theme = 'light',
  className,
  id,
}: JsonLayoutConfiguratorProps): JSX.Element {
  useEffect(() => {
    injectStylesOnce();
  }, []);

  const [internal, setInternal] = useState<LayoutConfig>(defaultValue ?? EMPTY_CONFIG);
  const config = value ?? internal;

  const setConfig = useCallback(
    (next: LayoutConfig) => {
      if (value === undefined) setInternal(next);
      onChange?.(next);
    },
    [value, onChange],
  );

  // The schema only depends on the `collection` overrides, not on formats or labels.
  const collectionKey = useMemo(
    () =>
      JSON.stringify(
        Object.entries(config.fields)
          .filter(([, f]) => typeof f.collection === 'boolean')
          .map(([p, f]) => [p, f.collection]),
      ),
    [config],
  );
  const schema = useMemo(
    () => collectSchema(data, config),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `collectionKey` captures what `config` contributes
    [data, collectionKey],
  );
  const inertPaths = useMemo(() => findInertPaths(schema, config), [schema, config]);

  const [copied, setCopied] = useState(false);
  const configJson = useMemo(() => JSON.stringify(config, null, 2), [config]);
  const copyConfig = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(configJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }, [configJson]);

  const configuredCount = Object.keys(config.fields).length;

  return (
    <div
      className={`jl-root jl-configurator${className ? ` ${className}` : ''}`}
      data-theme={theme}
      id={id}
    >
      <div className="jl-toolbar">
        <span className="jl-muted">
          {schema.length} field{schema.length === 1 ? '' : 's'} · {configuredCount} customized
        </span>
        <div className="jl-toolbar-actions">
          {showConfigJson && (
            <button type="button" className="jl-btn" onClick={copyConfig}>
              {copied ? 'Copied' : 'Copy config'}
            </button>
          )}
          <button
            type="button"
            className="jl-btn"
            onClick={() => setConfig(EMPTY_CONFIG)}
            disabled={configuredCount === 0}
          >
            Reset
          </button>
        </div>
      </div>

      <div className={`jl-config-body${showPreview ? ' jl-with-preview' : ''}`}>
        <div className="jl-config-pane">
          {data === undefined ? (
            <p className="jl-empty">No data to configure.</p>
          ) : (
            <table className="jl-table jl-field-table">
              <thead>
                <tr>
                  <th scope="col">Field</th>
                  <th scope="col">Format</th>
                  <th scope="col">Label</th>
                </tr>
              </thead>
              <tbody>
                {schema.map((field) => (
                  <FieldRow
                    key={field.path}
                    field={field}
                    config={config}
                    inert={inertPaths.has(field.path)}
                    onChange={(patch) => setConfig(updateFieldConfig(config, field.path, patch))}
                  />
                ))}
              </tbody>
            </table>
          )}
          {showConfigJson && (
            <details className="jl-config-json">
              <summary>Configuration JSON</summary>
              <pre className="jl-json">{configJson}</pre>
            </details>
          )}
        </div>
        {showPreview && (
          <div className="jl-preview-pane" aria-label="Preview">
            <div className="jl-pane-title">Preview</div>
            <JsonLayoutViewer data={data} config={config} theme={theme} />
          </div>
        )}
      </div>
    </div>
  );
}

interface FieldRowProps {
  field: FieldSchema;
  config: LayoutConfig;
  inert: boolean;
  onChange: (patch: { format?: DisplayFormat; label?: string; collection?: boolean }) => void;
}

function FieldRow({ field, config, inert, onChange }: FieldRowProps): JSX.Element {
  const baseId = useId();
  const current = config.fields[field.path] ?? {};
  const formats = formatsForKind(field.kind);
  const autoLabel = `Auto (${FORMAT_LABELS[inferFormat(field.sample)]})`;
  const displayKey =
    field.key === ROOT_PATH
      ? '(root)'
      : field.key === ITEM_KEY
        ? '[ ] items'
        : field.key === ANY_KEY
          ? '* each key'
          : field.key;
  const isPlaceholder = field.key === ITEM_KEY || field.key === ANY_KEY;

  return (
    <tr className={`jl-field-row${inert ? ' jl-inert' : ''}`} data-path={field.path}>
      <th scope="row" title={field.path}>
        <span className="jl-field-name" style={{ paddingLeft: `${field.depth * 16}px` }}>
          <span className={isPlaceholder ? 'jl-muted' : undefined}>{displayKey}</span>
          <span className={`jl-kind jl-kind-${field.kind}`}>{field.kind}</span>
        </span>
      </th>
      <td>
        <label className="jl-visually-hidden" htmlFor={`${baseId}-format`}>
          Format for {field.path}
        </label>
        <select
          id={`${baseId}-format`}
          className="jl-select"
          value={current.format ?? 'auto'}
          disabled={inert}
          onChange={(e) => onChange({ format: e.target.value as DisplayFormat })}
        >
          {formats.map((f) => (
            <option key={f} value={f}>
              {f === 'auto' ? autoLabel : FORMAT_LABELS[f]}
            </option>
          ))}
        </select>
        {field.grouping && (
          <label
            className="jl-group-toggle"
            title="Configure the fields of every key once, under '*', instead of once per key"
          >
            <input
              type="checkbox"
              checked={field.grouping.active}
              disabled={inert}
              aria-label={`Group keys of ${field.path}`}
              onChange={(e) =>
                onChange({
                  collection:
                    e.target.checked === field.grouping?.auto ? undefined : e.target.checked,
                })
              }
            />{' '}
            Group keys
          </label>
        )}
      </td>
      <td>
        <label className="jl-visually-hidden" htmlFor={`${baseId}-label`}>
          Label for {field.path}
        </label>
        <input
          id={`${baseId}-label`}
          className="jl-input"
          type="text"
          value={current.label ?? ''}
          placeholder={isPlaceholder || field.key === ROOT_PATH ? '' : field.key}
          disabled={inert}
          onChange={(e) => onChange({ label: e.target.value })}
        />
      </td>
    </tr>
  );
}

/** Paths whose settings have no effect because an ancestor is hidden or shown as raw JSON. */
function findInertPaths(schema: FieldSchema[], config: LayoutConfig): Set<string> {
  const inert = new Set<string>();
  for (const field of schema) {
    // schema lists parents first, so the parent's status is already known.
    const parent = field.parentPath;
    if (parent === null) continue;
    const parentFormat = config.fields[parent]?.format;
    if (inert.has(parent) || parentFormat === 'hidden' || parentFormat === 'json') {
      inert.add(field.path);
    }
  }
  return inert;
}
