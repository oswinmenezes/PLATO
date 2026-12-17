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

// Keep the website's session cookies in memory in the main process only.
// Serialize account requests so a refresh cannot overwrite a later sign-out.
const cookies = new Map<string, string>()
let queue = Promise.resolve()
function account(op: string, payload?: object) {
  const task = queue.then(async (): Promise<Record<string, unknown>> => {
    if (op === 'login') cookies.clear()
    try {
      const response = await fetch(new URL('/api/desktop/account', endpoint), {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
        headers: {
          'Content-Type': 'application/json', 'X-Plato-Client': 'desktop',
          Cookie: Array.from(cookies, ([key, value]) => key + '=' + value).join('; ')
        },
        body: JSON.stringify({ ...payload, op })
      })
      for (const raw of response.headers.getSetCookie()) {
        const pair = raw.split(';', 1)[0]
        const split = pair.indexOf('=')
        if (split < 1) continue
        const name = pair.slice(0, split)
        const value = pair.slice(split + 1)
        if (value) cookies.set(name, value)
        else cookies.delete(name)
      }
      const data = await response.json() as Record<string, unknown>
      if (!response.ok) {
        if (response.status === 401) cookies.clear()
        return { error: data.error || 'Please try again.', expired: response.status === 401 }
      }
      return data
    } catch {
      return { error: 'Cannot reach Plato. Check your connection and try again.' }
    } finally {
      if (op === 'logout') cookies.clear()
    }
  })
  queue = task.then(() => undefined)
  return task
}

export function registerDesktop(trusted: (e: IpcMainInvokeEvent) => boolean, active: () => boolean) {
  if (app.isPackaged && process.platform !== 'linux') app.setAsDefaultProtocolClient('plato-exam')
  ipcMain.handle('desktop:account', (e, op: string, payload?: object) => {
    if (!trusted(e) || active() || !['login', 'logout', 'list', 'register'].includes(op))
      return { error: 'Account unavailable.' }
    if (op === 'logout' || op === 'login') session = undefined
    return account(op, payload)
  })
  ipcMain.handle('desktop:request', async (e, op: string, payload: unknown) => {
    if (!trusted(e)) return { error: 'Forbidden' }
    const redeem = op === 'open'
    let token = session
    if (redeem) {
      if (active() || opening) return null
      opening = true
      if (typeof payload === 'string') {
        const result = await account('launch', { id: payload })
        if (typeof result.ticket !== 'string') {
          opening = false
          return result
        }
        token = result.ticket
      } else {
        token = pending
        pending = undefined
        if (!token) {
          opening = false
          return null
        }
      }
    } else if (!token || !['start', 'save', 'submit'].includes(op)) return { error: 'Invalid session.' }
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(12000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: redeem ? undefined : payload, revision: ++revision, op: redeem ? 'redeem' : op, token })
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
