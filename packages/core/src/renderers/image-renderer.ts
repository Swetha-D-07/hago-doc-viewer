import type { Renderer } from '../types';

export const imageRenderer: Renderer = {
    mimeTypes: ['image/*'],
    async load(ctx) {
        const probe = new Image();
        probe.src = ctx.url;
        await new Promise<void>((resolve, reject) => {
            probe.onload = () => resolve();
            probe.onerror = () => reject(new Error('Could not load this image'));
        });
        const width = probe.naturalWidth || 800; // SVGs without a size get a default
        const height = probe.naturalHeight || 600;
        if (width * height > 100_000_000) throw new Error('Image dimensions are too large');

        return {
            pages: [
                {
                    width,
                    height,
                    label: '1',
                    render: () => {
                        const img = new Image();
                        img.src = ctx.url;
                        img.alt = ctx.fileName ?? 'image';
                        img.style.cssText = `display:block;width:${width}px;height:${height}px;`;
                        return img;
                    },
                },
            ],
        };
    },
};