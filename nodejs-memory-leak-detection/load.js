// Plain node:http load generator, no dependencies.
//   node load.js [totalRequests] [concurrency] [port]
const http = require('node:http');

const total = Number(process.argv[2] || 2000);
const concurrency = Number(process.argv[3] || 50);
const port = Number(process.argv[4] || process.env.PORT || 3000);

let sent = 0;
let done = 0;

function one() {
  if (sent >= total) return;
  sent += 1;
  const req = http.get({ host: '127.0.0.1', port, path: '/' }, (res) => {
    res.resume();
    res.on('end', () => {
      done += 1;
      if (done === total) return finish();
      one();
    });
  });
  req.on('error', (err) => {
    console.error('request failed:', err.message);
    process.exit(1);
  });
}

function stats() {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: '/stats' }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

async function finish() {
  const s = await stats();
  console.log(`sent ${total} requests, concurrency ${concurrency}`);
  console.log(JSON.stringify(s, null, 2));
}

for (let i = 0; i < concurrency; i += 1) one();
