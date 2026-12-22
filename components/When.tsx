"use client";
import { useEffect, useState } from "react";

/** Shows a time in the reader's own zone. */
export function When({ at, lang }: { at: string; lang?: string }) {
  const [text, setText] = useState(`${at.slice(0, 16).replace("T", " ")} UTC`);
  useEffect(() => setText(new Date(at).toLocaleString(lang, { dateStyle: "medium", timeStyle: "medium" })), [at, lang]);
  return <time dateTime={at}>{text}</time>;
}
