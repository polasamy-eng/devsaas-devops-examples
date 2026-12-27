# Docker Build Context Demo

Companion code for **[Docker Build Stuck at Sending Build Context](https://devsaas.dev/blog/docker-build-stuck-sending-build-context)** on devsaas.dev.

Docker sends the whole build context to the daemon before the first instruction in your Dockerfile runs. When the terminal sits on `Sending build context to Docker daemon`, nothing in the Dockerfile is wrong yet: the context is just big. This folder reproduces that with the files that cause it in practice, then shows the `.dockerignore` that fixes it.

## What's here

- `Dockerfile` — an `nginx:alpine` image that copies the whole context, so context size is what you feel on every build
- `make-bloat.sh` — generates the usual suspects: an installed `node_modules`, rotated logs and a local build cache
- `.dockerignore` — the fix: five patterns that drop all of it from the context

## Run it

```bash
# 1. create the bloat
bash make-bloat.sh

# 2. build with the .dockerignore in place (fast, small context)
docker build --progress=plain -t ctx-demo . 2>&1 | grep -i context

# 3. reproduce the slow build: turn the ignore file off and build again
mv .dockerignore .dockerignore.off
docker build --progress=plain -t ctx-demo . 2>&1 | grep -i context
```

## Measured

On a fresh run of `make-bloat.sh` in this folder:

| State | What Docker sends |
|---|---|
| No `.dockerignore` | 157,316,623 bytes (about 150 MB) |
| With the `.dockerignore` in this folder | 5,696 bytes |

Measured with `du -sb` on the folder, once excluding the ignored paths. `make-bloat.sh` prints the same breakdown, and `docker build --progress=plain` shows the number Docker itself reports for the context.

## Finding the culprits

Do not guess which folder is heavy. From the project root:

```bash
du -sh * .[!.]* 2>/dev/null | sort -h | tail -10
```

That ranks everything in the folder by size, including dotfiles. In this example `node_modules`, `logs` and `.cache` come out on top, and those are the three lines the `.dockerignore` removes.

## Clean up

```bash
bash make-bloat.sh clean
```

## The part people miss

A `.dockerignore` only helps if the pattern matches how the path appears from the build context root. `node_modules` does not match `packages/web/node_modules`; `**/node_modules` does. Copying a working ignore file from another repo is how the context stays big while the file looks right.

For the full diagnosis, including why `.git` is in the context by default and when the context is not the real bottleneck, see the [full article](https://devsaas.dev/blog/docker-build-stuck-sending-build-context).
