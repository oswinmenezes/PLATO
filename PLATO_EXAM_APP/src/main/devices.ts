// Finds hardware attached through the computer's external ports: USB devices
// (storage, phones, network adapters, headsets, cameras…), cables in external
// display connectors, memory cards, Thunderbolt docks and connected Bluetooth
// devices. Built-in hardware (the laptop's own camera, Bluetooth radio, panel)
// is left out.
//
// Linux is scanned through sysfs, which reports whether each USB port is wired
// internally or exposed on the chassis. Windows and macOS use the OS inventory
// tools and cover the main cases (storage, phones, USB network adapters).
import { execFile } from 'node:child_process'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import type { DeviceKind, DeviceReport, ExternalDevice } from '@shared/types'

const read = async (p: string) => {
  try {
    return (await fs.readFile(p, 'utf8')).trim()
  } catch {
    return ''
  }
}
const list = async (p: string) => {
  try {
    return await fs.readdir(p)
  } catch {
    return []
  }
}
const run = (cmd: string, args: string[], timeout: number) =>
  new Promise<string>((resolve) => {
    execFile(cmd, args, { timeout, windowsHide: true, maxBuffer: 8 << 20 }, (err, stdout) => resolve(err ? '' : String(stdout)))
  })

// ------------------------------------------------------------------ Linux

const USB = '/sys/bus/usb/devices'

/** USB vendors whose vendor-specific interfaces are almost always a phone (MTP/ADB). */
const PHONE_VENDORS = new Set([
  '04e8', // Samsung
  '18d1', // Google
  '2717', // Xiaomi
  '2a70', // OnePlus
  '12d1', // Huawei
  '22b8', // Motorola
  '22d9', // OPPO / realme
  '2d95', // vivo
  '0bb4', // HTC
  '1004', // LG
  '0fce', // Sony Mobile
  '19d2', // ZTE
  '2ae5', // Fairphone
  '29a9', // Nothing
  '1bbb' // TCL / Alcatel
])
const PHONE_NAME = /\b(iphone|ipad|ipod|android|pixel|galaxy|redmi|oneplus|mtp|adb)\b/i

interface UsbInterface {
  cls: string
  sub: string
  proto: string
  name: string
}

function classifyUsb(vendor: string, product: string, ifaces: UsbInterface[]): DeviceKind {
  const has = (cls: string, sub?: string, proto?: string) =>
    ifaces.some((i) => i.cls === cls && (sub === undefined || i.sub === sub) && (proto === undefined || i.proto === proto))
  const text = [product, ...ifaces.map((i) => i.name)].join(' ')

  if (has('06') || PHONE_NAME.test(text) || (PHONE_VENDORS.has(vendor) && has('ff'))) return 'phone'
  if (vendor === '05ac' && /iphone|ipad|ipod/i.test(product)) return 'phone'
  if (has('08')) return 'storage'
  // CDC ethernet/NCM, RNDIS: USB network adapters and tethered phones.
  if (has('02') || has('0a') || has('e0', '01', '03') || has('ef', '04')) return 'network'
  if (vendor === '17e9' || /displaylink|display adapter/i.test(text)) return 'display'
  if (has('0e')) return 'camera'
  if (has('01')) return 'audio'
  if (has('e0')) return 'wireless'
  // HID only (some keyboards/mice add a vendor-specific interface for lighting or macros).
  if (has('03') && ifaces.every((i) => i.cls === '03' || i.cls === 'ff')) return 'input'
  return 'other'
}

const USB_LABEL: Record<DeviceKind, string> = {
  phone: 'Phone',
  storage: 'USB storage',
  network: 'USB network adapter',
  display: 'USB display adapter',
  camera: 'USB camera',
  audio: 'USB audio device',
  wireless: 'Wireless adapter',
  input: 'Keyboard / mouse',
  other: 'USB device'
}

/**
 * true = on an external port, false = wired internally, null = firmware does not say.
 * A device behind a hub inherits the answer from the nearest ancestor that knows.
 */
async function usbIsExternal(name: string): Promise<boolean | null> {
  for (let n = name; ; ) {
    const removable = await read(join(USB, n, 'removable'))
    const connect = await read(join(USB, n, 'port', 'connect_type'))
    if (removable === 'removable' || connect === 'hotplug') return true
    if (removable === 'fixed' || connect === 'hardwired' || connect === 'not used') return false
    const dot = n.lastIndexOf('.')
    if (dot < 0) return null
    n = n.slice(0, dot)
  }
}

