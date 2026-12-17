import { useState } from 'react'
import { ArrowRight, Camera, Mic, ScanFace, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

export interface Candidate {
  name: string
  id: string
}

export function LoginScreen({
  initial,
  onContinue
}: {
  initial?: Candidate | null
  onContinue: (candidate: Candidate) => void
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [id, setId] = useState(initial?.id ?? '')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const candidate = { name: name.trim().replace(/\s+/g, ' '), id: id.trim().toUpperCase() }
    if (candidate.name.length < 3) return setError('Enter your full name as it appears on your ID.')
    if (!/^[A-Z0-9-_]{3,32}$/.test(candidate.id)) return setError('Candidate ID must be 3–32 letters, numbers or dashes.')
    onContinue(candidate)
  }

  return (
    <div className="grid h-full grid-cols-[minmax(420px,1fr)_minmax(480px,1.1fr)]">
      {/* Brand panel */}
      <aside className="relative flex flex-col justify-between overflow-hidden bg-neutral-950 p-12 text-white">
        <p className="relative z-10 text-xs font-medium tracking-[0.2em] text-neutral-500 uppercase">Secure assessment</p>
        <div className="relative z-10 max-w-md space-y-6">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight">
            Assessments you can trust.
          </h1>
          <p className="text-base leading-relaxed text-neutral-400">
            Plato verifies every candidate, keeps the exam environment secure and records a complete integrity report
            — all on this device.
          </p>
          <ul className="space-y-3 pt-2 text-sm text-neutral-300">
            {[
              [ScanFace, 'Continuous facial verification'],
              [ShieldCheck, 'Phone and second-person detection'],
              [Mic, 'Voice and noise monitoring'],
              [Camera, 'Locked, full-screen exam window']
            ].map(([Icon, text]) => {
              const I = Icon as typeof ScanFace
              return (
                <li key={text as string} className="flex items-center gap-3">
                  <span className="grid size-7 place-items-center rounded-md border border-white/15 bg-white/5">
                    <I className="size-3.5" />
                  </span>
                  {text as string}
                </li>
              )
            })}
          </ul>
        </div>
        <p className="relative z-10 text-xs text-neutral-500">© {new Date().getFullYear()} Plato Assessments</p>
        {/* decorative grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)',
            backgroundSize: '48px 48px',
            maskImage: 'radial-gradient(ellipse at 70% 60%, black, transparent 70%)'
          }}
        />
      </aside>

      {/* Form */}
      <main className="flex items-center justify-center p-12">
        <form onSubmit={submit} className="w-full max-w-sm space-y-7">
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight">Sign in to Plato</h2>
            <p className="text-sm text-muted-foreground">
              Enter your details to see your ongoing and upcoming assessments.
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Full name</Label>
              <Input id="name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Doe" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cid">Candidate ID</Label>
              <Input
                id="cid"
                value={id}
                onChange={(e) => setId(e.target.value)}
                placeholder="e.g. 21BCE1042"
                className="font-mono uppercase placeholder:normal-case"
              />
            </div>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertTitle>Unable to continue</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Button type="submit" size="lg" className="w-full">
            Continue
            <ArrowRight />
          </Button>

          <p className="text-center text-xs leading-relaxed text-muted-foreground">
            By continuing you consent to being recorded by camera and microphone for the duration of the assessment.
            All analysis happens locally on this computer.
          </p>
        </form>
      </main>
    </div>
  )
}
