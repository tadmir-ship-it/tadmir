#!/bin/sh
# Builds the Cloud Run image from the current code of backend/, frontend/ and deploy/cloudrun/,
# including uncommitted edits. Git-ignored files (.env, node_modules, dist ...) are never included.
# Usage: sh deploy/cloudrun/build.sh IMAGE_TAG
set -eu
tag="${1:?Usage: build.sh IMAGE_TAG}"
root="$(git rev-parse --show-toplevel)"
cd "$root"
stage="$(mktemp -d)"
index="$(mktemp)"
trap 'rm -rf "$stage" "$index"' EXIT
rm -f "$index"
GIT_INDEX_FILE="$index" git read-tree HEAD
GIT_INDEX_FILE="$index" git add -A backend frontend deploy/cloudrun
tree="$(GIT_INDEX_FILE="$index" git write-tree)"
echo "Source: commit $(git rev-parse --short HEAD), tree $tree"
git archive "$tree" backend frontend deploy/cloudrun | tar -x -C "$stage"
docker build --platform linux/amd64 -f "$stage/deploy/cloudrun/Dockerfile" -t "$tag" "$stage"
