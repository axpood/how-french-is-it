/**
 * Small static server for dist/ that answers like GitHub Pages for a project site:
 *   - a file, or a folder with index.html and a final slash   -> 200
 *   - a folder with index.html but no final slash              -> 301 to the address with the slash
 *   - anything else                                             -> 404 with dist/404.html
 * `vite preview` answers 200 to every address, so it cannot show real status codes.
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DIST = resolve(ROOT, 'dist');
export const BASE_PATH = '/how-french-is-it/';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
  '.json': 'application/json',
};

/** Starts the server on `port` (0 = any free port) and resolves with the Node server. */
export function startStaticServer(port = 0) {
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const send = (status, file) => {
      res.writeHead(status, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      res.end(readFileSync(file));
    };
    const notFound = () => send(404, resolve(DIST, '404.html'));
    if (!url.pathname.startsWith(BASE_PATH)) return notFound();
    let rel;
    try {
      rel = decodeURIComponent(url.pathname.slice(BASE_PATH.length));
    } catch {
      return notFound();
    }
    const target = resolve(DIST, rel);
    if (target !== DIST && !target.startsWith(DIST + sep)) return notFound();
    if (existsSync(target) && statSync(target).isFile()) return send(200, target);
    if (existsSync(target) && statSync(target).isDirectory() && existsSync(resolve(target, 'index.html'))) {
      if (!url.pathname.endsWith('/')) {
        res.writeHead(301, { location: `${url.pathname}/${url.search}` });
        return res.end();
      }
      return send(200, resolve(target, 'index.html'));
    }
    return notFound();
  });
  return new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', () => ok(server));
  });
}
