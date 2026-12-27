#!/bin/bash
# Generates the files that quietly bloat a Docker build context:
# an installed node_modules, rotated logs and a local build cache.
#
#   ./make-bloat.sh         create the bloat, then print the context size
#   ./make-bloat.sh clean   remove it again
set -e

if [ "$1" = "clean" ]; then
  rm -rf node_modules logs .cache
  echo "Removed the generated bloat."
  exit 0
fi

mkdir -p node_modules/fake-pkg/dist logs .cache/webpack

# ~120 MB of node_modules, the shape a real one has after npm install
for i in $(seq 1 60); do
  dd if=/dev/zero of="node_modules/fake-pkg/dist/chunk-$i.bin" bs=1M count=2 status=none
done

# rotated application logs
for i in 1 2 3 4 5; do
  dd if=/dev/zero of="logs/app-$i.log" bs=1M count=4 status=none
done

# a local build cache
dd if=/dev/zero of=.cache/webpack/cache.bin bs=1M count=10 status=none

echo "Generated:"
du -sh node_modules logs .cache 2>/dev/null
echo
echo "Whole folder now: $(du -sh . | cut -f1)"
echo "Build with the .dockerignore in place:  docker build -t ctx-demo ."
echo "See what Docker actually sends:         docker build --progress=plain -t ctx-demo . 2>&1 | grep -i context"
echo "Reproduce the slow build:               mv .dockerignore .dockerignore.off && docker build -t ctx-demo ."
