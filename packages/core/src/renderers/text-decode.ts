/** Turn file bytes into text, detecting the encoding when it isn't given */
export function decodeText(buf: ArrayBuffer, forced?: string): string {
    if (forced) {
        try {
            return new TextDecoder(forced).decode(buf);
        } catch {
            // unknown encoding name: fall through to detection
        }
    }
    const b = new Uint8Array(buf);

    // 1. Byte-order marks
    if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return new TextDecoder('utf-8').decode(b.subarray(3));
    if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b.subarray(2));
    if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b.subarray(2));

    // 2. Strict UTF-8: throws on invalid bytes
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(b);
    } catch {
        // 3. Legacy fallback
        return new TextDecoder('windows-1252').decode(b);
    }
}