# Untaught

[![CI](https://github.com/demonjd2026-afk/untaught/actions/workflows/ci.yml/badge.svg)](https://github.com/demonjd2026-afk/untaught/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-5b34c4.svg)](LICENSE)
![Node 22+](https://img.shields.io/badge/node-22%2B-c26a00.svg)

**Same grades. Did the teaching do it?** [Try the puzzle](https://untaught-pied.vercel.app)

Parents pay for tutoring and get a report showing that grades went up. But children also improve at school and as they grow older, so rising grades do not show that the tutoring worked.

Untaught compares the skills a class has been taught with the skills it has not reached yet. School and age lift both groups. If only the taught skills pull ahead, the lessons are the likely cause.

## How it works

1. The centre lists 4 to 10 skills and any that must come first.
2. Untaught checks whether the plan could prove anything, and refuses it if not.
3. It draws a random teaching order and records a fingerprint of the plan.
4. Short quizzes cover every skill, including those not taught yet.
5. A randomisation test gives one of three verdicts: worked, no useful gain, or not proven.
6. A teacher approves each parent report, in English or Vietnamese.

In a live class, students answer on their phones and parents can check when the order was locked.

## Measured results

All figures come from **simulated classes** (`npm run eval`). They describe the method, not any real centre.

| Classes of 20 students | Before-and-after report | Untaught |
|---|---|---|
| Centre teaches nothing: called a success | 99.7% | 2.8% |
| Lessons add 20 points: called a success | 100% | 81.5% |
| Lessons add 10 points: called a success | 100% | 31.5% |

A live class of 20 with the sample plan finds a 20-point gain 77.2% of the time with 24 questions per quiz, 67.7% with 16 and 48.2% with 8. The 8-question version is for demos.

Small gains are usually missed and reported as "not proven". Full output: [`eval/results.json`](eval/results.json).

When the simulated classes were made messier, false claims stayed between 1.7% and 2.9%, but real gains got harder to find: 60% of 20-point gains when a third of the learning leaks into untaught skills, and 32% when school teaches most of the same skills. The [Method page](https://untaught-pied.vercel.app/method) has the full table.

## What is new, and what is not

The statistics are established: multiple-baseline designs date from 1968 and randomisation tests are older still. WhatWorked Teachers already helps schools run small trials that compare students with students.

Untaught compares skills with skills inside one class, so no child is left out of the teaching. We searched for a product that gives tutoring centres and parents this check, and did not find one. That search was short and does not prove none exists.

## Architecture

![Architecture of Untaught](docs/architecture.png)

## Run it

Needs Node 22 or later.

```bash
git clone https://github.com/demonjd2026-afk/untaught.git
cd untaught
npm ci
npm run dev      # http://localhost:3000
npm test
npm run eval     # about 2 minutes
```

The puzzle, simulator and method page need no account, key or database.

Live classes need Postgres. Copy `.env.example` to `.env.local` and set `DATABASE_URL`. Tables are created on first use.

## Code map

| Folder | What it does |
|---|---|
| `engine/` | Teaching orders, the test and verdict, student summaries, simulation. No dependencies. |
| `eval/` | Measures false claims, detection and range accuracy |
| `engine/questions.ts` | Question bank with exact marking |
| `lib/server/`, `app/api/` | Live classes: storage, access checks, locking, marking |
| `lib/` | Score files, report wording, demo classes |
| `app/`, `components/` | The website. `Stage.tsx` draws the 3D boxes from engine output, and flat bars replace them where WebGL 2 is missing. |
| `tests/` | Includes a slow, separately written version of the test that must agree with the fast one |

## Where it stops

- It refuses plans with fewer than 40 possible teaching orders.
- It says "not proven" when luck could explain the gap.
- It never says the lessons caused one child's progress.
- Reports are marked as drafts until a teacher approves them.

## Business model

Tutoring centres pay a monthly fee for each student: a proposed 12,000 ₫, with one group of up to 20 students free. The first buyers are good maths centres that want proof parents can check. Nothing can be bought yet. See `/pricing`.

## Known limits

- It has not been tried with real students.
- If learning one skill lifts another, the measured gap is smaller than the real effect.
- In the simulator, the plan and redraw count live in the browser. In live classes the server records them, but a centre could still start several classes and share only one.
- Live classes offer one fixed set of eight Grade 7 maths skills.
- The Vietnamese wording has not been checked by a native speaker.

## Security

| Threat | What stops it |
|---|---|
| Teacher redraws until the order suits them | Every draw is logged with a fingerprint and time on a public page, and the order locks when quiz 1 opens |
| Teacher stops early on a good result | The server withholds all scores until the last quiz closes |
| Student finds answers in the page | Questions are built and marked on the server, and answers are never sent |
| Students copy each other | Each student gets different numbers |
| Someone opens another class or student | Random 192-bit keys, stored only as hashes and checked on every call |
| Guessing codes or flooding | Per-address limits stored in the database |
| Database injection | Every value is passed as a parameter |
| Script injection | React escapes all text, and a content security policy blocks outside scripts, connections and framing |
| Children's data kept too long | Nicknames only, teacher can delete a class, and old classes are removed after 60 days when a new one starts |

Score files uploaded to the simulator are read in the browser and never sent to a server. No AI model is used.

## Credits

Method: Baer, Wolf and Risley (1968) on multiple-baseline designs; Edgington, and Levin, Ferron and Gafurov (2014), on randomisation tests.
Software: Next.js, React, Three.js, React Three Fiber, Drei, Motion, node-postgres and uqr (MIT). Fonts: Playwrite Việt Nam and Be Vietnam Pro (SIL Open Font License).

Built for the Agora Edtech Sprint (HCM), 22 to 28 December 2026. No code existed before the event.
