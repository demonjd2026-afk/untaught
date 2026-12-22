"use client";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { useDark } from "./theme";

/**
 * Slabs behind fluted glass: like a grade, the glass lets colour through and
 * hides which skill did what. Pointing at it clears the flutes nearby.
 */
export function Fluted({ rise }: { rise: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dark = useDark();
  const still = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    const behind = document.createElement("canvas");
    let clear = -1e4;
    let aim = -1e4;
    let frame = 0;

    const paint = () => {
      const { width: W, height: H } = canvas;
      const css = getComputedStyle(document.documentElement);
      const b = behind.getContext("2d");
      if (!b || !W || !H) return;
      behind.width = W;
      behind.height = H;
      b.fillStyle = css.getPropertyValue("--sheet");
      b.fillRect(0, 0, W, H);
      const step = W / rise.length;
      const top = Math.max(...rise);
      rise.forEach((v, i) => {
        const h = Math.max(0.03, v / top) * H * 0.82;
        b.fillStyle = css.getPropertyValue(i < rise.length / 2 ? "--taught" : "--untaught");
        b.beginPath();
        b.roundRect(i * step + step * 0.14, H - h, step * 0.72, h + 40, 14 * devicePixelRatio);
        b.fill();
      });
      const flute = 26 * devicePixelRatio;
      const reach = 170 * devicePixelRatio;
      g.clearRect(0, 0, W, H);
      for (let x = 0; x < W; x += flute) {
        const near = Math.max(0, 1 - Math.abs(x + flute / 2 - clear) / reach);
        const bend = 1 - near * near * (3 - 2 * near);
        const wide = flute * (1 + 7 * bend);
        const from = Math.min(Math.max(0, x + flute / 2 - wide / 2), W - wide);
        g.drawImage(behind, from, 0, wide, H, x, 0, flute, H);
        const shine = g.createLinearGradient(x, 0, x + flute, 0);
        shine.addColorStop(0, `rgba(255,255,255,${0.2 * bend})`);
        shine.addColorStop(0.35, "rgba(255,255,255,0)");
        shine.addColorStop(1, `rgba(10,4,34,${(dark ? 0.42 : 0.16) * bend})`);
        g.fillStyle = shine;
        g.fillRect(x, 0, flute, H);
      }
    };
    const tick = () => {
      frame = 0;
      clear += (aim - clear) * (still ? 1 : 0.16);
      paint();
      if (Math.abs(aim - clear) > 1) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      const next = (e.clientX - canvas.getBoundingClientRect().left) * devicePixelRatio;
      if (aim < -1e3) clear = next < canvas.width / 2 ? -200 : canvas.width + 200;
      aim = next;
      wake();
    };
    const leave = () => {
      clear = aim = -1e4;
      wake();
    };
    const size = new ResizeObserver(() => {
      canvas.width = canvas.clientWidth * devicePixelRatio;
      canvas.height = canvas.clientHeight * devicePixelRatio;
      paint();
    });
    size.observe(canvas);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", leave);
    };
  }, [dark, rise, still]);

  return <canvas ref={ref} className="fluted" role="img" aria-label="Skill bars blurred behind ribbed glass" />;
}
