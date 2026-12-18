import { listenForLaunch, registerDesktop } from './desktop'
import {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  net,
  powerSaveBlocker,
  protocol,
  screen,
  session,
  systemPreferences,
  type Input
} from 'electron'
import { join, normalize, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { SessionStore } from './store'
import { DeviceWatcher } from './devices'
import type { EndSessionPayload, EnvironmentInfo, LockedFace, SessionRecord } from '@shared/types'

app.setName('Plato')

// Windowed mode is for development only; packaged builds always run locked down.
const WINDOWED = !app.isPackaged && process.env.PLATO_WINDOWED === '1'
const DEV_URL = process.env['ELECTRON_RENDERER_URL']

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob: mediastream:",
  "font-src 'self' data:",
  "connect-src 'self' data: blob:",
  "worker-src 'self' blob:"
].join('; ')

// TensorFlow.js runs on WebGL; don't let a GPU blocklist push it to software rendering.
app.commandLine.appendSwitch('ignore-gpu-blocklist')
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
// The phone detector runs on WebGPU (it falls back to the CPU if no adapter is found).
app.commandLine.appendSwitch('enable-unsafe-webgpu')

/**
 * Cross-origin isolation lets the CPU fallback of the phone detector use several threads.
 * Everything Plato loads is served from app://, so nothing else is affected.
 */
const ISOLATION_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp'
}

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }
])

if (!app.requestSingleInstanceLock()) {
  app.quit()
  process.exit(0)
}

let win: BrowserWindow | null = null
listenForLaunch(() => win?.webContents.send('desktop:launch'), tokens => {
  win?.webContents.send('desktop:oauth', tokens)
})
let store: SessionStore
let allowQuit = false
let activeSession: { examId: string; candidateId: string } | null = null
let examMode = false
let dashboardMode = false
let sleepBlocker: number | null = null
const devices = new DeviceWatcher()

// ---------------------------------------------------------------------------
// Keyboard lockdown
// ---------------------------------------------------------------------------

/** Returns a readable name for a shortcut that must not work during an exam, or null if allowed. */
function blockedShortcut(input: Input): string | null {
  const key = input.key.length === 1 ? input.key.toUpperCase() : input.key
  const ctrl = input.control || input.meta
  const mods = [input.control && 'Ctrl', input.meta && 'Super', input.alt && 'Alt', input.shift && 'Shift']
    .filter(Boolean)
    .join('+')
  const combo = mods ? `${mods}+${key}` : key

  if (input.alt && key === 'F4') return combo
  if (input.alt && key === 'Tab') return combo
  if (input.meta) return combo // OS / Super key combinations
  if (/^F([1-9]|1[0-2])$/.test(key)) return combo // F1-F12: reload, devtools, fullscreen...
  if (key === 'PrintScreen' || key === 'ContextMenu' || key === 'BrowserBack' || key === 'BrowserForward') return combo
  if (ctrl && input.shift && ['I', 'J', 'C', 'R', 'Delete', 'Escape'].includes(key)) return combo
  if (ctrl && ['W', 'Q', 'R', 'N', 'T', 'P', 'S', 'O', 'F', 'G', 'H', 'J', 'U', 'L', 'D', 'E', 'M', 'Tab'].includes(key)) return combo
  if (ctrl && ['+', '=', '-', '_', '0'].includes(key)) return combo // zoom
  return null
}

const GLOBAL_SHORTCUTS = [
  'Alt+Tab',
  'Alt+Shift+Tab',
  'Alt+F4',
  'CommandOrControl+Tab',
  'CommandOrControl+Escape',
  'CommandOrControl+Shift+Escape',
  'Super+Tab',
  'Super+D',
  'Super+E',
  'Super+R',
  'PrintScreen'
]

function registerGlobalShortcuts() {
  // Best effort: some OS-level combinations (Ctrl+Alt+Del, Wayland compositor
  // bindings) cannot be captured. Focus loss is still detected and reported.
  for (const accel of GLOBAL_SHORTCUTS) {
    try {
      globalShortcut.register(accel, () => {
        if (!examMode) return
        win?.webContents.send('plato:shortcut-blocked', accel)
        setTimeout(recoverWindow, 80)
      })
    } catch {
      /* unsupported on this platform */
    }
  }
}