async function scanLinuxUsb(): Promise<ExternalDevice[]> {
  const out: ExternalDevice[] = []
  // Devices look like "1-2" or "1-2.4.1"; interfaces ("1-2:1.0") and root hubs ("usb1") are skipped.
  for (const name of (await list(USB)).filter((n) => /^\d+-[\d.]+$/.test(n))) {
    const dir = join(USB, name)
    if ((await read(join(dir, 'bDeviceClass'))) === '09') continue // hubs carry other devices
    const vendor = await read(join(dir, 'idVendor'))
    const productId = await read(join(dir, 'idProduct'))
    const product = (await read(join(dir, 'product'))) || ''
    const maker = (await read(join(dir, 'manufacturer'))) || ''
    const ifaces: UsbInterface[] = []
    for (const i of (await list(dir)).filter((n) => n.startsWith(name + ':'))) {
      ifaces.push({
        cls: await read(join(dir, i, 'bInterfaceClass')),
        sub: await read(join(dir, i, 'bInterfaceSubClass')),
        proto: await read(join(dir, i, 'bInterfaceProtocol')),
        name: await read(join(dir, i, 'interface'))
      })
    }
    const kind = classifyUsb(vendor, product, ifaces)
    let external = await usbIsExternal(name)
    // Without firmware hints, assume the usual built-ins (camera, Bluetooth radio) are internal.
    if (external === null) external = !(kind === 'camera' || kind === 'wireless')
    if (!external) continue
    const label = [maker, product].filter(Boolean).join(' ').trim()
    out.push({
      id: `usb:${name}:${vendor}:${productId}`,
      name: label || `${USB_LABEL[kind]} (${vendor}:${productId})`,
      kind,
      via: 'USB'
    })
  }
  return out
}

async function scanLinuxDisplays(): Promise<ExternalDevice[]> {
  const out: ExternalDevice[] = []
  for (const entry of await list('/sys/class/drm')) {
    const m = /^card\d+-(.+)$/.exec(entry)
    if (!m) continue
    const connector = m[1]
    // Built-in panels and virtual connectors.
    if (/^(eDP|LVDS|DSI|DPI|Writeback|Virtual|SPI)/i.test(connector)) continue
    if ((await read(join('/sys/class/drm', entry, 'status'))) !== 'connected') continue
    out.push({ id: `display:${connector}`, name: `External display on ${connector}`, kind: 'display', via: 'Display port' })
  }
  return out
}

async function scanLinuxBlock(): Promise<ExternalDevice[]> {
  const out: ExternalDevice[] = []
  for (const dev of await list('/sys/block')) {
    const dir = join('/sys/block', dev)
    const size = Number(await read(join(dir, 'size')))
    if (!size) continue
    if (dev.startsWith('mmcblk')) {
      // Built-in eMMC storage reports type "MMC"; inserted cards report "SD".
      if ((await read(join(dir, 'device', 'type'))) === 'SD') {
        out.push({ id: `card:${dev}`, name: 'Memory card', kind: 'storage', via: 'Card reader' })
      }
    } else if (dev.startsWith('sr')) {
      out.push({ id: `disc:${dev}`, name: 'Disc in optical drive', kind: 'storage', via: 'Disc drive' })
    }
  }
  return out
}

async function scanLinuxThunderbolt(): Promise<ExternalDevice[]> {
  const out: ExternalDevice[] = []
  const base = '/sys/bus/thunderbolt/devices'
  // "0-0" is the host controller itself; "0-1", "0-301"… are attached devices.
  for (const dev of (await list(base)).filter((n) => /^\d+-[1-9]\d*$/.test(n))) {
    const name = [await read(join(base, dev, 'vendor_name')), await read(join(base, dev, 'device_name'))].filter(Boolean).join(' ')
    out.push({ id: `tb:${dev}`, name: name || 'Thunderbolt device', kind: 'other', via: 'Thunderbolt' })
  }
  return out
}

let btCache: { at: number; devices: ExternalDevice[] } = { at: 0, devices: [] }

async function scanLinuxBluetooth(): Promise<ExternalDevice[]> {
  // bluetoothctl is comparatively slow; refresh every 6 s.
  if (Date.now() - btCache.at < 6000) return btCache.devices
  const devices: ExternalDevice[] = []
  const listing = await run('bluetoothctl', ['devices', 'Connected'], 2500)
  for (const line of listing.split('\n')) {
    const m = /^Device ((?:[0-9A-F]{2}:){5}[0-9A-F]{2}) (.+)$/i.exec(line.trim())
    if (!m) continue
    const info = await run('bluetoothctl', ['info', m[1]], 2500)
    // Older BlueZ ignores the "Connected" filter: confirm each device.
    if (!/Connected:\s*yes/i.test(info)) continue
    const icon = /Icon:\s*(\S+)/.exec(info)?.[1] ?? ''
    const name = m[2].trim()
    const kind: DeviceKind = icon.startsWith('input-')
      ? 'input'
      : icon.startsWith('audio') || /head(set|phone)|earbud|buds|airpods/i.test(name)
        ? 'audio'
        : icon === 'phone'
          ? 'phone'
          : 'other'
    devices.push({ id: `bt:${m[1]}`, name, kind, via: 'Bluetooth' })
  }
  btCache = { at: Date.now(), devices }
  return devices
}

async function scanLinux(): Promise<ExternalDevice[]> {
  const parts = await Promise.all([
    scanLinuxUsb(),
    scanLinuxDisplays(),
    scanLinuxBlock(),
    scanLinuxThunderbolt(),
    scanLinuxBluetooth()
  ])
  return parts.flat()
}

