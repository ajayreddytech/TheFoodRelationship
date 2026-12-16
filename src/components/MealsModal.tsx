"use client";

import { useEffect, useState } from "react";
import { Mic, Plus, RefreshCw, Square, Trash2 } from "lucide-react";
import { BUCKET_TIMES, FoodItem, MEAL_BUCKETS, MealBucket, ParsedFood } from "@/lib/types";
import { scaleItem, todayISO } from "@/lib/dates";
import { correctInput, ParseMode } from "@/lib/parseClient";
import { useRecorder } from "@/lib/useRecorder";
import { rescaleItem, useItemBase } from "@/lib/rescale";
import { Modal } from "./ui";

export interface MealBlock { bucket: MealBucket; items: FoodItem[] }

const toBlocks = (bs: ParsedFood[]): MealBlock[] => bs.map((b) => ({ bucket: b.target_bucket, items: b.items }));

interface Props {
  open: boolean;
  /** "meal" confirms logged meals; "plan" also shows an editable plan date. */
  mode: Exclude<ParseMode, "cook" | "auto">;
  blocks: ParsedFood[];
  transcript?: string;
  date?: string;
  onClose: () => void;
  onConfirm: (blocks: MealBlock[], date: string) => void;
  /** Optional explanation shown above the table (e.g. for an entry recovered after a failed attempt). */
  note?: string;
}

const BLANK: FoodItem = { name: "", quantity: "1 serving", calories: 0, macros: { protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 }, micros: {} };

