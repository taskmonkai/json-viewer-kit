import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { JsonLayoutViewer } from '../JsonLayoutViewer';
import { JsonLayoutConfigurator } from '../JsonLayoutConfigurator';
import { collectSchema } from '../utils/schema';
import { inferFormat, isCollectionLike, resolveFormat } from '../utils/format';
import { createLayoutConfig, getFieldConfig, updateFieldConfig } from '../utils/config';
import type { LayoutConfig } from '../types';

const data = {
  name: 'Acme',
  site: 'https://example.com',
  'first name': 'x',
  users: [
    { id: 1, email: 'a@x.io' },
    { id: 2, email: 'b@x.io', admin: true },
  ],
  tags: ['red', 'blue'],
  meta: { secret: 's3' },
};

describe('collectSchema', () => {
  it('lists merged, index-free paths with kinds, parents first', () => {
    const schema = collectSchema(data);
    const byPath = Object.fromEntries(schema.map((f) => [f.path, f]));
    expect(schema[0]).toMatchObject({ path: '$', kind: 'object', depth: 0, parentPath: null });
    expect(byPath['$.users']).toMatchObject({ kind: 'array', parentPath: '$' });
    expect(byPath['$.users[]']).toMatchObject({ kind: 'object', key: '[]', depth: 2 });
    expect(byPath['$.users[].admin']).toMatchObject({ kind: 'boolean' });
    expect(byPath['$.tags[]']).toMatchObject({ kind: 'string' });
    expect(byPath['$["first name"]']).toBeDefined();
  });

  it('reports mixed kinds and ignores nulls when merging', () => {
    const byPath = Object.fromEntries(
      collectSchema([{ v: 1 }, { v: 'a' }, { w: null }, { w: 2 }]).map((f) => [f.path, f]),
    );
    expect(byPath['$[].v'].kind).toBe('mixed');
    expect(byPath['$[].w'].kind).toBe('number');
  });
});

describe('format helpers', () => {
  it('infers table / list / card / text', () => {
    expect(inferFormat([{ a: 1 }])).toBe('table');
    expect(inferFormat([1, 2])).toBe('list');
    expect(inferFormat([])).toBe('list');
    expect(inferFormat({ a: 1 })).toBe('card');
    expect(inferFormat('x')).toBe('text');
  });

  it('falls back when a format does not fit the value', () => {
    expect(resolveFormat('table', 'x')).toBe('text');
    expect(resolveFormat('badge', { a: 1 })).toBe('card');
    expect(resolveFormat('list', { a: 1 })).toBe('list');
  });

  it('updateFieldConfig drops entries that are back to defaults', () => {
    let config = updateFieldConfig(createLayoutConfig(), '$.a', { format: 'badge' });
    expect(config.fields['$.a']).toEqual({ format: 'badge' });
    config = updateFieldConfig(config, '$.a', { format: 'auto', label: '' });
    expect(config.fields).toEqual({});
  });
});

describe('JsonLayoutViewer', () => {
  it('renders auto layout: object as card, array of objects as table', () => {
    const { container } = render(<JsonLayoutViewer data={data} />);
    expect(container.querySelector('.jl-card')).not.toBeNull();
    const table = screen.getByRole('table');
    expect(within(table).getByRole('columnheader', { name: 'email' })).toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: 'admin' })).toBeInTheDocument();
    expect(within(table).getByText('b@x.io')).toBeInTheDocument();
    expect(screen.getByText('red').closest('ul')).not.toBeNull();
  });

  it('applies configured formats, labels and hidden fields', () => {
    const config: LayoutConfig = createLayoutConfig({
      $: { label: 'Company' },
      '$.site': { format: 'link', label: 'Website' },
      '$.tags[]': { format: 'badge' },
      '$.users': { format: 'card' },
      '$.users[].email': { label: 'E-mail' },
      '$.meta': { format: 'hidden' },
    });
    const { container } = render(<JsonLayoutViewer data={data} config={config} />);

    expect(screen.getByRole('heading', { name: 'Company' })).toBeInTheDocument();
    expect(screen.getByText('Website')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'https://example.com' })).toHaveAttribute(
      'href',
      'https://example.com',
    );
    expect(screen.getByText('red')).toHaveClass('jl-badge');
    expect(container.querySelector('.jl-card-grid')).not.toBeNull();
    expect(screen.getAllByText('E-mail')).toHaveLength(2);
    expect(screen.queryByText('meta')).toBeNull();
    expect(screen.queryByText('s3')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('hides table columns whose item field is hidden', () => {
    const config = createLayoutConfig({ '$.users[].email': { format: 'hidden' } });
    render(<JsonLayoutViewer data={data} config={config} />);
    expect(screen.queryByRole('columnheader', { name: 'email' })).toBeNull();
    expect(screen.queryByText('a@x.io')).toBeNull();
  });

  it('does not render unsafe link URLs as links', () => {
    const config = createLayoutConfig({ '$.u': { format: 'link' } });
    render(<JsonLayoutViewer data={{ u: 'javascript:alert(1)' }} config={config} />);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('javascript:alert(1)')).toBeInTheDocument();
  });

  it('shows an empty message for undefined data', () => {
    render(<JsonLayoutViewer data={undefined} />);
    expect(screen.getByText('No data to display.')).toBeInTheDocument();
  });
});

