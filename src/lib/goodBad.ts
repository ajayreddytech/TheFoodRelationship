import { supabase } from "./supabase";

/* Good / bad day log: logic ported from The Sexual Alchemist, with wording and causes tuned for food. */

export type GBResult = "good" | "bad";
export interface GBStep { q: string; a: string }
export interface GBDay { date: string; result: GBResult; approxTime: string | null; chain: GBStep[]; rootCause: string }
export type DayMap = Map<string, GBDay>;
export type Gran = "day" | "week" | "month" | "year";

export const WHY_FIRST = "Why did it happen?";
export const WHY_NEXT = "Why was that?";
/** An unlogged day counts as "not logged" only once it is this many days old. */
export const GRACE_DAYS = 2;
export const RECENT_N = 3;
export const WEEKDAYS_FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const GRANS: [Gran, string][] = [["day", "Day"], ["week", "Week"], ["month", "Month"], ["year", "Year"]];

/* ---------- dates ---------- */
export const pad = (n: number) => String(n).padStart(2, "0");
export const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseKey = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
export const todayKey = () => keyOf(new Date());
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const dayDiff = (a: string, b: string) => Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 864e5);
export const fmtShort = (k: string) => parseKey(k).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
export const fmtDM = (k: string) => parseKey(k).toLocaleDateString(undefined, { day: "numeric", month: "short" });
export const fmtLong = (d: Date) => d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

