import { app, ipcMain, type IpcMainInvokeEvent } from 'electron'

declare const __PLATO_SITE__: string
const endpoint = new URL('/api/desktop', __PLATO_SITE__)
const linkPattern = /^plato-exam:\/\/launch\/([a-f0-9]{48})\/?$/
function ticket(args: string[]) {
  return args.map((arg) => linkPattern.exec(arg)?.[1]).find(Boolean)
}

let pending = ticket(process.argv)
let session: string | undefined
let opening = false
let revision = 0

export function listenForLaunch(notify: () => void) {
  const receive = (args: string[]) => {
    const code = ticket(args)
    if (code) {
      pending = code
      notify()
    }
  }
  app.on('open-url', (event, url) => {
    event.preventDefault()
    receive([url])
  })
  app.on('second-instance', (_, args) => receive(args))
}

export function registerDesktop(trusted: (e: IpcMainInvokeEvent) => boolean, active: () => boolean) {
  if (app.isPackaged && process.platform !== 'linux') app.setAsDefaultProtocolClient('plato-exam')
  ipcMain.handle('desktop:request', async (e, op: string, payload: unknown) => {
    if (!trusted(e)) return { error: 'Forbidden' }
    const redeem = op === 'open'
    let token = session
    if (redeem) {
      if (active() || opening) return null
      token = pending
      if (!token) return null
      pending = undefined
      opening = true
    } else if (!token || !['start', 'save', 'submit'].includes(op)) return { error: 'Invalid session.' }
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(12000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: payload, revision: ++revision, op: redeem ? 'redeem' : op, token })
      })
      const data = (await response.json()) as Record<string, unknown>
      if (data.error) return { error: String(data.error) }
      if (!response.ok) throw Error()
      if (redeem) {
        if (typeof data.session !== 'string') throw Error()
        session = data.session
        delete data.session
        revision = 0
      }
      return data
    } catch {
      return { error: 'Cannot reach Plato. Check your connection and try again.' }
    } finally {
      if (redeem) opening = false
    }
  })
}
