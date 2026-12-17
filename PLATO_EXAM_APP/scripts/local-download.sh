#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export PLATO_SITE_URL=http://localhost:3000
npm run build
node_modules/.bin/electron-builder --linux dir -c.electronDist=node_modules/electron/dist --publish never
install -m755 scripts/register-linux.sh release/linux-unpacked/register-linux.sh
tar -C release --transform='s/^linux-unpacked/Plato/' -czf release/plato-local-linux.tar.gz linux-unpacked
mkdir -p ../PLATO_WEB_APP/public/downloads
cp release/plato-local-linux.tar.gz ../PLATO_WEB_APP/public/downloads/
