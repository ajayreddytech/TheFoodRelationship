"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle, Apple, CalendarCheck, Check, ChevronDown, ChefHat, ClipboardList, Clock, Coffee, Flame, GlassWater, Mic, Minus, Moon, Pencil, Plus, Send,
  Soup, Sandwich, Square, Sparkles, Sunrise, Target, Trash2, UtensilsCrossed, Utensils, X, Loader2,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { BUCKET_TIMES, FoodItem, Gyr, MEAL_BUCKETS, MealBucket, MealEntry, ParsedFood } from "@/lib/types";
import { dayFastingHours, dayIntake, fastingStats } from "@/lib/calc";
import { calorieTarget } from "@/lib/analytics";
import { sumItems, todayISO, uid } from "@/lib/dates";
import { fmt, ProgressBar, Section } from "./ui";
import { GYR_STYLE, METRICS, MetricKind, MetricTile } from "./icons";
import { ConfirmModal } from "./ConfirmModal";
import { MealsModal } from "./MealsModal";
import { CommandBar } from "./CommandBar";
import { NutrientModal } from "./NutrientModal";
import { useContent } from "@/lib/contentStore";
import { toTitleCase } from "@/lib/text";
import { claimPending, PendingMeal } from "@/lib/pendingMeals";
import { ParseResult, toParseResult } from "@/lib/parseClient";
import { PendingMeals, recoveredNote } from "./PendingMeals";
import { TodayPlanModal } from "./TodayPlanModal";
import { PlanPreview } from "./PlanPreview";


const QUOTES = [
  "Nourish the body, quiet the mind — every meal is a vote for the person you're becoming.",
  "Sleep is the quiet half of fitness; protect it like a workout.",
  "You don't have to be perfect, just consistent. Log it, learn from it, keep going.",
  "Strong bodies are built in the kitchen, recovered in bed, and forged in the gym.",
  "Hydrate, move, rest, repeat. Small habits compound into big change.",
  "What you track, you improve. Awareness is the first ingredient of health.",
  "Eat food that loves you back.",
];

const BUCKET_ICONS: Record<MealBucket, typeof Apple> = {
  "Pre 8:30 a.m.": Sunrise, "Detox Drink": GlassWater, Breakfast: Coffee, "Morning Snack": Apple,
  Lunch: Soup, "Evening Snack": Sandwich, Dinner: UtensilsCrossed, "Post 6:30 p.m.": Moon,
};

const toTimeValue = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const fromTimeValue = (date: string, hhmm: string) => (hhmm ? new Date(`${date}T${hhmm}:00`).toISOString() : null);

/** Steps → KCal. Calibrated to the user's own measurement: 3,100 steps = 240 KCal at 117 kg (167 cm); scales linearly with current body weight. */
const STEP_KCAL_AT_REF = 240 / 3100;
const STEP_REF_KG = 117;
const stepKcal = (steps: number, weightKg: number) => Math.round(steps * STEP_KCAL_AT_REF * (weightKg / STEP_REF_KG));
/** KCal → steps, the inverse of stepKcal at the same body weight. */
const kcalToSteps = (kcal: number, weightKg: number) => {
  const kcalPerStep = STEP_KCAL_AT_REF * (weightKg / STEP_REF_KG);
  return kcalPerStep > 0 ? Math.round(kcal / kcalPerStep) : 0;
};
/** Steps per date on this device, with the KCal that was added to that day's expenditure. */
const STEPS_KEY = "tfr-steps";
type StepRecord = Record<string, { steps: number; kcal: number; weightKg?: number }>;
const readSteps = (): StepRecord => {
  try { return JSON.parse(localStorage.getItem(STEPS_KEY) || "{}") as StepRecord; } catch { return {}; }
};
/**
 * Steps shown for a day. Steps you typed are kept while the day's KCal and your weight still match them.
 * Otherwise (KCal entered on another device, saved before steps existed, or weight changed) steps are worked out from the KCal,
 * so the steps field is never empty when KCal is set.
 */
const stepsFor = (rec: StepRecord[string] | undefined, kcal: number, weightKg: number) =>
  rec && rec.kcal === kcal && rec.weightKg === weightKg ? rec.steps : kcal > 0 ? kcalToSteps(kcal, weightKg) : 0;

