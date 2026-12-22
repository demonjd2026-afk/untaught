"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import type { QuizItem, StudentView } from "@/lib/live";
import type { Lang } from "@/lib/words";
import { call, keep, studentKey, useLive } from "./api";

const T = {
  en: {
    join: "Join the class", name: "Your nickname", nameHint: "Use a nickname your teacher will recognise.", go: "Join", hi: "You’re in",
    wait: "Wait for your teacher to open the next quiz. This page updates by itself.", sent: "Answers sent", sentText: "Your teacher can see that you have finished. Keep this page for the next quiz.",
    done: "That was the last quiz", doneText: "Thank you. Your teacher will share your report.", of: "of", next: "Next", send: "Send my answers", skip: "I haven’t learned this",
    back: "Back", answer: "Your answer", note: "Some questions are about things you have not been taught yet. That is fine.", sending: "Sending…", clear: "Delete last digit",
    gone: "This class is closed", goneText: "Your teacher deleted it, or it is more than 60 days old.",
  },
  vi: {
    join: "Vào lớp", name: "Biệt danh của em", nameHint: "Dùng biệt danh mà giáo viên nhận ra.", go: "Vào lớp", hi: "Em đã vào lớp",
    wait: "Chờ giáo viên mở bài tiếp theo. Trang này tự cập nhật.", sent: "Đã gửi bài", sentText: "Giáo viên đã thấy em làm xong. Giữ trang này cho bài tiếp theo.",
    done: "Đó là bài cuối cùng", doneText: "Cảm ơn em. Giáo viên sẽ gửi báo cáo của em.", of: "trên", next: "Tiếp", send: "Gửi bài", skip: "Em chưa học phần này",
    back: "Quay lại", answer: "Câu trả lời", note: "Có câu hỏi về phần em chưa được học. Không sao cả.", sending: "Đang gửi…", clear: "Xoá chữ số cuối",
    gone: "Lớp học này đã đóng", goneText: "Giáo viên đã xoá lớp, hoặc lớp đã quá 60 ngày.",
  },
} as const;

export function StudentRoom({ code }: { code: string }) {
  const [token, setToken] = useState<string | null>(null);
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => {
    setToken(keep.get(studentKey(code)));
    if (keep.get("untaught.lang") === "vi" || (!keep.get("untaught.lang") && navigator.language.startsWith("vi"))) setLang("vi");
  }, [code]);
  const { view, error, gone, load } = useLive<StudentView>(`/api/live/${code}/quiz`, token, 4000);
  const t = T[lang];
  const swap = () => {
    const next = lang === "en" ? "vi" : "en";
    setLang(next);
    keep.set("untaught.lang", next);
  };

  return (
    <div className="room" lang={lang}>
      <div className="room-top">
        <span>{view ? view.name : code}</span>
        <button className="plain" onClick={swap}>{lang === "en" ? "Tiếng Việt" : "English"}</button>
      </div>
      {token === "" ? (
        <JoinForm code={code} t={t} onJoin={(tok) => { keep.set(studentKey(code), tok); setToken(tok); }} />
      ) : gone ? (
        <Message title={t.gone} text={t.goneText} />
      ) : !view ? (
        error ? <Message title={error} text="" /> : <Message title="…" text="" />
      ) : view.items ? (
        <Quiz key={view.quiz} code={code} token={token!} view={view} items={view.items} t={t} lang={lang} onSent={load} />
      ) : view.phase === "done" ? (
        <Message title={t.done} text={t.doneText} />
      ) : view.answered ? (
        <Message title={t.sent} text={t.sentText} tick />
      ) : (
        <Message title={t.hi} text={t.wait} />
      )}
    </div>
  );
}

type Words = (typeof T)[Lang];

function Message({ title, text, tick }: { title: string; text: string; tick?: boolean }) {
  return (
    <div className="message" role="status">
      {tick && <svg viewBox="0 0 80 60" width="84" aria-hidden="true"><motion.path d="M12 34 30 50 70 8" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5 }} /></svg>}
      <h1>{title}</h1>
      {text && <p className="lede">{text}</p>}
    </div>
  );
}

