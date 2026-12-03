import type { PageSpec, Renderer } from '../types';
import { UnsupportedError } from '../types';
import { assertNotEncrypted, measure } from './utils';

const MAX_ROWS = 2000; // keep the page responsive on huge sheets
const MAX_COLS = 200;

/** Turn one cell into the text Excel would show */
function cellText(v: unknown): string {
    if (v == null) return '';
    if (v instanceof Date) return v.toLocaleDateString();
    if (typeof v === 'object') {
        const o = v as Record<string, any>;
        if (Array.isArray(o.richText)) return o.richText.map((t: any) => t.text).join(''); // formatted text
        if (o.text != null) return String(o.text);                                        // hyperlink
        if (o.result != null) return cellText(o.result);                                  // formula
        if (o.error) return String(o.error);
        return '';
    }
    return String(v);
}

export const xlsxRenderer: Renderer = {
    mimeTypes: [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
    ],
    async load(ctx) {
        const buf = await ctx.getArrayBuffer();
        assertNotEncrypted(buf);

        // exceljs reads only the modern format, which is a zip starting with "PK"
        const head = new Uint8Array(buf, 0, 2);
        if (!(head[0] === 0x50 && head[1] === 0x4b)) {
            throw new UnsupportedError('Old .xls format cannot be previewed');
        }

        const mod: any = await import('exceljs');
        const ExcelJS: any = mod?.default?.Workbook ? mod.default : mod?.Workbook ? mod : (globalThis as any).ExcelJS;
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(buf);

        const sheets: any[] = workbook.worksheets;
        if (!sheets.length) throw new Error('This workbook has no sheets');

        const names: string[] = sheets.map((s) => s.name);
        const data: string[][][] = sheets.map((ws) => {
            const rows: string[][] = [];
            const lastRow = Math.min(ws.rowCount, MAX_ROWS + 1);
            const cols = Math.min(ws.columnCount, MAX_COLS);
            for (let r = 1; r <= lastRow; r++) {
                const row = ws.getRow(r);
                const cells: string[] = [];
                for (let c = 1; c <= cols; c++) cells.push(cellText(row.getCell(c).value));
                rows.push(cells);
            }
            // drop trailing empty rows
            while (rows.length && rows[rows.length - 1].every((x) => x === '')) rows.pop();
            return rows;
        });
        const totalRows: number[] = sheets.map((ws) => ws.rowCount);

        const makeSheet = (i: number): HTMLElement => {
            const rows = data[i];
            const root = document.createElement('div');
            root.style.cssText =
                'box-sizing:border-box;width:max-content;min-width:480px;min-height:200px;padding:12px;' +
                'background:#fff;color:#111;font:13px system-ui,sans-serif;';
            if (!rows.length) {
                root.textContent = 'This sheet is empty';
                return root;
            }
            const table = document.createElement('table');
            table.style.cssText = 'border-collapse:collapse;';
            for (const row of rows.slice(0, MAX_ROWS)) {
                const tr = table.insertRow();
                for (const cell of row) {
                    const td = tr.insertCell();
                    td.textContent = cell; // textContent: cell text can never run as HTML
                    td.style.cssText = 'border:1px solid #ddd;padding:4px 8px;white-space:pre;';
                }
            }
            root.appendChild(table);
            if (totalRows[i] > MAX_ROWS) {
                const note = document.createElement('div');
                note.textContent = `Showing the first ${MAX_ROWS} of ${totalRows[i]} rows.`;
                note.style.cssText = 'padding-top:8px;color:#555;';
                root.appendChild(note);
            }
            return root;
        };

        // must match what is on screen character for character (used by search)
        const sheetText = (i: number): string => {
            const rows = data[i];
            if (!rows.length) return 'This sheet is empty';
            let t = rows.slice(0, MAX_ROWS).map((row) => row.join('')).join('');
            if (totalRows[i] > MAX_ROWS) t += `Showing the first ${MAX_ROWS} of ${totalRows[i]} rows.`;
            return t;
        };

        const sizes = measure(names.map((_, i) => makeSheet(i)));
        const pages: PageSpec[] = names.map((name, i) => ({
            width: sizes[i].width,
            height: sizes[i].height,
            label: name,
            noThumb: true, // a thumbnail of a big table is wasteful; show the sheet name instead
            getText: async () => sheetText(i),
            render: () => makeSheet(i),
        }));

        return { pages, autoFit: false };
    },
};