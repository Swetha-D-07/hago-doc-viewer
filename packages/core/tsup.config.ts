import { defineConfig } from 'tsup';
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

export default defineConfig({
    entry: ['src/index.ts'],
    format: ['esm', 'cjs'],
    platform: 'browser',
    dts: true,
    clean: true,
    // keep pdf.js out of our bundle so the app's bundler handles it (and code-splits it)
    external: ['pdfjs-dist'],
    onSuccess: async () => {
        mkdirSync('dist', { recursive: true });
        copyFileSync(
            require.resolve('pdfjs-dist/build/pdf.worker.min.mjs'),
            'dist/pdf.worker.min.mjs',
        );
    },
});