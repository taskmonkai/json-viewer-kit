export const STYLE_ELEMENT_ID = 'jl-json-layout-styles';

export const CSS = `
.jl-root {
  --jl-bg: #ffffff;
  --jl-surface: #f6f8fa;
  --jl-fg: #1f2328;
  --jl-muted: #6e7781;
  --jl-border: #e2e5e9;
  --jl-accent: #1257c9;
  --jl-badge-bg: #ddf4ff;
  --jl-badge-fg: #0550ae;
  --jl-shadow: 0 1px 2px rgba(31, 35, 40, 0.06);

  background: var(--jl-bg);
  color: var(--jl-fg);
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  font-size: 14px;
  line-height: 1.5;
  text-align: left;
  box-sizing: border-box;
}
.jl-root[data-theme='dark'] {
  --jl-bg: #0d1117;
  --jl-surface: #161b22;
  --jl-fg: #e6edf3;
  --jl-muted: #8b949e;
  --jl-border: #30363d;
  --jl-accent: #79c0ff;
  --jl-badge-bg: #0c2d6b;
  --jl-badge-fg: #a5d6ff;
  --jl-shadow: none;
}
.jl-root *,
.jl-root *::before,
.jl-root *::after {
  box-sizing: border-box;
}
.jl-muted,
.jl-empty,
.jl-null {
  color: var(--jl-muted);
}
.jl-empty {
  font-style: italic;
}
.jl-title {
  margin: 0 0 12px;
  font-size: 18px;
}

/* ---- viewer ---- */
.jl-card {
  background: var(--jl-bg);
  border: 1px solid var(--jl-border);
  border-radius: 8px;
  padding: 12px 14px;
  box-shadow: var(--jl-shadow);
  min-width: 0;
}
.jl-card .jl-card {
  background: var(--jl-surface);
  box-shadow: none;
}
.jl-card-fields {
  display: grid;
  grid-template-columns: minmax(80px, max-content) 1fr;
  gap: 6px 16px;
  margin: 0;
}
.jl-card-field {
  display: contents;
}
.jl-card-field dt {
  color: var(--jl-muted);
  font-weight: 600;
  font-size: 13px;
}
.jl-card-field-block dt,
.jl-card-field-block dd {
  grid-column: 1 / -1;
}
.jl-card-field-block dd {
  margin-top: -2px;
}
.jl-card-field dd {
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
}
.jl-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 12px;
}
.jl-table-scroll {
  overflow-x: auto;
  max-width: 100%;
}
.jl-table {
  border-collapse: collapse;
  width: 100%;
}
.jl-table th,
.jl-table td {
  border: 1px solid var(--jl-border);
  padding: 6px 10px;
  text-align: left;
  vertical-align: top;
}
.jl-table thead th {
  background: var(--jl-surface);
  color: var(--jl-muted);
  font-weight: 600;
  font-size: 13px;
  white-space: nowrap;
}
.jl-kv-table th[scope='row'],
.jl-matrix-table th[scope='row'] {
  background: var(--jl-surface);
  color: var(--jl-muted);
  font-weight: 600;
  width: 1%;
  white-space: nowrap;
}
.jl-block-key {
  color: var(--jl-muted);
  font-weight: 600;
  font-size: 13px;
  margin-bottom: 6px;
}
.jl-grouped-table thead th {
  border: 1px solid var(--jl-border);
}
.jl-grouped-table thead th[scope='colgroup'] {
  text-align: center;
}
.jl-matrix-table thead td {
  border: none;
}
.jl-accordion {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.jl-section-search {
  display: flex;
  align-items: center;
  gap: 8px;
}
.jl-section-search .jl-input {
  max-width: 320px;
}
.jl-section {
  border: 1px solid var(--jl-border);
  border-radius: 8px;
  background: var(--jl-bg);
}
.jl-section > summary {
  cursor: pointer;
  padding: 6px 12px;
  font-weight: 600;
}
.jl-section[open] > summary {
  border-bottom: 1px solid var(--jl-border);
}
.jl-section-body {
  padding: 10px 12px;
}
.jl-pdf-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 10px;
}
.jl-btn.jl-more {
  margin-top: 8px;
}
.jl-list {
  margin: 0;
  padding-left: 20px;
}
.jl-list > li + li {
  margin-top: 4px;
}
.jl-list-key {
  color: var(--jl-muted);
  font-weight: 600;
}
.jl-badge {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--jl-badge-bg);
  color: var(--jl-badge-fg);
  font-size: 12px;
  font-weight: 600;
}
.jl-link {
  color: var(--jl-accent);
  overflow-wrap: anywhere;
}
.jl-image {
  display: block;
  max-width: 100%;
  max-height: 160px;
  border-radius: 6px;
}
.jl-json,
.jl-json-inline {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
}
.jl-json {
  margin: 0;
  padding: 8px 10px;
  background: var(--jl-surface);
  border: 1px solid var(--jl-border);
  border-radius: 6px;
  overflow: auto;
  max-height: 320px;
  white-space: pre;
}
.jl-json-inline {
  display: inline-block;
  max-width: 320px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
  color: var(--jl-muted);
}

/* ---- configurator ---- */
.jl-configurator {
  border: 1px solid var(--jl-border);
  border-radius: 8px;
}
.jl-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border-bottom: 1px solid var(--jl-border);
}
.jl-toolbar-actions {
  display: flex;
  gap: 6px;
  margin-left: auto;
}
.jl-btn,
.jl-select,
.jl-input {
  font: inherit;
  font-size: 13px;
  color: var(--jl-fg);
  background: var(--jl-bg);
  border: 1px solid var(--jl-border);
  border-radius: 6px;
  padding: 3px 8px;
}
.jl-btn {
  background: var(--jl-surface);
  cursor: pointer;
}
.jl-btn:disabled,
.jl-select:disabled,
.jl-input:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.jl-btn:focus-visible,
.jl-select:focus-visible,
.jl-input:focus-visible {
  outline: 2px solid var(--jl-accent);
  outline-offset: 1px;
}
.jl-input {
  width: 100%;
  min-width: 100px;
}
.jl-config-body {
  display: grid;
  grid-template-columns: 1fr;
}
.jl-config-body.jl-with-preview {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
}
@media (max-width: 800px) {
  .jl-config-body.jl-with-preview {
    grid-template-columns: 1fr;
  }
}
.jl-config-pane,
.jl-preview-pane {
  padding: 12px;
  overflow: auto;
  min-width: 0;
}
.jl-preview-pane {
  border-left: 1px solid var(--jl-border);
  background: var(--jl-surface);
}
@media (max-width: 800px) {
  .jl-preview-pane {
    border-left: none;
    border-top: 1px solid var(--jl-border);
  }
}
.jl-preview-pane > .jl-root {
  background: transparent;
}
.jl-pane-title {
  color: var(--jl-muted);
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: 8px;
}
.jl-field-table th[scope='row'] {
  font-weight: 500;
  white-space: nowrap;
}
.jl-field-name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.jl-group-toggle {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: var(--jl-muted);
  white-space: nowrap;
}
.jl-kind {
  font-size: 11px;
  font-weight: 500;
  color: var(--jl-muted);
  border: 1px solid var(--jl-border);
  border-radius: 4px;
  padding: 0 4px;
}
.jl-inert > * {
  opacity: 0.55;
}
.jl-config-json {
  margin-top: 12px;
}
.jl-config-json summary {
  cursor: pointer;
  color: var(--jl-muted);
  margin-bottom: 6px;
}
.jl-visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
`;

let injected = false;

export function injectStylesOnce(): void {
  if (injected || typeof document === 'undefined') return;
  if (document.getElementById(STYLE_ELEMENT_ID)) {
    injected = true;
    return;
  }
  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
  injected = true;
}
