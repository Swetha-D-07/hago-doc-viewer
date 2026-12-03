import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { zipSync, strToU8 } from 'fflate';
import UTIF from 'utif2';
import ExcelJS from 'exceljs';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
fs.mkdirSync(dir, { recursive: true });
const put = (name, data) => fs.writeFileSync(path.join(dir, name), data);

// ---- PDF: 3 pages, each says "Page N hello needle" ----
function makePdf(pages) {
    let out = '%PDF-1.4\n';
    const offs = [];
    const add = (s) => { offs.push(out.length); out += `${offs.length} 0 obj\n${s}\nendobj\n`; };
    add('<< /Type /Catalog /Pages 2 0 R >>');
    add(`<< /Type /Pages /Kids [${Array.from({ length: pages }, (_, i) => `${4 + 2 * i} 0 R`).join(' ')}] /Count ${pages} >>`);
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    for (let i = 0; i < pages; i++) {
        add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${5 + 2 * i} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`);
        const s = `BT /F1 24 Tf 72 700 Td (Page ${i + 1} hello needle) Tj ET`;
        add(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`);
    }
    const x = out.length;
    out += `xref\n0 ${offs.length + 1}\n0000000000 65535 f \n` +
        offs.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('') +
        `trailer\n<< /Size ${offs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
    return Buffer.from(out, 'latin1');
}
put('sample.pdf', makePdf(3));
put('corrupt.pdf', '%PDF-1.4\nthis is not a real pdf');

// ---- PNG (60x40 orange) ----
const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, c]);
};
function makePng(w, h) {
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => [255, 140, 0]).flat())]);
    const raw = Buffer.concat(Array.from({ length: h }, () => row));
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
put('sample.png', makePng(60, 40));

// ---- TIFF (single page) ----
put('sample.tiff', Buffer.from(UTIF.encodeImage(new Uint8Array(40 * 30 * 4).fill(200), 40, 30)));

// ---- text-like ----
put('sample.txt', 'first line\nneedle one\nsecond line\nneedle two\nneedle three\n');
put('sample.json', '{"a":1,"b":[1,2]}');
put('utf8.txt', 'café naïve');
put('utf16.txt', Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('café naïve', 'utf16le')]));
put('win1252.txt', Buffer.from([0x63, 0x61, 0x66, 0xe9]));
put('rtl.txt', 'مرحبا بالعالم\nHello world');
put('evil.txt', '<script>alert("XSS text")</script><img src=x onerror=alert("XSS img")>');
put('evil.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><script>alert("XSS svg")</script><rect width="200" height="100" fill="orange" onload="alert(1)"/></svg>');
put('unknown.bin', Buffer.from([1, 2, 3, 4, 5, 6, 7, 8]));

// ---- DOCX (minimal, built by hand) ----
function makeDocx({ link } = {}) {
    const body = link
        ? '<w:p><w:hyperlink r:id="rId9"><w:r><w:t>Click me (evil link)</w:t></w:r></w:hyperlink></w:p>'
        : '<w:p><w:r><w:t>Hello docx needle</w:t></w:r></w:p>';
    const rels = link
        ? '<Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="javascript:alert(1)" TargetMode="External"/>'
        : '';
    return Buffer.from(zipSync({
        '[Content_Types].xml': strToU8('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
        '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
        'word/_rels/document.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels}</Relationships>`),
        'word/document.xml': strToU8(`<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body}</w:body></w:document>`),
    }));
}
put('sample.docx', makeDocx());
put('evil.docx', makeDocx({ link: true }));

// ---- XLSX: two sheets ----
const wb = new ExcelJS.Workbook();
wb.addWorksheet('Sheet1').addRows([['Name', 'Qty'], ['Alice', 1], ['needle', 2]]);
wb.addWorksheet('Sheet2').addRows([['Bob']]);
put('sample.xlsx', Buffer.from(await wb.xlsx.writeBuffer()));

// ---- ZIP ----
put('sample.zip', Buffer.from(zipSync({ 'a.txt': strToU8('hello') })));

// ---- password PDF (needs qpdf; tests skip if it is missing) ----
try {
    execFileSync('qpdf', ['--encrypt', 'secret', 'secret', '256', '--', path.join(dir, 'sample.pdf'), path.join(dir, 'protected.pdf')]);
    console.log('protected.pdf created (password: secret)');
} catch {
    console.warn('qpdf not found: password tests will be skipped. Put your own protected.pdf (password "secret") in e2e/fixtures.');
}
console.log('Fixtures written to', dir);