/** `laptopRow`: on laptop widths (lg and up) the icon, label and controls stay on one line instead of wrapping. */
function InputRow({ kind, label, children, tone, laptopRow }: { kind: MetricKind; label: string; children: React.ReactNode; tone?: string; laptopRow?: boolean }) {
  return (
    <div className={`flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-muted/40 p-3 ${laptopRow ? "lg:flex-nowrap" : ""}`}>
      <MetricTile kind={kind} tone={tone} />
      <div className={`font-medium ${laptopRow ? "whitespace-nowrap" : "min-w-[6rem]"}`}>{label}</div>
      <div className={laptopRow
        ? "flex w-full flex-wrap items-center justify-evenly gap-2 lg:ml-auto lg:w-auto lg:flex-nowrap lg:justify-end"
        : "ml-auto flex flex-wrap items-center justify-end gap-2"}>{children}</div>
    </div>
  );
}

function BigStat({ kind, label, value, unit, sub, color, note }: { kind: MetricKind; label: string; value: string; unit: string; sub: string; color?: string; note?: string }) {
  const { Icon, text } = METRICS[kind];
  return (
    <div className="rounded-2xl border border-line bg-muted/40 p-4">
      <div className="flex items-center gap-2 text-sm text-subtle"><Icon size={16} className={text} />{toTitleCase(label)}</div>
      <div className={`mt-1 text-4xl font-bold tabular-nums ${color ?? ""}`}>{value}<span className="ml-1 text-base font-medium text-subtle">{unit}</span>{note && <span className="mt-0.5 block text-xs font-normal text-subtle sm:ml-2 sm:mt-0 sm:inline sm:align-middle">({note})</span>}</div>
      <div className="mt-0.5 text-xs text-subtle">{sub}</div>
    </div>
  );
}

