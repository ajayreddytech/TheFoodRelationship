"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarCheck, Pencil, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { useContent } from "@/lib/contentStore";
import { todayISO, parseISODate } from "@/lib/dates";
import { calorieTarget } from "@/lib/analytics";
import { CookDraft } from "@/lib/parseClient";
import { FoodItem, MEAL_BUCKETS, MealBucket, ParsedFood } from "@/lib/types";
import { Empty, PageHeader, Section, fmt } from "./ui";
import { byMeal, capWords, mealColor, shortQty, toMealBlocks } from "@/lib/mealStyle";
import { MealsModal } from "./MealsModal";
import { PlanPreview } from "./PlanPreview";
import { TodayPlanModal } from "./TodayPlanModal";
import { BatchStock } from "./BatchStock";
import { CommandBar } from "./CommandBar";
import { NutrientModal } from "./NutrientModal";

type Multi = { blocks: ParsedFood[]; transcript?: string; date?: string };


/** Groups a day's planned itemare edited as Lunch, as before. */
export function PlanView() {
  const plans = useContent((s) => s.plans);
  const { clearPlan, replacePlan, addPlan, pruneOldPlans, restorePlan } = useContent.getState();
  const lastDeleted = useContent((s) => s.lastDeleted);
  const profile = useStore((s) => s.profile);
  const [profileKind, setProfileKind] = useState<{ date: string; kind: "all" } | null>(null);
  const [editing, setEditing] = useState<{ date: string; blocks: ParsedFood[] } | null>(null);
  const [multi, setMulti] = useState<Multi | null>(null);
  const [incoming, setIncoming] = useState<CookDraft | null>(null);
  const [upcoming, setUpcoming] = useState(false);
  const [openDay, setOpenDay] = useState<string | null>(null);
  const today = todayISO();
  const target = calorieTarget(profile);

  useEffect(() => { pruneOldPlans(); }, [pruneOldPlans, today]);

  const future = useMemo(() => Object.keys(plans).filter((d) => d > today).sort(), [plans, today]);
  const dates = useMemo(() => [...(plans[today] ? [today] : []), ...(upcoming ? future : [])], [plans, today, future, upcoming]);

  const label = (d: string) => (d === today ? "Today" : parseISODate(d).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric", year: "numeric" }));

  return (
    <div className="space-y-5 pb-32">
      <PageHeader title="Meal Plan" subtitle="Each day's plan is treated as one meal — totals for the whole day" />
      {lastDeleted && <div><button className="btn-ghost" onClick={restorePlan}>Revert Deleted Plan ({lastDeleted.date})</button></div>}

      {dates.length === 0 ? (
        <Empty>
          No plan for today. Use the bar below, switch to <b>Plan</b> and say e.g. “Today I&apos;ll have oats with banana, dal rice and 2 rotis with aloo matar”.
        </Empty>
      ) : dates.map((d) => (
        <div key={d} role="button" tabIndex={0} aria-label={`Open ${label(d)} plan`} onClick={() => setOpenDay(d)} onKeyDown={(e) => { if (e.key === "Enter") setOpenDay(d); }} className="cursor-pointer">
          <Section title={label(d)} subtitle={`${d}${d > today ? " · upcoming" : ""}`} icon={<CalendarCheck size={18} />}>
            <PlanPreview items={plans[d]} className="max-h-48" />
          </Section>
        </div>
      ))}

      {future.length > 0 && (
        <button className="btn-ghost" onClick={() => setUpcoming((u) => !u)}>
          {upcoming ? "Hide upcoming plans" : `Show upcoming plans (${future.length})`}
        </button>
      )}

      <TodayPlanModal open={!!openDay} date={openDay ?? today} title={openDay ? `Meal Plan · ${label(openDay)}` : "Meal Plan"} onClose={() => setOpenDay(null)} />

      <BatchStock incoming={incoming} onConsumed={() => setIncoming(null)} />

      <NutrientModal kind={profileKind?.kind ?? null} subtitle={profileKind ? `${label(profileKind.date)} · whole day` : ""}
        items={profileKind ? plans[profileKind.date] ?? [] : []} calories={profileKind ? (plans[profileKind.date] ?? []).reduce((a, i) => a + i.calories, 0) : 0}
        onClose={() => setProfileKind(null)} />

      <MealsModal open={!!multi} mode="plan" blocks={multi?.blocks ?? []} transcript={multi?.transcript} date={multi?.date} onClose={() => setMulti(null)}
        onConfirm={(bs, date) => { addPlan(date, bs.flatMap((b) => b.items.map((i) => ({ ...i, planBucket: b.bucket })))); setMulti(null); }} />

      <MealsModal open={!!editing} mode="plan" blocks={editing ? editing.blocks : []} date={editing?.date} onClose={() => setEditing(null)}
        onConfirm={(bs, date) => { if (editing) replacePlan(editing.date, date, bs.flatMap((b) => b.items.map((i) => ({ ...i, planBucket: b.bucket })))); setEditing(null); }} />

      <CommandBar modes={["auto", "plan", "cook"]} onResult={(r) => {
        if (r.kind === "plan") setMulti({ blocks: r.meals, transcript: r.transcript, date: r.date });
        else if (r.kind === "cook") setIncoming(r.draft);
      }} />
    </div>
  );
}