export type TimeBucket = "Morning" | "Afternoon" | "Evening" | "Night" | "Unknown";
export function timeBucket(t: string | null): TimeBucket {
  if (!t || t === "unknown") return "Unknown";
  const h = Number(t.split(":")[0]);
  if (h >= 5 && h < 12) return "Morning";
  if (h >= 12 && h < 17) return "Afternoon";
  if (h >= 17 && h < 21) return "Evening";
  return "Night";
}
export function fmtTime(t: string | null) {
  if (!t || t === "unknown") return "Time not sure";
  const [h, m] = t.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/* ---------- causes: free-text reasons are sorted into these (first matching rule wins) ---------- */
const BUCKET_RULES: [RegExp, string][] = [
  [/late|midnight|after 10|after dinner|night ?time/i, "Late-night eating"],
  [/binge|overate|overeat|too much|stuffed|overdid/i, "Overeating or binge"],
  [/sweet|dessert|chocolate|ice ?cream|cake|biscuit|cookie|chips|snack|junk|fried/i, "Snacks, sweets or junk food"],
  [/skip|missed meal|didn'?t eat|broke (my )?fast|fast(ing)? broke/i, "Skipped a meal or broke a fast"],
  [/stress|anxi|sad|bored|boredom|lonely|emotion|frustrat|angry/i, "Stress or emotional eating"],
  [/sleep|woke|tired|exhausted|insomnia/i, "Poor sleep or tiredness"],
  [/party|wedding|restaurant|outside|eating out|travel|guests?|celebrat/i, "Eating out or social events"],
  [/alcohol|beer|wine|drink/i, "Alcohol"],
  [/hungry|hunger|starv/i, "Very hungry"],
  [/plan|prep|unplanned|no food|didn'?t cook/i, "No plan or food prepared"],
];
export const bucketOf = (t: string) => BUCKET_RULES.find(([re]) => re.test(t))?.[1] ?? t;

// Words that do not say what a cause is about. Used to merge causes that are worded alike.
const CAUSE_STOP = new Set(["the", "and", "was", "were", "with", "for", "that", "this", "from", "into", "about", "just", "some", "very", "lot", "something", "not", "but", "when", "then", "had", "have", "got", "out", "after", "before", "on", "in", "at", "of", "to", "a", "an", "i", "my", "me", "it", "is", "be", "or", "so", "as", "by", "up", "did", "do", "didn", "there", "also"]);
const causeWords = (t: string) => new Set(t.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/)
  .filter((w) => w.length > 2 && !CAUSE_STOP.has(w))
  .map((w) => w.replace(/(ing|ed|es|s)$/, "")));
// Two causes are merged when at least half of their words match.
const alike = (a: Set<string>, b: Set<string>) => {
  const shared = [...a].filter((w) => b.has(w)).length;
  const all = new Set([...a, ...b]).size;
  return all > 0 && shared / all >= 0.5;
};

/** Ranks causes across the given bad days, most days first. Every reason written on a day counts. */
export function rankCauses(list: GBDay[]): { text: string; n: number }[] {
  const found = new Map<string, { text: string; days: Set<number> }>();
  list.forEach((e, day) => {
    const raw = [...e.chain.map((s) => s.a), e.rootCause];
    const names = new Map<string, string>();
    raw.flatMap((c) => (c || "").split(";")).map((c) => c.trim()).filter(Boolean).forEach((t) => {
      const label = bucketOf(t);
      names.set(label.toLowerCase(), label);
    });
    names.forEach((text, k) => {
      const f = found.get(k) ?? { text, days: new Set<number>() };
      f.days.add(day);
      found.set(k, f);
    });
  });
  const merged: { text: string; words: Set<string>; days: Set<number> }[] = [];
  [...found.values()].sort((a, b) => b.days.size - a.days.size).forEach((f) => {
    const words = causeWords(f.text);
    const into = merged.find((m) => alike(m.words, words));
    if (into) { f.days.forEach((d) => into.days.add(d)); return; }
    merged.push({ text: f.text, words, days: new Set(f.days) });
  });
  return merged.map((m) => ({ text: m.text, n: m.days.size })).sort((a, b) => b.n - a.n);
}

/* ---------- counting ---------- */
export function summarize(list: GBDay[]) {
  const total = list.length;
  const good = list.filter((e) => e.result === "good").length;
  return { total, good, bad: total - good, pct: total ? Math.round((good / total) * 100) : 0 };
}

/** Streaks for the Today screen. */
export function goodStats(days: DayMap) {
  const all = [...days.values()];
  const good = all.filter((d) => d.result === "good").length;
  const bad = all.length - good;
  const goodSet = new Set(all.filter((d) => d.result === "good").map((d) => d.date));
  let cur = 0;
  const c = new Date();
  if (!goodSet.has(keyOf(c))) c.setDate(c.getDate() - 1);
  while (goodSet.has(keyOf(c))) { cur++; c.setDate(c.getDate() - 1); }
  let best = 0, run = 0, prev: string | null = null;
  for (const d of [...all].sort((a, b) => a.date.localeCompare(b.date))) {
    if (d.result !== "good") { run = 0; prev = null; continue; }
    run = prev && dayDiff(prev, d.date) === 1 ? run + 1 : 1;
    prev = d.date;
    best = Math.max(best, run);
  }
  return { good, bad, cur, best };
}

export interface Run { start: string; end: string; len: number; active: boolean }
/** Runs of consecutive calendar days with the same result. */
export function runsOf(list: GBDay[], result: GBResult, tk: string, todayLogged: boolean): Run[] {
  const runs: Run[] = [];
  let cur: Run | null = null;
  for (const e of list) {
    if (e.result !== result) { if (cur) runs.push(cur); cur = null; continue; }
    if (cur && dayDiff(cur.end, e.date) === 1) { cur.end = e.date; cur.len++; }
    else { if (cur) runs.push(cur); cur = { start: e.date, end: e.date, len: 1, active: false }; }
  }
  if (cur) runs.push(cur);
  const yest = keyOf(addDays(new Date(), -1));
  runs.forEach((r) => { r.active = r.end === tk || (r.end === yest && !todayLogged); });
  return runs;
}

/** Counts calendar days from startKey to endKey (capped at today). Unlogged days count as not good once they are old enough. */
export function tally(days: DayMap, startKey: string, endKey: string, tk: string) {
  const end = endKey < tk ? endKey : tk;
  const t = { days: 0, good: 0, notLogged: 0 };
  for (let d = parseKey(startKey); keyOf(d) <= end; d = addDays(d, 1)) {
    const k = keyOf(d);
    const e = days.get(k);
    if (e) { t.days++; if (e.result === "good") t.good++; }
    else if (dayDiff(k, tk) >= GRACE_DAYS) { t.days++; t.notLogged++; }
  }
  return t;
}
export const pctOf = (t: { days: number; good: number }) => (t.days ? `${((t.good / t.days) * 100).toFixed(1)}%` : "—");

/* ---------- progress chart series ---------- */
export function mondayOf(d: Date) {
  const x = new Date(d);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}
export function periodKeyOf(d: Date, gran: Gran) {
  const k = keyOf(d);
  if (gran === "day") return k;
  if (gran === "week") return keyOf(mondayOf(d));
  if (gran === "month") return k.slice(0, 7);
  return k.slice(0, 4);
}
export function periodLabel(key: string, gran: Gran) {
  if (gran === "day") return fmtShort(key);
  if (gran === "week") return `Week of ${fmtShort(key)}`;
  if (gran === "month") {
    const [y, m] = key.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  }
  return key;
}
export function shortLabel(key: string, gran: Gran) {
  if (gran === "day" || gran === "week") return parseKey(key).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  if (gran === "month") {
    const [y, m] = key.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "short", year: "2-digit" });
  }
  return key;
}
/** One bucket per period, from the first logged period up to today. */
export function buildSeries(days: DayMap, gran: Gran, tk: string) {
  const keys = [...days.keys()].sort();
  if (!keys.length) return [] as { key: string; days: number; good: number }[];
  const first = parseKey(keys[0]);
  const start = gran === "day" ? first
    : gran === "week" ? mondayOf(first)
    : gran === "month" ? new Date(first.getFullYear(), first.getMonth(), 1)
    : new Date(first.getFullYear(), 0, 1);
  const map = new Map<string, { key: string; days: number; good: number }>();
  for (let d = new Date(start); keyOf(d) <= tk; d = addDays(d, 1)) {
    const k = keyOf(d);
    const e = days.get(k);
    if (!e && dayDiff(k, tk) < GRACE_DAYS) continue;
    const pk = periodKeyOf(d, gran);
    if (!map.has(pk)) map.set(pk, { key: pk, days: 0, good: 0 });
    const s = map.get(pk)!;
    s.days++;
    if (e?.result === "good") s.good++;
  }
  return [...map.values()];
}

