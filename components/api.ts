"use client";
import { useCallback, useEffect, useRef, useState } from "react";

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
  if (!res.ok || !data) throw new Error(data?.error ?? "The server did not answer. Try again.");
  return data;
}

/** Keeps a view fresh while the tab is visible. */
export function useLive<T>(path: string, token: string | null, every: number) {
  const [view, setView] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const turn = useRef(0);
  const load = useCallback(async () => {
    if (!token) return;
    const mine = ++turn.current;
    try {
      const next = await call<T>(path, token);
      if (mine === turn.current) {
        setView(next);
        setError(null);
      }
    } catch (e) {
      if (mine === turn.current) setError(e instanceof Error ? e.message : "The server did not answer.");
    }
  }, [path, token]);
  useEffect(() => {
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && void load(), every);
    return () => clearInterval(t);
  }, [load, every]);
  return { view, error, load };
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
