/**
 * Guess a file's real type from its first bytes ("magic numbers").
 * Returns undefined when nothing is recognised.
 */
export function sniffMimeType(buf: ArrayBuffer): string | undefined {
    const b = new Uint8Array(buf, 0, Math.min(buf.byteLength, 16));
    const at = (offset: number, text: string) =>
        [...text].every((c, i) => b[offset + i] === c.charCodeAt(0));

    if (at(0, '%PDF')) return 'application/pdf';
    if (b[0] === 0x89 && at(1, 'PNG')) return 'image/png';
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
    if (at(0, 'GIF8')) return 'image/gif';
    if (at(0, 'RIFF') && at(8, 'WEBP')) return 'image/webp';
    if ((at(0, 'II') && b[2] === 0x2a && b[3] === 0) || (at(0, 'MM') && b[2] === 0 && b[3] === 0x2a)) {
        return 'image/tiff';
    }

    // ZIP-based files: modern Office documents are zips with known folder names inside
    if (b[0] === 0x50 && b[1] === 0x4b) {
        const all = new Uint8Array(buf, 0, Math.min(buf.byteLength, 65536));
        const text = new TextDecoder('latin1').decode(all);
        if (text.includes('word/')) {
            return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        }
        if (text.includes('xl/')) {
            return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        }
        return 'application/zip';
    }

    return undefined;
}

/** Labels that mean "we don't really know" */
export function isUnknownMime(mime: string): boolean {
    return !mime || mime === 'application/octet-stream' || mime === 'binary/octet-stream';
}