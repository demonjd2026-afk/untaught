"use client";
import { useState } from "react";
import { bill } from "@/lib/pricing";

const dong = (n: number) => `${Math.round(n).toLocaleString("en")} ₫`;

export function Calculator() {
  const [students, setStudents] = useState(150);
  const [fee, setFee] = useState(800_000);
  const b = bill(students, fee);
  return (
    <div className="calc">
      <div className="calc-in">
        <label><span>Students <b>{students}</b></span>
          <input type="range" min={10} max={1000} step={10} value={students} onChange={(e) => setStudents(Number(e.target.value))} />
        </label>
        <label><span>Monthly fee for one subject <b>{dong(fee)}</b></span>
          <input type="range" min={200_000} max={3_000_000} step={50_000} value={fee} onChange={(e) => setFee(Number(e.target.value))} />
        </label>
      </div>
      <div className="calc-out" aria-live="polite">
        <p><b>{b.monthly ? dong(b.monthly) : "Free"}</b> a month{b.monthly > 0 && `, or ${(100 * b.share).toFixed(1)}% of fees`}</p>
        <p>{b.monthly
          ? `It pays for itself if ${b.breakEven === 1 ? "one family stays" : `${b.breakEven} families stay`} one month longer than ${b.breakEven === 1 ? "it" : "they"} would have.`
          : "One small group costs nothing."}</p>
      </div>
    </div>
  );
}
