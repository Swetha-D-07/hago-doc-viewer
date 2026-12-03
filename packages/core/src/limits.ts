const MB = 1024 * 1024;

export function limitFor(mime: string): number {
    if (mime === 'application/pdf') return 150 * MB;
    if (mime === 'image/tiff') return 60 * MB;
    if (mime.startsWith('image/')) return 50 * MB;
    if (mime.includes('spreadsheetml') || mime === 'application/vnd.ms-excel') return 30 * MB;
    if (mime.includes('wordprocessingml') || mime === 'application/msword') return 50 * MB;
    if (mime.startsWith('text/') || mime === 'application/json') return 20 * MB;
    return 100 * MB;
}

export function formatBytes(n: number): string {
    if (n >= MB) return `${(n / MB).toFixed(n >= 10 * MB ? 0 : 1)} MB`;
    return `${Math.max(1, Math.round(n / 1024))} KB`;
}