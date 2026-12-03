import type { LoadedDocument, PageSpec, Renderer } from '../types';
import { config } from '../config';

const UNIT = 96 / 72; // PDF points -> CSS pixels, so 100% is true size
const MAX_PIXELS = 16_000_000;

export const pdfRenderer: Renderer = {
    mimeTypes: ['application/pdf'],
    async load(ctx): Promise<LoadedDocument> {
        const [pdfjs, buf] = await Promise.all([import('pdfjs-dist'), ctx.getArrayBuffer(),]);

        // The worker file is built next to this library and found via import.meta.url
        pdfjs.GlobalWorkerOptions.workerSrc = config.pdfWorkerSrc ?? defaultWorkerUrl()
        const task = pdfjs.getDocument({ data: new Uint8Array(buf), password: ctx.password, isEvalSupported: false });
        // pdf.js calls this when the file needs a password (reason 1) or the one given was wrong (reason 2)
        task.onPassword = (submit: (password: string) => void, reason: number) => {
            ctx.requestPassword(reason === 2 ? 'incorrect' : 'needed')
                .then(submit)
                .catch(() => void task.destroy()); // the viewer was closed: stop loading
        };
        const pdf = await task.promise;
        // ...rest unchanged (const pages = await Promise.all(...) and the return)
        function defaultWorkerUrl(): string {
            try {
                return new URL('./pdf.worker.min.mjs', import.meta.url).toString();
            } catch {
                throw new Error(
                    'PDF worker location unknown. Call configureHagoDocViewer({ pdfWorkerSrc: "..." }) first.',
                );
            }
        }
        const pages: PageSpec[] = await Promise.all(
            Array.from({ length: pdf.numPages as number }, async (_, i): Promise<PageSpec> => {
                const page = await pdf.getPage(i + 1);
                const base = page.getViewport({ scale: UNIT });

                let content: Promise<any> | undefined;
                const getContent = () => (content ??= page.getTextContent());

                // Built once per page and reused on every redraw, so a selection survives zooming
                let layer: Promise<HTMLElement> | undefined;
                const textLayer = () =>
                (layer ??= (async () => {
                    const container = document.createElement('div');
                    container.className = 'textLayer';
                    container.style.setProperty('--scale-factor', String(UNIT));
                    container.style.setProperty('--total-scale-factor', String(UNIT));
                    try {
                        const tl = new pdfjs.TextLayer({
                            textContentSource: await getContent(),
                            container,
                            viewport: base,
                        });
                        await tl.render();
                    } catch (e) {
                        console.warn('[hago-doc-viewer] text layer failed:', e); // page still shows, just not selectable
                    }
                    return container;
                })());

                return {
                    width: base.width,
                    height: base.height,
                    label: String(i + 1),
                    redrawOnZoom: true,
                    async getText() {
                        const tc = await getContent();
                        return tc.items.map((it: any) => it.str ?? '').join('');
                    },

                    async render(quality, forThumb) {
                        const cap = Math.sqrt(MAX_PIXELS / (base.width * base.height));
                        const viewport = page.getViewport({ scale: UNIT * Math.min(quality, cap) });
                        const canvas = document.createElement('canvas');
                        canvas.width = Math.ceil(viewport.width);
                        canvas.height = Math.ceil(viewport.height);
                        canvas.style.cssText = 'display:block;width:100%;height:100%;';
                        await page.render({ canvasContext: canvas.getContext('2d')!, viewport }).promise;

                        const wrap = document.createElement('div');
                        wrap.style.cssText = `position:relative;width:${base.width}px;height:${base.height}px;`;
                        wrap.appendChild(canvas);
                        if (!forThumb) wrap.appendChild(await textLayer());
                        return wrap;
                    },
                };
            }),
        );

        return { pages, destroy: () => void pdf.destroy() };
    },
};