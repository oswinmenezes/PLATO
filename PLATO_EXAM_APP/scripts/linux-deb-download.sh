#!/bin/sh
# Build a click-to-install Debian package for the local development site.
set -eu
cd "$(dirname "$0")/.."
export PLATO_SITE_URL=http://localhost:3000
npm run build
node_modules/.bin/electron-builder --linux deb --x64 --publish never
mkdir -p ../PLATO_WEB_APP/public/downloads
cp release/plato_1.0.0_amd64.deb ../PLATO_WEB_APP/public/downloads/plato-linux-x64.deb