// ---------------------------------------------------------------------------
// Window
// ---------------------------------------------------------------------------

function examWindowReady() {
  return examMode && (WINDOWED || !!(win && !win.isDestroyed() && win.isVisible() &&
    !win.isMinimized() && win.isFocused() && win.isKiosk() && win.isFullScreen()))
}

// A shell shortcut can take focus without changing Electron's fullscreen flag.
// Keep checking until both focus and fullscreen have actually returned.
function recoverWindow() {
  if (!win || win.isDestroyed() || WINDOWED || allowQuit) return
  if (!examMode) {
    if (dashboardMode && win.isFocused() && !win.isFullScreen()) win.setFullScreen(true)
    return
  }
  if (examWindowReady()) return
  if (activeSession) win.webContents.send('plato:focus-lost')
  if (win.isMinimized()) win.restore()
  if (!win.isVisible()) win.show()
  if (!win.isKiosk()) win.setKiosk(true)
  if (!win.isFullScreen()) win.setFullScreen(true)
  if (!win.isAlwaysOnTop()) win.setAlwaysOnTop(true, 'screen-saver')
  if (!win.isFocused()) {
    win.moveTop()
    win.focus()
  }
}

function leaveExamMode() {
  examMode = false
  globalShortcut.unregisterAll()
  if (!win || win.isDestroyed() || WINDOWED) return
  win.setAlwaysOnTop(false)
  win.setContentProtection(false)
  win.setMinimizable(true)
  if (win.isKiosk()) win.setKiosk(false)
  if (win.isFullScreen() !== dashboardMode) win.setFullScreen(dashboardMode)
}

function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().bounds

  win = new BrowserWindow({
    width: WINDOWED ? Math.min(1440, width) : width,
    height: WINDOWED ? Math.min(900, height) : height,
    minWidth: WINDOWED ? Math.min(960, width) : 0,
    minHeight: WINDOWED ? Math.min(600, height) : 0,
    show: false,
    backgroundColor: '#ffffff',
    title: 'Plato',
    icon: join(__dirname, '../renderer/brand/icon.png'),
    frame: true,
    kiosk: false,
    fullscreen: false,
    alwaysOnTop: false,
    minimizable: true,
    maximizable: true,
    resizable: true,
    skipTaskbar: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      devTools: !app.isPackaged,
      backgroundThrottling: false
    }
  })

  win.removeMenu()
  // Screenshot protection is enabled only after the student enters the secure assessment flow.

  // Fit the three exam columns in the available logical pixels on scaled displays.
  const fitContent = () => {
    if (!win || win.isDestroyed()) return
    const [w, h] = win.getContentSize()
    if (w && h) win.webContents.setZoomFactor(Math.min(1, w / 1200, h / 740))
  }
  win.on('resize', fitContent)
  win.once('ready-to-show', () => {
    fitContent()
    win?.show()
    win?.focus()
  })
  const watch = setInterval(recoverWindow, 400)
  win.on('closed', () => clearInterval(watch))
  const notifyFullScreen = () => win?.webContents.send('plato:fullscreen-changed', win.isFullScreen())
  win.on('enter-full-screen', notifyFullScreen)
  win.on('close', (e) => {
    if (!allowQuit) e.preventDefault()
  })

  const interrupted = () => {
    if (allowQuit || WINDOWED) return
    if (examMode && activeSession) win?.webContents.send('plato:focus-lost')
    setTimeout(recoverWindow, 80)
  }
  win.on('blur', interrupted)
  win.on('minimize', interrupted)
  win.on('hide', interrupted)
  win.on('leave-full-screen', () => {
    notifyFullScreen()
    interrupted()
  })
  win.on('focus', () => setImmediate(recoverWindow))
  win.on('restore', () => setImmediate(recoverWindow))

  const wc = win.webContents
  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return
    // Developer escape hatch, never available in packaged builds.
    if (!app.isPackaged && input.control && input.alt && input.shift && input.key.toUpperCase() === 'Q') {
      allowQuit = true
      app.quit()
      return
    }
    if (!app.isPackaged && WINDOWED && input.control && input.shift && input.key.toUpperCase() === 'I') return
    if (!examMode) return
    const combo = blockedShortcut(input)
    if (combo) {
      event.preventDefault()
      if (!input.isAutoRepeat) wc.send('plato:shortcut-blocked', combo)
    }
  })
  wc.setWindowOpenHandler(() => ({ action: 'deny' }))
  wc.on('will-navigate', (e, url) => {
    const allowed = DEV_URL ? url.startsWith(DEV_URL) : url.startsWith('app://')
    if (!allowed) e.preventDefault()
  })
  wc.on('will-attach-webview', (e) => e.preventDefault())
  wc.on('render-process-gone', () => {
    // Renderer crashed mid-exam: the session is considered abandoned.
    if (activeSession) {
      store.end(activeSession.examId, activeSession.candidateId, { status: 'exited', reason: 'Application crashed' })
      activeSession = null
    }
    dashboardMode = false
    leaveExamMode()
    wc.reload()
  })

  if (DEV_URL) win.loadURL(DEV_URL)
  else win.loadURL('app://plato/index.html')
}

