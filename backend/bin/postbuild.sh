#!/bin/bash
set -euo pipefail

OUTPUT="./.amplify-hosting"
COMPUTE="$OUTPUT/compute/default"
STATIC="$OUTPUT/static"

rm -rf "$OUTPUT"
mkdir -p "$COMPUTE" "$STATIC"

for file in server.js app.js package.json deploy-manifest.json; do
  if [ ! -f "$file" ]; then
    echo "ERROR: Required file missing: $file"
    exit 1
  fi
done

cp server.js app.js package.json "$COMPUTE/"

if [ -f package-lock.json ]; then
  cp package-lock.json "$COMPUTE/"
fi

for dir in config controllers middleware models routes seeds services sockets utils validators; do
  if [ -d "$dir" ]; then
    cp -r "$dir" "$COMPUTE/"
  fi
done

if [ ! -d node_modules ]; then
  echo "ERROR: node_modules not found"
  exit 1
fi

cp -r node_modules "$COMPUTE/"

if [ -d public ]; then
  cp -a public/. "$STATIC/"
fi

cp deploy-manifest.json "$OUTPUT/"

test -f "$COMPUTE/server.js"
test -f "$COMPUTE/app.js"
test -f "$OUTPUT/deploy-manifest.json"

echo "Backend packaged successfully"