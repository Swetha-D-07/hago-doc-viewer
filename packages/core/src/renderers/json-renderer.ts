import type { Renderer } from '../types';
import { buildTextPages } from './text-pages';
import { decodeText } from './text-decode';

export const jsonRenderer: Renderer = {
    mimeTypes: ['application/json', 'text/json'],
    async load(ctx) {
        const raw = decodeText(await ctx.getArrayBuffer(), ctx.textEncoding);
        let shown = raw;
        try {
            shown = JSON.stringify(JSON.parse(raw), null, 2); // pretty-print
        } catch {
            // not valid JSON: show as it is
        }
        return { pages: buildTextPages(shown, ctx.viewportWidth, 'ltr') };
    },
};