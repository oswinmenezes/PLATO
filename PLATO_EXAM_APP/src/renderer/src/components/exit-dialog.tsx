import { LogOut } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'

export type ExitContext = 'pre-exam' | 'exam' | 'finished'

const COPY: Record<ExitContext, { title: string; body: string; confirm: string }> = {
  'pre-exam': {
    title: 'Exit Plato?',
    body: 'You have not started the assessment yet. Plato will close and your camera and microphone will be released.',
    confirm: 'Exit Plato'
  },
  exam: {
    title: 'Are you sure you want to exit?',
    body: 'Exiting ends your attempt immediately. Your answers will be submitted as they are now, and you will not be able to rejoin this assessment.',
    confirm: 'Exit and end attempt'
  },
  finished: {
    title: 'Close Plato?',
    body: 'Plato will close and your camera and microphone will be released.',
    confirm: 'Close Plato'
  }
}

export function ExitDialog({
  open,
  onOpenChange,
  context,
  onConfirm,
  busy
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  context: ExitContext
  onConfirm: () => void
  busy?: boolean
}) {
  const copy = COPY[context]
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia>
            <LogOut />
          </AlertDialogMedia>
          <AlertDialogTitle>{copy.title}</AlertDialogTitle>
          <AlertDialogDescription>{copy.body}</AlertDialogDescription>
        </AlertDialogHeader>
        {context === 'exam' && (
          <div className="rounded-md border border-foreground/15 bg-muted px-3 py-2.5 text-xs leading-relaxed text-foreground">
            This action is permanent. Exited attempts cannot be resumed or restarted.
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Stay</AlertDialogCancel>
          <AlertDialogAction
            variant={context === 'exam' ? 'destructive' : 'default'}
            disabled={busy}
            onClick={(e) => {
              e.preventDefault()
              onConfirm()
            }}
          >
            {copy.confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
