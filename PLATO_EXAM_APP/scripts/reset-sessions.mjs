// Administrator tool: clears Plato's attempt records on this computer so
// candidates can sit an assessment again. Results files are kept.
import { rmSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const base =
  process.platform === 'win32'
    ? process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming')
    : process.platform === 'darwin'
      ? join(homedir(), 'Library', 'Application Support')
      : process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config')

const file = join(base, 'Plato', 'sessions.json')
if (existsSync(file)) {
  rmSync(file)
  console.log(`Cleared attempt records: ${file}`)
} else {
  console.log(`No attempt records found at ${file}`)
}
