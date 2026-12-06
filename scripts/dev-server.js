// Zero-dependency local static dev server for Ouroboros (BL-017).
// Starts in <50ms with zero npm downloads and zero ANSI spinner rewrites on Windows PowerShell.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 8080;

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.txt': 'text/plain; charset=utf-8',
};

const server = http.createServer((req, res) => {
    const rawUrl = (req.url || '/').split('?')[0].split('#')[0];
    let relPath = decodeURIComponent(rawUrl);
    if (relPath === '/') relPath = '/index.html';
    const fullPath = path.resolve(ROOT, '.' + relPath);
    if (!fullPath.startsWith(ROOT)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('403 Forbidden');
        return;
    }
    fs.stat(fullPath, (statErr, stat) => {
        const target = (!statErr && stat.isDirectory()) ? path.join(fullPath, 'index.html') : fullPath;
        fs.readFile(target, (err, data) => {
            if (err) {
                res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('404 Not Found');
                return;
            }
            const ext = path.extname(target).toLowerCase();
            res.writeHead(200, {
                'Content-Type': MIME[ext] || 'application/octet-stream',
                'Cache-Control': 'no-cache',
            });
            res.end(data);
        });
    });
});

server.listen(PORT, () => {
    console.log(`Ouroboros dev server ready -> http://localhost:${PORT}`);
});
