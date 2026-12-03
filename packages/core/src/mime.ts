const EXTENSION_TO_MIME: Record<string, string> = {
    pdf: 'application/pdf',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    webp: 'image/webp',
    svg: 'image/svg+xml',
    tif: 'image/tiff',
    tiff: 'image/tiff',
    txt: 'text/plain',
    log: 'text/plain',
    md: 'text/markdown',
    csv: 'text/csv',
    xml: 'text/xml',
    json: 'application/json',
    zip: 'application/zip',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    xls: 'application/vnd.ms-excel',
    doc: 'application/msword',
};

export function guessMimeType(src: string): string {
    const cleanPath = src.split('?')[0].split('#')[0];
    const ext = cleanPath.split('.').pop()?.toLowerCase() ?? '';
    return EXTENSION_TO_MIME[ext] ?? 'application/octet-stream';
}

export function extensionForMime(mime: string): string | undefined {
    return Object.keys(EXTENSION_TO_MIME).find((ext) => EXTENSION_TO_MIME[ext] === mime);
}