# PLATO: Build Plan

AI-powered, gamified placement preparation and recruitment platform connecting **students**, **colleges (organizations)** and **companies**, with **Plato admins** verifying who is allowed in.

This file is the source of truth for Claude Code. Read it fully before starting. Build one phase at a time, use the real database from the start, and don't skip ahead.

---

## 1. Locked decisions

### Architecture
- **Next.js (App Router) + TypeScript** as a **modular monolith**. No FastAPI, no microservices.
- **Supabase** for Postgres, Auth, Storage and pg_cron. Region: **Mumbai**.
- **Tailwind + shadcn/ui + Recharts**. Server actions stay thin (validate, auth-check, call a module service).
- **UI is built with the connected shadcn MCP.** Before writing any UI, use the shadcn MCP to search and install components (sidebar, card, checkbox, progress, calendar, table, dialog, badge, tabs, sheet). Do not hand-roll components the registry already has.
- **Layout: sidebar, not navbar, for every dashboard.** `(student)`, `(org)`, `(company)` and `(admin)` use the shadcn `Sidebar` (collapsible to icons). No top navbar inside dashboards, only a slim header with the sidebar trigger, notifications and profile menu. The public landing page and auth screens keep a simple top header.
- **The database is the security boundary.** Every table has RLS. The service-role key is used only in trusted server code, never in the client.
- Only the `ai` module talks to the LLM. It owns prompts, output validation and logging.
- Store UTC. Compute "day" boundaries in the student's timezone (default `Asia/Kolkata`).
- **Two clients, one backend.**
  - **Web app** (Next.js): everything except taking scored tests. **Responsive: works on desktop, laptop, tablet and mobile browsers.** Designed desktop-first (Windows, 1280px+) and adapted down to phones (360px+). No native mobile app.
  - **Plato Test App** (Windows desktop app, built in Phase 7): used **only to conduct MCQ tests**: company assessments, college contests, weekly contests and the Plato qualifier test. Whoever organizes the test (company, college placement cell, or Plato admin), the student always takes it here. Same Supabase Auth, same RLS, same backend. **No second backend, no duplicated rules.**
  - **Mock interviews stay in the web app only** (text now, voice later). They are never taken in the test app. This includes **weekly mock sessions** run as contests (see "Contests and assessments").
  - Rule of thumb: **MCQ test = Test App. Everything else, including every kind of mock interview and every contest page (create, register, results, leaderboard) = web app.**
  - Business logic lives in **module services**. Server actions serve the web app. The test app uses a small set of **versioned Route Handlers (`/api/v1/tests/...`)** that call the same services.
  - Security stays in **RLS** (the database is the boundary), not in the UI. The test app never receives correct answers; grading happens on the server.
- **shadcn theming only.** All colors are CSS variables (shadcn tokens such as `--primary`, `--background`, `--muted`, `--destructive`, `--sidebar-*`, `--chart-1..5`) defined once in `globals.css`. **Never hardcode hex or Tailwind color classes in components.** Use semantic classes (`bg-primary`, `text-muted-foreground`), so changing the theme means editing one file.
- **Default palette (change freely until a logo/brand exists). No blue anywhere.** Forest emerald primary: `#047857` light (deep enough for white text to pass WCAG AA), `#34D399` dark (with dark text). Warm stone neutrals: light background `#FAFAF9` with text `#1C1917`; dark background `#0F1411` (a very dark green-tinted near-black, never pure black). Amber accent (`#F59E0B` light, `#FBBF24` dark) reserved for XP, streaks and badges so gamification stands out.
- **Status colors via tokens, used consistently everywhere**: since the primary is green, **verified uses the primary color with a shield-check icon** (not a separate green), pending is amber with a clock icon, rejected/blocked is red with an x icon. Never rely on color alone, always pair with an icon. **Badges are icon-only, no visible text** (for example a tick/shield-check for verified, 🔥 flame + number for streak, star + number for XP); the label lives in a tooltip and `aria-label` for accessibility. Built from shadcn MCP components (`badge`, `tooltip`). AI-generated is a neutral outlined badge with a sparkle icon, Plato-recommended is a filled primary badge. Amber means XP and streaks (flame/star icons); pending uses the outlined amber style so the two stay distinguishable.
- **Light and dark mode** from day one (`next-themes`), both defined in the same token file. Recharts uses the `--chart-*` tokens so charts follow the theme.
- **Type and shape**: Geist or Inter, one radius token, consistent spacing. Sidebar uses the `--sidebar-*` tokens.
- Pick the base theme through the shadcn MCP (preset/registry) at Phase 0, then adjust tokens. Contrast must pass WCAG AA in both modes.
- **Desktop-first, responsive** layouts: dense but readable dashboards on wide screens, sidebar always visible on desktop and collapsing to a slide-out sheet on mobile. Tables and charts get a usable small-screen form (stacked cards, horizontal scroll or simplified charts). Every page must work at 360px width.

### Roles
| Role | Notes |
|---|---|
| `student` | Independent or affiliated with one org |
| `org_staff` | Org member roles: `registrar`, `placement_officer`. **No org_admin.** |
| `company_staff` | One company = one account for now. `company_members` kept in schema for later recruiters |
| `platform_admin` | Plato staff. Created manually, MFA required, every action audit-logged |

- `profiles.account_type` = primary experience. `org_members` / `company_members` carry real permissions.
- Registrar can invite/remove college staff (registrars and placement officers). One org per staff account.
- Placement officers are **read-only** on academic data. Only registrars write `student_academics`.

