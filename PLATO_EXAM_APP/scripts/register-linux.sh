#!/bin/sh
# Register this extracted copy for the current user. Keep the folder in place.
set -eu
base=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
test -x "$base/plato"
case "$base" in
  *[!a-zA-Z0-9_./\ -]*) echo "Move the folder to a simple path before installing."; exit 1 ;;
esac
applications="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
if ! command -v xdg-mime >/dev/null; then
  echo "Install xdg-utils to enable Plato exam links, then run the installer again." >&2
  exit 1
fi
mkdir -p "$applications" "${XDG_CONFIG_HOME:-$HOME/.config}"
cat > "$applications/plato-exam.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Plato Exam
Icon=$base/icon.png
Exec="$base/plato" %u
Terminal=false
Categories=Education;
MimeType=x-scheme-handler/plato-exam;
EOF
if command -v update-desktop-database >/dev/null; then update-desktop-database "$applications"; fi
xdg-mime default plato-exam.desktop x-scheme-handler/plato-exam
if [ "$(xdg-mime query default x-scheme-handler/plato-exam)" != plato-exam.desktop ]; then
  echo "Could not register Plato Exam as the handler for exam links." >&2
  exit 1
fi
echo "Plato Exam installed. Select Enter test on the website and allow your browser to open Plato."
