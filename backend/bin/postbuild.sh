# #!/bin/bash
# set -euo pipefail

# rm -rf ./.amplify-hosting
# mkdir -p ./.amplify-hosting/compute/default
# mkdir -p ./.amplify-hosting/static

# # Copy backend entrypoints & package metadata (never copy .env secrets)
# cp ./server.js ./.amplify-hosting/compute/default/
# cp ./app.js ./.amplify-hosting/compute/default/
# cp ./package.json ./.amplify-hosting/compute/default/
# if [ -f ./package-lock.json ]; then
#   cp ./package-lock.json ./.amplify-hosting/compute/default/
# fi

# # Copy backend source directories
# for dir in config controllers middleware models routes seeds services sockets utils validators; do
#   if [ -d "./$dir" ]; then
#     cp -r "./$dir" "./.amplify-hosting/compute/default/$dir"
#   fi
# done

# # Copy production dependencies
# cp -r ./node_modules ./.amplify-hosting/compute/default/node_modules

# # Copy optional static assets
# if [ -d ./public ]; then
#   cp -r ./public/* ./.amplify-hosting/static/
# fi

# # Copy AWS Amplify deployment manifest
# cp ./deploy-manifest.json ./.amplify-hosting/deploy-manifest.json

# echo "Backend packaged into .amplify-hosting/"


#!/bin/bash
set -euo pipefail

OUTPUT="./.amplify-hosting"
COMPUTE="$OUTPUT/compute/default"
STATIC="$OUTPUT/static"

# Clean previous build
rm -rf "$OUTPUT"

# Create deployment directories
mkdir -p "$COMPUTE" "$STATIC"

# Verify required files
for file in server.js app.js package.json deploy-manifest.json; do
  if [ ! -f "$file" ]; then
    echo "ERROR: Required file missing: $file"
    exit 1
  fi
done

# Copy application entrypoints and package metadata
cp server.js app.js package.json "$COMPUTE/"

if [ -f package-lock.json ]; then
  cp package-lock.json "$COMPUTE/"
fi

# Copy backend source directories
for dir in config controllers middleware models routes seeds services sockets utils validators; do
  if [ -d "$dir" ]; then
    cp -r "$dir" "$COMPUTE/"
  fi
done

# Copy production dependencies
if [ ! -d node_modules ]; then
  echo "ERROR: node_modules not found"
  exit 1
fi

cp -r node_modules "$COMPUTE/"

# Copy public assets safely, including hidden files
if [ -d public ]; then
  cp -a public/. "$STATIC/"
fi

# Copy deployment manifest
cp deploy-manifest.json "$OUTPUT/"

# Verify deployment structure
test -f "$COMPUTE/server.js"
test -f "$COMPUTE/app.js"
test -f "$OUTPUT/deploy-manifest.json"

echo "Backend packaged successfully"

echo "Backend packaged successfully"
echo "Server entrypoint:"
test -f "$COMPUTE/server.js" && echo "server.js exists"

echo "App entrypoint:"
test -f "$COMPUTE/app.js" && echo "app.js exists"

echo "Deployment manifest:"
test -f "$OUTPUT/deploy-manifest.json" && echo "manifest exists"
