import { configureHagoDocViewer } from '@hago-doc-viewer/core';

// Plain-script build: assume the worker sits next to this script file
const me = document.currentScript as HTMLScriptElement | null;
if (me?.src) {
    configureHagoDocViewer({
        pdfWorkerSrc: new URL('pdf.worker.min.mjs', me.src).href,
    });
}

export { HagoDocViewerElement } from './hago-doc-viewer-element';
export { configureHagoDocViewer } from '@hago-doc-viewer/core';