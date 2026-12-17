import { memo } from 'react'
import { Eye, Mic, ScanFace, Smartphone, Usb, UserCheck, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { CameraView } from '@/components/camera-view'
import { AudioMeter } from '@/components/audio-meter'
import { StatusRow } from '@/components/status-row'
import { formatDuration, formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { VIOLATION_COPY, type MonitorState } from '@/proctor/monitor'
import { VIOLATION_ICON } from './pause-overlay'

export const ProctorPanel = memo(function ProctorPanel({
  state,
  stream,
  photo,
  name,
  thresholdDb
}: {
  state: MonitorState
  stream: MediaStream | null
  photo: string | null
  name: string
  thresholdDb: number
}) {
  const r = state.readings
  const active = new Set(state.incidents.map((i) => i.type))
  const events = [...state.events].reverse()
  const id = r.identity
  const identityState = active.has('identity_mismatch') ? 'issue' : id.match === null ? 'pending' : id.match ? 'ok' : 'warn'

  return (
    <aside className="flex min-h-0 flex-col overflow-y-auto border-l bg-background">
      <div className="space-y-3 p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Proctoring</p>
          <Badge variant={state.incidents.length ? 'destructive' : 'outline'} className="gap-1.5">
            <span className={cn('size-1.5 rounded-full', state.incidents.length ? 'bg-white' : 'bg-foreground')} />
            {state.incidents.length ? 'Paused' : 'Monitoring'}
          </Badge>
        </div>
        <CameraView
          stream={stream}
          faces={r.faceBoxes}
          phones={r.phones}
          people={r.persons >= 2 ? r.people : []}
          className="w-full"
        />
        <div className="flex items-center gap-3 rounded-lg border p-2.5">
          {photo ? (
            <img src={photo} alt="" className="size-10 rounded-md object-cover" />
          ) : (
            <div className="size-10 rounded-md bg-muted" />
          )}
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-medium">{name}</p>
            <p className="text-xs text-muted-foreground">
              {identityState === 'ok' ? 'Identity verified' : identityState === 'pending' ? 'Verifying…' : 'Identity mismatch'}
            </p>
          </div>
          {id.distance !== null && (
            <span className="font-mono text-[10px] text-muted-foreground tabular">
              {Math.max(0, Math.round((1 - id.distance) * 100))}%
            </span>
          )}
        </div>
      </div>

      <Separator />

      <div className="divide-y px-4 py-1">
        <StatusRow
          icon={ScanFace}
          label="Face in frame"
          value={r.faces === 0 ? 'Not visible' : r.faces === 1 ? 'Visible' : `${r.faces} faces`}
          state={active.has('no_face') ? 'issue' : r.faces === 1 ? 'ok' : 'warn'}
        />
        <StatusRow
          icon={Users}
          label="People"
          value={
            active.has('multiple_people') ? 'Others present' : r.persons >= 2 || r.faces >= 2 ? 'Checking…' : 'Only you'
          }
          state={active.has('multiple_people') ? 'issue' : r.persons >= 2 || r.faces >= 2 ? 'warn' : 'ok'}
        />
        <StatusRow
          icon={Smartphone}
          label="Phones & devices"
          value={active.has('phone') ? 'Detected' : r.phones.length ? 'Checking…' : 'None'}
          state={active.has('phone') ? 'issue' : r.phones.length ? 'warn' : 'ok'}
        />
        <StatusRow
          icon={Usb}
          label="External ports"
          value={
            !r.devicesSupported
              ? 'Not checked'
              : r.blockedDevices.length
                ? `${r.blockedDevices.length} connected`
                : 'Clear'
          }
          state={active.has('external_device') ? 'issue' : r.blockedDevices.length ? 'warn' : 'ok'}
        />
        <StatusRow
          icon={UserCheck}
          label="Identity"
          value={identityState === 'ok' ? 'Match' : identityState === 'pending' ? 'Checking' : 'No match'}
          state={identityState}
        />
        <StatusRow
          icon={Eye}
          label="Attention"
          value={r.lookingAway ? 'Looking away' : r.faces === 1 ? 'On screen' : '—'}
          state={state.notice === 'looking_away' ? 'issue' : r.lookingAway ? 'warn' : 'ok'}
        />
        <div className="space-y-2 py-2.5">
          <StatusRow
            icon={Mic}
            label="Room audio"
            value={active.has('voice') ? 'Voice detected' : active.has('noise') ? 'Noise detected' : r.audio.loud ? 'Sound' : 'Silent'}
            state={active.has('voice') || active.has('noise') ? 'issue' : r.audio.loud ? 'warn' : 'ok'}
            className="py-0"
          />
          <AudioMeter level={r.audio.level} thresholdDb={thresholdDb} className="ml-10" />
          <p className="ml-10 font-mono text-[10px] text-muted-foreground tabular">
            {Math.round(r.audio.db)} dB · limit {thresholdDb} dB
          </p>
        </div>
      </div>

      <Separator />

      <div className="flex min-h-[180px] flex-1 flex-col">
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <p className="text-sm font-medium">Incident log</p>
          <span className="font-mono text-xs text-muted-foreground tabular">{state.events.length}</span>
        </div>
        <ScrollArea className="min-h-0 flex-1">
          {events.length === 0 ? (
            <p className="px-4 pb-4 text-xs text-muted-foreground">No incidents recorded.</p>
          ) : (
            <ul className="space-y-1 px-2 pb-3">
              {events.map((e) => {
                const Icon = VIOLATION_ICON[e.type]
                return (
                  <li key={e.id} className="flex items-start gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted/60">
                    <Icon className="mt-0.5 size-3.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium">{VIOLATION_COPY[e.type].title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatTime(e.at)}
                        {e.durationMs !== undefined ? ` · ${formatDuration(e.durationMs)}` : ''}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </ScrollArea>
      </div>
    </aside>
  )
})