/* ---------- storage (Supabase table good_bad_days, see supabase/good_bad.sql) ---------- */
const client = () => {
  if (!supabase) throw new Error("Cloud sync is not configured.");
  return supabase;
};
interface Row { date: string; result: GBResult; approx_time: string | null; chain: GBStep[] | null; root_cause: string | null }
const toDay = (r: Row): GBDay => ({ date: r.date, result: r.result, approxTime: r.approx_time, chain: r.chain ?? [], rootCause: r.root_cause ?? "" });

export async function listGoodBadDays(uid: string): Promise<GBDay[]> {
  const { data, error } = await client().from("good_bad_days").select("date, result, approx_time, chain, root_cause").eq("user_id", uid);
  if (error) throw error;
  return ((data ?? []) as Row[]).map(toDay);
}

export async function saveGoodBadDay(uid: string, day: GBDay): Promise<void> {
  const { error } = await client().from("good_bad_days").upsert({
    user_id: uid, date: day.date, result: day.result, approx_time: day.approxTime, chain: day.chain, root_cause: day.rootCause, updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,date" });
  if (error) throw error;
}

export async function deleteGoodBadDay(uid: string, date: string): Promise<void> {
  const { error } = await client().from("good_bad_days").delete().eq("user_id", uid).eq("date", date);
  if (error) throw error;
}

/** The edited heading text for the Log screen (table good_bad_intro). Null when never edited. */
export async function loadGoodBadIntro(uid: string): Promise<{ question: string; sub: string } | null> {
  const { data, error } = await client().from("good_bad_intro").select("question, sub").eq("user_id", uid).maybeSingle();
  if (error) throw error;
  return data ? { question: data.question, sub: data.sub } : null;
}

export async function saveGoodBadIntro(uid: string, intro: { question: string; sub: string }): Promise<void> {
  const { error } = await client().from("good_bad_intro").upsert({ user_id: uid, question: intro.question, sub: intro.sub, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw error;
}