describe('JsonLayoutConfigurator', () => {
  it('lists fields and emits config changes', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<JsonLayoutConfigurator data={data} onChange={onChange} showPreview={false} />);

    const select = screen.getByLabelText('Format for $.tags[]');
    await user.selectOptions(select, 'badge');
    expect(onChange).toHaveBeenLastCalledWith({
      version: 1,
      fields: { '$.tags[]': { format: 'badge' } },
    });

    await user.type(screen.getByLabelText('Label for $.name'), 'Title');
    expect(onChange).toHaveBeenLastCalledWith({
      version: 1,
      fields: { '$.tags[]': { format: 'badge' }, '$.name': { label: 'Title' } },
    });
  });

  it('only offers formats suited to the field kind', () => {
    render(<JsonLayoutConfigurator data={data} showPreview={false} />);
    const arrayOptions = within(screen.getByLabelText('Format for $.users')).getAllByRole('option');
    expect(arrayOptions.map((o) => o.getAttribute('value'))).toContain('table');
    const stringOptions = within(screen.getByLabelText('Format for $.name')).getAllByRole('option');
    expect(stringOptions.map((o) => o.getAttribute('value'))).not.toContain('table');
  });

  it('disables descendants of hidden fields and updates the live preview', async () => {
    const user = userEvent.setup();
    render(<JsonLayoutConfigurator data={data} />);
    const preview = screen.getByLabelText('Preview');
    expect(within(preview).getByText('s3')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Format for $.meta'), 'hidden');
    expect(screen.getByLabelText('Format for $.meta.secret')).toBeDisabled();
    expect(within(preview).queryByText('s3')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByLabelText('Format for $.meta.secret')).toBeEnabled();
  });
});

describe('matrix format', () => {
  const sites = {
    site_metrics: {
      StoreA: { ndcg: 0.5, status: 'ok' },
      StoreB: { ndcg: 0.25, status: 'bad', extra: 1 },
      Hidden: { ndcg: 0 },
    },
  };

  it('renders an object of objects with one row per key and one column per inner key', () => {
    const config = createLayoutConfig({
      '$.site_metrics': { format: 'matrix' },
      '$.site_metrics.StoreA.ndcg': { label: 'nDCG' },
      '$.site_metrics.StoreA.status': { format: 'badge' },
      '$.site_metrics.StoreB.extra': { format: 'hidden' },
      '$.site_metrics.Hidden': { format: 'hidden' },
    });
    const { container } = render(<JsonLayoutViewer data={sites} config={config} />);
    const table = container.querySelector('.jl-matrix-table') as HTMLElement;
    expect(table).not.toBeNull();

    const headers = within(table)
      .getAllByRole('columnheader')
      .map((h) => h.textContent);
    expect(headers).toEqual(['nDCG', 'status']);
    const rowHeaders = within(table)
      .getAllByRole('rowheader')
      .map((h) => h.textContent);
    expect(rowHeaders).toEqual(['StoreA', 'StoreB']);

    // the badge configured on StoreA's column applies to StoreB's row too
    const badges = Array.from(table.querySelectorAll('.jl-badge')).map((b) => b.textContent);
    expect(badges).toEqual(['ok', 'bad']);
    expect(table.textContent).toContain('0.25');
  });

  it('is offered for objects and falls back on non-objects', () => {
    expect(resolveFormat('matrix', { a: { b: 1 } })).toBe('matrix');
    expect(resolveFormat('matrix', [1])).toBe('list');
    expect(resolveFormat('matrix', 'x')).toBe('text');
  });
});

