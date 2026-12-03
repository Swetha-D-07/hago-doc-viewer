# @hago-doc-viewer/vue

Vue 3 component wrapper for `@hago-doc-viewer/core` (`vue >= 3.3`).

## Install

```bash
npm install @hago-doc-viewer/core @hago-doc-viewer/vue
```

## Usage

```vue
<script setup lang="ts">
import { shallowRef } from 'vue';
import { HagoDocViewer } from '@hago-doc-viewer/vue';
import type { DocSource } from '@hago-doc-viewer/core';

const src = shallowRef<DocSource>('/sample.pdf');
</script>

<template>
  <div style="height: 100vh">
    <HagoDocViewer
      :src="src"
      file-name="sample.pdf"
      theme="default"
      height="100%"
      @loaded="(e) => console.log('Loaded:', e)"
      @page-change="(e) => console.log('Page:', e)"
      @theme-change="(e) => console.log('Theme:', e)"
      @error="(e) => console.error('Error:', e)"
    />
  </div>
</template>
```

> Use `shallowRef` when passing `File`, `Blob`, or `ArrayBuffer` as `src` so Vue does not wrap binary objects in a reactive `Proxy`.

## Vite Note

Add `@hago-doc-viewer/core` to `optimizeDeps.exclude` in `vite.config.ts` so `pdf.worker.min.mjs` resolves cleanly.

## License

MIT
