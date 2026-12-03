export interface HagoConfig {
    /** Optional: URL of pdf.worker.min.mjs if you want to host it yourself. Default: bundled with the library */
    pdfWorkerSrc?: string;
}

export const config: HagoConfig = {};

export function configureHagoDocViewer(options: HagoConfig): void {
    Object.assign(config, options);
}