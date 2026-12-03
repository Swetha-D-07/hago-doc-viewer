# @hago-doc-viewer/react

React component wrapper for `@hago-doc-viewer/core` (`react >= 17`).

## Install

```bash
npm install @hago-doc-viewer/core @hago-doc-viewer/react
```

## Usage

```tsx
import { HagoDocViewer } from '@hago-doc-viewer/react';

export function App() {
  return (
    <div style={{ height: '100vh' }}>
      <HagoDocViewer
        src="/sample.pdf"
        fileName="sample.pdf"
        theme="default"
        height="100%"
        onLoaded={(e) => console.log('Loaded:', e)}
        onPageChange={(e) => console.log('Page:', e)}
        onThemeChange={(e) => console.log('Theme:', e)}
        onError={(e) => console.error('Error:', e)}
      />
    </div>
  );
}
```

## Vite Note

Add `@hago-doc-viewer/core` to `optimizeDeps.exclude` in `vite.config.ts` so `pdf.worker.min.mjs` resolves cleanly.

## License

MIT
