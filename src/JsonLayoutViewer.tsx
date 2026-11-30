import { useEffect } from 'react';
import type { JsonLayoutViewerProps } from './types';
import { DEFAULT_PAGE_SIZE, FieldValue } from './components/FieldValue';
import { EMPTY_CONFIG } from './utils/config';
import { ROOT_PATH } from './utils/path';
import { injectStylesOnce } from './styles';

/** Renders JSON data, displaying each field in the format chosen in `config`. */
export function JsonLayoutViewer({
  data,
  config = EMPTY_CONFIG,
  title,
  theme = 'light',
  pageSize = DEFAULT_PAGE_SIZE,
  className,
  id,
}: JsonLayoutViewerProps): JSX.Element {
  useEffect(() => {
    injectStylesOnce();
  }, []);

  const heading = title ?? config.fields[ROOT_PATH]?.label;

  return (
    <div
      className={`jl-root jl-viewer${className ? ` ${className}` : ''}`}
      data-theme={theme}
      id={id}
    >
      {heading && <h2 className="jl-title">{heading}</h2>}
      {data === undefined ? (
        <p className="jl-empty">No data to display.</p>
      ) : (
        <FieldValue value={data} path={ROOT_PATH} config={config} pageSize={pageSize} />
      )}
    </div>
  );
}
