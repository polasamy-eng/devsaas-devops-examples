// Same app with both leaks removed:
//   1. one listener registered at startup instead of one per request
//   2. a bounded cache that evicts the oldest entry once it is full
const http = require('node:http');
const { EventEmitter } = require('node:events');

const bus = new EventEmitter();
const CACHE_MAX = 500;
const cache = new Map();
const started = Date.now();
let requests = 0;

// the only listener this process ever registers
bus.on('tick', () => {});

function cacheSet(key, value) {
  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
  cache.set(key, value);
}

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
  cacheSet(id, { id, payload: Buffer.alloc(4096, requests % 255), at: Date.now() });
  bus.emit('tick');

  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify({ id, listeners: bus.listenerCount('tick'), cacheEntries: cache.size }));
});

const port = Number(process.env.PORT || 3000);
server.listen(port, () => console.log(`fixed app on :${port}`));