// ---------------------------------------------------------------------------
// IPC
// ---------------------------------------------------------------------------

function registerIpc() {
  const fromMain = (e: Electron.IpcMainInvokeEvent) => win !== null && e.sender === win.webContents

  ipcMain.handle('plato:env', (): EnvironmentInfo => ({
    platform: process.platform,
    version: app.getVersion(),
    packaged: app.isPackaged,
    windowed: WINDOWED,
    displays: screen.getAllDisplays().length
  }))

  ipcMain.handle('plato:eligibility', (e, examId: string, candidateId: string) => {
    if (!fromMain(e)) return { allowed: false }
    if (store.tampered) return { allowed: false, tampered: true }
    const record = store.get(examId, candidateId)
    // Any existing record blocks re-entry — including "in_progress", which means
    // the previous attempt was interrupted (app killed / machine powered off).
    return record ? { allowed: false, record } : { allowed: true }
  })

  ipcMain.handle('plato:locked-faces', (e, examId: string): LockedFace[] => {
    if (!fromMain(e)) return []
    return store
      .forExam(examId)
      .filter((s) => Array.isArray(s.faceDescriptor) && s.faceDescriptor.length === 128)
      .map((s) => ({
        candidateId: s.candidateId,
        candidateName: s.candidateName,
        status: s.status,
        descriptor: s.faceDescriptor as number[]
      }))
  })

  ipcMain.handle('plato:dashboard-mode', (e, enabled: boolean) => {
    if (!fromMain(e) || WINDOWED || examMode) return false
    dashboardMode = enabled
    if (enabled) {
      win?.setKiosk(false)
      if (!win?.isFullScreen()) win?.setFullScreen(true)
      win?.focus()
    } else if (win?.isFullScreen()) {
      win.setFullScreen(false)
    }
    return true
  })

  ipcMain.handle('plato:exam-mode', (e, enabled: boolean) => {
    if (!fromMain(e) || typeof enabled !== 'boolean' || activeSession) return false
    if (!enabled) leaveExamMode()
    else if (!examMode) {
      examMode = true
      if (!WINDOWED) {
        win?.setContentProtection(true)
        win?.setMinimizable(false)
        win?.setAlwaysOnTop(true, 'screen-saver')
        registerGlobalShortcuts()
        recoverWindow()
      }
    }
    return true
  })
  ipcMain.handle('plato:exam-ready', e => fromMain(e) && examWindowReady())

  ipcMain.handle('plato:session-start', (e, record: SessionRecord) => {
    if (!fromMain(e)) return { ok: false, error: 'Forbidden' }
    if (activeSession || !examWindowReady()) return { ok: false, error: 'Return to fullscreen before starting.' }
    if (store.tampered) return { ok: false, error: 'Session store integrity check failed.' }
    if (store.get(record.examId, record.candidateId)) {
      return { ok: false, error: 'This candidate has already attempted this assessment.' }
    }
    store.start({ ...record, startedAt: Date.now() })
    activeSession = { examId: record.examId, candidateId: record.candidateId }
    if (sleepBlocker === null) sleepBlocker = powerSaveBlocker.start('prevent-display-sleep')
    return { ok: true }
  })

  ipcMain.handle('plato:session-end', (e, payload: EndSessionPayload) => {
    if (!fromMain(e) || !activeSession || payload.examId !== activeSession.examId ||
        payload.candidateId !== activeSession.candidateId) return { ok: false }
    store.end(payload.examId, payload.candidateId, { status: payload.status, reason: payload.reason })
    const resultPath = payload.result ? store.saveResult(payload.result) : undefined
    activeSession = null
    leaveExamMode()
    if (sleepBlocker !== null) {
      powerSaveBlocker.stop(sleepBlocker)
      sleepBlocker = null
    }
    return { ok: true, resultPath }
  })

  ipcMain.handle('plato:devices', (e) => (fromMain(e) ? devices.current() : null))
  ipcMain.handle('plato:is-fullscreen', (e) => (fromMain(e) && win ? WINDOWED || win.isFullScreen() : false))

  ipcMain.handle('plato:quit', (e) => {
    if (!fromMain(e) || activeSession) return
    allowQuit = true
    app.quit()
  })
}