export function MealsModal({ open, mode, blocks: initial, transcript: t0, date: d0, onClose, onConfirm, note }: Props) {
  const [blocks, setBlocks] = useState<MealBlock[]>([]);
  const [date, setDate] = useState(todayISO());
  const [transcript, setTranscript] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { base, carry } = useItemBase();

  useEffect(() => {
    if (!open) return;
    setBlocks(toBlocks(initial));
    setDate(d0 ?? todayISO());
    setTranscript(t0);
    setErr(null);
  }, [open, initial, d0, t0, mode]);

  // Re-speak corrects the tables below; rows that aren't mentioned stay as they are.
  const respeak = useRecorder(async (audio) => {
    setBusy(true); setErr(null);
    try {
      const r = await correctInput(audio, { blocks, date }, mode);
      setBlocks(r.blocks);
      if (r.transcript) setTranscript(r.transcript);
      if (mode === "plan" && r.date && r.date >= todayISO()) setDate(r.date);
    } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
    setBusy(false);
  });

  const patchBlock = (bi: number, fn: (items: FoodItem[]) => FoodItem[]) => setBlocks((bs) => bs.map((b, i) => (i === bi ? { ...b, items: fn(b.items) } : b)));
  const patchItem = (bi: number, ii: number, p: Partial<FoodItem>) => patchBlock(bi, (xs) => xs.map((x, j) => (j === ii ? carry(x, { ...x, ...p }) : x)));
  // A quantity change re-derives calories and nutrients from the row's original values, so totals update as you type.
  const setQuantity = (bi: number, ii: number, q: string) => patchBlock(bi, (xs) => xs.map((x, j) => (j === ii ? carry(x, rescaleItem(base(x), q) ?? { ...x, quantity: q }) : x)));
  const setCalories = (bi: number, ii: number, cal: number) =>
    patchBlock(bi, (xs) => xs.map((x, j) => (j === ii ? (x.calories > 0 ? scaleItem(x, cal / x.calories) : { ...x, calories: cal }) : x)));
  const grand = blocks.reduce((s, b) => s + b.items.reduce((a, i) => a + i.calories, 0), 0);
  const valid = blocks.length > 0 && blocks.every((b) => b.items.length && b.items.every((i) => i.name.trim()));

  return (
    <Modal open={open} onClose={onClose} title={mode === "plan" ? "Confirm meal plan" : "Confirm meals"}>
      <div className="mb-3 space-y-2">
        <div className="flex items-center gap-2 pl-1.5 pr-11 text-sm">
          {mode === "plan" ? <span className="font-medium">Plan For</span> : <span className="text-subtle">{blocks.length} meal{blocks.length === 1 ? "" : "s"} found</span>}
        </div>
        <div className="flex items-center justify-between gap-2">
        {mode === "plan" ? (
          <input type="date" aria-label="Plan date" className="input !w-auto" value={date} min={todayISO()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        ) : <span />}
        <button className="btn-ghost" onClick={respeak.recording ? respeak.stop : respeak.start} disabled={busy || respeak.processing || !respeak.supported}>
          {busy || respeak.processing ? <RefreshCw size={16} className="animate-spin" /> : respeak.recording ? <Square size={16} className="text-bad" fill="currentColor" /> : <Mic size={16} />}
          {respeak.recording ? `Stop (${respeak.seconds}s)` : "Re-speak"}
        </button>
        </div>
      </div>
      {note && <p className="mb-3 rounded-lg border border-mid/50 bg-mid/10 px-3 py-2 text-sm">{note}</p>}
      {transcript && <p className="mb-3 rounded-lg bg-muted px-3 py-1.5 text-xs italic text-subtle">“{transcript}”</p>}
      {(err || respeak.error) && <p role="alert" className="mb-2 text-sm text-bad">{err ?? respeak.error}</p>}

      <div className="space-y-4">
        {blocks.map((b, bi) => (
          <div key={bi} className="rounded-2xl border border-line bg-muted/30 p-3">
            <div className="mb-1 flex items-center justify-between gap-2">
              {mode === "plan" ? <div><div className="text-xl font-bold">{b.bucket}</div><div className="text-xs text-subtle">{BUCKET_TIMES[b.bucket]}</div></div> : <div>
                <select aria-label="Meal bucket" value={b.bucket} onChange={(e) => setBlocks((bs) => bs.map((x, i) => (i === bi ? { ...x, bucket: e.target.value as MealBucket } : x)))} className="rounded-lg bg-transparent text-xl font-bold outline-none">
                  {MEAL_BUCKETS.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
                <div className="text-xs text-subtle">{BUCKET_TIMES[b.bucket]}</div>
              </div>}
                           {mode !== "plan" && <button aria-label="Remove this meal" className="p-2 text-subtle hover:text-bad" onClick={() => setBlocks((bs) => bs.filter((_, i) => i !== bi))}><Trash2 size={16} /></button>}
            </div>
            <div className="space-y-2.5 sm:space-y-0">
              {b.items.map((it, ii) => (
                <div key={ii} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 rounded-xl border border-line bg-muted/30 p-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,28%)_96px_36px] sm:rounded-none sm:border-0 sm:border-t sm:border-line sm:bg-transparent sm:p-0 sm:py-2">
                  <input aria-label="Item" placeholder="Item" className="input col-span-3 min-w-0 sm:col-span-1" value={it.name} onChange={(e) => patchItem(bi, ii, { name: e.target.value })} />
                  <input aria-label="Quantity" placeholder="Quantity" className="input min-w-0" value={it.quantity} onChange={(e) => setQuantity(bi, ii, e.target.value)} />
                  <input aria-label="Calories" placeholder="Calories" type="number" min={0} className="input min-w-0" value={it.calories} onChange={(e) => setCalories(bi, ii, Math.max(0, Number(e.target.value) || 0))} />
                  <button aria-label="Remove item" className="justify-self-end p-2 text-subtle hover:text-bad sm:justify-self-auto" onClick={() => patchBlock(bi, (xs) => xs.filter((_, j) => j !== ii))}><Trash2 size={16} /></button>
                </div>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between">
              <button className="btn-ghost !py-1.5" onClick={() => patchBlock(bi, (xs) => [...xs, { ...BLANK }])}><Plus size={14} />Add item</button>
              <span className="text-sm font-medium text-orange-500">{Math.round(b.items.reduce((a, i) => a + i.calories, 0))} KCal</span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {mode !== "plan" ? <button className="btn-ghost" onClick={() => setBlocks((bs) => [...bs, { bucket: "Breakfast", items: [{ ...BLANK }] }])}><Plus size={16} />Add Another Meal</button> : <span />}
        <span className="text-sm font-semibold">Total: {Math.round(grand)} KCal</span>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn-primary" disabled={!valid} onClick={() => onConfirm(blocks, date)}>{mode === "plan" ? "Save Plan" : `Confirm ${blocks.length > 1 ? "All" : ""}`}</button>
      </div>
    </Modal>
  );
}
