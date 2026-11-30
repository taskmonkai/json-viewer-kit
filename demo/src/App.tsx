import { useMemo, useState } from 'react';
import {
  JsonLayoutConfigurator,
  JsonLayoutViewer,
  createLayoutConfig,
  type LayoutConfig,
  type Theme,
} from 'json-viewer-kit';
import sampleData from './data/report.json';

// `queries`, `platforms` and `site_metrics` are detected as collections, so one `*` entry
// configures every query / platform. Auto already shows them as an accordion / matrix tables.
const initialConfig: LayoutConfig = createLayoutConfig({
  $: { label: 'L2 QA scorecard' },
  '$.summary.verdict_counts': { format: 'table' },
  '$.queries.*.part_b_ranking.site_metrics': { label: 'Site metrics' },
  '$.queries.*.part_c_composite.verdict': { format: 'badge' },
  '$.queries.*.part_a_metadata.subtotal.status': { format: 'badge' },
});

export function App() {
  const [theme, setTheme] = useState<Theme>('light');
  const [json, setJson] = useState(() => JSON.stringify(sampleData, null, 2));
  const [config, setConfig] = useState<LayoutConfig>(initialConfig);

  const parsed = useMemo(() => {
    try {
      return { data: JSON.parse(json) as unknown, error: null };
    } catch (e) {
      return { data: undefined, error: (e as Error).message };
    }
  }, [json]);

  return (
    <main className={`demo demo-${theme}`}>
      <header className="demo-header">
        <h1>json-viewer-kit</h1>
        <button type="button" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
          {theme === 'light' ? 'Dark' : 'Light'} theme
        </button>
      </header>

      <section>
        <h2>1. JSON input</h2>
        <textarea
          className="demo-input"
          value={json}
          onChange={(e) => setJson(e.target.value)}
          spellCheck={false}
          aria-label="JSON input"
        />
        {parsed.error && <p className="demo-error">{parsed.error}</p>}
      </section>

      <section>
        <h2>2. Configure (JsonLayoutConfigurator)</h2>
        <JsonLayoutConfigurator
          data={parsed.data}
          value={config}
          onChange={setConfig}
          showConfigJson
          theme={theme}
        />
      </section>

      <section>
        <h2>3. View (JsonLayoutViewer)</h2>
        <JsonLayoutViewer data={parsed.data} config={config} theme={theme} />
      </section>
    </main>
  );
}