// ---------------------------------------------------------------- Windows

const WINDOWS_SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
$o = @()
Get-CimInstance Win32_DiskDrive | Where-Object { $_.InterfaceType -eq 'USB' -or $_.MediaType -like 'Removable*' } |
  ForEach-Object { $o += [pscustomobject]@{ id = $_.PNPDeviceID; name = $_.Model; kind = 'storage' } }
Get-CimInstance Win32_PnPEntity | Where-Object { $_.Present -and ($_.PNPClass -in @('WPD','AndroidUsbDeviceClass') -or $_.Name -match 'iPhone|iPad|Apple Mobile Device') } |
  ForEach-Object { $o += [pscustomobject]@{ id = $_.PNPDeviceID; name = $_.Name; kind = 'phone' } }
Get-CimInstance Win32_NetworkAdapter | Where-Object { $_.PNPDeviceID -like 'USB*' -and $_.NetEnabled } |
  ForEach-Object { $o += [pscustomobject]@{ id = $_.PNPDeviceID; name = $_.Name; kind = 'network' } }
ConvertTo-Json -Compress -InputObject @($o)
`

async function scanWindows(): Promise<ExternalDevice[]> {
  const encoded = Buffer.from(WINDOWS_SCRIPT, 'utf16le').toString('base64')
  const out = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], 15000)
  try {
    const rows = JSON.parse(out || '[]') as { id: string; name: string; kind: DeviceKind }[]
    const seen = new Set<string>()
    return rows
      .filter((r) => r && r.id && !seen.has(r.id) && seen.add(r.id))
      .map((r) => ({ id: `win:${r.id}`, name: r.name || USB_LABEL[r.kind], kind: r.kind, via: 'USB' as const }))
  } catch {
    return []
  }
}

// ------------------------------------------------------------------ macOS

interface MacUsbItem {
  _name?: string
  Media?: unknown[]
  _items?: MacUsbItem[]
}

async function scanMac(): Promise<ExternalDevice[]> {
  const out = await run('system_profiler', ['SPUSBDataType', '-json'], 15000)
  const devices: ExternalDevice[] = []
  const walk = (items: MacUsbItem[] | undefined, path: string) => {
    for (const [i, it] of (items ?? []).entries()) {
      const name = it._name ?? 'USB device'
      const id = `${path}/${i}:${name}`
      if (!/hub|internal|built-in|host controller|t2 controller/i.test(name)) {
        const kind: DeviceKind = it.Media
          ? 'storage'
          : /iphone|ipad|ipod/i.test(name)
            ? 'phone'
            : /keyboard|mouse|trackpad|receiver/i.test(name)
              ? 'input'
              : /camera|webcam/i.test(name)
                ? 'camera'
                : /audio|headset|microphone/i.test(name)
                  ? 'audio'
                  : 'other'
        devices.push({ id: `mac:${id}`, name, kind, via: 'USB' })
      }
      walk(it._items, id)
    }
  }
  try {
    const data = JSON.parse(out || '{}') as { SPUSBDataType?: MacUsbItem[] }
    for (const bus of data.SPUSBDataType ?? []) walk(bus._items, bus._name ?? 'bus')
  } catch {
    /* unreadable inventory: report nothing */
  }
  return devices
}

// ----------------------------------------------------------------- public

export async function scanExternalDevices(): Promise<DeviceReport> {
  const supported = ['linux', 'win32', 'darwin'].includes(process.platform)
  let devices: ExternalDevice[] = []
  try {
    if (process.platform === 'linux') devices = await scanLinux()
    else if (process.platform === 'win32') devices = await scanWindows()
    else if (process.platform === 'darwin') devices = await scanMac()
  } catch (err) {
    console.warn('[devices] scan failed', err)
  }
  devices.sort((a, b) => a.id.localeCompare(b.id))
  return { supported, scannedAt: Date.now(), devices }
}

/** Polls the ports and notifies listeners whenever the set of attached devices changes. */
export class DeviceWatcher {
  private report: DeviceReport = { supported: true, scannedAt: 0, devices: [] }
  private timer: NodeJS.Timeout | null = null
  private signature = ''
  private listeners = new Set<(r: DeviceReport) => void>()
  private ready: Promise<void> | null = null

  /** Linux reads are cheap; the Windows and macOS tools take about a second. */
  private interval = process.platform === 'linux' ? 2000 : 5000

  start() {
    if (this.timer) return
    this.ready = this.tick()
    this.timer = setInterval(() => void this.tick(), this.interval)
  }

  stop() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }

  async current(): Promise<DeviceReport> {
    if (this.ready) await this.ready
    return this.report
  }

  onChange(fn: (r: DeviceReport) => void) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private busy = false
  private async tick() {
    if (this.busy) return
    this.busy = true
    try {
      const report = await scanExternalDevices()
      this.report = report
      const signature = report.devices.map((d) => d.id).join('|')
      if (signature !== this.signature) {
        this.signature = signature
        this.listeners.forEach((l) => l(report))
      }
    } finally {
      this.busy = false
    }
  }
}
