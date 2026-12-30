# Node.js memory leak in production

Companion to [Node.js Memory Leak in Production: How to Find It](https://devsaas.dev/blog/node-js-memory-leak-detection-production).

Two versions of the same small HTTP service:

- `leaky/app.js` leaks on every request, in two different ways.
- `fixed/app.js` does the same work without either leak.

Both expose `GET /stats`, which reports `heapUsedMB`, the listener count on the shared emitter, and the cache size. That endpoint is the point of the example: a leak in production is a number that only ever goes up.

## The two leaks

1. **A listener added per request.** Every request calls `bus.on('tick', ...)` on a module-level `EventEmitter` and never removes it. The listeners pile up for the lifetime of the process, and after 11 of them Node prints `MaxListenersExceededWarning`.
2. **An unbounded cache.** Every request stores a 4 KB buffer in a `Map` that is never trimmed, so the cache grows with traffic and never releases.

`fixed/app.js` registers one listener at startup, and caps the cache at 500 entries, evicting the oldest insertion when full.

## Run it

No dependencies, Node 20 or newer:

```bash
node leaky/app.js          # :3000
node load.js 5000 50 3000  # 5000 requests, 50 concurrent
curl -s localhost:3000/stats
```

`load.js` takes `totalRequests`, `concurrency` and `port`, and prints the `/stats` output when it finishes.

To run both versions side by side with Docker Compose:

```bash
docker compose up --build
# leaky on :3000 (and the inspector on :9229), fixed on :3001
```

The `Dockerfile` sets `--max-old-space-size=128` and `--inspect=0.0.0.0:9229`, so the heap fills in minutes and you can attach Chrome DevTools to take heap snapshots.

## What the numbers look like

Measured while writing this example, four rounds of 5,000 requests at concurrency 50 against each app:

| Round | Leaky listeners | Leaky heapUsed | Fixed listeners | Fixed heapUsed |
|---|---:|---:|---:|---:|
| 5,000 | 5,000 | 8.4 MB | 1 | 7.3 MB |
| 10,000 | 10,000 | 11.5 MB | 1 | 8.6 MB |
| 15,000 | 15,000 | 14.3 MB | 1 | 12.1 MB |
| 20,000 | 20,000 | 16.7 MB | 1 | 12.9 MB |

The listener count is the clean signal: it tracks the request count exactly on the leaky app and stays at 1 on the fixed one. The heap figure is noisier because garbage collection runs when it wants to, which is exactly why a single memory reading is not evidence of a leak. Two readings that both rise, taken minutes apart, with a listener or cache count that also rises, is the pattern worth acting on.

## How to use this against a real service

1. Find a number that only goes up: heap after a full GC, listener count, cache size, open handles.
2. Take two heap snapshots ten minutes apart under the same traffic and compare them by retained size. The growing object type is the lead.
3. Confirm it in code before changing anything: a listener added in a request handler, a module-level array or map, a timer that is never cleared, a closure that keeps a large buffer alive.

## Verified

The numbers above and every command in this README were run on Node 22.23.5 with no Docker available, so the plain `node` path is the tested one. The Compose file and `Dockerfile` were not executed in that environment; they are standard and only add the small heap and the inspector.