### Signup and verification
- **Students**: sign up with any email (personal allowed). Active immediately. Can browse everything, **apply to jobs only when verified**.
- **Organizations / Companies**: create a login first, then submit a request form. Status `pending` until Plato admin approves. While pending they can log in and see a "pending verification" screen but **cannot add staff, students or jobs**. Enforced in RLS via `status = 'approved'`.
- **Plato admin verifies**: organizations, companies, and **independent students** (document upload).
- Affiliated students are verified by their college's **registrar** (via the join-code flow below).

### Student join codes (no USN at signup)
1. Org is approved. Registrar bulk-uploads CSV: `name, email, usn, department, graduation_date, cgpa, backlogs`.
2. Each row becomes a `student_academics` record: status `invited`, `organization_id` set, `user_id` null.
3. System generates a **unique, long, random, one-time code** per record and emails it to the listed address.
4. Student signs up with **any email**, enters the code.
5. Server checks: code hash matches, unused, not expired, not revoked, org is `approved`. All in **one DB function (single transaction)**.
6. On success: record links to the user, affiliation created as `active`, academics `verified` (by registrar), code burned.
- The code is the only identity proof. **Email is not matched.**
- Store only the **hash**. 30-day expiry. Rate-limit attempts per account and IP, lock on repeated failures. Registrar can revoke and regenerate (old code dies immediately). Generic error messages. Every redemption audit-logged (account, time, IP).
- CSV re-upload matches on `(organization_id, usn)`: update, never duplicate, never reset a used code.

### Affiliation
- **One student, one organization.** Partial unique index: `(student_id) WHERE status = 'active'`.
- `student_affiliations.status`: `active` (studying), `graduated`, `ended` (left/transferred). History kept.
- A pg_cron job moves `active` to `graduated` after `graduation_date`. Registrar can also change it manually. Both audit-logged.
- Org staff see live analytics only for `active` students. Graduated students stay in historical stats. Ongoing prep data is visible only with consent.
- Graduation does **not** unverify academics.
- Independent student who later joins a college: redeems a code, affiliation becomes `active`, registrar re-verifies, XP and history carry over.

### Verification badges
- "Verified by [College]" (registrar) vs "Verified by Plato (documents)" (admin). `student_academics.verified_by_type` = `registrar | platform_admin`. Companies can see which kind.
- Registrar changing CGPA after verification requires a **mandatory reason**, audit-logged.

### Data visibility and consent
- Default: only the student, Plato admin, and their own org's registrar/placement officers (for active students).
- **Aggregate insights are different from individual data.** Companies and Plato admins may see **aggregated, anonymous** talent insights (the Talent map below) without student consent, because no individual is identifiable. Minimum group size applies (default 10 students per cell, smaller groups are hidden or merged). Individual students are visible to a company only through the consent rules in this section.
- Companies see only what the student consents to, **per company and per scope**. Consent checks live in the data layer (views or functions), not ad hoc filters.
- DPDP-aware: consent records, data export, account deletion (personal data deleted/anonymized, audit log keeps anonymized entries). Assume 18+ users; confirm.

