import type { Renderer } from '../types';

export const fallbackRenderer: Renderer = {
    mimeTypes: [], // never registered; used when nobody can handle the format
    render(container, ctx) {
        ctx.showUnavailable(container);
    },
};