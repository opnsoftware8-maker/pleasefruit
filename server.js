const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.NGINX_PORT
  ? Number(process.env.DEFAULT_APP_PORT || 3000)
  : Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';
const ROOT = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.txt': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon'
};

function handleRequest(req, res) {
  // CORS & Safari headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  let pathname = '/';
  try {
    const safeUrl = (req.url || '/').replace(/^\/+/, '/');
    const parsedUrl = new URL(safeUrl, 'http://localhost');
    pathname = decodeURIComponent(parsedUrl.pathname || '/');
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  if (!pathname || /^\/+$/.test(pathname)) pathname = '/index.html';

  const filePath = path.resolve(ROOT, pathname.replace(/^\/+/, ''));

  // Prevent path traversal
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  function resolveFile(targetPath) {
    try {
      if (fs.existsSync(targetPath) && fs.statSync(targetPath).isFile()) return targetPath;
    } catch (e) {}
    if (targetPath.includes('/Textures/')) {
      const alt = targetPath.replace(/\/Textures\//, '/');
      try {
        if (fs.existsSync(alt) && fs.statSync(alt).isFile()) return alt;
      } catch (e) {}
    }
    if (path.basename(targetPath).toLowerCase() === 'colormap.png') {
      for (const d of ['camp', 'platform', 'pirate', 'survivekit']) {
        const alt = path.join(ROOT, 'assets/world', d, 'colormap.png');
        if (fs.existsSync(alt)) return alt;
      }
    }
    try {
      const dir = path.dirname(targetPath);
      const base = path.basename(targetPath).toLowerCase();
      if (fs.existsSync(dir)) {
        const match = fs.readdirSync(dir).find(f => f.toLowerCase() === base);
        if (match) return path.join(dir, match);
      }
    } catch (e) {}
    return null;
  }

  const effectivePath = resolveFile(filePath);
  if (!effectivePath) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
    return;
  }

  fs.stat(effectivePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }

    const actualPath = effectivePath;
    const ext = path.extname(actualPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const cacheControl = (ext === '.html' || ext === '.js' || ext === '.mjs' || ext === '.css')
      ? 'no-store, no-cache, must-revalidate'
      : 'no-cache';

    const pipeFile = (opts) => {
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      const stream = fs.createReadStream(actualPath, opts);
      stream.on('error', () => {
        if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain' });
        if (!res.writableEnded) res.end();
      });
      res.on('close', () => stream.destroy());
      stream.pipe(res);
    };

    // Support HTTP Range requests (crucial for big GLB/GLTF assets)
    const range = req.headers.range;
    if (range && stats.size > 0 && /^bytes=\d*-\d*$/i.test(range.trim())) {
      const parts = range.trim().replace(/^bytes=/i, '').split('-');
      let start = parts[0] === '' ? NaN : parseInt(parts[0], 10);
      let end = parts[1] === '' ? NaN : parseInt(parts[1], 10);

      if (Number.isNaN(start) && !Number.isNaN(end)) {
        start = Math.max(0, stats.size - end);
        end = stats.size - 1;
      } else {
        if (Number.isNaN(start)) start = 0;
        if (Number.isNaN(end) || end >= stats.size) end = stats.size - 1;
      }

      if (start < 0 || start >= stats.size || end < start) {
        res.writeHead(416, {
          'Content-Range': `bytes */${stats.size}`,
          'Accept-Ranges': 'bytes'
        });
        res.end();
        return;
      }

      const chunksize = (end - start) + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stats.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': contentType,
        'Cache-Control': cacheControl
      });
      pipeFile({ start, end });
    } else {
      res.writeHead(200, {
        'Content-Length': stats.size,
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Cache-Control': cacheControl
      });
      pipeFile();
    }
  });
}

const server = http.createServer(handleRequest);

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

module.exports = handleRequest;
module.exports.server = server;
