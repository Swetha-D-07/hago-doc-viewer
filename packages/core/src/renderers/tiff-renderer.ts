import type { PageSpec, Renderer } from '../types';
import { copyCanvas } from './utils';
import { UnsupportedError } from '../types';
const MAX_PIXELS = 50_000_000; // about 7000 x 7000

export const tiffRenderer: Renderer = {
    mimeTypes: ['image/tiff'],
    async load(ctx) {
        const [mod, buf] = await Promise.all([import('utif2'), ctx.getArrayBuffer()]);
        const UTIF: any = (mod as any).default ?? mod;

        const ifds: any[] = UTIF.decode(buf); // reads page headers only (fast)
        if (!ifds.length) throw new Error('No pages found in this TIFF');

        const decoded: (HTMLCanvasElement | undefined)[] = [];
        const handedOut: boolean[] = [];

        const pages: PageSpec[] = ifds.map((ifd, i): PageSpec => {
            const width = ifd.t256?.[0] ?? ifd.width ?? 800;
            const height = ifd.t257?.[0] ?? ifd.height ?? 600;
            if (width * height > MAX_PIXELS) throw new UnsupportedError('Image dimensions are too large');

            return {
                width, height,
                label: String(i + 1),
                render(quality) {
                    // Pixels are decoded only when a page (or its thumbnail) is first needed
                    if (!decoded[i]) {
                        UTIF.decodeImage(buf, ifd);
                        const rgba: Uint8Array = UTIF.toRGBA8(ifd);
                        const canvas = document.createElement('canvas');
                        canvas.width = ifd.width;
                        canvas.height = ifd.height;
                        canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(rgba), ifd.width, ifd.height), 0, 0);
                        canvas.style.cssText = 'display:block;width:100%;height:100%;';
                        decoded[i] = canvas;
                    }
                    // The main view gets the original canvas; thumbnails get small copies
                    if (quality >= 1 && !handedOut[i]) {
                        handedOut[i] = true;
                        return decoded[i]!;
                    }
                    return copyCanvas(decoded[i]!, quality);
                },
            }
        });

        return { pages };
    },
};