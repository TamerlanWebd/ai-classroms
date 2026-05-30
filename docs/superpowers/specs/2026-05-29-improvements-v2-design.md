# AI-Classroom v2 — Improvements Design

Date: 2026-05-29
Status: Approved

## Goal
Harden and polish the existing AI-Classroom MVP across four areas, delivered in four waves.

## Wave 1 — Reliability & Security
- `zod` validation in all Server Actions (courses, content, submissions, quiz, tutor, keys).
- In-memory token-bucket rate limiting for AI calls and code execution (per user).
- Route-level `error.tsx` boundaries + `loading.tsx` where useful.
- Graceful Piston/AI failure handling (timeouts, provider down) with typed results.

## Wave 2 — UX Polish
- Global toast system (success/error) via a client provider + `useToast` hook.
- Standardized async button loading states.
- Dark mode (cookie-persisted, `class` strategy in Tailwind).
- Mobile responsiveness pass (topbar, course tabs scroll, modals).
- Empty states with icons.

## Wave 3 — Missing Features
- Teacher edit/delete for materials, assignments, announcements, quizzes (with confirm dialog).
- Comments on stream announcements (new `Comment` model).
- Due-date UX: overdue / late-submission badges; student's own submission status on classwork list.
- Notifications: new `Notification` model + bell with unread count (new grade, new assignment).

## Wave 4 — AI Deeper
- Streaming tutor responses (Server-Sent Events / ReadableStream from a route handler).
- Unit tests for CODE assignments: teacher defines test cases (stdin → expected stdout),
  auto-run via Piston, pass/fail summary feeds into AI review and suggested grade.
- Personalized hints in tutor based on the student's past mistakes (recent low-scored submissions).

## Schema additions
- `Comment` (announcementId, authorId, content, createdAt)
- `Notification` (userId, type, message, link, read, createdAt)
- `Assignment.testCases` (JSON: [{ stdin, expectedStdout }])
- `Submission.testResults` (JSON: [{ passed, expected, actual }])

## Non-goals
- Real-time websockets infra (notifications poll on navigation).
- Payment/billing, multi-tenant orgs.

## Approach
Build wave-by-wave; run `tsc`/build after each wave; verify key flows in browser.