// ---------------------------------------------------------------------------
// App lifecycle
// ---------------------------------------------------------------------------

function serveRenderer() {
  const root = normalize(join(__dirname, '../renderer'))
  protocol.handle('app', async (request) => {
    const { pathname } = new URL(request.url)
    let rel = decodeURIComponent(pathname)
    if (rel === '/' || rel === '') rel = '/index.html'
    const file = normalize(join(root, rel))
    if (file !== root && !file.startsWith(root + sep)) return new Response('Forbidden', { status: 403 })
    const res = await net.fetch(pathToFileURL(file).toString())
    const headers = new Headers(res.headers)
    for (const [k, v] of Object.entries(ISOLATION_HEADERS)) headers.set(k, v)
    if (rel.endsWith('.mjs')) headers.set('Content-Type', 'text/javascript')
    if (rel.endsWith('.html')) {
      headers.set('Content-Security-Policy', CSP)
      headers.set('Content-Type', 'text/html; charset=utf-8')
    }
    return new Response(res.body, { status: res.status, headers })
  })
}

app.whenReady().then(async () => {
  store = new SessionStore()

  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === 'media' || permission === 'fullscreen')
  })
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === 'media' || permission === 'fullscreen')

  if (app.isPackaged && process.platform === 'linux') app.setAsDefaultProtocolClient('plato-exam')

  if (process.platform === 'darwin') {
    await systemPreferences.askForMediaAccess('camera').catch(() => false)
    await systemPreferences.askForMediaAccess('microphone').catch(() => false)
  }

  serveRenderer()
  registerIpc()
  registerDesktop(e => e.sender === win?.webContents, () => !!activeSession)
  createWindow()
  // Sign-in and exam selection stay in an ordinary desktop window.

  devices.onChange((report) => win?.webContents.send('plato:devices-changed', report))
  devices.start()

  const notifyDisplays = () => win?.webContents.send('plato:displays-changed', screen.getAllDisplays().length)
  screen.on('display-added', notifyDisplays)
  screen.on('display-removed', notifyDisplays)
})

app.on('second-instance', () => {
  if (!win || win.isDestroyed()) return
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
  recoverWindow()
})

app.on('before-quit', (e) => {
  if (!allowQuit) {
    e.preventDefault()
    return
  }
  // Closing the app during an exam ends the attempt for good.
  if (activeSession) {
    store.end(activeSession.examId, activeSession.candidateId, { status: 'exited', reason: 'Application closed' })
    activeSession = null
  }
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
  devices.stop()
})
app.on('window-all-closed', () => app.quit())
