import { HagoDocViewer, type DocSource, type ThemeMode } from '@hago-doc-viewer/core';
export class HagoDocViewerElement extends HTMLElement {
  static get observedAttributes() {
    return ['src', 'mime-type', 'file-name', 'height', 'theme', 'max-file-size', 'text-encoding'];
  }

  private viewer?: HagoDocViewer;
  private srcValue?: DocSource; // set via JS property (Blob, bytes...)

  get src(): DocSource {
    return this.srcValue ?? this.getAttribute('src') ?? '';
  }
  set src(value: DocSource) {
    this.srcValue = value;
    this.viewer?.update(this.readOptions());
  }

  connectedCallback() {
    this.viewer = new HagoDocViewer(this, this.readOptions());
    const forward = (name: 'loaded' | 'error' | 'pageChange' | 'themeChange', type: string) =>
      this.viewer!.on(name, (detail: any) =>
        this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true })),
      );
    forward('loaded', 'hago-loaded');
    forward('error', 'hago-error');
    forward('pageChange', 'hago-pagechange');
    forward('themeChange', 'hago-themechange');
  }
  attributeChangedCallback(name: string) {
    if (name === 'src') this.srcValue = undefined; // attribute wins when it changes
    this.viewer?.update(this.readOptions());
  }

  disconnectedCallback() {
    this.viewer?.destroy();
    this.viewer = undefined;
  }

  private readOptions() {
    return {
      src: this.src,
      mimeType: this.getAttribute('mime-type') || undefined,
      fileName: this.getAttribute('file-name') || undefined,
      height: this.getAttribute('height') || undefined,
      theme: (this.getAttribute('theme') as ThemeMode) || undefined,
      maxFileSize: Number(this.getAttribute('max-file-size')) || undefined,
      textEncoding: this.getAttribute('text-encoding') || undefined,
    };
  }
}

if (!customElements.get('hago-doc-viewer')) {
  customElements.define('hago-doc-viewer', HagoDocViewerElement);
}

if (typeof document !== 'undefined' && !document.getElementById('hago-wc-host-style')) {
  const s = document.createElement('style');
  s.id = 'hago-wc-host-style';
  // :where() has zero specificity, so any CSS you write for the tag wins
  s.textContent = ':where(hago-doc-viewer){display:block;width:100%;height:100%}';
  document.head.appendChild(s);
}