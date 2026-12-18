#!/bin/sh
# Build the local, per-user Windows installer from a Linux development host.
set -eu
cd "$(dirname "$0")/.."
export PLATO_SITE_URL=http://localhost:3000
npm run build
builder=node_modules/.bin/electron-builder
"$builder" --win dir --x64 --publish never -c.win.signAndEditExecutable=false -c.directories.output=release/windows
node scripts/windows-icon.cjs release/windows/win-unpacked/Plato.exe build/icon.ico
# The NSIS target invokes Wine solely to unpack the uninstaller. Limit the
# cross-platform reader to that build step and the known bootstrap filename.
mkdir -p release/nsis-tools
printf '%s\n' '#!/bin/sh' 'exec node scripts/extract-uninstaller.cjs "$@"' > release/nsis-tools/wine
chmod +x release/nsis-tools/wine
installer_dir=$(mktemp -d release/installer.XXXXXXXX)
PATH="$PWD/release/nsis-tools:$PATH" "$builder" --win nsis --x64 --prepackaged release/windows/win-unpacked --publish never \
  -c.win.signExecutable=false -c.nsis.oneClick=true \
  -c.nsis.allowToChangeInstallationDirectory=false -c.nsis.artifactName=plato-local-win32-x64.exe \
  -c.directories.output="$installer_dir"
mkdir -p ../PLATO_WEB_APP/public/downloads
cp "$installer_dir/plato-local-win32-x64.exe" ../PLATO_WEB_APP/public/downloads/