describe('collections and wildcard paths', () => {
  const report = {
    summary: { total: 3, verdicts: { ok: 2, bad: 1 } },
    queries: {
      '101': { query: 'shoes', score: 0.5, sites: { A: { n: 1 }, B: { n: 2 }, C: { n: 3 } } },
      '102': { query: 'bags', score: 0.75, sites: { A: { n: 4 }, B: { n: 5 }, C: { n: 6 } } },
    },
  };

  it('detects collection-like objects', () => {
    expect(isCollectionLike([report.queries])).toBe(true);
    expect(isCollectionLike([report.queries['101'].sites])).toBe(true);
    // two non-ID keys, or values of unrelated shapes, are not collections
    expect(isCollectionLike([{ a: { x: 1 }, b: { x: 2 } }])).toBe(false);
    expect(isCollectionLike([{ a: { x: 1 }, b: { y: 1 }, c: { z: 1 } }])).toBe(false);
    expect(isCollectionLike([report.summary])).toBe(false);
  });

  it('lists collection fields once under `*`, unless grouping is turned off', () => {
    const paths = collectSchema(report).map((f) => f.path);
    expect(paths).toContain('$.queries.*.score');
    expect(paths).toContain('$.queries.*.sites.*.n');
    expect(paths.some((p) => p.includes('"101"'))).toBe(false);

    const ungrouped = collectSchema(
      report,
      createLayoutConfig({ '$.queries': { collection: false } }),
    ).map((f) => f.path);
    expect(ungrouped).toContain('$.queries["101"].score');
  });

  it('resolves wildcard entries, with exact entries overriding them', () => {
    const config = createLayoutConfig({
      '$.queries.*.score': { format: 'badge', label: 'Score' },
      '$.queries["102"].score': { label: 'Best score' },
    });
    expect(getFieldConfig(config, '$.queries["101"].score')).toEqual({
      format: 'badge',
      label: 'Score',
    });
    expect(getFieldConfig(config, '$.queries["102"].score')).toEqual({
      format: 'badge',
      label: 'Best score',
    });
    expect(getFieldConfig(config, '$.queries["101"].query')).toEqual({});
    expect(getFieldConfig(config, '$.queries[]')).toEqual({});
  });

  it('renders collections as a closed accordion and only renders a section once opened', async () => {
    const user = userEvent.setup();
    const config = createLayoutConfig({ '$.queries.*.score': { format: 'badge' } });
    const { container } = render(<JsonLayoutViewer data={report} config={config} />);
    expect(container.querySelectorAll('.jl-section')).toHaveLength(2);
    expect(screen.queryByText('shoes')).toBeNull();

    await user.click(screen.getByText('101'));
    expect(screen.getByText('shoes')).toBeInTheDocument();
    expect(screen.getByText('0.5')).toHaveClass('jl-badge');
    // the nested flat collection is shown as a matrix
    expect(container.querySelector('.jl-matrix-table')).not.toBeNull();
    expect(screen.queryByText('bags')).toBeNull();

    await user.click(screen.getByText('101'));
    expect(screen.queryByText('shoes')).toBeNull();
  });

  it('offers a PDF download for each opened accordion section', async () => {
    const user = userEvent.setup();
    // jsdom has no print dialog and reports that through console.error.
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<JsonLayoutViewer data={report} />);
    expect(screen.queryByRole('button', { name: /as PDF/ })).toBeNull();

    await user.click(screen.getByText('101'));
    await user.click(screen.getByRole('button', { name: 'Download 101 as PDF' }));
    const iframe = document.body.querySelector('iframe');
    expect(iframe?.contentDocument?.title).toBe('101');
    expect(iframe?.contentDocument?.body.textContent).toContain('shoes');
    expect(iframe?.contentDocument?.querySelector('.jl-pdf-actions')).toBeNull();
    iframe?.remove();
    consoleError.mockRestore();
  });

  it('puts the key above nested tables and cards, and beside plain values', () => {
    const data = { name: 'Ann', rows: [{ a: 1 }, { a: 2 }], meta: { b: 'x' } };
    const { container } = render(
      <JsonLayoutViewer data={data} config={createLayoutConfig({ $: { format: 'table' } })} />,
    );
    const headings = Array.from(container.querySelectorAll('.jl-block-key')).map(
      (h) => h.textContent,
    );
    expect(headings).toEqual(['rows', 'meta']);
    expect(screen.getByRole('rowheader', { name: 'name' })).toBeInTheDocument();
  });

  it('splits a column of flat objects into sub-columns under one heading', () => {
    const rows = [
      { position: 1, 'Store A': { L1: 0, L2: 5 } },
      { position: 2, 'Store A': { L1: 3, L2: 4 } },
    ];
    const { container } = render(<JsonLayoutViewer data={rows} />);
    const group = screen.getByRole('columnheader', { name: 'Store A' });
    expect(group).toHaveAttribute('colspan', '2');
    expect(screen.getByRole('columnheader', { name: 'L1' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'L2' })).toBeInTheDocument();
    const firstRow = Array.from(container.querySelectorAll('tbody tr')[0].children).map(
      (td) => td.textContent,
    );
    expect(firstRow).toEqual(['1', '0', '5']);
  });

  it('rounds decimal numbers to 2 digits and keeps the full value in the tooltip', () => {
    render(<JsonLayoutViewer data={{ a: 0.3225666153448657, b: 1.5, c: 3, d: -0.001 }} />);
    expect(screen.getByText('0.32')).toHaveAttribute('title', '0.3225666153448657');
    expect(screen.getByText('1.5')).not.toHaveAttribute('title');
    expect(screen.getByText('3')).not.toHaveAttribute('title');
    expect(screen.getByText('0')).toHaveAttribute('title', '-0.001');
  });

  it('pages long lists with a "Show more" button', async () => {
    const user = userEvent.setup();
    const items = Array.from({ length: 7 }, (_, i) => `item-${i}`);
    render(<JsonLayoutViewer data={items} pageSize={3} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: /Show 3 more \(4 not shown\)/ }));
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    await user.click(screen.getByRole('button', { name: /Show 1 more/ }));
    expect(screen.getAllByRole('listitem')).toHaveLength(7);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('lets the configurator turn grouping off for a field', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<JsonLayoutConfigurator data={report} onChange={onChange} showPreview={false} />);
    expect(screen.getByLabelText('Format for $.queries.*.score')).toBeInTheDocument();

    await user.click(screen.getByLabelText('Group keys of $.queries'));
    expect(onChange).toHaveBeenLastCalledWith({
      version: 1,
      fields: { '$.queries': { collection: false } },
    });
  });
});

