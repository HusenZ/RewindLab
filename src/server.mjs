import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFile } from 'node:fs/promises';
import { openDatabase } from './db.mjs';
import { ReplayRepository } from './repository.mjs';
import { ReplayService } from './service.mjs';
import { AppError, errorPayload } from './errors.mjs';
const root = dirname(fileURLToPath(import.meta.url)); const publicDir = join(root, '../public');
export function createApp({ db = openDatabase(), service = null } = {}) {
  const replays = service ?? new ReplayService(new ReplayRepository(db));
  async function parseBody(req) { let raw = ''; for await (const chunk of req) raw += chunk; try { return raw ? JSON.parse(raw) : {}; } catch { throw new AppError(400, 'INVALID_JSON', 'Request body must be valid JSON.'); } }
  function send(res, status, payload, headers = {}) { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers }); res.end(payload === null ? '' : JSON.stringify(payload)); }
  return async (req, res) => { try { const url = new URL(req.url, 'http://localhost'); const parts = url.pathname.split('/').filter(Boolean);
    if (parts[0] === 'api' && parts[1] === 'health' && req.method === 'GET') return send(res, 200, { ok: true, service: 'rewindlab' });
    if (parts[0] === 'api' && parts[1] === 'replays') { if (parts.length === 2 && req.method === 'GET') return send(res, 200, { data: replays.list() }); if (parts.length === 2 && req.method === 'POST') return send(res, 201, { data: replays.run(await parseBody(req)) }); if (parts.length === 3 && req.method === 'GET') return send(res, 200, { data: replays.get(parts[2]) }); }
    if (req.method === 'GET' && parts.length === 0) { const html = await readFile(join(publicDir, 'index.html')); res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(html); }
    if (req.method === 'GET' && ['app.js', 'styles.css'].includes(parts[0]) && parts.length === 1) { const content = await readFile(join(publicDir, parts[0])); const type = parts[0].endsWith('.js') ? 'text/javascript' : 'text/css'; res.writeHead(200, { 'Content-Type': `${type}; charset=utf-8` }); return res.end(content); }
    throw new AppError(404, 'NOT_FOUND', 'Route not found.');
  } catch (error) { const output = errorPayload(error); return send(res, output.status, output.body); } };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const port = Number(process.env.PORT || 3000); createServer(createApp()).listen(port, '127.0.0.1', () => console.log(`RewindLab running at http://127.0.0.1:${port}`)); }
