"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import results from "@/eval/results.json";
import { call, keep, teacherKey } from "./api";

export function LiveStart({ on }: { on: boolean }) {
  const go = useRouter();
  const [size, setSize] = useState(20);
  const [items, setItems] = useState(3);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const made = await call<{ code: string; key: string }>("/api/live", "", { students: size, itemsPerSkill: items });
      keep.set(teacherKey(made.code), made.key);
      go.push(`/live/${made.code}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The class could not be started.");
      setBusy(false);
    }
  };

  return (
    <div className="work">
      <h1>Live class</h1>
      <p className="lede">Students answer on their phones. Code marks every answer and decides the verdict.</p>
      {!on && <p className="check bad">Live classes are not switched on for this site yet. <a href="/class">Run a simulated class instead.</a></p>}
      <div className="duo">
        <section>
          <h2>I’m the teacher</h2>
          <p>Eight Grade 7 maths skills, taught in a random order, with five short quizzes.</p>
          <label>Students
            <input type="number" min={5} max={60} value={size} onChange={(e) => setSize(Math.min(60, Math.max(5, Math.round(Number(e.target.value)) || 5)))} />
          </label>
          <label>Questions in each quiz
            <select value={items} onChange={(e) => setItems(Number(e.target.value))}>
              <option value={3}>24, for a real class</option><option value={2}>16</option><option value={1}>8, for a quick demo</option>
            </select>
          </label>
          <p className="quiet">With 20 students, this finds a real 20-point gain about {Math.round(results.live[items - 1].finds20)}% of the time in simulation.{items === 1 && " Use it to try the app, not to judge teaching."}</p>
          <button className="main" disabled={!on || busy} onClick={start}>{busy ? "Starting…" : "Start a class"}</button>
          {error && <p className="error" role="alert">{error}</p>}
        </section>
        <section>
          <h2>I’m a student</h2>
          <p>Enter the code your teacher shows you.</p>
          <form onSubmit={(e) => { e.preventDefault(); if (code.length === 6) go.push(`/join/${code}`); }}>
            <label>Class code
              <input className="codein" value={code} maxLength={6} autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
            </label>
            <button className="main" disabled={code.length !== 6}>Join</button>
          </form>
        </section>
      </div>
    </div>
  );
}
