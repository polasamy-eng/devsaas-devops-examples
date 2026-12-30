# devsaas-devops-examples

Working, runnable code examples that accompany deep-dive articles on **[devsaas.dev/blog](https://devsaas.dev/blog)**.

Each article on DevSaaS walks through *why* a problem happens and how to reason about it. This repo is the companion: the actual code you can clone, run with `docker compose up`, and poke at — so you're not copy-pasting snippets out of a blog post and hoping they work.

## Examples

| Folder | Article | What it demonstrates |
|---|---|---|
| [`jwt-revocation-redis/`](./jwt-revocation-redis) | [Revoke a JWT Before It Expires](https://devsaas.dev/blog/revoke-jwt-before-expiration) | Redis-backed token blacklist with automatic TTL cleanup |
| [`refresh-token-reuse-detection/`](./refresh-token-reuse-detection) | [Detecting Refresh Token Reuse with Redis](https://devsaas.dev/blog/refresh-token-reuse-detection) | Redis-backed token family rotation and reuse detection |
| [`kubernetes-hpa-scaling-demo/`](./kubernetes-hpa-scaling-demo) | [Kubernetes HPA Not Scaling Down](https://devsaas.dev/blog/kubernetes-hpa-not-scaling-down) | Reproducing and fixing the scale-down stabilization window issue |
| [`docker-build-context/`](./docker-build-context) | [Docker Build Stuck at Sending Build Context](https://devsaas.dev/blog/docker-build-stuck-sending-build-context) | Measuring a bloated build context and shrinking it with a targeted `.dockerignore` |
| [`rabbitmq-unacked-messages/`](./rabbitmq-unacked-messages) | [RabbitMQ Unacked Messages With No Consumers](https://devsaas.dev/blog/rabbitmq-unacked-messages-no-consumers) | Reproducing unacked messages held by a cancelled consumer, then requeueing them |
| [`github-actions-pipeline/`](./github-actions-pipeline) | [GitHub Actions CI/CD Pipeline](https://devsaas.dev/blog/github-actions-ci-cd-pipeline) | A cache that survives a lockfile change, and the two cache mistakes that break it |
| [`nodejs-memory-leak-detection/`](./nodejs-memory-leak-detection) | [Node.js Memory Leak in Production](https://devsaas.dev/blog/node-js-memory-leak-detection-production) | A listener and cache leak you can watch grow, and the same app with both removed |
| [`force-delete-kubernetes-pod/`](./force-delete-kubernetes-pod) | [Force Delete a Stuck Kubernetes Pod](https://devsaas.dev/blog/force-delete-kubernetes-pod) | Deciding when a force delete is safe, with a read-only check script |

## Running any example

Each folder is self-contained:

```bash
cd jwt-revocation-redis
docker compose up -d      # starts Redis
npm install
npm start
```

Every example folder has its own README with the exact endpoints to hit and what to expect.

## Why this repo exists

Most troubleshooting code online is a snippet without a reproduction. These examples are the opposite: each one creates the failure, shows the number or log line that identifies it, and then applies the fix, so you can see the before and after on your own machine instead of trusting a blog post. Every folder says what was actually run and what was only syntax-checked.

## Stack

- Node.js 20+ and Express, for the JWT and refresh-token examples
- Node.js 20+ with no dependencies for the memory-leak example
- Redis 7 (via `ioredis`)
- RabbitMQ 4 with the management plugin, via Docker Compose
- GitHub Actions for the pipeline example
- Kubernetes 1.20+ and `kubectl`, with `kind` for the pod examples, plain YAML with no cluster tooling
- The Docker CLI for the build-context example, no services needed

## License

MIT — use it, fork it, adapt it to your own stack.


## More

Full write-ups, troubleshooting guides, and architecture breakdowns: **[devsaas.dev/blog](https://devsaas.dev/blog)**

## Companion guides

Write-ups for the two security examples:

- [How to revoke a JWT before it expires](https://devsaas.dev/blog/revoke-jwt-before-expiration)
- [Refresh token reuse detection without storing all tokens](https://devsaas.dev/blog/refresh-token-reuse-detection)
