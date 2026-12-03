# @hago-doc-viewer/web-component

Framework-agnostic `<hago-doc-viewer>` Custom Element for previewing PDF, DOCX, XLSX, images, TIFF, text/JSON, and ZIP files.

## Install

```bash
npm install @hago-doc-viewer/web-component
```

## Usage (Bundler / ESM)

```html
<hago-doc-viewer src="/sample.pdf" file-name="sample.pdf" theme="default" height="600px"></hago-doc-viewer>

<script type="module">
  import '@hago-doc-viewer/web-component';

  const el = document.querySelector('hago-doc-viewer');
  el.addEventListener('hago-loaded', (e) => console.log(e.detail));
  el.addEventListener('hago-pagechange', (e) => console.log(e.detail));
  el.addEventListener('hago-themechange', (e) => console.log(e.detail));
  el.addEventListener('hago-error', (e) => console.error(e.detail));
</script>
```

## Attributes & Events

- **Attributes:** `src`, `mime-type`, `file-name`, `height`, `theme`, `max-file-size`, `text-encoding`
- **Property:** `el.src = fileOrBlob` (for `File`, `Blob`, `ArrayBuffer`, or `TypedArray`)
- **Events:** `hago-loaded`, `hago-error`, `hago-pagechange`, `hago-themechange`

## License

MIT
