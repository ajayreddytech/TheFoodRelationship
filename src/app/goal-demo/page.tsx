"use client";

import { useState } from "react";
import { GoalBox } from "@/components/GoalView";

const STATES = [
  { label: "Start: nothing burned yet", progress: 0, base: 1000, today: null },
  { label: "Good day: +230 KCal today", progress: 500, base: 1000, today: 230 },
  { label: "Zero day: 0 KCal today", progress: 900, base: 1000, today: 0 },
  { label: "Bad day: −200 KCal today", progress: -200, base: 1000, today: -200 },
  { label: "Full: goal reached", progress: 1000, base: 1000, today: 150 },
];

export default function GoalDemo() {
  const [live, setLive] = useState(900);
  const [liveToday, setLiveToday] = useState<number | null>(230);
  return (
    <div className="flex flex-col items-center gap-10 p-6">
      <div className="flex flex-col items-center gap-3">
        <GoalBox progress={live} base={1000} reached={false} today={liveToday} />
        <p className="font-semibold">Live: {live} of 1,000 KCal</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setLive(live - 200)}>-200 (bad day)</button>
          <button type="button" className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setLive(Math.min(1000, live + 100))}>+100</button>
          <button type="button" className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setLive(0)}>Reset</button>
          <button type="button" className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setLiveToday(230)}>Today +230</button>
          <button type="button" className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setLiveToday(-200)}>Today −200</button>
          <button type="button" className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setLiveToday(0)}>Today 0</button>
          <button type="button" className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setLiveToday(null)}>Nothing logged</button>
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-center gap-6">
        {STATES.map((s) => (
          <div key={s.label} className="flex flex-col items-center gap-2 text-center text-sm">
            <GoalBox progress={s.progress} base={s.base} reached={false} today={s.today} />
            <p className="max-w-[180px] font-semibold">{s.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