describe('section search', () => {
  const queries = Object.fromEntries(
    ['shoes', 'bike battery', 'bags', 'bike helmet', 'watch', 'phone'].map((q, i) => [
      String(100 + i),
      { query: q, auditor: `auditor${i}@x.io`, score: i },
    ]),
  );

  it('filters sections by their title and visible content, skipping hidden fields', async () => {
    const user = userEvent.setup();
    const config = createLayoutConfig({
      $: { format: 'accordion' },
      '$.*.auditor': { format: 'hidden' },
    });
    const { container } = render(<JsonLayoutViewer data={queries} config={config} />);
    const search = screen.getByPlaceholderText('Search 6 entries…');
    const titles = () =>
      Array.from(container.querySelectorAll('.jl-section > summary')).map((s) => s.textContent);

    await user.type(search, 'BIKE');
    expect(titles()).toEqual(['101', '103']);
    expect(screen.getByRole('status')).toHaveTextContent('2 of 6');

    await user.clear(search);
    await user.type(search, 'bike helmet');
    expect(titles()).toEqual(['103']);

    await user.clear(search);
    await user.type(search, '105');
    expect(titles()).toEqual(['105']);

    await user.clear(search);
    await user.type(search, 'auditor1');
    expect(titles()).toEqual([]);
    expect(screen.getByText('No matching entries')).toBeInTheDocument();
  });

  it('has no search box for 5 entries or fewer', () => {
    const five = Object.fromEntries(Object.entries(queries).slice(0, 5));
    const { container } = render(
      <JsonLayoutViewer data={five} config={createLayoutConfig({ $: { format: 'accordion' } })} />,
    );
    expect(container.querySelectorAll('.jl-section')).toHaveLength(5);
    expect(screen.queryByRole('searchbox')).toBeNull();
  });
});
