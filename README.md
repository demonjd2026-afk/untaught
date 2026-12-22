# Untaught

[![CI](https://github.com/demonjd2026-afk/untaught/actions/workflows/ci.yml/badge.svg)](https://github.com/demonjd2026-afk/untaught/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-5b34c4.svg)](LICENSE)
![Node 22+](https://img.shields.io/badge/node-22%2B-c26a00.svg)

**Same grades. Did the teaching do it?**

Parents pay for tutoring and get a report showing that grades went up. But children also improve at school and as they grow older, so rising grades do not show that the tutoring worked.

Untaught compares the skills a class has been taught with the skills it has not reached yet. School and age lift both groups. If only the taught skills pull ahead, the lessons are the likely cause.

## How it works

1. The centre lists 4 to 10 skills and any that must come first.
2. Untaught checks whether the plan could prove anything, and refuses it if not.
3. It draws a random teaching order and records a fingerprint of the plan.
4. Short quizzes cover every skill, including those not taught yet.
5. A randomisation test gives one of three verdicts: worked, no useful gain, or not proven.
6. A teacher approves each parent report, in English or Vietnamese.

## Measured results

All figures come from **simulated classes** (`npm run eval`). They describe the method, not any real centre.

| Classes of 20 students | Before-and-after report | Untaught |
|---|---|---|
| Centre teaches nothing: called a success | 99.7% | 2.8% |
| Lessons add 20 points: called a success | 100% | 81.5% |
| Lessons add 10 points: called a success | 100% | 31.5% |

Small gains are usually missed and reported as "not proven". Full output: [`eval/results.json`](eval/results.json).

## Run it

Needs Node 22 or later.

```bash
git clone https://github.com/demonjd2026-afk/untaught.git
cd untaught
npm ci
npm run dev      # http://localhost:3000
npm test
npm run eval     # about 70 seconds
```

No account, key or database is needed.

## Code map

| Folder | What it does |
|---|---|
| `engine/` | Teaching orders, the test and verdict, student summaries, simulation. No dependencies. |
| `eval/` | Measures false claims, detection and range accuracy |
| `lib/` | Score files, report wording, demo classes |
| `app/`, `components/` | The website. `Stage.tsx` draws the 3D boxes from engine output, and flat bars replace them where WebGL 2 is missing. |
| `tests/` | Includes a slow, separately written version of the test that must agree with the fast one |

## Where it stops

- It refuses plans with fewer than 40 possible teaching orders.
- It says "not proven" when luck could explain the gap.
- It never says the lessons caused one child's progress.
- Reports are marked as drafts until a teacher approves them.

## Known limits

- It has not been tried with real students.
- If learning one skill lifts another, the measured gap is smaller than the real effect.
- The plan fingerprint and the count of redraws live in the browser, so a centre could reset them.
- The Vietnamese wording has not been checked by a native speaker.

## Security

Scores are read in the browser and never sent to a server. Uploaded files are size-limited and checked cell by cell. The site sends a content security policy that blocks outside scripts, connections and framing.

## Credits

Method: Baer, Wolf and Risley (1968) on multiple-baseline designs; Edgington, and Levin, Ferron and Gafurov (2014), on randomisation tests.
Software: Next.js, React, Three.js, React Three Fiber, Drei and Motion (MIT). Fonts: Playwrite Việt Nam and Be Vietnam Pro (SIL Open Font License).

Built for the Agora Edtech Sprint (HCM), 22 to 28 December 2026. No code existed before the event.
