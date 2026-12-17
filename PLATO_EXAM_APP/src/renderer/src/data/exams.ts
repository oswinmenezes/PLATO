// Assessment catalogue. Add a new entry to EXAMS to publish another assessment.
// After signing in, candidates see every assessment grouped by its schedule:
// ongoing (open now), upcoming (opens later) and closed.
import type { DeviceKind } from '@shared/types'

export type QuestionType = 'single' | 'multiple' | 'text'

export interface Question {
  id: string
  type: QuestionType
  prompt: string
  /** Optional supporting snippet shown in a monospace block (code, data, etc.). */
  snippet?: string
  options?: string[]
  /** Index of the correct option (single), indices (multiple) or accepted answers (text, case-insensitive). */
  answer: number | number[] | string[]
  points: number
}

export interface ProctoringConfig {
  /** Seconds the candidate may be out of frame before the exam pauses. */
  noFaceGraceSec: number
  /** Seconds the face may be hidden (looking down, head turned) while the candidate's body is still in view. */
  seatedGraceSec: number
  /** Euclidean distance above which a face is treated as a different person (face-api scale, lower is stricter). */
  identityThreshold: number
  /** Minimum detector confidence (0–1) for a mobile phone; lower catches more angles but more look-alikes. */
  phoneConfidence: number
  /** Minimum confidence (0–1) for a person's body, used to spot people whose face is not visible. */
  personConfidence: number
  /** Microphone level (dBFS) above which sustained speech pauses the exam. 0 is the loudest possible. */
  voiceThresholdDb: number
  /** Microphone level (dBFS) above which any other sustained sound pauses the exam. */
  noiseThresholdDb: number
  /** Kinds of externally attached device that are permitted (everything else pauses the exam). */
  allowedDeviceKinds: DeviceKind[]
  /** Seconds of silence required before a voice warning can be dismissed. */
  silenceToResumeSec: number
  /** Seconds the candidate may look away from the screen before a warning. */
  lookAwaySec: number
}

export interface Exam {
  remote?: { count:number; stay:number; unlock?:number; deadline?:number }

  id: string
  /** Short course code shown on the assessment card. */
  code: string
  title: string
  subject: string
  /** Epoch ms when the assessment window opens and closes. */
  opensAt: number
  closesAt: number
  durationMin: number
  showScore: boolean
  instructions: string[]
  proctoring: ProctoringConfig
  questions: Question[]
}

export const DEFAULT_PROCTORING: ProctoringConfig = {
  noFaceGraceSec: 5,
  seatedGraceSec: 15,
  identityThreshold: 0.6,
  phoneConfidence: 0.5,
  personConfidence: 0.5,
  voiceThresholdDb: -20,
  noiseThresholdDb: -20,
  // A wired/wireless keyboard or mouse and an external webcam are fine; storage, phones,
  // network adapters, headsets, external displays and anything unknown are not.
  allowedDeviceKinds: ['input', 'camera'],
  silenceToResumeSec: 3,
  lookAwaySec: 8
}

export const STANDARD_RULES = [
  'Stay alone in a quiet, well-lit room for the entire assessment.',
  'Keep your face fully visible inside the camera frame at all times.',
  'Mobile phones, calculators, smart watches and other devices must be out of sight.',
  'Unplug USB drives, phones, headphones and external displays. Only a keyboard, mouse and webcam may stay connected.',
  'Do not speak, read aloud or play any audio. Any voice pauses the exam.',
  'The assessment runs in full screen. Switching windows is recorded.',
  'Using Exit ends your attempt permanently — you cannot rejoin.'
]

// Demo schedule, relative to when the app starts, so there is always something
// open now and something coming up. Replace with real dates from your examiner.
const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
const NOW = Date.now()
/** `days` from today at local `hour`:`minute`. */
const at = (days: number, hour: number, minute = 0) => {
  const d = new Date(NOW)
  d.setHours(hour, minute, 0, 0)
  return d.getTime() + days * DAY
}

