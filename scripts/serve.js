// Local preview of dist/ with a working Publish button (no Cloudflare or GitHub needed).
//   npm run serve   →   http://localhost:8788/new/
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { DIST, ROOT, config } from '../src/util.js';
import { publishWeek } from '../src/publish.js';

const PORT = Number(process.env.PORT) || 8788;
const TYPES = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.xml': 'application/xml', '.zip': 'application/zip', '.json': 'application/json' };

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    if (req.method === 'POST' && url.pathname === `${config.site.basePath}/api/publish`) {
      let body = '';
      for await (const chunk of req) body += chunk;
      try {
        const { week, changes } = JSON.parse(body);
        const { published, warnings } = publishWeek(week, changes);
        execFileSync(process.execPath, [path.join(ROOT, 'src/build.js')], { stdio: 'inherit' });
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ message: `Published ${published.length} list(s) locally.${warnings.length ? ` ${warnings.length} warning(s) in the terminal.` : ''}`, reload: true }));
      } catch (err) {
        res.writeHead(500, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }
    if (url.pathname === '/') {
      res.writeHead(302, { location: `${config.site.basePath}/` });
      return res.end();
    }
    let file = path.join(DIST, decodeURIComponent(url.pathname));
    if (!file.startsWith(DIST)) return res.writeHead(403).end();
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) return res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  })
  .listen(PORT, () => console.log(`Preview: http://localhost:${PORT}${config.site.basePath}/   Review: http://localhost:${PORT}${config.site.basePath}/review/`));
