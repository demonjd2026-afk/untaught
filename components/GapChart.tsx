"use client";
import { motion, useReducedMotion } from "motion/react";
import { useId, useState } from "react";
import type { QuizGap } from "@/engine/verdict";

const W = 340;
const ROW = 50;
const L = 14;
const R = 24;
const T = 4;

/** One row per quiz: how far taught skills rose against untaught ones. */
export function GapChart({ gaps, title }: { gaps: QuizGap[]; title: string }) {
  const still = useReducedMotion();
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const all = gaps.flatMap((g) => [g.taught, g.untaught]);
  const max = Math.max(40, Math.ceil(Math.max(...all) / 20) * 20);
  const min = Math.min(0, Math.floor(Math.min(...all) / 20) * 20);
  const x = (v: number) => L + ((v - min) / (max - min)) * (W - L - R);
  const H = T + gaps.length * ROW + 30;
  const ticks: number[] = [];
  for (let v = min; v <= max; v += 20) ticks.push(v);
  const move = (delay: number) => (still ? { duration: 0 } : { duration: 0.7, delay, ease: [0.2, 0.8, 0.2, 1] as const });

  return (
    <figure className="chart">
      <figcaption id={id}>{title}</figcaption>
      <ul className="legend">
        <li><i className="dot taught" />Skills already taught</li>
        <li><i className="dot untaught" />Skills not yet taught</li>
      </ul>
      <div className="plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={id}>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={x(v)} x2={x(v)} y1={T} y2={H - 28} className={v === 0 ? "zero" : "gridline"} />
              <text x={x(v)} y={H - 10} textAnchor="middle" className="tick">{v > 0 ? `+${v}` : v}</text>
            </g>
          ))}
          {gaps.map((g, i) => {
            const y = T + ROW * i + 33;
            const d = 0.15 * i;
            return (
              <g key={g.lessons} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
                <rect x="0" y={y - 33} width={W} height={ROW} className={hover === i ? "row on" : "row"} />
                <text x={x(0) + 8} y={y - 17} className="rowname">After {g.lessons} lessons</text>
                <motion.line y1={y} y2={y} className="join" initial={{ x1: x(g.untaught), x2: x(g.untaught) }} animate={{ x1: x(g.untaught), x2: x(g.taught) }} transition={move(d)} />
                <circle cx={x(g.untaught)} cy={y} r="6" className="untaught ring" />
                <motion.circle cy={y} r="6" className="taught ring" initial={{ cx: x(g.untaught) }} animate={{ cx: x(g.taught) }} transition={move(d)} />
              </g>
            );
          })}
        </svg>
        {hover !== null && (
          <p className="tip" style={{ top: `${((T + ROW * hover) / H) * 100}%` }}>
            Taught {fmt(gaps[hover].taught)}, not yet taught {fmt(gaps[hover].untaught)}
          </p>
        )}
      </div>
      <p className="axis">Points gained since the first quiz</p>
      <details>
        <summary>Show as a table</summary>
        <table>
          <thead><tr><th>Quiz</th><th>Taught</th><th>Not yet taught</th></tr></thead>
          <tbody>
            {gaps.map((g) => (
              <tr key={g.lessons}><td>After {g.lessons} lessons</td><td>{fmt(g.taught)}</td><td>{fmt(g.untaught)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

const fmt = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v))}`;
