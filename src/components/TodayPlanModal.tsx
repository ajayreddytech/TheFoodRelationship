"use client";

import { useState } from "react";
import { CalendarCheck, Loader2, Mic, Pencil, Send, Square, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { useContent } from "@/lib/contentStore";
import { calorieTarget } from "@/lib/analytics";
import { todayISO } from "@/lib/dates";
import { FoodItem, ParsedFood } from "@/lib/types";
import { parseInput } from "@/lib/parseClient";
import { useRecorder } from "@/lib/useRecorder";
import { byMeal, capWords, mealColor, shortQty, toMealBlocks } from "@/lib/mealStyle";
import { fmt, Modal } from "./ui";
import { MealsModal } from "./MealsModal";
import { NutrientModal } from "./NutrientModal";

type Audio = Parameters<typeof parseInput>[0]["audio"];

/** Today's meal plan in a pop-up: view, edit, add, delete and nutrition, the same as the Meal Plan page. */
export function TodayPlanModal({ open, onClose, date = todayISO(), title = "Today's Meal Plan" }: { open: boolean; onClose: () => void; date?: string; title?: string }) {
  const plans = useContent((s) => s.plans);
  const { clearPlan, replacePlan, addPlan, restorePlan } = useContent.getState();
  const lastDeleted = useContent((s) => s.lastDeleted);
  const profile = useStore((s) => s.profile);
  const today = date;
  const items: FoodItem[] = plans[today] ?? [];
  const total = items.reduce((a, i) => a + i.calories, 0);
  const target = calorieTarget(profile);

  const [editing, setEditing] = useState<ParsedFood[] | null>(null);
  const [adding, setAdding] = useState<{ blocks: ParsedFood[]; date: string; transcript?: string } | null>(null);
  const [nutrition, setNutrition] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handle = async (input: { text?: string; audio?: Audio }) => {
    setBusy(true); setErr(null);
    try {
      const r = await parseInput({ ...input, mode: "plan" });
      if (r.kind === "plan") { setAdding({ blocks: r.meals, date: r.date, transcript: r.transcript }); setText(""); }
      else setErr("Say or type the plan, for example: oats with banana for breakfast.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong.");
    }
    setBusy(false);
  };
  const rec = useRecorder((audio) => handle({ audio }));
  const submit = () => { if (text.trim() && !busy) handle({ text: text.trim() }); };

  return (
    <>
      <Modal open={open} onClose={onClose} title={title}>
        <div className="space-y-4">
          {items.length === 0 ? (
            <div className="space-y-3 py-2 text-center">
              <p className="text-sm text-subtle">Nothing planned for today yet.</p>
              {lastDeleted?.date === today && <button className="btn-ghost" onClick={restorePlan}>Revert Deleted Plan</button>}
            </div>
          ) : (
            <>
              <div>
                <div className="text-center text-3xl font-extrabold leading-none tabular-nums text-orange-500">{fmt(total)} <span className="text-base font-semibold text-subtle">KCal</span></div>
                <p className={`mt-1.5 truncate border-b border-line pb-3 text-center text-sm ${total > target ? "text-bad" : "text-subtle"}`}>{fmt(Math.abs(target - total))} KCal {total > target ? "over" : "under"} {fmt(target)} target</p>
              </div>

              <div className="space-y-3">
                {byMeal(items).map(([meal, its]) => (
                  <div key={meal}>
                    <div className="mb-1 flex justify-between text-sm font-semibold"><span style={{ color: mealColor(meal) }} className="font-bold tracking-wide">{meal}</span><span style={{ color: mealColor(meal) }} className="font-bold tracking-wide tabular-nums">{fmt(its.reduce((a, i) => a + i.calories, 0))} KCal</span></div>
                    <ul className="grid gap-1 text-sm">
                      {its.map((i, k) => (
                        <li key={k} className="flex justify-between gap-2 rounded-lg bg-muted/40 px-3 py-1.5 italic text-fg/85"><span>{capWords(i.name)} <span className="text-subtle">(<span className="md:hidden">{shortQty(i.quantity)}</span><span className="hidden md:inline">{i.quantity}</span>)</span></span><span className="italic tabular-nums text-fg/85">{fmt(i.calories)}</span></li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button className="btn-ghost flex-1" onClick={() => setNutrition(true)}>Nutrition info</button>
                <button aria-label="Edit plan" title="Edit" className="btn-ghost !p-2" onClick={() => setEditing(toMealBlocks(items))}><Pencil size={16} /></button>
                <button aria-label="Delete plan" title="Delete" className="btn-ghost !p-2 text-bad" onClick={() => { if (confirm("Delete today's plan?")) clearPlan(today); }}><Trash2 size={16} /></button>
              </div>
            </>
          )}

          <div className="flex items-center gap-2 border-t border-line pt-4">
            <input aria-label="Add to today's plan" className="input min-w-0 flex-1" placeholder="Add to today's plan…" value={text}
              onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") submit(); }} />
            <button aria-label={rec.recording ? "Stop" : "Speak"} title={rec.recording ? "Stop" : "Speak"} className="btn-ghost !p-2"
              onClick={rec.recording ? rec.stop : rec.start} disabled={busy || rec.processing || !rec.supported}>
              {rec.recording ? <Square size={16} className="text-bad" fill="currentColor" /> : <Mic size={16} />}
            </button>
            <button aria-label="Add" title="Add" className="btn-primary !p-2" onClick={submit} disabled={busy || !text.trim()}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </div>
          {err && <p className="text-sm text-bad">{err}</p>}
        </div>
      </Modal>

      <MealsModal open={!!editing} mode="plan" blocks={editing ?? []} date={today} onClose={() => setEditing(null)}
        onConfirm={(bs, date) => { replacePlan(today, date, bs.flatMap((b) => b.items.map((i) => ({ ...i, planBucket: b.bucket })))); setEditing(null); }} />

      <MealsModal open={!!adding} mode="plan" blocks={adding?.blocks ?? []} transcript={adding?.transcript} date={adding?.date} onClose={() => setAdding(null)}
        onConfirm={(bs, date) => { addPlan(date, bs.flatMap((b) => b.items.map((i) => ({ ...i, planBucket: b.bucket })))); setAdding(null); setText(""); }} />

      <NutrientModal kind={nutrition ? "all" : null} subtitle="Meal plan · whole day" items={items} calories={total} onClose={() => setNutrition(false)} />
    </>
  );
}
