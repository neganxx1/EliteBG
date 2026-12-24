#!/usr/bin/env node
/* server.mjs — zero-dependency static server for troll.exe */
import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 6767);
const HOST = process.env.HOST || '0.0.0.0';
const OPEN = process.argv.includes('--open');
const UPTIME = Date.now();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

function send(res, status, body, type, headOnly) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body));
  res.writeHead(status, {
    'Content-Type': type || 'text/plain; charset=utf-8',
    'Content-Length': buf.length,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(headOnly ? undefined : buf);
}

const PUBLIC_FILES = new Set([
  '/index.html', '/styles.css', '/chaos-core.js', '/app.js',
  '/popup.html', '/popup.css', '/popup.js', '/sw.js',
  '/manifest.webmanifest', '/icon.svg'
]);

function isPublicPath(pathname) {
  if (publicFilesHas(pathname)) return true;
  return /^\/icons\/[a-z0-9._-]+\.(png|svg|ico)$/i.test(pathname);
}
function publicFilesHas(pathname) { return PUBLIC_FILES.has(pathname); }

function safeResolve(urlPath) {
  let pathname;
  try { pathname = decodeURIComponent(urlPath); } catch (err) { return null; }
  if (pathname.includes('\0')) return null;
  if (pathname === '/' || pathname === '') pathname = '/index.html';
  if (!isPublicPath(pathname)) return null;
  const target = path.resolve(ROOT, '.' + pathname);
  if (target !== ROOT && !target.startsWith(ROOT + path.sep)) return null;
  return target;
}

const server = http.createServer(async (req, res) => {
  try {
    const rawPath = (req.url || '/').split('?')[0];
    let decodedRaw = rawPath;
    try { decodedRaw = decodeURIComponent(rawPath); } catch (err) { decodedRaw = ''; }
    if (!decodedRaw || decodedRaw.includes('..') || decodedRaw.includes('\\') || decodedRaw.includes('\0')) {
      send(res, 400, 'bad path', 'text/plain; charset=utf-8', req.method === 'HEAD');
      return;
    }
    const url = new URL(req.url || '/', 'http://localhost');
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' });
      res.end('method not allowed');
      return;
    }
    if (url.pathname === '/health') {
      const payload = JSON.stringify({
        ok: true,
        service: 'troll.exe',
        port: PORT,
        uptimeMs: Date.now() - UPTIME
      });
      send(res, 200, payload, 'application/json; charset=utf-8', req.method === 'HEAD');
      return;
    }
    const file = safeResolve(url.pathname);
    if (!file) {
      send(res, 404, '404 — nothing here but trolls', 'text/plain; charset=utf-8', req.method === 'HEAD');
      return;
    }
    let info;
    try { info = await stat(file); } catch (err) { info = null; }
    if (!info || !info.isFile()) {
      send(res, 404, '404 — nothing here but trolls', 'text/plain; charset=utf-8', req.method === 'HEAD');
      return;
    }
    const ext = path.extname(file).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': info.size,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    });
    if (req.method === 'HEAD') { res.end(); return; }
    const stream = createReadStream(file);
    stream.on('error', function () { try { res.destroy(); } catch (err) { /* ignore */ } });
    stream.pipe(res);
  } catch (err) {
    send(res, 500, '500 — the troll tripped', 'text/plain; charset=utf-8', req.method === 'HEAD');
  }
});

function lanAddresses() {
  const out = [];
  try {
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
      for (const net of nets[name] || []) {
        if (net.family === 'IPv4' && !net.internal) out.push(net.address);
      }
    }
  } catch (err) { /* ignore */ }
  return out;
}

function openBrowser(url) {
  try {
    if (process.platform === 'win32') exec('start "" "' + url + '"');
    else if (process.platform === 'darwin') exec('open "' + url + '"');
    else exec('xdg-open "' + url + '"');
  } catch (err) { /* ignore */ }
}

server.listen(PORT, HOST, function () {
  const local = 'http://localhost:' + PORT + '/';
  console.log('');
  console.log('  TROLL.EXE is armed.');
  console.log('  local:  ' + local);
  for (const ip of lanAddresses()) console.log('  lan:    http://' + ip + ':' + PORT + '/');
  console.log('  panic:  type 6767 inside the chaos');
  console.log('  stop:   Ctrl+C');
  console.log('');
  if (OPEN) openBrowser(local);
});

server.on('error', function (err) {
  if (err && err.code === 'EADDRINUSE') {
    console.error('port ' + PORT + ' is busy. try PORT=6768 node server.mjs');
  } else {
    console.error(err);
  }
  process.exitCode = 1;
});
