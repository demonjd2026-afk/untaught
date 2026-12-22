"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { flipTheme } from "./theme";

const PAGES = [
  ["/", "Puzzle"],
  ["/live", "Live"],
  ["/class", "Simulator"],
  ["/method", "Method"],
  ["/pricing", "Pricing"],
] as const;

export function Nav() {
  const path = usePathname();
  return (
    <header className={path.startsWith("/join/") ? "nav quiet-nav" : "nav"}>
      <Link href="/" className="brand" aria-label="Untaught, home">
        <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
          <rect x="1" y="1" width="32" height="32" rx="5" className="mark-box" />
          <path d="M8 9v9c0 9 12 9 12 0V9" className="mark-taught" />
          <path d="M26 9v16" className="mark-untaught" />
        </svg>
        <span>Untaught</span>
      </Link>
      <nav aria-label="Main">
        {PAGES.map(([href, label]) => (
          <Link key={href} href={href} aria-current={(href === "/" ? path === "/" : path.startsWith(href)) ? "page" : undefined}>{label}</Link>
        ))}
      </nav>
      <button className="flip" onClick={flipTheme} aria-label="Switch between dark and light">
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M10 2a8 8 0 0 1 0 16z" fill="currentColor" />
        </svg>
      </button>
    </header>
  );
}
