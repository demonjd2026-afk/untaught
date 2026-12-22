"use client";
import { useCallback, useEffect, useRef, useState } from "react";

class Failed extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function call<T>(path: string, token: string, send?: object): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: send ? "POST" : "GET",
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(send && { "Content-Type": "application/json" }) },
      body: send && JSON.stringify(send),
    });
  } catch {
    throw new Error("No connection. Check the internet and try again.");
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new Failed(data?.error ?? "The server did not answer. Try again.", res.status);
  return data;
}

/** Keeps a view fresh while the tab is visible. */
export function useLive<T>(path: string, token: string | null, every: number) {
  const [view, setView] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const turn = useRef(0);
  const load = useCallback(async () => {
    if (!token) return;
    const mine = ++turn.current;
    try {
      const next = await call<T>(path, token);
      if (mine === turn.current) {
        setView(next);
        setError(null);
        setGone(false);
      }
    } catch (e) {
      if (mine !== turn.current) return;
      setError(e instanceof Error ? e.message : "The server did not answer.");
      setGone(e instanceof Failed && e.status === 404);
    }
  }, [path, token]);
  useEffect(() => {
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && void load(), every);
    return () => clearInterval(t);
  }, [load, every]);
  return { view, error, gone, load };
}

export const keep = {
  get(k: string): string {
    try {
      return localStorage.getItem(k) ?? "";
    } catch {
      return "";
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {
      // Private browsing: this page still works until it closes.
    }
  },
  drop(k: string) {
    try {
      localStorage.removeItem(k);
    } catch {
      // nothing to clear
    }
  },
};
export const teacherKey = (code: string) => `untaught.teacher.${code}`;
export const studentKey = (code: string) => `untaught.student.${code}`;
