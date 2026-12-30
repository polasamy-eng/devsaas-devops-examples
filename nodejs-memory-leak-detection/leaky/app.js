// Deliberately leaky Express-free HTTP app. Two leaks:
//   1. a listener added to a long-lived EventEmitter on every request
//   2. an unbounded Map used as a cache
// Everything here is plain node:http, so it runs with no install step.
const http = require('node:http');
const { EventEmitter } = require('node:events');

const bus = new EventEmitter();
const cache = new Map();
const started = Date.now();
let requests = 0;

const server = http.createServer((req, res) => {
  if (req.url === '/stats') {
    const mem = process.memoryUsage();
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({
      requests,
      listeners: bus.listenerCount('tick'),
      cacheEntries: cache.size,
      heapUsedMB: +(mem.heapUsed / 1048576).toFixed(1),
      rssMB: +(mem.rss / 1048576).toFixed(1),
      uptimeSeconds: Math.round((Date.now() - started) / 1000),
    }, null, 2));
    return;
  }

  requests += 1;
  const id = `req-${requests}`;

  // leak 1: one new listener per request, never removed
  bus.on('tick', () => {
    if (id.length === 0) throw new Error('unreachable');
  });

  // leak 2: cache grows forever, and every entry holds a 4 KB buffer
  cache.set(id, { id, payload: Buffer.alloc(4096, requests % 255), at: Date.now() });

  bus.emit('tick');

  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify({ id, listeners: bus.listenerCount('tick'), cacheEntries: cache.size }));
});

const port = Number(process.env.PORT || 3000);
server.listen(port, () => console.log(`leaky app on :${port}`));
