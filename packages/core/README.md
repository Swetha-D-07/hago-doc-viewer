# @hago-doc-viewer/core

Core framework-agnostic document preview engine for PDF, DOCX, XLSX, images, TIFF, text/JSON, and ZIP archives.

## Install

```bash
npm install @hago-doc-viewer/core
```

## Usage

```ts
import { HagoDocViewer, configureHagoDocViewer } from '@hago-doc-viewer/core';

// Optional: override PDF worker URL if needed
// configureHagoDocViewer({ pdfWorkerSrc: '/pdf.worker.min.mjs' });

const viewer = new HagoDocViewer(document.getElementById('viewer')!, {
  src: '/sample.pdf',
  fileName: 'sample.pdf',
  theme: 'default',
  height: '600px',
});

viewer.on('loaded', ({ pageCount, mimeType }) => console.log(pageCount, mimeType));
viewer.on('pageChange', ({ page, pageCount }) => console.log(page, pageCount));
viewer.on('themeChange', ({ theme }) => console.log(theme));
viewer.on('error', ({ kind, message }) => console.error(kind, message));

// Update options or clean up
viewer.update({ theme: 'dark' });
viewer.destroy();
```

## Vite Note

Exclude `@hago-doc-viewer/core` from Vite's `optimizeDeps` so `pdf.worker.min.mjs` resolves cleanly:

```ts
export default defineConfig({
  optimizeDeps: { exclude: ['@hago-doc-viewer/core'] },
});
```

## License

MIT
