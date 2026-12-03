import type { PageSpec } from '../types';
import { measure } from './utils';

const LINES_PER_PAGE = 70;
const MAX_WIDTH = 816; // a letter page at 96 dpi
const MIN_WIDTH = 280;

function makePage(lines: string[], width: number, dir: 'auto' | 'ltr'): HTMLElement {
    const pad = width < 500 ? 16 : 32;
    const div = document.createElement('div');
    // one block per line, each with its own direction, so Arabic/Hebrew lines read correctly
    for (const line of lines) {
        const row = document.createElement('div');
        row.dir = dir;
        row.textContent = line === '' ? '\u00a0' : line; // keep blank lines tall
        div.appendChild(row);
    }
    div.style.cssText =
        `box-sizing:border-box;width:${width}px;min-height:300px;padding:${pad}px;` +
        'background:#fff;color:#111;font:13px/20px ui-monospace,Consolas,monospace;' +
        'white-space:pre-wrap;word-break:break-word;unicode-bidi:plaintext;';
    return div;
}

/** viewportWidth lets small screens get narrower pages, so text stays readable */
export function buildTextPages(text: string, viewportWidth = MAX_WIDTH, dir: 'auto' | 'ltr' = 'auto'): PageSpec[] {
    const width = Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, viewportWidth - 48)));
    const lines = text.split(/\r?\n/);
    const chunks: string[][] = [];
    for (let i = 0; i < lines.length; i += LINES_PER_PAGE) {
        chunks.push(lines.slice(i, i + LINES_PER_PAGE));
    }
    const sizes = measure(chunks.map((c) => makePage(c, width, dir)));
    return chunks.map((chunk, i) => ({
        width: sizes[i].width,
        height: sizes[i].height,
        label: String(i + 1),
        render: () => makePage(chunk, width, dir),
        getText: async () => chunk.map((l) => (l === '' ? '\u00a0' : l)).join(''),
    }));
}