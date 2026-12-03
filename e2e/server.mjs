import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = {
    '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
    '.pdf': 'application/pdf', '.png': 'image/png', '.svg': 'image/svg+xml',
    '.txt': 'text/plain', '.json': 'application/json', '.tiff': 'image/tiff',
    '.zip': 'application/zip', '.bin': 'application/octet-stream',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

http.createServer(async (req, res) => {
    try {
        const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        const file = path.normalize(path.join(root, rel));
        if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
        if (!(await stat(file)).isFile()) throw new Error('not a file');
        const body = await readFile(file);
        res.writeHead(200, {
            'Content-Type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
            'Content-Length': body.length,
        });
        res.end(body);
    } catch {
        res.writeHead(404); res.end('not found');
    }
}).listen(4173, () => console.log('E2E server on http://localhost:4173'));