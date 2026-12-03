import type { HagoDocViewerOptions, RenderContext } from './types';
import { guessMimeType } from './mime';
import { FileTooLargeError } from './types';
import { limitFor } from './limits';
import { isAllowedUrl } from './security';

export interface ResolvedSource extends Omit<RenderContext, 'createViewer' | 'viewportWidth' | 'showUnavailable' | 'requestPassword' | 'password' | 'textEncoding'> {
    /** Release memory (revokes blob URLs). Must be called when done. */
    dispose(): void;
}

export function resolveSource(options: HagoDocViewerOptions): ResolvedSource {
    const { src, mimeType, fileName } = options;
    // Case 1: a URL string (server path, https link, blob: or data: URL)
    if (typeof src === 'string') {
        const limit = options.maxFileSize ?? limitFor(mimeType ?? guessMimeType(fileName ?? src));
        let pending: Promise<ArrayBuffer> | undefined;
        const allowed = isAllowedUrl(src);
        return {
            url: allowed ? src : '',
            mimeType: mimeType ?? guessMimeType(fileName ?? src),
            fileName,
            getArrayBuffer: () =>
            (pending ??= (async () => {
                if (!allowed) throw new Error('This address type is not allowed');
                const res = await fetch(src);
                if (!res.ok) throw new Error(`Could not load ${src} (${res.status})`);
                const declared = Number(res.headers.get('content-length'));
                if (declared > limit) {
                    void res.body?.cancel(); // stop downloading
                    throw new FileTooLargeError(declared, limit);
                }
                const buf = await res.arrayBuffer();
                if (buf.byteLength > limit) throw new FileTooLargeError(buf.byteLength, limit);
                return buf;
            })()),
            dispose: () => { },
        };
    }

    // Case 2: a Blob/File, Case 3: raw bytes. Both become a Blob first.
    const name = fileName ?? (src instanceof File ? src.name : undefined);
    const mime = mimeType ?? (src instanceof Blob && src.type ? src.type : undefined) ?? (name ? guessMimeType(name) : 'application/octet-stream');
    const limit = options.maxFileSize ?? limitFor(mime);

    let blob: Blob;
    if (src instanceof Blob) {
        // Blob with no label: attach one, or an iframe won't know it's a PDF
        blob = src.type === mime ? src : src.slice(0, src.size, mime);
    } else {
        blob = new Blob([src as BlobPart], { type: mime });
    }

    const url = URL.createObjectURL(blob);
    return {
        url,
        mimeType: mime,
        fileName: name,
        getArrayBuffer: () => blob.size > limit ? Promise.reject(new FileTooLargeError(blob.size, limit)) : blob.arrayBuffer(),
        dispose: () => URL.revokeObjectURL(url),
    };
}