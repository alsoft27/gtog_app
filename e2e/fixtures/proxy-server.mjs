import { createServer } from 'node:http';

createServer((request, response) => {
  if (request.method !== 'GET' || request.url !== '/api/auth/me') {
    response.writeHead(404).end();
    return;
  }

  response.writeHead(401, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify({ status: 401, hasReferer: Boolean(request.headers.referer) }));
}).listen(4311, '127.0.0.1');
