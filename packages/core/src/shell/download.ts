import type { RenderContext } from '../types';
import { extensionForMime } from '../mime';
import { safeFileName } from '../security';

function fileNameFromUrl(url: string): string | undefined {
    if (/^(blob|data):/i.test(url)) return undefined;
    try {
        const last = new URL(url, location.href).pathname.split('/').pop();
        return last ? decodeURIComponent(last) : undefined;
    } catch {
        return undefined;
    }
}

export async function downloadDocument(
    ctx: Pick<RenderContext, 'fileName' | 'url' | 'mimeType' | 'getArrayBuffer'>,
): Promise<void> {
    const name = safeFileName(
        ctx.fileName ?? fileNameFromUrl(ctx.url) ?? `document.${extensionForMime(ctx.mimeType) ?? 'bin'}`,
    );

    const save = (href: string, revoke: boolean) => {
        const a = document.createElement('a');
        a.href = href;
        a.download = name;
        a.rel = 'noopener';
        document.body.appendChild(a);
        a.click();
        a.remove();
        if (revoke) setTimeout(() => URL.revokeObjectURL(href), 10_000);
    };

    try {
        const bytes = await ctx.getArrayBuffer();
        save(URL.createObjectURL(new Blob([bytes], { type: ctx.mimeType })), true);
    } catch {
        save(ctx.url, false); // the browser can still try the address directly
    }
}