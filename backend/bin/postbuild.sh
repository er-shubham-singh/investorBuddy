#!/bin/bash
set -euo pipefail

rm -rf ./.amplify-hosting
mkdir -p ./.amplify-hosting/compute/default
mkdir -p ./.amplify-hosting/static

# Copy backend entrypoints & package metadata (never copy .env secrets)
cp ./server.js ./.amplify-hosting/compute/default/
cp ./app.js ./.amplify-hosting/compute/default/
cp ./package.json ./.amplify-hosting/compute/default/
if [ -f ./package-lock.json ]; then
  cp ./package-lock.json ./.amplify-hosting/compute/default/
fi

# Copy backend source directories
for dir in config controllers middleware models routes seeds services sockets utils validators; do
  if [ -d "./$dir" ]; then
    cp -r "./$dir" "./.amplify-hosting/compute/default/$dir"
  fi
done

# Copy production dependencies
cp -r ./node_modules ./.amplify-hosting/compute/default/node_modules

# Copy optional static assets
if [ -d ./public ]; then
  cp -r ./public/* ./.amplify-hosting/static/
fi

# Copy AWS Amplify deployment manifest
cp ./deploy-manifest.json ./.amplify-hosting/deploy-manifest.json

echo "Backend packaged into .amplify-hosting/"
