"use client";

import { FoodItem } from "@/lib/types";
import { byMeal, capWords, mealColor, shortQty } from "@/lib/mealStyle";
import { fmt } from "./ui";

/** A short look at a day's meals. Tap the card around it to open the whole plan. */
export function PlanPreview({ items, className = "max-h-36" }: { items: FoodItem[]; className?: string }) {
  return (
    <div className={`relative ${className} overflow-hidden text-sm`}>
      {byMeal(items).map(([meal, its]) => (
        <div key={meal} className="mb-2">
          <div className="flex justify-between gap-2 font-bold tracking-wide" style={{ color: mealColor(meal) }}><span>{meal}</span><span className="shrink-0 tabular-nums">{fmt(its.reduce((a, i) => a + i.calories, 0))} KCal</span></div>
          {its.map((i, k) => (
            <div key={k} className="flex justify-between gap-2 italic text-fg/85"><span className="truncate">{capWords(i.name)} <span className="text-subtle">(<span className="md:hidden">{shortQty(i.quantity)}</span><span className="hidden md:inline">{i.quantity}</span>)</span></span><span className="shrink-0 tabular-nums">{fmt(i.calories)}</span></div>
          ))}
        </div>
      ))}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-surface to-transparent" />
    </div>
  );
}