function MealRow({ m, onEdit, onRemove }: { m: MealEntry; onEdit: () => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const names = m.items.map((i) => i.name).join(", ");
  return (
    <li className="min-w-0 overflow-hidden rounded-lg bg-surface px-2 py-1.5" title={m.items.map((i) => `${i.name} (${i.quantity}) – ${Math.round(i.calories)} KCal`).join("\n")}>
      <div className="flex min-w-0 items-center gap-2">
        <button className="flex min-w-0 flex-1 items-center gap-1.5 text-left" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <ChevronDown size={13} className={`shrink-0 text-subtle transition ${open ? "rotate-180" : ""}`} />
          <span className="min-w-0 flex-1 truncate text-[11px] text-subtle">{names}</span>
          <span className="shrink-0 font-semibold text-orange-500">{Math.round(m.items.reduce((x, i) => x + i.calories, 0))} KCal</span>
        </button>
        <button aria-label="Edit meal" className="shrink-0 text-subtle hover:text-brand" onClick={onEdit}><Pencil size={13} /></button>
        <button aria-label="Remove meal" className="shrink-0 text-subtle hover:text-bad" onClick={onRemove}><Trash2 size={13} /></button>
      </div>
      {open && (
        <ul className="mt-1.5 space-y-0.5 border-t border-line pt-1.5">
          {m.items.map((i, k) => (
            <li key={k} className="flex justify-between gap-2"><span className="min-w-0 break-words">{i.name} <span className="text-subtle">({i.quantity})</span></span><span className="shrink-0 tabular-nums text-orange-500">{Math.round(i.calories)}</span></li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function LogView() {
  const s = useStore();
  const { selectedDate: date, profile, logs } = s;
  const log = s.getLog(date);
  const [parsed, setParsed] = useState<ParsedFood | null>(null);
  const [multi, setMulti] = useState<{ blocks: ParsedFood[]; transcript?: string } | null>(null);
  const [saved, setSaved] = useState(false);
  /** A saved entry (kept on this device) being confirmed; it is removed only once confirmed. */
  const [pendingReview, setPendingReview] = useState<PendingMeal | null>(null);
  /** The whole Meals dropdown; starts closed. */
  const [mealsOpen, setMealsOpen] = useState(false);
  // Today's meal plan starts open on laptops and closed on phones.
  const [planPop, setPlanPop] = useState(false);
  const [wideScreen, setWideScreen] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 768px)");
    const update = () => setWideScreen(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, []);
  /** Steps per day (loaded after mount so server and client render the same). */
  const [stepsRec, setStepsRec] = useState<StepRecord>({});
  useEffect(() => setStepsRec(readSteps()), []);
  /** Sets the day's KCal (from the 240/480 buttons or the KCal field) and keeps the steps field in sync with the equivalent step count. */
  const setExpenditureKcal = (kcal: number) => {
    s.patchLog(date, { expenditure: kcal });
    const next = { ...stepsRec, [date]: { steps: kcalToSteps(kcal, profile.weightKg), kcal, weightKg: profile.weightKg } };
    setStepsRec(next);
    try { localStorage.setItem(STEPS_KEY, JSON.stringify(next)); } catch { /* storage full or blocked */ }
  };

  const planItems = useContent((st) => st.plans[todayISO()]) ?? [];
  const planCal = planItems.reduce((a, i) => a + i.calories, 0);
  const quote = useMemo(() => QUOTES[new Date().getDate() % QUOTES.length], []);
  const intake = dayIntake(log);
  const target = calorieTarget(profile);
  const remaining = target - intake;
  const pct = target > 0 ? intake / target : 0;
  const fastH = dayFastingHours(log);
  const eating = fastingStats(log.firstMealAt, log.lastMealAt).eatingH;

  /** For a saved entry: takes it from the cloud before logging, so the same entry cannot be logged twice from two devices. */
  const claimFirst = async (): Promise<boolean> => {
    if (!pendingReview) return true;
    try {
      if (await claimPending(pendingReview.id)) return true;
      window.alert("This entry was already logged from another device.");
    } catch {
      window.alert("Couldn't reach the server to confirm this entry. Check your connection and try again.");
      return false;
    }
    setParsed(null); setMulti(null); setPendingReview(null);
    return false;
  };

  const confirmMeal = async (bucket: MealBucket, items: FoodItem[], batch?: { id: string; fraction: number }) => {
    if (!(await claimFirst())) return;
    const tagged = batch ? items.map((it) => (it.name.endsWith("(portion)") ? { ...it, batch } : it)) : items;
    if (parsed?.editId) s.updateMeal(date, parsed.editId, bucket, tagged);
    else s.addMeal(date, bucket, tagged);
    if (batch && !parsed?.editId) s.consumeBatch(batch.id, batch.fraction);
    setParsed(null);
    setPendingReview(null);
  };

  const reviewPending = (p: PendingMeal) => {
    if (!p.result) return;
    let result: ParseResult;
    try { result = toParseResult(p.result, new Date(p.createdAt)); } catch { return; }
    if (p.logDate !== date) s.setDate(p.logDate);
    setPendingReview(p);
    if (result.kind === "meal") setParsed(result.parsed);
    else if (result.kind === "meals") setMulti({ blocks: result.meals, transcript: result.transcript });
  };

  const clock = (which: "firstMealAt" | "lastMealAt") => {
    const v = log[which];
    return (
      <div className="flex flex-1 items-center gap-2">
        {v ? (
          <>
            <div className="flex-1 rounded-xl border border-brand/40 bg-brand/10 px-3 py-2">
              <div className="text-[11px] tracking-wide text-subtle">{which === "firstMealAt" ? "Clocked in" : "Clocked off"}</div>
              <input aria-label={which === "firstMealAt" ? "Clock in time" : "Clock off time"} type="time" className="bg-transparent text-lg font-bold outline-none"
                value={toTimeValue(v)} onChange={(e) => s.patchLog(date, { [which]: fromTimeValue(date, e.target.value) })} />
            </div>
            <button aria-label="Clear time" className="p-1 text-subtle hover:text-bad" onClick={() => s.patchLog(date, { [which]: null })}><X size={16} /></button>
          </>
        ) : (
          <button className="btn-ghost flex-1 !py-3 text-base" disabled={log.fasted} onClick={() => {
            const now = new Date(); const [h, m] = [now.getHours(), now.getMinutes()];
            s.patchLog(date, { [which]: fromTimeValue(date, `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`) });
          }}><Clock size={16} />{which === "firstMealAt" ? "Clock in" : "Clock off"}</button>
        )}
      </div>
    );
  };

  const alert = pct >= 1
    ? { cls: "border-bad bg-bad/15 text-bad", text: `You're over your limit by ${fmt(-remaining)} KCal today.` }
    : pct >= 0.85 ? { cls: "border-bad bg-bad/10 text-bad", text: `Getting close! Only ${fmt(remaining)} KCal left for today.` }
    : pct >= 0.7 ? { cls: "border-mid bg-mid/15 text-mid", text: `Heads up — ${fmt(remaining)} KCal left today.` } : null;

  return (
    <div className="space-y-5 pb-40 md:pb-28">
      {/* Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-brand/20 via-surface to-surface p-4 pt-16 sm:p-6 sm:pt-16">
        <div className="flex min-w-0 flex-col items-center gap-2 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="TheFoodRelationship logo" className="h-16 w-16 object-contain drop-shadow-lg sm:h-20 sm:w-20" />
          <h1 className="max-w-full break-words text-[clamp(1.35rem,6.5vw,2.25rem)] font-extrabold leading-tight tracking-tight">TheFoodRelationship</h1>
          <p className="max-w-xl text-sm italic text-subtle">“{quote}”</p>
        </div>
      </div>

      {/* Eating window */}
      <div className="grid items-stretch gap-5 lg:grid-cols-2">
        <Section title="Eating window" subtitle="Clock in at your first bite, off at your last" icon={<Clock size={18} />}>
          <div className="flex flex-col gap-4 sm:flex-row">{clock("firstMealAt")}{clock("lastMealAt")}</div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-muted/50 p-2 text-center"><div className="text-xs text-subtle">Eating window</div><div className="text-2xl font-bold tabular-nums">{eating != null ? `${eating.toFixed(1)}h` : "—"}</div></div>
            <div className="rounded-2xl bg-muted/50 p-2 text-center"><div className="flex items-center justify-center gap-1 text-xs text-subtle"><Sparkles size={12} className="text-violet-500" />Fasting</div><div className="text-2xl font-bold tabular-nums">{fastH != null ? `${fastH.toFixed(1)}h` : "—"}</div></div>
          </div>
        </Section>

        {/* Dropdown: closed by default on phones, open on laptops */}
        <div role="button" tabIndex={0} aria-label="Open today's meal plan" onClick={() => setPlanPop(true)} onKeyDown={(e) => { if (e.key === "Enter") setPlanPop(true); }} className="cursor-pointer">
          <Section title="Today's meal plan" subtitle={planItems.length ? `${fmt(planCal)} KCal planned` : "Nothing planned"} icon={<CalendarCheck size={18} />} collapsed={!wideScreen}>
            {planItems.length ? (
              <PlanPreview items={planItems} />
            ) : <p className="text-sm text-subtle">Nothing planned yet. Tap here to add one.</p>}
          </Section>
        </div>
        <TodayPlanModal open={planPop} onClose={() => setPlanPop(false)} />
      </div>
      <PendingMeals canAutoOpen={!parsed && !multi && !pendingReview} onReview={reviewPending} />
      {/* Meals: two columns, filled top to bottom */}
      <Section title="Meals" subtitle="Speak or type below" icon={<Utensils size={18} />} collapsed={!mealsOpen}
        expanded={mealsOpen} onHeaderClick={() => setMealsOpen((o) => !o)}
        right={<ChevronDown size={18} className={`shrink-0 text-subtle transition ${mealsOpen ? "rotate-180" : ""}`} />}>
        {mealsOpen && <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
          {[MEAL_BUCKETS.slice(0, 4), MEAL_BUCKETS.slice(4)].map((col, ci) => (
            <div key={ci} className="min-w-0 space-y-3">
              {col.map((b) => {
                const entries = log.meals.filter((m) => m.bucket === b);
                const cal = entries.reduce((a, m) => a + m.items.reduce((x, i) => x + i.calories, 0), 0);
                const Icon = BUCKET_ICONS[b];
                return (
                  <div key={b} className="min-w-0 overflow-hidden rounded-2xl border border-line bg-muted/40 p-3">
                    <div className="flex items-center gap-2">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand/15 text-brand"><Icon size={16} /></span>
                      <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{b}</div><div className="truncate text-[11px] text-subtle">{BUCKET_TIMES[b]}</div></div>
                      <div className="shrink-0 text-sm font-bold tabular-nums text-orange-500">{Math.round(cal)} <span className="text-[10px] font-medium">KCal</span></div>
                    </div>
                    <ul className="mt-2 min-w-0 space-y-1.5 text-xs">
                      {entries.length === 0 && <li className="text-subtle">Nothing logged</li>}
                      {entries.map((m) => <MealRow key={m.id} m={m} onEdit={() => setParsed({ target_bucket: m.bucket, items: m.items, editId: m.id })} onRemove={() => s.removeMeal(date, m.id)} />)}
                    </ul>
                  </div>
                );
              })}
            </div>
          ))}
        </div>}
      </Section>
      {/* Inputs + targets */}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Section title="Daily inputs" subtitle="Everything below is saved when you submit" icon={<ClipboardList size={18} />}>
          <div className="space-y-3">
            <InputRow kind="intake" label="Intake"><span className="text-2xl font-bold tabular-nums">{fmt(intake)}</span><span className="text-sm text-subtle">KCal</span></InputRow>
            <div className="space-y-3 rounded-2xl border border-line bg-muted/40 p-3">
              {/* Icon, label and 240/480 always on one line, so every phone lays it out the same way. */}
              <div className="flex items-center gap-3">
                <MetricTile kind="expenditure" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">Expenditure</div>
                  <p className="text-[11px] italic text-subtle">Constant Japa Walks.</p>
                </div>
                <div className="flex shrink-0 gap-1 pr-1 sm:pr-4">
                  {[240, 480].map((v) => (
                    <button key={v} type="button" aria-label={`Set expenditure to ${v} KCal`} className="rounded-md border border-line bg-surface px-2.5 py-1 text-sm font-semibold tabular-nums hover:border-brand hover:text-brand sm:px-4 sm:py-1.5"
                      onClick={() => setExpenditureKcal(v)}>{v}</button>
                  ))}
                </div>
              </div>
              {/* KCal and steps side by side, spread across the full row. */}
              <div className="grid w-full grid-cols-2 items-center gap-2">
                <div className="col-start-1 row-start-1 flex min-w-0 items-center gap-2 pr-2 sm:pr-6">
                  <input aria-label="Expenditure KCal" type="number" min={0} className="input min-w-0 flex-1 text-right" value={log.expenditure || ""} placeholder="0" onChange={(e) => setExpenditureKcal(Math.max(0, Number(e.target.value) || 0))} />
                  <span className="text-sm text-subtle">KCal</span>
                </div>
                <div className="col-start-2 row-start-1 flex min-w-0 items-center gap-2">
                  <input aria-label="Steps" type="number" min={0} className="input min-w-0 flex-1 text-right" value={stepsFor(stepsRec[date], log.expenditure || 0, profile.weightKg) || ""} placeholder="0"
                    onChange={(e) => {
                      // The KCal field shows exactly the step-KCal for the steps entered: it replaces whatever was there, never adds to it.
                      const steps = Math.max(0, Number(e.target.value) || 0);
                      const kcal = stepKcal(steps, profile.weightKg);
                      s.patchLog(date, { expenditure: kcal });
                      const next = { ...stepsRec, [date]: { steps, kcal, weightKg: profile.weightKg } };
                      setStepsRec(next);
                      try { localStorage.setItem(STEPS_KEY, JSON.stringify(next)); } catch { /* storage full or blocked */ }
                    }} />
                  <span className="text-sm text-subtle">Steps</span>
                </div>
              </div>
            </div>
            <InputRow kind="hydration" label="Hydration" laptopRow>
              <button aria-label="Less water 0.25 L" title="-0.25 L" className="btn-ghost !px-2 !py-1" onClick={() => s.patchLog(date, { hydrationL: Math.max(0, +(log.hydrationL - 0.25).toFixed(2)) })}><Minus size={12} /></button>
              <button aria-label="Less water" className="btn-ghost !px-3" onClick={() => s.patchLog(date, { hydrationL: Math.max(0, +(log.hydrationL - 0.5).toFixed(2)) })}><Minus size={16} /></button>
              <span className="min-w-[4rem] text-center text-xl font-bold tabular-nums">{log.hydrationL % 0.5 === 0 ? log.hydrationL.toFixed(1) : log.hydrationL.toFixed(2)} L</span>
              <button aria-label="More water" className="btn-ghost !px-3" onClick={() => s.patchLog(date, { hydrationL: +(log.hydrationL + 0.5).toFixed(2) })}><Plus size={16} /></button>
              <button aria-label="More water 0.25 L" title="+0.25 L" className="btn-ghost !px-2 !py-1" onClick={() => s.patchLog(date, { hydrationL: +(log.hydrationL + 0.25).toFixed(2) })}><Plus size={12} /></button>
            </InputRow>
            {s.showNibbles && (
              <InputRow kind="nibbles" label="No Nibbles">
                {([false, true] as const).map((nibbled) => (
                  <button key={String(nibbled)} aria-pressed={log.nibbles === nibbled} onClick={() => s.patchLog(date, { nibbles: log.nibbles === nibbled ? null : nibbled })}
                    className={`flex items-center gap-1 rounded-xl border-2 px-5 py-2 text-sm font-semibold ${log.nibbles === nibbled ? (nibbled ? "border-transparent bg-bad text-white" : "border-transparent bg-good text-white") : "border-line"}`}>
                    {nibbled ? <X size={14} /> : <Check size={14} />}{nibbled ? "No" : "Yes"}
                  </button>
                ))}
              </InputRow>
            )}
            {s.showGyr && (
              <InputRow kind="gyr" label="GYR" tone={log.gyr ? GYR_STYLE[log.gyr].text : undefined}>
                <div className="grid w-full grid-cols-3 gap-2 sm:w-96">
                  {(["green", "yellow", "red"] as Gyr[]).map((g) => (
                    <button key={g} aria-pressed={log.gyr === g} onClick={() => s.patchLog(date, { gyr: log.gyr === g ? null : g })}
                      className={`rounded-xl border-2 px-2 py-3 text-center transition ${GYR_STYLE[g].border} ${log.gyr === g ? `${GYR_STYLE[g].solid} text-white shadow-lg` : `${GYR_STYLE[g].bg} ${GYR_STYLE[g].text}`}`}>
                      <div className="text-sm font-bold">{GYR_STYLE[g].label}</div>
                      <div className={`text-[11px] ${log.gyr === g ? "text-white/90" : "opacity-80"}`}>{GYR_STYLE[g].hint}</div>
                    </button>
                  ))}
                </div>
              </InputRow>
            )}
          </div>
        </Section>

        <Section title="Targets" subtitle={`Calorie goal = maintenance (TDEE) ${target} KCal`} icon={<Target size={18} />}>
          <div className="space-y-3">
            {alert && (
              <div role="alert" className={`flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-sm font-semibold ${alert.cls}`}><AlertTriangle size={18} />{alert.text}</div>
            )}
            <BigStat kind="intake" label={remaining >= 0 ? "Calories remaining for today" : "Calories over today"} value={fmt(Math.abs(remaining))} unit="KCal"
              sub={`${fmt(intake)} eaten of ${fmt(target)}`} note={`Ate ${fmt(intake)} KCal, ${remaining >= 0 ? `${fmt(remaining)} more to go` : `${fmt(-remaining)} over`}`}
              color={pct >= 1 ? "text-bad" : pct >= 0.85 ? "text-bad" : pct >= 0.7 ? "text-mid" : ""} />
            <ProgressBar value={intake} max={target} color={pct >= 0.85 ? "bg-bad" : pct >= 0.7 ? "bg-mid" : "bg-brand"} />
            <BigStat kind="expenditure" label="Remaining to burn" value={fmt(Math.max(0, profile.expenditureGoal - log.expenditure))} unit="KCal" sub={`${fmt(log.expenditure)} of ${fmt(profile.expenditureGoal)} goal`}
              note={`Burned ${fmt(log.expenditure)} KCal, ${fmt(Math.max(0, profile.expenditureGoal - log.expenditure))} more to go`} />
            <ProgressBar value={log.expenditure} max={profile.expenditureGoal} color="bg-orange-500" />
            <BigStat kind="hydration" label="Remaining to drink" value={Math.max(0, profile.hydrationGoalL - log.hydrationL).toFixed(1)} unit="L" sub={`${log.hydrationL.toFixed(1)} of ${profile.hydrationGoalL} L goal`}
              note={`Drank ${log.hydrationL.toFixed(1)} L, ${Math.max(0, profile.hydrationGoalL - log.hydrationL).toFixed(1)} L more to go`} />
            <ProgressBar value={log.hydrationL} max={profile.hydrationGoalL} color="bg-sky-500" />
          </div>
        </Section>
      </div>

      <motion.button whileTap={{ scale: 0.98 }} className="btn-primary w-full !py-4 text-lg" onClick={() => { s.submitLog(date); setSaved(true); setTimeout(() => setSaved(false), 2500); }}>
        {saved ? <><Check size={20} />Saved!</> : <><Send size={20} />Submit</>}
      </motion.button>

      <CommandBar modes={["meal"]} onResult={(r) => {
        if (r.kind === "meals") setMulti({ blocks: r.meals, transcript: r.transcript });
        else if (r.kind === "meal") setParsed(r.parsed);
      }} />

      <MealsModal open={!!multi} mode="meal" blocks={multi?.blocks ?? []} transcript={multi?.transcript} note={pendingReview ? recoveredNote(pendingReview) : undefined}
        onClose={() => { setMulti(null); setPendingReview(null); }}
        onConfirm={async (bs) => { if (!(await claimFirst())) return; for (const b of bs) s.addMeal(date, b.bucket, b.items); setMulti(null); setPendingReview(null); }} />
      <ConfirmModal parsed={parsed} note={pendingReview ? recoveredNote(pendingReview) : undefined} onClose={() => { setParsed(null); setPendingReview(null); }} onConfirm={confirmMeal} />
    </div>
  );
}
