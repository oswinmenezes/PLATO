#!/bin/sh
# Register this extracted copy for the current user. Keep the folder in place.
set -eu
base=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
test -x "$base/plato"
case "$base" in
  *[!a-zA-Z0-9_./\ -]*) echo "Move the folder to a simple path before installing."; exit 1 ;;
esac
applications="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
mkdir -p "$applications"
cat > "$applications/plato-exam.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Plato Exam
Exec="$base/plato" %u
Terminal=false
Categories=Education;
MimeType=x-scheme-handler/plato-exam;
EOF
if command -v update-desktop-database >/dev/null; then update-desktop-database "$applications"; fi
xdg-mime default plato-exam.desktop x-scheme-handler/plato-exam
echo "Plato registered. Launch your assessment from the event page."