export const EXAMS: Exam[] = [
  {
    id: 'PLATO-DEMO-QUIZ',
    code: 'DEMO',
    title: 'Demo Quiz',
    subject: 'Practice · not graded',
    opensAt: NOW - DAY,
    closesAt: NOW + 30 * DAY,
    durationMin: 10,
    showScore: true,
    instructions: STANDARD_RULES,
    proctoring: DEFAULT_PROCTORING,
    questions: [
      {
        id: 'd1',
        type: 'single',
        prompt: 'What is 7 × 8?',
        options: ['54', '56', '58', '64'],
        answer: 1,
        points: 1
      },
      {
        id: 'd2',
        type: 'single',
        prompt: 'Which planet is known as the Red Planet?',
        options: ['Venus', 'Jupiter', 'Mars', 'Saturn'],
        answer: 2,
        points: 1
      },
      {
        id: 'd3',
        type: 'multiple',
        prompt: 'Which of these are prime numbers? Select all that apply.',
        options: ['2', '9', '11', '15', '17'],
        answer: [0, 2, 4],
        points: 2
      },
      {
        id: 'd4',
        type: 'text',
        prompt: 'What is the chemical symbol for water?',
        answer: ['H2O', 'H₂O'],
        points: 1
      },
      {
        id: 'd5',
        type: 'single',
        prompt: 'What does this expression evaluate to?',
        snippet: 'len("plato") + 2 ** 3',
        options: ['10', '11', '13', '15'],
        answer: 2,
        points: 1
      }
    ]
  },
  {
    id: 'PLATO-CS101-FINAL',
    code: 'CS101',
    title: 'Foundations of Computer Science',
    subject: 'Final Assessment',
    opensAt: NOW - 30 * MIN,
    closesAt: NOW + 4 * HOUR,
    durationMin: 30,
    showScore: true,
    instructions: STANDARD_RULES,
    proctoring: DEFAULT_PROCTORING,
    questions: [
      {
        id: 'q1',
        type: 'single',
        prompt: 'What is the time complexity of binary search on a sorted array of n elements?',
        options: ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'],
        answer: 1,
        points: 2
      },
      {
        id: 'q2',
        type: 'single',
        prompt: 'Which data structure follows the Last-In, First-Out (LIFO) principle?',
        options: ['Queue', 'Linked list', 'Stack', 'Heap'],
        answer: 2,
        points: 2
      },
      {
        id: 'q3',
        type: 'multiple',
        prompt: 'Which of the following are valid HTTP request methods? Select all that apply.',
        options: ['GET', 'FETCH', 'PATCH', 'DELETE', 'REMOVE'],
        answer: [0, 2, 3],
        points: 3
      },
      {
        id: 'q4',
        type: 'single',
        prompt: 'What does the following function return when called with n = 5?',
        snippet: 'def f(n):\n    if n <= 1:\n        return 1\n    return n * f(n - 1)',
        options: ['15', '24', '120', '720'],
        answer: 2,
        points: 2
      },
      {
        id: 'q5',
        type: 'text',
        prompt: 'Convert the binary number 101101 to decimal.',
        answer: ['45'],
        points: 2
      },
      {
        id: 'q6',
        type: 'multiple',
        prompt: 'Which of these sorting algorithms have a worst-case time complexity of O(n log n)?',
        options: ['Merge sort', 'Quick sort', 'Heap sort', 'Bubble sort'],
        answer: [0, 2],
        points: 3
      },
      {
        id: 'q7',
        type: 'single',
        prompt: 'In relational databases, which normal form removes transitive dependencies?',
        options: ['First normal form', 'Second normal form', 'Third normal form', 'Boyce–Codd normal form'],
        answer: 2,
        points: 2
      },
      {
        id: 'q8',
        type: 'single',
        prompt: 'Which layer of the OSI model is responsible for end-to-end delivery and reliability?',
        options: ['Network', 'Transport', 'Session', 'Data link'],
        answer: 1,
        points: 2
      },
      {
        id: 'q9',
        type: 'text',
        prompt: 'What is the name of the Python keyword used to define an anonymous function?',
        answer: ['lambda'],
        points: 1
      },
      {
        id: 'q10',
        type: 'multiple',
        prompt: 'Which of the following are characteristics of a hash table? Select all that apply.',
        options: [
          'Average O(1) lookup',
          'Keys are stored in sorted order',
          'Collisions must be handled',
          'Requires a hash function'
        ],
        answer: [0, 2, 3],
        points: 3
      }
    ]
  },
  {
    id: 'PLATO-DS201-MID',
    code: 'DS201',
    title: 'Data Structures',
    subject: 'Mid-term Quiz',
    opensAt: at(1, 10),
    closesAt: at(1, 12),
    durationMin: 20,
    showScore: true,
    instructions: STANDARD_RULES,
    proctoring: DEFAULT_PROCTORING,
    questions: [
      {
        id: 'ds1',
        type: 'single',
        prompt: 'Which traversal of a binary search tree visits the keys in sorted order?',
        options: ['Pre-order', 'In-order', 'Post-order', 'Level-order'],
        answer: 1,
        points: 2
      },
      {
        id: 'ds2',
        type: 'single',
        prompt: 'What is the worst-case lookup time in an unbalanced binary search tree with n nodes?',
        options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
        answer: 2,
        points: 2
      },
      {
        id: 'ds3',
        type: 'text',
        prompt: 'Which data structure is used for breadth-first search?',
        answer: ['queue', 'a queue'],
        points: 1
      }
    ]
  },
  {
    id: 'PLATO-OS301-QUIZ',
    code: 'OS301',
    title: 'Operating Systems',
    subject: 'Weekly Quiz 4',
    opensAt: at(3, 14),
    closesAt: at(3, 15, 30),
    durationMin: 15,
    showScore: false,
    instructions: STANDARD_RULES,
    proctoring: DEFAULT_PROCTORING,
    questions: [
      {
        id: 'os1',
        type: 'single',
        prompt: 'Which scheduling algorithm can cause starvation of long jobs?',
        options: ['Round robin', 'First-come, first-served', 'Shortest job first', 'None of these'],
        answer: 2,
        points: 2
      },
      {
        id: 'os2',
        type: 'multiple',
        prompt: 'Which of these are necessary conditions for deadlock? Select all that apply.',
        options: ['Mutual exclusion', 'Preemption', 'Hold and wait', 'Circular wait'],
        answer: [0, 2, 3],
        points: 3
      }
    ]
  }
]

export type ExamWindow = 'ongoing' | 'upcoming' | 'closed'

export function examWindow(exam: Exam, now = Date.now()): ExamWindow {
  if (now < exam.opensAt) return 'upcoming'
  if (now >= exam.closesAt) return 'closed'
  return 'ongoing'
}

export function scoreAnswer(q: Question, value: string | string[] | null): number {
  if (value === null || value === undefined) return 0
  if (q.type === 'single') return String(q.answer) === value ? q.points : 0
  if (q.type === 'multiple') {
    const expected = new Set((q.answer as number[]).map(String))
    const given = new Set(value as string[])
    if (expected.size !== given.size) return 0
    for (const v of given) if (!expected.has(v)) return 0
    return q.points
  }
  const text = String(value).trim().toLowerCase()
  return (q.answer as string[]).some((a) => a.trim().toLowerCase() === text) ? q.points : 0
}
