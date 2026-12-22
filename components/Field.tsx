"use client";
import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

/** 400 centres that teach nothing. Lit dots are the ones a method calls a success. */
export function Field({ share, tone, children }: { share: number; tone: "untaught" | "taught"; children: string }) {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.5 });
  const still = useReducedMotion();
  const [now, setNow] = useState(share);
  const [armed, setArmed] = useState(false);
  const lit = Math.round(share * 4);

  useEffect(() => {
    if (still) return;
    if (!seen) {
      setArmed(true);
      return setNow(0);
    }
    setArmed(false);
    const run = animate(0, share, { duration: 1.4, ease: "easeOut", onUpdate: setNow });
    return () => run.stop();
  }, [seen, share, still]);

  return (
    <figure ref={ref} className={armed ? "dark-field" : ""}>
      <svg className="field" viewBox="0 0 400 160" role="img" aria-label={`${lit} of 400 dots lit`}>
        {Array.from({ length: 400 }, (_, i) => {
          // Spread the lit dots evenly instead of filling from one corner.
          const rank = (i * 149) % 400;
          return <circle key={i} cx={5 + (i % 40) * 10} cy={8 + Math.floor(i / 40) * 16} r="3.1" className={rank < lit ? tone : "off"} style={{ transitionDelay: `${(i % 40) * 26}ms` }} />;
        })}
      </svg>
      <figcaption aria-label={`${share}% ${children}`}><b>{now.toFixed(1)}%</b> {children}</figcaption>
    </figure>
  );
}
