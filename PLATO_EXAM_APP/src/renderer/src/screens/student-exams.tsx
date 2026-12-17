import { useCallback, useEffect, useRef, useState } from 'react'
import { CalendarDays, CheckCircle2, LogOut, RefreshCw, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import type { ExamListing, Student } from '@shared/types'

const filters = ['All exams', 'Ongoing', 'Upcoming', 'Attended'] as const

export function StudentExams({ student, onLaunch, onSignOut }: {
  student: Student
  onLaunch: (id: string) => void
  onSignOut: () => void
}) {
  const [exams, setExams] = useState<ExamListing[]>([])
  const [filter, setFilter] = useState<typeof filters[number]>('All exams')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const [now, setNow] = useState(Date.now())
  const offset = useRef(0)
  const sequence = useRef(0)
  const refresh = useCallback(async (registerId?: string) => {
    const request = ++sequence.current
    setBusy(true)
    try {
      if (registerId) {
        const result = await window.plato.registerExam(registerId)
        if (request !== sequence.current) return
        if ('error' in result) {
          if (result.expired) return onSignOut()
          return setError(result.error)
        }
      }
      const result = await window.plato.listExams()
      if (request !== sequence.current) return
      if ('error' in result) {
        if (result.expired) return onSignOut()
        return setError(result.error)
      }
      offset.current = result.now - Date.now()
      setNow(result.now)
      setExams(result.exams)
      setError('')
    } catch {
      setError('Could not update exams. Try refreshing.')
    } finally {
      if (request === sequence.current) setBusy(false)
    }
  }, [onSignOut])

  useEffect(() => {
    void refresh()
    const tick = setInterval(() => setNow(Date.now() + offset.current), 1000)
    const poll = setInterval(() => void refresh(), 60000)
    return () => { sequence.current++; clearInterval(tick); clearInterval(poll) }
  }, [refresh])

  const groups = [
    { title: 'Ongoing', items: exams.filter(e => !e.attended && Date.parse(e.opens) <= now && now < Date.parse(e.ends)) },
    { title: 'Upcoming', items: exams.filter(e => !e.attended && Date.parse(e.opens) > now) },
    { title: 'Attended', items: exams.filter(e => e.attended).reverse() }
  ]
  const date = new Intl.DateTimeFormat(undefined, { timeZone: student.timezone, dateStyle: 'medium', timeStyle: 'short' })
  const visible = groups.filter(g => filter === 'All exams' || filter === g.title)
    .map(g => ({ ...g, items: g.items.filter(e => e.title.toLowerCase().includes(query.trim().toLowerCase())) }))
    .filter(g => g.items.length)

  return (
    <main className="h-full overflow-auto">
      <div className="mx-auto max-w-6xl space-y-8 p-8">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Exams</h1>
            <p className="text-muted-foreground">{student.name} · Times shown in {student.timezone}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" disabled={busy} onClick={() => void refresh()}>
              <RefreshCw className={busy ? 'animate-spin' : ''} />Refresh
            </Button>
            <Button variant="outline" onClick={onSignOut}><LogOut />Sign out</Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1 rounded-lg bg-muted p-1">
            {filters.map(f => <Button key={f} size="sm" variant={filter === f ? 'outline' : 'ghost'}
              aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</Button>)}
          </div>
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" aria-label="Search exams" placeholder="Search exams" value={query} onChange={e => setQuery(e.target.value)} />
          </div>
        </div>
        {error && <p role="alert" className="rounded-lg border p-4 text-sm">{error}</p>}
        {visible.map(({ title, items }) => (
          <section key={title} className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">{title}<Badge variant="secondary">{items.length}</Badge></h2>
            <ul className="divide-y rounded-xl border bg-card">
              {items.map(exam => (
                <li key={exam.id} className="flex items-center justify-between gap-4 p-5">
                  <div className="min-w-0 space-y-1.5">
                    <h3 className="font-medium wrap-anywhere">{exam.title}</h3>
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                      <CalendarDays className="size-4" />
                      {date.formatRange(new Date(exam.opens), new Date(exam.ends))}
                    </p>
                  </div>
                  {exam.attended ? <Badge variant="secondary"><CheckCircle2 />Attended</Badge>
                    : exam.registered && title === 'Ongoing' ? <Button onClick={() => onLaunch(exam.id)}>Enter test</Button>
                    : exam.registered ? <Badge variant="outline">Registered</Badge>
                    : now < Date.parse(exam.registerBy) ? <Button variant="outline" disabled={busy} onClick={() => void refresh(exam.id)}>Register</Button>
                    : <span className="text-sm text-muted-foreground">Registration closed</span>}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!visible.length && !error && <p role="status" className="rounded-xl border border-dashed p-12 text-center text-muted-foreground">
          {busy ? 'Loading exams…' : query ? 'No exams match your search.' : 'No exams in this view.'}
        </p>}
      </div>
    </main>
  )
}
