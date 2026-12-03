import { defineConfig } from 'tsup';

export default defineConfig([
    // Build 1: for people using npm + a bundler (Vue, Vite, etc.)
    {
        entry: ['src/index.ts'],
        format: ['esm', 'cjs'],
        platform: 'browser',
        dts: true,
    },
    // Build 2: one file with core included, for a plain <script> tag
    {
        entry: { 'hago-doc-viewer.min': 'src/index.ts' },
        format: ['iife'],
        platform: 'browser',
        globalName: 'HagoDocViewerWC',
        minify: true,
        noExternal: ['@hago-doc-viewer/core'], // "pack core inside this file"
        onSuccess: async () => {
            const { copyFileSync } = await import('node:fs');
            copyFileSync('../core/dist/pdf.worker.min.mjs', 'dist/pdf.worker.min.mjs');
        },
    },
]);