import type { Renderer } from '../types';
import { buildTextPages } from './text-pages';
import { decodeText } from './text-decode';

export const textRenderer: Renderer = {
    mimeTypes: ['text/*'],
    async load(ctx) {
        const text = decodeText(await ctx.getArrayBuffer(), ctx.textEncoding);
        return { pages: buildTextPages(text, ctx.viewportWidth) };
    },
};