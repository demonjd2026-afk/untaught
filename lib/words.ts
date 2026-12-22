import type { SkillReport, SkillState } from "@/engine/student";
import { USEFUL_GAIN, type Verdict } from "@/engine/verdict";

export type Lang = "en" | "vi";

const SKILL_VI: Record<string, string> = {
  "Adding negative numbers": "Cộng số âm",
  "Adding fractions": "Cộng phân số",
  "Fractions to percent": "Đổi phân số ra phần trăm",
  "Area of a triangle": "Diện tích tam giác",
  Powers: "Luỹ thừa",
  "Order of operations": "Thứ tự thực hiện phép tính",
  "One-step equations": "Phương trình một bước",
  "Finding an average": "Tìm số trung bình cộng",
};
/** Skills a centre typed itself have no translation, so they stay as written. */
export const skillName = (name: string, lang: Lang) => (lang === "vi" ? (SKILL_VI[name] ?? name) : name);

const n = (x: number) => String(Math.round(Math.abs(x)));

export const HEADLINE: Record<Lang, Record<Verdict["kind"], string>> = {
  en: { worked: "The teaching worked", "no-real-gain": "No useful gain from the teaching", "not-proven": "Not proven" },
  vi: { worked: "Việc dạy có hiệu quả", "no-real-gain": "Việc dạy chưa tạo ra tiến bộ đáng kể", "not-proven": "Chưa đủ bằng chứng" },
};

/** Every number in a sentence comes straight from the verdict. */
export function explain(v: Verdict, lang: Lang = "en"): string {
  const more = v.gap >= 0;
  if (lang === "vi") {
    const gap = `Các kỹ năng đã dạy tăng ${more ? "nhiều" : "ít"} hơn ${n(v.gap)} điểm so với các kỹ năng chưa dạy.`;
    if (v.kind === "worked") return `${gap} Thứ tự dạy ngẫu nhiên khó có thể tự tạo ra khoảng cách này.`;
    if (v.kind === "no-real-gain") return `${gap} Kết quả này loại trừ mức tăng từ ${USEFUL_GAIN} điểm trở lên.`;
    return `${gap} Khoảng cách này có thể chỉ là ngẫu nhiên, nên chúng tôi không kết luận.`;
  }
  const gap = `Skills already taught rose ${n(v.gap)} point${n(v.gap) === "1" ? "" : "s"} ${more ? "more" : "less"} than skills not yet taught.`;
  if (v.kind === "worked") return `${gap} The luck of the teaching order is unlikely to produce a gap this large.`;
  if (v.kind === "no-real-gain") return `${gap} The result rules out a gain of ${USEFUL_GAIN} points or more.`;
  return `${gap} Luck could explain that, so no claim is made either way.`;
}

export function range(v: Verdict): string {
  if (!Number.isFinite(v.low)) return "no range can be given";
  const s = (x: number) => `${Math.round(x) < 0 ? "−" : ""}${n(x)}`;
  return `${s(v.low)} to ${s(v.high)} points`;
}

export const STATE: Record<Lang, Record<SkillState, string>> = {
  en: { "already-knew": "Knew it before the lesson", learned: "Learned since the lesson", "can-now": "Can do it now", "not-yet": "Not yet", unsure: "Not clear yet" },
  vi: { "already-knew": "Đã biết trước bài học", learned: "Học được sau bài học", "can-now": "Hiện làm được", "not-yet": "Chưa làm được", unsure: "Chưa rõ" },
};

export function summary(reports: SkillReport[], name: string, lang: Lang): string {
  const c = (...s: SkillState[]) => reports.filter((r) => s.includes(r.state)).length;
  const can = c("already-knew", "learned", "can-now");
  // Silence is not failure: without answers after the lessons, nothing can be said.
  if (reports.every((r) => r.after.asked === 0))
    return lang === "vi"
      ? `${name} chưa làm bài kiểm tra nào sau các bài học, nên chưa thể nói em làm được gì.`
      : `${name} took no quiz after the lessons, so this report cannot say what ${name} can do now.`;
  if (lang === "vi")
    return `${name} hiện làm được ${can} trong ${reports.length} kỹ năng, trong đó ${c("learned")} kỹ năng học được sau bài học. Chưa làm được: ${c("not-yet")}. Chưa rõ: ${c("unsure")}.`;
  return `${name} can now do ${can} of ${reports.length} skills, ${c("learned")} of them learned since the lesson. Not yet: ${c("not-yet")}. Not clear yet: ${c("unsure")}.`;
}
