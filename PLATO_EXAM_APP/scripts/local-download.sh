#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export PLATO_SITE_URL=http://localhost:3000
npm run build
node_modules/.bin/electron-builder --linux dir -c.electronDist=node_modules/electron/dist --publish never
install -m644 build/icon.png release/linux-unpacked/icon.png
install -m755 scripts/register-linux.sh release/linux-unpacked/register-linux.sh
installer=release/plato-local-linux-x64.sh
cat scripts/install-linux.sh > "$installer"
tar -C release -czf - linux-unpacked >> "$installer"
chmod 755 "$installer"
mkdir -p ../PLATO_WEB_APP/public/downloads
cp "$installer" ../PLATO_WEB_APP/public/downloads/
