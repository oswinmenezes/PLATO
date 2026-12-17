// Cross-build the unsigned NSIS installer without running a Windows binary.
// Use electron-builder's own uninstaller reader, as it does on macOS.
const { UninstallerReader } = require('app-builder-lib/out/targets/nsis/nsisUtil')
const installer = process.argv[2]
if (process.argv.length !== 3 || !installer.endsWith('/plato-local-win32-x64.exe')) {
  throw new Error('Expected the Plato NSIS uninstaller bootstrap')
}
UninstallerReader.exec(installer, installer.replace(/\.exe$/, '.__uninstaller.exe'))
