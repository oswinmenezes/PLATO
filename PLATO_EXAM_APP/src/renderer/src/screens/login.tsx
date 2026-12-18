import { useState } from 'react'
import { ArrowRight, Loader2, Globe2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { Student } from '@shared/types'

export interface Candidate {
  name: string
  id: string
}

export function LoginScreen({ launchError, onContinue, onDemo }: {
  launchError: string
  onContinue: (student: Student) => void
  onDemo: (candidate: Candidate) => void
}) {
  const [error, setError] = useState(launchError)
  const [busy, setBusy] = useState(false)
  const [demo, setDemo] = useState(false)

  async function googleSignIn() {
    setBusy(true)
    setError('')
    const result = await window.plato.googleSignIn()
    if ('error' in result) {
      setError(result.error)
      setBusy(false)
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setError('')
    if (demo) {
      const name = String(data.get('name')).trim()
      const id = String(data.get('id')).trim().toUpperCase()
      if (name.length < 3 || !/^[A-Z0-9-_]{3,32}$/.test(id)) return setError('Check your name and candidate ID.')
      return onDemo({ name, id })
    }
    setBusy(true)
    try {
      const result = await window.plato.signIn(String(data.get('email')).trim(), String(data.get('password')))
      if ('error' in result) setError(result.error)
      else onContinue(result)
    } catch {
      setError('Sign-in failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex h-full overflow-auto bg-muted/40 p-8">
      <form key={String(demo)} onSubmit={submit} className="m-auto w-full max-w-md space-y-5 rounded-xl border bg-card p-8 shadow-sm">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">{demo ? 'Practice demo' : 'Sign in to Plato'}</h1>
          <p className="text-sm text-muted-foreground">
            {demo ? 'Practice on this computer with a sample exam.' : 'Use your student email and password from the Plato website to see your exams.'}
          </p>
        </div>
        {demo ? <>
          <Label htmlFor="name">Full name</Label>
          <Input id="name" name="name" required />
          <Label htmlFor="id">Candidate ID</Label>
          <Input id="id" name="id" required />
        </> : <>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input type="email" id="email" name="email" autoComplete="username" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input type="password" id="password" name="password" autoComplete="current-password" required />
          </div>
        </>}
        {error && <p role="alert" className="text-sm font-medium">{error}</p>}
        {!demo && <>
          <Button type="button" variant="outline" size="lg" className="w-full" disabled={busy} onClick={() => void googleSignIn()}>
            {busy ? <Loader2 className="animate-spin" /> : <Globe2 />}
            Continue with Google
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or use email and password<span className="h-px flex-1 bg-border" /></div>
        </>}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <ArrowRight />}
          {demo ? 'Continue to demo' : 'Sign in'}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} className="w-full" onClick={() => { setDemo(!demo); setError('') }}>
          {demo ? 'Back to sign in' : 'Try a practice demo'}
        </Button>
      </form>
    </main>
  )
}