function JoinForm({ code, t, onJoin }: { code: string; t: Words; onJoin: (token: string) => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      onJoin((await call<{ token: string }>(`/api/live/${code}/join`, "", { name })).token);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Try again.");
      setBusy(false);
    }
  };
  return (
    <form className="message" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <h1>{t.join}</h1>
      <label>{t.name}<input value={name} maxLength={40} autoComplete="off" autoFocus onChange={(e) => setName(e.target.value)} /></label>
      <p className="quiet">{t.nameHint}</p>
      <button className="main" disabled={!name.trim() || busy}>{t.go}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "\u2212", "0", "/"];

function Quiz({ code, token, view, items, t, lang, onSent }: { code: string; token: string; view: StudentView; items: QuizItem[]; t: Words; lang: Lang; onSent: () => Promise<void> }) {
  const draft = `untaught.draft.${code}.${view.quiz}`;
  const still = useReducedMotion();
  const [answers, setAnswers] = useState<string[]>(() => {
    try {
      const old: unknown = JSON.parse(keep.get(draft) || "null");
      if (Array.isArray(old) && old.length === items.length && old.every((x) => typeof x === "string")) return old;
    } catch {
      // Unreadable draft: start blank.
    }
    return items.map(() => "");
  });
  // After a refresh, carry on from the question after the last one answered.
  const [at, setAt] = useState(() => Math.min(answers.map(Boolean).lastIndexOf(true) + 1, items.length - 1));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const item = items[at];
  const last = at === items.length - 1;
  const value = answers[at];

  const write = (v: string) => {
    const clean = v.replace(/-/g, "\u2212").replace(/[^0-9\u2212/.,%]/g, "").slice(0, 10);
    const next = answers.map((a, i) => (i === at ? clean : a));
    setAnswers(next);
    keep.set(draft, JSON.stringify(next));
    return next;
  };
  const forward = async (list = answers) => {
    if (!last) return setAt(at + 1);
    setBusy(true);
    setError(null);
    try {
      await call(`/api/live/${code}/quiz`, token, { quiz: view.quiz, answers: list });
      keep.drop(draft);
      await onSent();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Try again.");
      setBusy(false);
    }
  };

  return (
    <form className="quizbox" onSubmit={(e) => { e.preventDefault(); if (value && !busy) void forward(); }}>
      <div className="bar" role="progressbar" aria-label="Quiz progress" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={at + 1}><i style={{ width: `${(100 * (at + 1)) / items.length}%` }} /></div>
      <p className="quiet">{at + 1} {t.of} {items.length}{at === 0 && `. ${t.note}`}</p>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={at} className="ask" initial={still ? false : { x: 36, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={still ? undefined : { x: -36, opacity: 0 }} transition={{ duration: 0.16 }}>
          <h1><Maths text={item[lang]} /></h1>
          {item.triangle && <Triangle {...item.triangle} />}
        </motion.div>
      </AnimatePresence>
      <label className="sr" htmlFor="answer">{t.answer}</label>
      <input id="answer" className="answerbox" value={value} inputMode="none" autoComplete="off" onChange={(e) => write(e.target.value)} />
      <div className="keys">
        {KEYS.map((k) => <button type="button" key={k} onClick={() => write(value + k)}>{k}</button>)}
      </div>
      <div className="quiz-acts">
        <button type="button" className="plain" disabled={at === 0 || busy} onClick={() => setAt(at - 1)}>{t.back}</button>
        <button type="button" className="plain" aria-label={t.clear} disabled={!value} onClick={() => write(value.slice(0, -1))}>⌫</button>
        <button className="main" disabled={!value || busy}>{busy ? t.sending : last ? t.send : t.next}</button>
      </div>
      <button type="button" className="skipq" disabled={busy} onClick={() => void forward(write(""))}>{t.skip}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

/** Stacks simple fractions so they read as they do on paper. */
function Maths({ text }: { text: string }) {
  return <>{text.split(/(\d+\/\d+)/).map((part, i) => {
    const m = /^(\d+)\/(\d+)$/.exec(part);
    return m ? <span className="frac" key={i} aria-label={part}><span>{m[1]}</span><span>{m[2]}</span></span> : part;
  })}</>;
}

function Triangle({ base, height }: { base: number; height: number }) {
  return (
    <svg className="tri" viewBox="0 0 220 130" role="img" aria-label={`Base ${base} cm, height ${height} cm`}>
      <path d="M30 100H190L120 16z" /><path d="M120 16V100" className="dash" /><path d="M120 90h10v10" className="dash" />
      <text x="110" y="122" textAnchor="middle">{base} cm</text><text x="114" y="66" textAnchor="end">{height} cm</text>
    </svg>
  );
}
