#!/bin/sh
# The build appends a gzip-compressed application directory below the marker.
set -eu
if [ "$(uname -sm)" != "Linux x86_64" ]; then
  echo "This installer requires Linux x64." >&2
  exit 1
fi
mkdir -p "${XDG_CONFIG_HOME:-$HOME/.config}"
root="${XDG_DATA_HOME:-$HOME/.local/share}/plato-exam"
mkdir -p "$root"
stage=$(mktemp -d "$root/install.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
line=$(awk '/^__PLATO_ARCHIVE__$/ { print NR + 1; exit }' "$0")
tail -n +"$line" "$0" | tar -xzf - --strip-components=1 -C "$stage"
test -x "$stage/plato"
test -f "$stage/resources/app.asar"
test -f "$stage/register-linux.sh"
# Keep an existing installation until the new copy has been extracted.
if [ -e "$root/app" ]; then
  test -f "$root/app/register-linux.sh" || exit 1
  mv "$root/app" "$stage.old"
fi
mv "$stage" "$root/app"
if ! sh "$root/app/register-linux.sh"; then
  mv "$root/app" "$stage"
  if [ -d "$stage.old" ]; then mv "$stage.old" "$root/app"; fi
  exit 1
fi
if [ -d "$stage.old" ]; then rm -rf -- "$stage.old"; fi
exit 0
__PLATO_ARCHIVE__
