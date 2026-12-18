import { contextBridge, ipcRenderer } from 'electron'
import type { PlatoApi } from '@shared/types'

const listen = (channel: string, cb: (...args: never[]) => void) => {
  const handler = (_e: Electron.IpcRendererEvent, ...args: unknown[]) => (cb as (...a: unknown[]) => void)(...args)
  ipcRenderer.on(channel, handler)
  return () => {
    ipcRenderer.removeListener(channel, handler)
  }
}

const api: PlatoApi = {
  onLaunch: (cb) => listen('desktop:launch', cb),
  signIn: (email, password) => ipcRenderer.invoke('desktop:account', 'login', { email, password }),
  googleSignIn: () => ipcRenderer.invoke('desktop:account', 'google'),
  onOAuth: (cb) => listen('desktop:oauth', cb as (...args: never[]) => void),
  completeOAuth: (tokens) => ipcRenderer.invoke('desktop:account', 'oauth', tokens),
  signOut: () => ipcRenderer.invoke('desktop:account', 'logout'),
  listExams: () => ipcRenderer.invoke('desktop:account', 'list'),
  registerExam: (id) => ipcRenderer.invoke('desktop:account', 'register', { id }),
  openTest: (id) => ipcRenderer.invoke('desktop:request', 'open', id),
  beginTest: () => ipcRenderer.invoke('desktop:request', 'start'),
  syncTest: (op, answers) => ipcRenderer.invoke('desktop:request', op, answers),
  setExamMode: (enabled) => ipcRenderer.invoke('plato:exam-mode', enabled),
  setDashboardMode: (enabled) => ipcRenderer.invoke('plato:dashboard-mode', enabled),
  getEnvironment: () => ipcRenderer.invoke('plato:env'),
  checkEligibility: (examId, candidateId) => ipcRenderer.invoke('plato:eligibility', examId, candidateId),
  getLockedFaces: (examId) => ipcRenderer.invoke('plato:locked-faces', examId),
  startSession: (record) => ipcRenderer.invoke('plato:session-start', record),
  endSession: (payload) => ipcRenderer.invoke('plato:session-end', payload),
  quit: () => ipcRenderer.invoke('plato:quit'),
  getDevices: () => ipcRenderer.invoke('plato:devices'),
  examWindowReady: () => ipcRenderer.invoke('plato:exam-ready'),
  isFullScreen: () => ipcRenderer.invoke('plato:is-fullscreen'),
  onFocusLost: (cb) => listen('plato:focus-lost', cb),
  onDisplaysChanged: (cb) => listen('plato:displays-changed', cb),
  onShortcutBlocked: (cb) => listen('plato:shortcut-blocked', cb),
  onDevicesChanged: (cb) => listen('plato:devices-changed', cb),
  onFullScreenChanged: (cb) => listen('plato:fullscreen-changed', cb)
}

contextBridge.exposeInMainWorld('plato', api)
