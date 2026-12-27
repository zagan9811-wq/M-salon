// Serves the built game. No dependencies.
import { createServer } from 'node:http';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { gzipSync, brotliCompressSync } from 'node:zlib';

const ROOT = join(import.meta.dirname, 'dist');
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json; charset=utf-8' };
const files = new Map();
const walk = (dir, base = '') => {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n), url = `${base}/${n}`;
    if (statSync(p).isDirectory()) { walk(p, url); continue; }
    const raw = readFileSync(p), ext = extname(n), text = ['.html', '.js', '.css', '.webmanifest'].includes(ext);
    files.set(url, { raw, type: TYPE[ext] || 'application/octet-stream', br: text && brotliCompressSync(raw), gz: text && gzipSync(raw) });
  }
};
walk(ROOT);

createServer((q, s) => {
  const path = q.url.split('?')[0];
  if (path === '/healthz') { s.writeHead(200, { 'content-type': 'text/plain' }); return s.end('ok'); }
  if (q.method !== 'GET' && q.method !== 'HEAD') { s.writeHead(405); return s.end(); }
  const f = files.get(path === '/' ? '/index.html' : path);
  if (!f) { s.writeHead(302, { location: '/' }); return s.end(); }
  const accept = q.headers['accept-encoding'] || '', enc = f.br && /\bbr\b/.test(accept) ? 'br' : f.gz && /\bgzip\b/.test(accept) ? 'gzip' : '';
  const body = enc === 'br' ? f.br : enc ? f.gz : f.raw;
  s.writeHead(200, {
    'content-type': f.type, 'content-length': body.length, vary: 'accept-encoding', ...(enc && { 'content-encoding': enc }),
    'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin',
  });
  s.end(q.method === 'HEAD' ? undefined : body);
}).listen(process.env.PORT || 3000, () => console.log('up on', process.env.PORT || 3000));
