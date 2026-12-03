# hago-doc-viewer

A lightweight, framework-agnostic document preview library for the browser with official wrappers for **Web Components**, **React**, **Vue 3**, and **Angular**.

## Supported Formats

| Format | Extensions / MIME Types |
| --- | --- |
| PDF | `.pdf` (`application/pdf`), including password-protected PDFs & selectable text layer |
| Word | `.docx` (`application/vnd.openxmlformats-officedocument.wordprocessingml.document`) |
| Excel | `.xlsx`, `.xls` |
| Images | `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.bmp`, `.avif`, `.svg` (sandboxed) |
| TIFF | `.tif`, `.tiff` (single-page & multi-page) |
| Text & JSON | `.txt`, `.md`, `.csv`, `.log`, `.json` (automatic encoding detection + UTF-8/UTF-16/Windows-1252) |
| Archives | `.zip` (browse entries and preview files inside) |

## Features

- **Unified viewer UI** — page navigation, scroll & paged view modes, zoom (toolbar, `Ctrl+wheel`, pinch-to-zoom), rotation, thumbnails sidebar, print, and download.
- **In-document search** — `Ctrl+F` / toolbar search across PDF, DOCX, XLSX, and text documents with match highlighting.
- **Responsive & accessible** — adapts cleanly to desktop and mobile viewports with light, dark, and system (`default`) themes.
- **Security-first** — strips unsafe links/scripts in DOCX/SVG/text, disables `eval` in PDF.js, and enforces configurable file size limits.
- **Flexible inputs** — accepts URL strings, `File`, `Blob`, `ArrayBuffer`, or `TypedArray` (`ArrayBufferView`).

## Why `hago-doc-viewer`? (Comparison with Existing Libraries)

| Capability | **`hago-doc-viewer`** | Cloud Iframe Viewers *(Google Docs / Office Online / `ngx-doc-viewer`)* | Framework-Locked Viewers *(`@cyntler/react-doc-viewer`, etc.)* | Single-Format Libraries *(`react-pdf`, `docx-preview`, `xlsx`)* | Commercial SDKs *(Apryse, Nutrient/PSPDFKit)* |
| --- | --- | --- | --- | --- | --- |
| **Frameworks** | Vanilla JS, Web Component, React, Vue 3, Angular | Mostly single-framework or raw `<iframe>` | Locked to one framework (e.g. React only) | Varies; DIY integration per format | Multi-framework |
| **100% Client-Side & Private** | Yes (works offline & with auth `Blob`/`File`/`ArrayBuffer`) | No (requires public URL; uploads to 3rd-party servers) | Partial (often falls back to cloud iframes for Office) | Yes | Yes |
| **Multi-Format Built-In** | PDF, DOCX, XLSX, Images, multi-page TIFF, TXT/JSON, ZIP | Office & PDF only | Limited; inconsistent across formats | Single format per library | Extensive |
| **Unified Toolbar & Search** | Same zoom, rotate, sidebar, print, themes & `Ctrl+F` across formats | Controlled by external iframe | Inconsistent per renderer | Must build your own UI | Yes |
| **Magic-Byte Type Detection** | Yes (works without extensions or accurate `Content-Type`) | Relies on URL / headers | Relies on extension / `fileType` | Manual | Yes |
| **Security Hardening** | DOM/CSS sanitization, blocks tracking pixels & `eval`, size limits | Sandboxed in 3rd-party iframe | Minimal | Raw output; DIY sanitization | Yes |
| **License & Cost** | **MIT (Free & Open Source)** | Free (rate-limited, no SLA) | Open source | Open source | Paid enterprise license |

### Common Problems Overcome

- **No public URLs or third-party data leaks:** Cloud iframe viewers (Google Docs / Office Online) fail on private/authenticated APIs, local `File` uploads, and offline apps, and expose sensitive documents to external servers. `hago-doc-viewer` renders everything locally in the browser.
- **No mismatched UIs across file types:** Stitching `pdfjs-dist`, `docx-preview`, `xlsx`, and `utif2` together usually produces completely different scroll, zoom, and print behaviors per format. `hago-doc-viewer` normalizes every format into a single page model with one unified toolbar, thumbnail sidebar, dark/light theme, and `Ctrl+F` search.
- **Protection against untrusted documents:** Rendering raw DOCX/SVG/text often opens XSS vectors (`<script>`, `onload`, `javascript:` links) or leaks user IP/cookies via external CSS `@import` and tracking pixels. `hago-doc-viewer` sanitizes rendered DOM trees and CSS, strips unsafe URLs, disables `eval` in PDF.js, sanitizes download filenames, and enforces per-format file size guardrails.
- **Handles missing extensions and `application/octet-stream`:** Signed cloud URLs (S3/GCS/Azure) and API endpoints frequently omit extensions or return generic MIME types. Built-in magic-byte sniffing detects PDF, PNG, JPEG, GIF, WebP, TIFF, DOCX, XLSX, and ZIP from the file bytes directly.
- **Encoding & multi-page edge cases:** Automatically detects UTF-8, UTF-16, and Windows-1252 text files (with manual override), renders multi-page TIFFs page-by-page, supports password-protected PDFs interactively, and lets users browse & preview files inside `.zip` archives.
- **Responsive, mobile-ready, and memory-safe:** Uses `IntersectionObserver` lazy rendering for pages and thumbnails, DPR-capped PDF canvases, spreadsheet row caps, container-query responsive toolbars, pinch-to-zoom, and clean white-page print output even when dark mode is enabled.
- **Zero framework lock-in:** One lightweight core (`@hago-doc-viewer/core`) powers thin official wrappers for Web Components, React, Vue 3, and Angular—so teams can switch or mix frameworks without rewriting document preview logic.

