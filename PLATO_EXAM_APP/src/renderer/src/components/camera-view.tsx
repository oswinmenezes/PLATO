import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import type { Box } from '@/proctor/monitor'

/**
 * Mirrored live preview. The box always matches the camera's real aspect ratio,
 * so face / phone overlays (normalised to the unmirrored frame) line up exactly.
 * With `fit`, it scales to the largest size that fits its parent (which must
 * have a definite height) and centres itself.
 */
export function CameraView({
  stream,
  className,
  faces = [],
  phones = [],
  people = [],
  guide = false,
  live = true,
  fit = false,
  children
}: {
  stream: MediaStream | null
  className?: string
  faces?: Box[]
  phones?: (Box & { score?: number })[]
  /** Extra people to highlight (e.g. someone behind the candidate). */
  people?: Box[]
  guide?: boolean
  live?: boolean
  fit?: boolean
  children?: React.ReactNode
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const [aspect, setAspect] = useState(4 / 3)

  useEffect(() => {
    const v = ref.current
    if (!v) return
    v.srcObject = stream
    const update = () => v.videoWidth && v.videoHeight && setAspect(v.videoWidth / v.videoHeight)
    v.addEventListener('loadedmetadata', update)
    v.addEventListener('resize', update)
    if (stream) void v.play().catch(() => undefined)
    return () => {
      v.removeEventListener('loadedmetadata', update)
      v.removeEventListener('resize', update)
    }
  }, [stream])

  const place = (b: Box) => ({
    left: `${(1 - b.x - b.w) * 100}%`,
    top: `${b.y * 100}%`,
    width: `${b.w * 100}%`,
    height: `${b.h * 100}%`
  })

  const view = (
    <div
      className={cn('relative overflow-hidden rounded-lg bg-neutral-950', !fit && 'w-full', className)}
      style={{ aspectRatio: aspect, width: fit ? `min(100cqw, calc(100cqh * ${aspect}))` : undefined }}
    >
      <video ref={ref} muted playsInline autoPlay className="size-full -scale-x-100 object-cover" />
      {!stream && (
        <div className="absolute inset-0 grid place-items-center text-xs text-neutral-400">Starting camera…</div>
      )}
      {faces.map((b, i) => (
        <div
          key={`f${i}`}
          className="pointer-events-none absolute rounded-md border-2 border-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.4)] transition-all duration-200"
          style={place(b)}
        />
      ))}
      {people.map((b, i) => (
        <div
          key={`b${i}`}
          className="pointer-events-none absolute rounded-md border-2 border-dashed border-amber-400"
          style={place(b)}
        >
          <span className="absolute top-0 left-0 rounded-br-sm bg-amber-400 px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap text-black">
            Person
          </span>
        </div>
      ))}
      {phones.map((b, i) => (
        <div key={`p${i}`} className="pointer-events-none absolute rounded-md border-2 border-red-500" style={place(b)}>
          <span className="absolute -top-5 left-0 rounded-sm bg-red-500 px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap text-white">
            Phone{b.score ? ` ${Math.round(b.score * 100)}%` : ''}
          </span>
        </div>
      ))}
      {guide && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="aspect-[3/4] h-[74%] rounded-[50%] border-2 border-dashed border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
        </div>
      )}
      {live && stream && (
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-medium tracking-wide text-white uppercase">
          <span className="size-1.5 animate-pulse rounded-full bg-red-500" />
          Live
        </div>
      )}
      {children}
    </div>
  )

  if (!fit) return view
  return <div className="grid size-full min-h-0 place-items-center [container-type:size]">{view}</div>
}
