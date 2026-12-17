"""Build local Windows and Mac test archives from the bundled Electron output."""
import hashlib
import json
import os
import plistlib
import shutil
import subprocess
import argparse
import tempfile
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parent.parent
os.chdir(root)
pkg = json.loads(Path("package.json").read_text())
electron = Path("node_modules/electron")
version = json.loads((electron / "package.json").read_text())["version"]
checksums = json.loads((electron / "checksums.json").read_text())
cache = Path(os.environ.get("PLATO_RUNTIME_CACHE", "release/runtimes")).resolve()
downloads = root.parent / "PLATO_WEB_APP/public/downloads"
Path("release").mkdir(exist_ok=True)
cache.mkdir(parents=True, exist_ok=True)
downloads.mkdir(parents=True, exist_ok=True)


def unpack(target, dest):
    dest.mkdir(parents=True)
    name = f"electron-v{version}-{target}.zip"
    path = cache / name
    if not path.exists():
        url = f"https://github.com/electron/electron/releases/download/v{version}/{name}"
        subprocess.run(["curl", "-fsSL", "--retry", "2", "-o", path, url], check=True)
    with path.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != checksums[name]:
            raise ValueError(f"Invalid runtime checksum for {name}")
    subprocess.run(["unzip", "-q", path, "-d", dest], check=True)


def make_asar(tmp):
    stage = tmp / "app"
    # Main and preload import only Node and Electron. Vite bundles all renderer dependencies.
    shutil.copytree("out", stage / "out")
    metadata = {key: pkg[key] for key in ("name", "productName", "version", "main")}
    (stage / "package.json").write_text(json.dumps(metadata))
    asar = tmp / "app.asar"
    subprocess.run(["node_modules/.bin/asar", "pack", stage, asar], check=True)
    return asar


def configure_mac(bundle, asar):
    contents = bundle / "Contents"
    config = pkg["build"]
    digest = subprocess.check_output([
        "node", "-e",
        'const header=require("@electron/asar").getRawHeader(process.argv[1]).headerString;'
        'console.log(require("node:crypto").hash("sha256",header))', asar
    ], text=True).strip()
    for app in [*sorted((contents / "Frameworks").glob("Electron Helper*.app")), bundle]:
        info = app / "Contents/Info.plist"
        data = plistlib.loads(info.read_bytes())
        name = app.stem.replace("Electron", "Plato")
        executable = app / "Contents/MacOS" / data.get("CFBundleExecutable", app.stem)
        executable.rename(executable.with_name(name))
        identifier = config["appId"]
        if app == bundle:
            shutil.copyfile(config["mac"]["icon"], contents / "Resources/Plato.icns")
            data["CFBundleIconFile"] = "Plato.icns"
            data.update(config["mac"]["extendInfo"])
            data["LSApplicationCategoryType"] = config["mac"]["category"]
            data["CFBundleURLTypes"] = [dict(CFBundleURLName=p["name"], CFBundleURLSchemes=p["schemes"],
                                             CFBundleTypeRole="Editor") for p in config["protocols"]]
            data["ElectronAsarIntegrity"] = {"Resources/app.asar": {"algorithm": "SHA256", "hash": digest}}
        else:
            identifier += "." + name[6:].replace(" (", ".").rstrip(")").lower()
        data.update(CFBundleName=name, CFBundleDisplayName=name, CFBundleExecutable=name,
                    CFBundleIdentifier=identifier, CFBundleVersion=pkg["version"],
                    CFBundleShortVersionString=pkg["version"])
        info.write_bytes(plistlib.dumps(data))
        app.rename(app.with_name(name + ".app"))
    subprocess.run(["rcodesign", "sign", bundle.with_name("Plato.app")], check=True)


def archive(folder, target):
    path = downloads / f"plato-local-{target}.zip"
    pending = folder.parent / path.name
    with zipfile.ZipFile(pending, "w", zipfile.ZIP_DEFLATED, compresslevel=2) as out:
        for file in sorted(folder.rglob("*")):
            relative = file.relative_to(folder)
            if file.is_symlink():
                # Finder needs the actual framework links, including Versions/Current.
                link = zipfile.ZipInfo(str(relative))
                link.create_system = 3
                link.external_attr = file.lstat().st_mode << 16
                out.writestr(link, os.readlink(file))
            else:
                out.write(file, relative)
    pending.replace(path)
    print("Built", path, flush=True)


targets = ("win32-x64", "darwin-arm64", "darwin-x64")
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("targets", nargs="*", metavar="target")
requested = parser.parse_args().targets or targets
if any(t not in targets for t in requested):
    parser.error("Choose from " + ", ".join(targets))
if any(t.startswith("darwin") for t in requested) and not shutil.which("rcodesign"):
    parser.error("Install rcodesign for Mac builds, or select win32-x64 alone")

with tempfile.TemporaryDirectory(dir="release") as work:
    tmp = Path(work)
    asar = make_asar(tmp)
    for target in dict.fromkeys(requested):
        mac = target.startswith("darwin")
        folder = tmp / target
        runtime = folder if mac else folder / "Plato"
        unpack(target, runtime)
        resources = runtime / ("Electron.app/Contents/Resources" if mac else "resources")
        (resources / "default_app.asar").unlink()
        shutil.copyfile(asar, resources / "app.asar")
        if mac:
            configure_mac(runtime / "Electron.app", asar)
        else:
            (runtime / "electron.exe").rename(runtime / "Plato.exe")
            subprocess.run(["node", "scripts/windows-icon.cjs", runtime / "Plato.exe", pkg["build"]["win"]["icon"]], check=True)
        archive(folder, target)
