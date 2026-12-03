import type { Renderer } from './types';

function matches(pattern: string, mime: string): boolean {
    // "image/*" matches "image/png", "image/jpeg", ...
    if (pattern.endsWith('/*')) {
        return mime.startsWith(pattern.slice(0, -1));
    }
    return pattern === mime;
}

export class RendererRegistry {
    private renderers: Renderer[] = [];

    /** Newest registration is checked first, so users can override built-ins */
    register(renderer: Renderer): void {
        this.renderers.unshift(renderer);
    }

    find(mime: string): Renderer | undefined {
        return this.renderers.find((r) => r.mimeTypes.some((pattern) => matches(pattern, mime)),
        );
    }
}