## Packages

| Package | Description |
| --- | --- |
| [`@hago-doc-viewer/core`](./packages/core) | Core TypeScript/DOM viewer and built-in renderers |
| [`@hago-doc-viewer/web-component`](./packages/web-component) | `<hago-doc-viewer>` Custom Element (+ standalone UMD/IIFE bundle) |
| [`@hago-doc-viewer/react`](./packages/react) | React component wrapper (`>=17`) |
| [`@hago-doc-viewer/vue`](./packages/vue) | Vue 3 component wrapper (`>=3.3`) |
| [`@hago-doc-viewer/angular`](./packages/angular) | Standalone Angular component (`>=17`) |

---

## Quick Start

### Core (Vanilla JS / TypeScript)

```bash
npm install @hago-doc-viewer/core
```

```ts
import { HagoDocViewer } from '@hago-doc-viewer/core';

const viewer = new HagoDocViewer(document.getElementById('viewer')!, {
  src: '/sample.pdf',
  fileName: 'sample.pdf',
  theme: 'default',
  height: '600px',
});

viewer.on('loaded', ({ pageCount, mimeType }) => console.log('Loaded:', pageCount, mimeType));
viewer.on('pageChange', ({ page, pageCount }) => console.log(`Page ${page}/${pageCount}`));
viewer.on('error', ({ kind, message }) => console.error(kind, message));
```

### React

```bash
npm install @hago-doc-viewer/core @hago-doc-viewer/react
```

```tsx
import { HagoDocViewer } from '@hago-doc-viewer/react';

export function App() {
  return (
    <div style={{ height: '100vh' }}>
      <HagoDocViewer
        src="/sample.pdf"
        fileName="sample.pdf"
        theme="default"
        onLoaded={(e) => console.log(e)}
        onPageChange={(e) => console.log(e)}
        onError={(e) => console.error(e)}
      />
    </div>
  );
}
```

### Vue 3

```bash
npm install @hago-doc-viewer/core @hago-doc-viewer/vue
```

```vue
<script setup lang="ts">
import { HagoDocViewer } from '@hago-doc-viewer/vue';
</script>

<template>
  <div style="height: 100vh">
    <HagoDocViewer
      src="/sample.pdf"
      file-name="sample.pdf"
      theme="default"
      @loaded="(e) => console.log(e)"
      @page-change="(e) => console.log(e)"
      @error="(e) => console.error(e)"
    />
  </div>
</template>
```

### Angular

```bash
npm install @hago-doc-viewer/core @hago-doc-viewer/angular
```

```ts
import { Component } from '@angular/core';
import { HagoDocViewerComponent } from '@hago-doc-viewer/angular';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [HagoDocViewerComponent],
  template: `
    <div style="height: 100vh">
      <hago-doc-viewer
        src="/sample.pdf"
        fileName="sample.pdf"
        theme="default"
        (loaded)="onLoaded($event)"
        (pageChange)="onPageChange($event)"
        (failed)="onError($event)"
      />
    </div>
  `,
})
export class AppComponent {
  onLoaded(e: unknown) { console.log(e); }
  onPageChange(e: unknown) { console.log(e); }
  onError(e: unknown) { console.error(e); }
}
```

### Web Component

```bash
npm install @hago-doc-viewer/web-component
```

```html
<hago-doc-viewer src="/sample.pdf" file-name="sample.pdf" theme="default" height="600px"></hago-doc-viewer>
<script type="module">
  import '@hago-doc-viewer/web-component';

  const el = document.querySelector('hago-doc-viewer');
  el.addEventListener('hago-loaded', (e) => console.log(e.detail));
  el.addEventListener('hago-pagechange', (e) => console.log(e.detail));
  el.addEventListener('hago-error', (e) => console.error(e.detail));
</script>
```

---

## Options

| Option | Type | Description |
| --- | --- | --- |
| `src` | `string \| Blob \| ArrayBuffer \| ArrayBufferView` | **Required.** Document URL, `File`/`Blob`, or binary buffer. |
| `mimeType` | `string` | Explicit MIME type (auto-detected from bytes/extension if omitted). |
| `fileName` | `string` | Used for MIME fallback and download filename. |
| `height` | `string` | CSS height (e.g. `'600px'`, `'100%'`). |
| `theme` | `'default' \| 'light' \| 'dark'` | Color theme (`'default'` follows system preference). |
| `password` | `string` | Optional password for encrypted PDFs (core & React; otherwise prompted interactively). |
| `maxFileSize` | `number` | Maximum allowed size in bytes (`Infinity` to disable limit). |
| `textEncoding` | `string` | Force a text encoding (e.g. `'windows-1252'`, `'shift_jis'`). |

## PDF Worker Configuration (Vite / Custom Bundlers)

`@hago-doc-viewer/core` ships `pdf.worker.min.mjs` next to its entry point and resolves it via `import.meta.url`.

- **Vite:** exclude `@hago-doc-viewer/core` from dependency pre-bundling:
  ```ts
  // vite.config.ts
  export default defineConfig({
    optimizeDeps: { exclude: ['@hago-doc-viewer/core'] },
  });
  ```
- **Custom path / CDN:** call `configureHagoDocViewer` once at startup:
  ```ts
  import { configureHagoDocViewer } from '@hago-doc-viewer/core';
  configureHagoDocViewer({ pdfWorkerSrc: '/pdf.worker.min.mjs' });
  ```

## Development

```bash
npm install
npm run build
npm run test:e2e
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines and [SECURITY.md](./SECURITY.md) for security reporting.

## License

[MIT](./LICENSE)
