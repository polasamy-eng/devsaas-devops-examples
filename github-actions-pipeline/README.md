# GitHub Actions CI/CD pipeline

Companion to [GitHub Actions CI/CD Pipeline Tutorial for Beginners](https://devsaas.dev/blog/github-actions-ci-cd-pipeline).

A small Node project with a workflow that actually does the four things a first pipeline needs: run the tests on two Node versions, cache dependencies so the job is not reinstalling every time, build an artifact, and stop a superseded run when you push again.

The second workflow in this folder is the one worth reading. It is disabled on purpose and it contains the two cache mistakes that make people think caching is broken.

## The working workflow

`.github/workflows/ci.yml`, on every push to `main` and every pull request:

1. `actions/checkout` and `actions/setup-node` for each Node version in the matrix (20 and 22).
2. `actions/cache` for `~/.npm`, keyed on `hashFiles('**/package-lock.json')`, with a `restore-keys` fallback.
3. `npm ci`, `npm test`, `npm run build`.
4. `actions/upload-artifact` for the build output.

`concurrency` with `cancel-in-progress: true` means a second push cancels the run already in progress on the same branch.

## The two cache mistakes

`.github/workflows/cache-broken.yml.disabled` shows both:

1. **A key with no lockfile hash.** `key: npm-${{ runner.os }}` never changes, so after you add a dependency the job restores a cache built from the old lockfile. `npm ci` then fails or reinstalls from scratch anyway, and the cache looks useless.
2. **Saving only on success.** A cache step with `if: success()` never saves on a failing branch, so the branch that most needs the cache never gets one.

The fix for both is the same shape as the working workflow: put the lockfile hash in the key, and add `restore-keys` so a miss still restores the closest previous cache.

## How to read a cache in the log

The cache step prints one of:

- `Cache not found for input keys: ...` on the first run, then `Cache saved successfully`.
- `Cache restored from key: ...` when the key matches exactly.
- `Cache restored from key: ...` with a key that differs from the requested one when `restore-keys` matched. That is the fallback working, not an error.

## Run it locally

```bash
npm ci
npm test        # node --test, 4 tests, no dependencies
npm run build   # writes dist/build-info.json
```

Node 20 or newer. There are no runtime dependencies, so `npm ci` is fast and the cache demonstration stays cheap.

## Files

| File | What it is |
|---|---|
| `.github/workflows/ci.yml` | The working pipeline: matrix, cache with lockfile hash, tests, build, artifact |
| `.github/workflows/cache-broken.yml.disabled` | The teaching example with both cache mistakes |
| `src/slug.js` | The module under test |
| `test/slug.test.js` | Four tests using the built-in `node:test` runner |
| `scripts/build.js` | Stand-in build step that writes `dist/build-info.json` |

## Verified

`npm ci`, `npm test` (4 passing) and `npm run build` were run locally on Node 22.23.5, and both workflow files parse as YAML.

One thing worth knowing before you copy this: GitHub only runs workflow files that live in `.github/workflows` at the **repository root**, so the copy inside this example folder is documentation, not something Actions picks up. The root of this repo has `.github/workflows/examples-ci.yml`, which runs the same steps against this folder with `working-directory`, and that is the copy whose green tick you can see in the Actions tab.
