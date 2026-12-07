import { CSS } from '../styles';

/** Print-only overrides: show clipped content in full and drop interactive controls. */
const PRINT_CSS = `
@page { margin: 14mm; }
body { margin: 0; }
.jl-root .jl-json { max-height: none; overflow: visible; white-space: pre-wrap; overflow-wrap: anywhere; }
.jl-root .jl-btn, .jl-root .jl-section-search, .jl-root .jl-pdf-actions { display: none !important; }
.jl-root .jl-table-scroll { overflow: visible; }
.jl-root tr { break-inside: avoid; }
`;

function escapeHtml(text: string): string {
  return text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
  );
}

/**
 * Opens the browser's print dialog for `node`'s rendered content, so it can be saved as a PDF.
 * `title` is the suggested file name. Prints from a hidden iframe, so no
 * popup blocker gets in the way and the current page is left untouched.
 */
export function downloadElementAsPdf(node: HTMLElement, title: string): void {
  const doc = node.ownerDocument;
  const iframe = doc.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.tabIndex = -1;
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  doc.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const out = iframe.contentDocument;
  if (!win || !out) {
    iframe.remove();
    return;
  }
  const safeTitle = escapeHtml(title);
  out.open();
  out.write(
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${safeTitle}</title>` +
      `<style>${CSS}${PRINT_CSS}</style></head><body>` +
      `<div class="jl-root">${node.innerHTML}</div>` +
      `</body></html>`,
  );
  out.close();

  const cleanup = () => setTimeout(() => iframe.remove(), 0);
  win.addEventListener('afterprint', cleanup, { once: true });
  // Fallback for browsers that never fire afterprint on an iframe.
  setTimeout(() => iframe.isConnected && iframe.remove(), 60_000);
  win.focus();
  win.print();
}