### Eligibility and Plato recommendation
- **Verified academics are the single source of truth.** Eligibility (CGPA, backlogs, department, graduation year) is computed only from `verified` records. Unverified or self-reported students cannot apply.
- **Ineligible students cannot apply.** CGPA, backlogs, department and graduation year are checked against the job's criteria, using verified data only. Enforced server-side (DB function and RLS on `applications`), not just in the UI. Students can still view the job and see exactly which criteria they miss (for example, "CGPA 7.2, needs 7.5"). This saves time for students and companies.
- **Exception: Plato recommendation** for students whose skills outweigh a weak academic record. Example: 7.0 CGPA from a college a company doesn't usually hire from, but an ICPC-qualified student with a strong Codeforces rating applying to a quant firm.
  - **Company opts in per job** (`accepts_plato_recommendations`, default false) and chooses which criteria may be waived: **CGPA, backlogs and college** (default: CGPA and backlogs). **Department and graduation year are never waived.**
  - **Jobs can set an allowed-college list or tier** (`allowed_colleges`). Without a recommendation, students outside it are blocked like any other ineligible student.
  - **Step 1, evidence of skill.** The company sets the bar per job. Any one of these counts:
    - Plato ranking / readiness above a threshold, with enough activity behind it (so one lucky quiz doesn't count).
    - A **verified external rating** (Codeforces, CodeChef, LeetCode, AtCoder) above a threshold.
    - A **verified competition credential** (ICPC regionals/finals, and similar).
  - **How evidence is verified.** Never trust a typed claim. External ratings are verified by handle ownership (student places a Plato-issued token in their profile bio, we read the public profile) and re-fetched, not typed. Credentials like ICPC are verified by a **Plato admin** from a document or official standings link. Verified evidence is stored with its source, date and method.
  - **Step 2, qualifier test.** Before the Apply button unlocks, the student must pass a **short MCQ qualifier test, taken in the Plato Test App**.
    - Built from the company's role and assessment type, using verified questions first (see Smart Practice), roughly 20 to 30 minutes.
    - Runs under the Phase 7 test rules (server-authoritative timing, autosave, one active session). Integrity measures are stated honestly, never claimed to prevent cheating.
    - Pass mark set per job (default set by Plato). Limited retakes with a cooldown (default 30 days) so it can't be brute-forced.
    - Passing grants a **recommendation pass** for that job, valid for a limited time (default 14 days).
  - **Step 3, apply.** With a valid pass the student can apply. The application is flagged `plato_recommended` and clearly labelled to the company, with the waived criteria, the evidence and the test score shown. **The company decides.** Plato never overrides a company's criteria on its own.
  - **Caps**: the company sets a cap on recommended applicants per job, and each student has a monthly cap on recommended applications.
  - The student sees up front why they qualify, what is waived and what is required. Every pass and recommended application is audit-logged.
  - Tables (design in Phase 7): `external_profiles` (platform, handle, rating, verification method, last fetched), `skill_credentials` (type, document or link, status, reviewer), `qualifier_attempts` (a `tests` row of type `qualifier`, runs on `test_sessions`), `recommendation_passes` (student, job, expires_at, score).
- Ships in two steps: hard eligibility block in Phase 3, recommendation path (evidence + qualifier + pass) at the end of Phase 7, since it needs rankings, readiness data, the question bank, the company side and the Test App.

### Study planner ("Today's work")
The student's daily home. Plato plans the study routine; the student follows it.
- **Transparent from the first moment**: the plan is never hidden from the student. They see it as it is being created, not only after it is final.
  - **Draft first**: when a plan is generated (first roadmap plan, habit, "Plan my prep", replan), it appears as a **draft** the student can read in full before it takes effect. Nothing is applied until they accept. They can edit, remove or reorder items in the draft.
  - **"My plan" page, built as a calendar** (shadcn `calendar`): the student sees the whole month, with a small marker and task count on each day. **Clicking a day opens that day's plan** (side sheet or panel) listing its tasks with topic, time estimate and reason, where the student can tick, move, skip or delete tasks. Week view and a summary of total hours per week, plus what is planned before each deadline, sit alongside. Deadlines, assessments, contests, time off and days with a drafted change are shown on the same calendar.
  - **Clear plan** button, with scope choices: **clear this day**, **clear a date range**, or **clear the whole plan**. A confirmation dialog states exactly what will be removed (for example, "12 tasks, including 1 job prep and 1 daily habit").
    - The student chooses whether habits, job prep and roadmap tasks are cleared or kept. Clearing a job's prep tasks does not withdraw the application.
    - **Undo** is available for 24 hours, and the clear is recorded in plan history.
    - After a clear, the planner **does not regenerate on its own**. It stays empty until the student asks Plato to **build a new plan** (which opens a fresh draft), so a clear is never silently reversed.
    - Cleared tasks are not counted as missed and do not trigger the 2-missed-days replan.
  - **Every task says why it is there**: for example "weak topic from your last quiz", "needed for TCS NQT on 12 Dec", "your daily DSA habit", "roadmap milestone 3". The student can always see the reason.
  - **Full history**: every change is visible in a **plan history** (what changed, when, and why, from `plan_revisions`), and any recent change can be undone.
  - Nothing is scheduled behind the student's back. No hidden tasks, no hidden scoring, and the rules that decide the plan are shown in plain language on the page.
- **Setup**: available hours per day, which weekdays, target companies and dates.
- **Source**: the schedule is generated from the **roadmap** (topics and milestones), weak topics, and upcoming deadlines (job deadlines, drives, events).
- **Today's work** is the first thing on the dashboard: a short checklist of today's tasks with time estimates and a progress bar.
- **Mark done**: students tick tasks as done. Tasks linked to an activity (quiz, topic check, mock interview) **auto-complete** when the activity is finished. Offline tasks (reading, watching) are self-marked.
- **Replan**: tasks not done by the end of the student's local day count as missed. A nightly job (and an "I'm behind" button) **replans the learning schedule**: unfinished work carries forward, remaining days are rebalanced, deadlines come first, and the daily hours cap is respected so work never piles up.
- **Controls**: move a task, skip a task (with a reason), change hours or weekdays. Each change triggers a replan.
- **Check-ins (Plato asks, the student answers)**: the planner doesn't only replan silently, it asks the student what they want for their prep journey, then applies the answers.
  - **When it asks** (in-app prompt in a dialog or sheet, plus optional notification): **when the student starts a roadmap** ("Do you want to add anything else to this?"), after **2 consecutive days of missed tasks**, a **weekly check-in** (default Sunday evening, student's local time), after a **mock interview**, when a **new deadline, drive or contest** appears that matches the student's targets, and when a target date gets close.
  - **Missed-task check-in** ("You missed 3 tasks, what happened?"): quick options such as *no time, too hard, not interested, sick or on a break, something else*. The planner reacts by rule: reduce daily hours, split or swap in easier tasks, push low-priority topics later, or **pause the plan** (no missed-task penalty while paused).
  - **Weekly check-in** ("What do you want to add this week?"): add or change a **target company or role**, add a **topic or skill** (picked from the topic list, or typed and matched to topic IDs which the student confirms), change hours or weekdays, add an **upcoming exam, interview or contest**, or mark something as already known. Each answer becomes tasks or settings and triggers a replan.
  - **The student always confirms** before the plan changes: Plato shows a short "here is what will change" preview with accept and undo. AI may help word the questions and map typed topics to topic IDs, but **the rules decide the schedule**.
  - **Not naggy**: at most one prompt per day, snooze option, and a setting to turn check-ins down to weekly-only or off.
  - Every check-in and its outcome is stored, and shows up in `plan_revisions` as the reason for the replan.
- **Recurring habits** (the student adds their own daily or weekly goals on top of the roadmap).
  - Example: the student starts a roadmap, Plato asks "Want to add anything else?", the student says "DSA, one question a day". Plato creates a **habit**: topic `dsa`, 1 question, every day, about 30 minutes (estimate editable).
  - Each day the habit appears in **Today's work** as a normal task ("Solve 1 DSA question"). The student ticks it when done. If the practice happens on Plato (a web quiz or practice question), it **auto-completes**.
  - The student can set cadence (daily, weekdays only, custom days), quantity, start and end date, and can pause, edit or delete the habit any time.
  - **Missed habit rule**: a missed day is **not carried forward** (a missed daily question never becomes three the next day), it is simply marked `missed`. After **2 missed days in a row**, the planner replans and asks the student (check-in): *keep as is*, *reduce* (for example every other day or weekdays only), *move to a different time or day*, or *pause*. The rules apply the answer, the student previews and confirms.
  - Habit ticks are **self-marked**, so they earn **no XP and do not count toward the public streak** (no farming). The student sees a **private habit streak** that is never shown on leaderboards. A habit linked to verified Plato activity (a quiz or practice set) earns XP like any other activity, under the daily caps.
  - Habits take part in the daily hours cap and the replan like any other task, with roadmap and deadline work taking priority if time is short.
- **"Plan my prep" button (job and event prep)**: on any job page, on the application confirmation, and on events, drives and contests, the student can press **Plan my prep**. Plato builds a prep plan for that target and fits it into the schedule.
  - **Inputs**: the job's role and assessment type, the deadline or assessment date, the student's roadmap progress, weak topics, available hours, and existing tasks and habits. The role-to-topics mapping comes from `prep_templates` (maintained by Plato, optionally refined by the company's job settings), mapped to topic IDs.
  - **Output**: a time-boxed block that finishes **before** the deadline or assessment date: weak topics first, then practice quizzes, a mock interview, and the qualifier test if the job needs one. Tasks are tagged with the job (`job_id`).
  - **Feasibility check**: if there isn't enough time ("needs about 12h, you have 8h before the deadline"), Plato says so plainly and offers options: add hours, trim scope, or prep for the essentials only. No false promises.
  - **Preview and confirm**: the student sees what will be added and what will move (for example, roadmap lessons pushed later), then accepts or cancels. Deadlines take priority, the daily hours cap is respected, and habits stay unless they must be reduced, in which case Plato asks first.
  - **Stays in sync**: when the application moves to the `Assessment` stage with a date, the prep re-targets that date. If the application is `Rejected` or the student withdraws, Plato offers to remove the remaining prep tasks. If the student applies to several jobs, prep is merged, deadline-first, and shared topics aren't counted twice.
  - The plan is rule-based. AI may explain why a topic is included. Labelled clearly, and never promised to match what the real test will contain.
- **Time off ("I can't study tomorrow, I'm going on holiday")**: the student can tell the planner they're unavailable.
  - **How**: an **"I'm away"** button on Today's work, or by typing it in plain words ("no study tomorrow", "away 3 to 7 Dec"). AI only turns the text into dates, and the student **confirms the dates** before anything changes.
  - **Options**: a full day off or a few days, a date range, or **reduced hours** for those days. Optional reason. Can be edited or cancelled any time, and can be set in advance.
  - **Replan**: tasks on those days move to the remaining days, deadlines come first, the daily hours cap is respected, and the usual preview and confirm applies. If a deadline or assessment is close, Plato warns plainly ("you'll have 4h less before your assessment on 10 Dec") and offers options (trim scope, add hours on other days, prep essentials only).
  - **No penalty**: days off are **not counted as missed**. Habits pause for those days and the 2-missed-days replan rule does not trigger. The private habit streak is kept.
  - **Welcome back**: on return, the plan eases back in with a lighter first day, then a short check-in.
  - **Public XP streak**: it comes only from verified activity, so time off does not extend it. Whether to add limited "streak freezes" is an open question (see section 5).
  - Planned time off also shows on the **placement calendar**.
- **Plan-change notifications**: the student is always told when their schedule changes.
  - **Triggers**: nightly or "I'm behind" replans, habit adjustments, a job prep plan created or updated, a deadline or assessment date that moved, and a plan pause or resume.
  - **Content**: a short summary (what moved, what was added or dropped, and why) with **View** and **Undo** buttons. Undo works for 24 hours.
  - **One notification per replan**, not one per task. A nightly replan that changes nothing meaningful sends nothing.
  - In-app by default, email optional. Controlled under a `planner` category in `notification_preferences`.
- **Deterministic**: the scheduler is rule-based. AI may explain or suggest, never decides the schedule.
- **No farming**: XP comes only from verified activity, never from ticking a box.
- **Tables** (design in Phase 5): `study_plans`, `study_habits` (student, topic_id, title, cadence, quantity, est_minutes, start_date, end_date, status `active/paused/ended`), `planner_time_off` (student, start_date, end_date, hours_cap_override, reason, status), `prep_templates` (role, assessment_type, topic_ids, est_hours), `study_tasks` (topic_id, source `roadmap/deadline/habit/suggestion/job_prep`, habit_id, job_id, due_date, est_minutes, status `pending/done/skipped/missed`, linked_activity), `plan_revisions` (why a replan happened), `planner_checkins` (trigger, questions, answers, resulting changes, snoozed_until).
- Ships with the Roadmap in Phase 5. Until then the dashboard shows a placeholder.

### Mock interview suggestions (the only post-interview feature)
- After each **mock interview**, Plato shows suggestions: weak topics, what to practise next, recommended quizzes or roadmap lessons.
- Accepted suggestions are added to **Today's work** as tasks (tagged to topic IDs) and the planner rebalances.
- Labelled **AI-generated**.
- **Not building**: logging, reporting or analysing real interviews. Plato cannot see what happened in a real interview, so it does not pretend to. No real-interview feedback forms or experience sharing.

### Gamification
- XP is an **append-only ledger**. Totals, levels and leaderboards are derived.
- Daily XP caps per activity type, enforced server-side. Bonus XP only for real improvement. No XP just for registering.
- A streak counts any qualifying activity (quiz, interview, roadmap lesson) in the student's local day.
- **Seeing other people's streaks and ranks**:
  - Leaderboards: **Overall, Weekly, Org-wise, and Following**, each with tabs for **XP** and **Current streak / Longest streak**.
  - Tapping a student opens a small **public profile card**: display name, avatar, level, XP, current and longest streak, and badges. **No academics, contact details or college unless it is the org-wise board.**
  - Students can **follow** others; the Following tab shows friends' streaks and ranks.
  - **Privacy**: `show_on_leaderboards` setting, default on, showing display name and avatar only. Turning it off hides the student from boards and cards but keeps their own rank visible to them.
  - Rankings are derived from `xp_ledger` (nothing stored twice) and use the student's local day for streaks.
- **Skill badges** (decided 2026-11-27): a catalogue of skill badges (for example DSA fundamentals, CS core, Python for data, Cloud fundamentals, Containers and Kubernetes), each earned by passing a timed MCQ badge test. Students **apply on the web** (Badges page shows readiness from related topic checks); **the badge test itself runs in the Plato Test App (Phase 7)**, like every scored MCQ test. Results come only from the server (students can apply or withdraw, never mark a badge passed).
- **Coding profiles** (decided 2026-11-27, pulled forward from Phase 7): students link LeetCode and GitHub. **Verify first**: stats are shown only after the student proves ownership by placing a Plato code in the account's public bio; only trusted server code may mark a profile verified or store stats. One verified owner per external account. These verified profiles are the evidence source for Plato recommendations later.

### AI rules
- Questions carry `source` (`verified` | `ai_generated`) and a validation status. Generated answers must be validated before use.
- Interview scores are labelled **AI-generated**. Never promise predicted questions will appear in a real test.
- Readiness score is never presented as a guarantee of selection. Formula is transparent, fixed default weights first, org-configurable in P2.
- Do not scrape company questions. Source verified questions via admin-curated or reviewed student submissions.

---

## 2. Folder structure

```
src/
  app/
    (public)/        # landing page
    (auth)/          # login, signup, role pick
    (student)/  (org)/  (company)/  (admin)/
  modules/
    identity/  student/  org/  company/
    events/  recruitment/  gamification/
    roadmap/  interviews/  quizzes/
    tests/           # tests, contests, sessions, grading
    ai/
  lib/               # supabase clients, auth guards, utils
apps/
  test-app/          # Plato Test App (Windows desktop, Phase 7)
packages/
  shared/            # zod schemas and types shared by web and test app
supabase/
  migrations/        # source of truth for schema + RLS
```

**Module rules:** each module exposes a service API; other modules call it and never touch another module's tables. Server actions validate input, check auth, call the service.

---

## 3. Data model

### Identity and orgs
| Table | Key columns |
|---|---|
| `profiles` | id (= auth.users.id), account_type, display_name, avatar_url, timezone, created_at |
| `organizations` | id, name, official_email, registration_details, contact_person, status (`pending/approved/rejected/suspended`), rejection_reason, created_by, verified_by, verified_at |
| `companies` | same shape as organizations plus website, email_domain |
| `org_members` | user_id, organization_id, role (`registrar/placement_officer`), unique(user_id) |
| `company_members` | user_id, company_id, role (`admin/recruiter`) |

### Student
| Table | Key columns |
|---|---|
| `student_profiles` (editable) | user_id, phone, contact_email, skills, domain_interests, links (github/linkedin/portfolio), resume_path, career_prefs |
| `student_academics` (locked) | id, user_id (nullable), organization_id (nullable), legal_name, usn, email, department, graduation_date, cgpa, backlogs, status (`invited/self_reported/pending/verified`), verified_by, verified_by_type, verified_at |
| `student_affiliations` | student_id, organization_id, status (`active/graduated/ended`), graduated_at, ended_reason, started_at |
| `student_join_codes` | id, academic_record_id, organization_id, code_hash, expires_at, used_at, used_by, attempt_count, revoked_at |
| `student_target_companies` | student_id, company_name/company_id, role, assessment type |
| `student_consents` | student_id, grantee (company/org), scope, granted_at, revoked_at |
| `verification_documents` | student_id, doc_type, storage_path (private bucket), status, reviewer, reviewed_at, rejection_reason |

### Cross-cutting
| Table | Purpose |
|---|---|
| `audit_log` | actor, actor_type, action, entity, before/after, reason, ip, created_at. Append-only |
| `topics` | Stable taxonomy IDs like `dsa.recursion`, with domain and parent. Shared by roadmap, quizzes, interviews |
| `xp_ledger` | user_id, activity_type, points, ref, day (local), created_at. Append-only |

### Later phases (design when reached)
`events`, `event_registrations`, `event_results`, `jobs`, `applications`, `roadmaps`, `roadmap_progress`, `questions` (+ pgvector embeddings), `quiz_attempts`, `interview_sessions`, `readiness_scores`, `notifications`, `notification_preferences`, `calendar_items`, `assigned_actions` (college-assigned practice), `resumes`, `test_sessions` (server-side start/deadline, autosaved answers), `communication_feedback` (per-session communication metrics), `org_visibility_settings` (talent_map_visibility), and the analytics views `org_talent_stats`, `talent_by_skill`, `talent_trends`, `platform_stats`.

### RLS helper functions (write once, reuse everywhere)
`is_platform_admin()`, `is_org_staff_of(org_id)`, `is_org_registrar_of(org_id)`, `is_company_staff_of(company_id)`, `has_consent(student_id, grantee, scope)`.

### Key RLS rules
- `student_academics` write: affiliated student, only a registrar of their active org. Independent student, only `platform_admin`. Placement officers read-only. Students read-only on their own.
- Org/company write policies require `status = 'approved'`.
- Account type on signup comes from metadata but **never allows `platform_admin`**.

---

## 4. Build phases

Each task: do it, test it, commit. Stop at the end of each phase and wait for review.

### Phase 0: Setup
- [ ] Create Next.js project (TS, Tailwind, App Router, src dir), init shadcn/ui (via shadcn MCP), set up the theme tokens and light/dark mode from "Design system and theme", install `@supabase/supabase-js @supabase/ssr zod recharts`.
- [ ] Create Supabase project (Mumbai), `supabase init`, `supabase link`.
- [ ] Create folder structure above.
- [ ] Supabase client helpers (browser, server, middleware), env var template, generated DB types script.
- [ ] Auth guard helpers by account type and approval status.

### Phase 1: Foundation migration
- [ ] Enums, `profiles` + signup trigger, `organizations`, `companies`, `org_members`, `company_members`.
- [ ] `audit_log`, RLS helper functions, RLS on every table.
- [ ] Verify: a user cannot self-assign `platform_admin`; unapproved org cannot write.

### Phase 2: Landing page + join flows + admin queue
- [ ] Public `/`: hero with three join buttons (Student / College / Company), features by audience, how it works (Join, Get verified, Prepare/Recruit), footer.
- [ ] Signup/login (email + Google). Role chosen at signup.
- [ ] Org and company request forms (after login), "pending verification" screen with status and rejection reason, resubmit on rejection.
- [ ] `(admin)/` verification queue with tabs: Organization requests, Company requests, Independent student documents. Approve/reject with reason. Every decision audit-logged.
- [ ] On org approval: invite first registrar. On company approval: link account.
- [ ] Admin accounts created manually, MFA required.

### Phase 3: Student P0
Build in this order, each with real DB:
1. **Auth + onboarding**: career domain, target companies (multiple allowed).
2. **My Profile**: editable section, locked academics with verification badge, join-code redemption, independent document upload.
3. **Events**: browse, filter, register/cancel, participant count, results. For MCQ-based events, **Join** opens the Plato Test App (wired up in Phase 7). For **mock-session events**, **Join** opens the mock interview in the web app. Until then, organizers upload results manually.
4. **Recruitment**: listings, eligibility check (CGPA, department, year, backlogs), apply with resume (apply only if verified), status pipeline `Applied → Shortlisted → Assessment → Interview → Selected/Rejected`. Each job page has a **Plan my prep** button (placeholder until Phase 5).
5. **XP + Leaderboard**: ledger, levels, streaks, daily caps. Boards: overall, weekly, org-wise, following, with XP and streak tabs. Public profile cards, follow, and the leaderboard privacy setting.
6. **Dashboard** (sidebar layout): **Today's work** card first, then eligibility and applications, upcoming deadlines, XP and streak. Planner widgets are placeholders until Phase 5.
7. **Notifications**: in-app and email for deadlines, application status changes, invites, verification results, and planner changes (Phase 5). User-level preferences.
8. **Placement calendar**: one view of events, job deadlines, drives and scheduled assessments, with reminders.

### Phase 4: Registrar tools (pulled forward from P2)
- [ ] Bulk CSV upload with validation and per-row error report.
- [ ] Code generation + email send (Resend), resend/revoke/regenerate, redeemed vs waiting view.
- [ ] Verification queue, change history, mandatory reason for post-verification edits.
- [ ] Staff management (registrar invites/removes registrars and placement officers).
- [ ] Graduation cron job.

### Phase 5: P1 modules
Order: **Career Roadmap + Study Planner → Mock Interviews (with post-interview suggestions) → Aptitude Quizzes → Smart Practice**.
- **Study Planner**: built right after the roadmap, as specified in section 1: plan generation, Today's work, mark done, auto-complete, nightly replan, "I'm behind" button, check-in prompts (missed-task and weekly), and the full **My plan** page with draft preview and plan history.
- **Roadmap**: Tech domain first (Consulting and Legal need domain experts). **Four tech roadmaps** (decided 2026-11-27): Software engineering, AI/ML engineer, Cloud engineer, DevOps engineer. Shown as a **visual path** (milestones → topic nodes) with "what to learn" subtopics and free resources per topic; topics can be optional. Students **mark topics learned themselves (no XP)**; the lightweight **topic check is optional ("test yourself")** and is the only way to earn roadmap XP. Topics are shared across roadmaps, so progress carries over. Completion %, adapts from checks, interviews and quizzes via shared topic IDs.
- **Mock Interviews**: start any time, text first (voice later), types technical/HR/behavioral/domain/resume/company, per-question scores, strengths/weaknesses, history, feedback tagged to topic IDs, labelled AI-generated, **post-interview suggestions that feed Today's work**.
- **Aptitude Quizzes** (web, practice only; scored tests run in the Test App): always open, no schedule or registration, pick topic + difficulty, unlimited retakes, `quiz_attempts` stored, prefer unseen questions, topic-wise results with explanations.
- **Smart Practice**: company + role + assessment + difficulty, verified questions first then AI-generated, validated answers, adaptive next quiz from weak topics, multiple target companies.

### Phase 6: P2 modules
- **Plato admin analytics (visual)**: platform-wide dashboard for the Plato team. Growth (students, colleges, companies over time), **verification funnel** (requests, approved, rejected, time to decide), affiliated vs independent students, **college health** (activation rate: invited vs redeemed codes, active users, readiness average), **company activity** (jobs posted, applicants, assessments, selections), contest participation and completion, and a state-level map of colleges and students. A **supply and demand view** shows which skills, departments and regions have more talent than openings (and the reverse), so Plato knows which colleges to onboard and which companies to approach. Admin sees individual records only where the verification and support flows already allow it, and every drill-down is audit-logged.
- **Admin contest tools** (in `(admin)`): create, schedule, recur, edit and cancel platform contests (weekly coding challenge, weekly mock session). See "Contests and assessments".
- **Organization dashboard**: overview, readiness analytics by year/department, filters, events, announcements.
- **Readiness score**: fixed documented weights first (DSA, aptitude, fundamentals, interviews, communication, skills, roadmap), then org-configurable.
- **Company dashboard**: job posting (including allowed colleges and the Plato recommendation settings: waivable criteria, evidence bar, qualifier pass mark, caps), applicants, pipeline, consent-based candidate discovery.
- **Talent map (company dashboard, visual)**: shows a company **where good recruits are**, so they can decide which colleges to target and which jobs to open.
  - **Organization view**: a ranked table plus charts of participating colleges by number of verified active students, average readiness score, share above the company's readiness bar, and top skills. Filter by department, graduation year, skill, domain and city or state. Includes a **map of India** (state level) and a **"best fit for this job"** view that scores colleges against the job's criteria (CGPA, backlogs, department, year) using verified data only.
  - **Independent students** appear as one aggregated group (not tied to a college).
  - **Trends**: readiness over time, contest participation, and top-performer counts per college, so a company can see who is improving.
  - **Drill-down**: from a college or group, the company sees only aggregates plus a **"candidates who consented to you"** list (consent-based discovery). No name, email or academics for non-consenting students.
  - **Colleges control visibility**: each org chooses whether it appears in company-facing insights (`talent_map_visibility`: `hidden | summary | full`, default `summary`). Colleges see exactly what companies can see about them. Graduated and `ended` students count only in historical stats, never in "active" counts.
  - Every figure is labelled with its basis (verified data, date refreshed) and is never presented as a guarantee of hiring quality. Plato-ranked or "recommended" labels follow the Plato recommendation rules in section 1.
  - Built from **DB views / materialized views** (`org_talent_stats`, `talent_by_skill`, `talent_trends`) refreshed by pg_cron. Companies get read access only to these views via RLS, never to the underlying student tables. Charts use Recharts with `--chart-*` tokens, and the map uses a lightweight state-level SVG.

- **Contests and assessments (authoring on web)**:
  - **Two kinds of contest**, both created and managed on the web:
    - **MCQ contest** (company assessment, college contest, weekly coding challenge, qualifier): taken in the **Test App**. "Coding challenge" here means an MCQ test on coding and CS topics (output prediction, debugging, complexity, DSA concepts). There is **no code editor or code execution** in this plan; confirm before adding one.
    - **Mock session contest** (for example, the weekly mock session): taken in the **web app** as a regular mock interview inside a fixed window. Scores are AI-generated, shown after the window closes, and there is no proctoring (state this honestly to students and organizers).
  - **Plato admins** (in `(admin)`) create and manage **platform contests open to all students**: weekly coding challenge, weekly mock session, special events. Pick type, question set or interview type, window, duration, eligibility, XP rewards. Can **schedule recurring weekly contests**: a template auto-creates next week's contest (pg_cron), with an admin able to edit, cancel or skip a week. Every create, edit and cancel is audit-logged.
  - **College placement officers** (approved orgs) create **college contests and assessments** for their own students, including **their own weekly contests and mock sessions**: pick type, question set, window, duration, recurrence and eligible group (whole college, department, year or a hand-picked list). Visible only to their students.
  - **Companies** create **assessments** for applicants, which become the `Assessment` stage in the pipeline (MCQ, Test App).
  - Students register on the web. MCQ contests run in the Test App (Phase 7), mock sessions run on the web. Results and leaderboards show on the web, after the window closes.
  - Shared model: an `events` row has `kind` (`mcq_contest | mock_session | other`), `owner_type` (`platform | org | company`), `owner_id`, `recurrence` (nullable), window and eligibility. MCQ contests link to a `tests` row. Mock sessions link to `interview_sessions`.
- **Minimal job posting for approved companies** (or admin-seeded jobs) must exist by Phase 3 step 4, otherwise Recruitment launches empty.
- **Suggested actions for colleges**: beyond "who is weak", a placement officer can assign a recommended event or practice set to a group of students in one click.

### Phase 7: Plato Test App (Windows desktop) + recommendation path
A separate Windows desktop app **only for conducting MCQ tests**. Built after the web platform is stable. Mock interviews are **not** part of it.

**What runs in it**
- Company assessments, college contests, **weekly contests** (including Plato's weekly coding challenge), the Plato qualifier test, and **skill badge tests** (students apply on the web from Phase 5). All MCQ.
- **Not in it**: practice quizzes (aptitude, Smart Practice), which stay on the web and feed Today's work. **Mock interviews and weekly mock sessions** also stay on the web.

**Stack and approach**
- **Electron + TypeScript** (best control over fullscreen and window behavior), sharing zod schemas with the web app through `packages/shared`.
- Login through the system browser (OAuth with PKCE) with the same Supabase Auth. No passwords handled in the app.
- Web **Join** button opens the app with a deep link (`plato://test/<id>`).
- Code-signed installer, auto-update, and a **minimum app version** enforced by the server (old versions can't start a test).

**Test rules**
- **Server-authoritative timing**: the server records start time and deadline. The on-screen timer is cosmetic.
- Questions are sent only after the session starts. **Correct answers never leave the server.** Grading is server-side.
- Answers autosave. A dropped connection or app restart resumes the same session. Submissions are idempotent.
- One active session per user. Randomized question and option order.
- Integrity measures, stated honestly to students: fullscreen mode, app/window-switch detection logged as flags, copy-paste disabled. Flags are shown to the organizer, who decides. Do not claim these make cheating impossible.
- Weekly and college contests (created by Plato admins or placement officers) run in a fixed window. Rankings appear after the window closes (no live leaderboard).
- Results feed `quiz_attempts` / event results, the XP ledger (with daily caps), contest leaderboards and, for company assessments, the application pipeline.

**Tables**: `tests` (type `company_assessment | college_contest | weekly_contest | qualifier`, owner_type `platform | org | company`, owner_id, window, duration, recurrence, config), `test_questions`, `test_sessions` (start, deadline, status, flags), `test_answers`, `test_results`.

**Plato recommendation path (final step of this phase)**: evidence verification, qualifier test in the Test App, recommendation pass, flagged applications, as specified in section 1.

---

### Phase 8: Voice mock interviews (web, later)
Same web app, using the browser microphone. Not part of the Test App.

**AI mock interview for communication skills**
- Voice-first using the browser microphone: the student speaks, speech-to-text transcribes, the AI asks follow-ups, and the student gets feedback. Text mode remains available.
- Communication-focused feedback: clarity and structure of answers, relevance, filler words, pace, pauses, vocabulary, confidence cues from delivery, and concrete suggestions for improvement.
- Progress over time: communication score trend, repeated weak patterns (for example, long rambling answers), and recommended practice drills.
- Interview types: HR, behavioral, self-introduction, group-discussion practice prompts, plus the technical and company-specific types from Phase 5.
- All scores are labelled **AI-generated**, with a short note on how they are calculated. No score is presented as a hiring judgment.
- **Privacy**: audio is processed for transcription and then deleted by default. Keeping recordings is opt-in, with retention limits and deletion on request (DPDP). Tell students plainly what is stored.
- Cost controls: per-user daily session limits, caching, a transcript-first evaluation pipeline, and a monthly budget alarm.
- Feedback is tagged to topic IDs (for example `comm.structure`, `comm.fluency`) so the roadmap and readiness score can use it. Organizations see communication results only for active students, or with consent.

---

## 5. Open items (defaults apply unless changed)

| Item | Default |
|---|---|
| Domain / email provider | Resend; need a domain for sending and OAuth |
| Under-18 users | Assume all 18+; confirm (otherwise parental consent needed) |
| Pilot college | Get a real sample CSV early; real data is messier than the spec |
| LLM provider and budget | Decide before Phase 5; drives caching and rate limits |
| Verified question sourcing | Admin-curated plus reviewed student submissions |
| XP values and caps | Start table to be proposed in Phase 3 step 5, tune later |
| Streak freezes | Not in v1: time off does not protect the public streak. Decide later whether to add limited freezes |
| Resume | PDF upload only (size limit), no AI parsing yet |
| Design | Default theme in section 1 ("Design system and theme"); swap tokens if a logo, brand colors or Figma are provided |

| Resume builder | Simple template-based builder (PDF export) in Phase 5 or later, since applying needs a decent resume |
| Speech-to-text provider (Phase 8) | Decide with the LLM provider; must handle Indian English accents well |

**Not building:** real-interview reporting or debriefs, typed-in unverified skill claims counting as evidence, scraping company questions, any feature not listed in the phases above.

**Deferred:** team events, scored group-discussion AI, **live in-contest leaderboards**, payments, paid tiers, recruiter roles, macOS/Linux versions of the Test App. Voice interviews are planned for Phase 8. **Native mobile app is out of scope** (the website itself is responsive and works on mobile browsers).

---

## 6. Instructions for Claude Code

- Work one phase at a time. At the end of each phase, summarize what was done and what to verify, then wait.
- Schema changes go only through new files in `supabase/migrations/`. Never edit the database by hand.
- Enable RLS on every new table in the same migration that creates it. Write policy tests for any sensitive rule (academics writes, consent, join-code redemption).
- Never expose the service-role key to the client.
- Never log or store plain join codes. Hash only.
- Keep modules separate and follow the module rules above.
- Use the shadcn MCP for all UI work. Dashboards use the sidebar layout, never a top navbar.
- Ask before changing any decision in section 1.
