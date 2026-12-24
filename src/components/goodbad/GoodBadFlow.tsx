"use client";

import { useState } from "react";
import { DayMap, GBDay, GBStep, todayKey, WHY_FIRST, WHY_NEXT } from "@/lib/goodBad";
import { useContent } from "@/lib/contentStore";

interface Props {
  date: string;
  days: DayMap;
  onSave: (d: GBDay) => void;
  onClose: () => void;
}

/** Bad day: step 1 is the time, then "why" questions dig down to the root cause. */
export function GoodBadFlow({ date, days, onSave, onClose }: Props) {
  const [step, setStep] = useState<"time" | "why">("time");
  const [time, setTime] = useState(date === todayKey() ? new Date().toTimeString().slice(0, 5) : "");
  const [chain, setChain] = useState<GBStep[]>([]);
  const [text, setText] = useState("");

  const question = chain.length === 0 ? WHY_FIRST : WHY_NEXT;
  // Your own triggers from My Why, shown as they are. Nothing is added or filled in here.
  const triggerList = useContent((s) => s.reflection.triggers);
  const causes = [...new Set(triggerList.map((t) => t.trigger.trim()).filter(Boolean))];

  const addWhy = () => {
    const a = text.trim();
    if (!a) return;
    setChain([...chain, { q: question, a }]);
    setText("");
  };

  const finish = () => {
    const pending = text.trim();
    const all = pending ? [...chain, { q: question, a: pending }] : chain;
    const last = all[all.length - 1];
    if (!last) return;
    onSave({ date, result: "bad", approxTime: time || "unknown", chain: all, rootCause: last.a });
    onClose();
  };

  if (step === "time") {
    return (
      <div className="gb-modal" role="dialog" aria-modal="true">
        <div className="gb-sheet">
          <p className="gb-eyebrow">Bad day · step 1 of 2</p>
          <h2>Roughly what time did it happen?</h2>
          <p className="gb-sub">An approximate time is enough.</p>
          <form className="gb-stack" onSubmit={(e) => { e.preventDefault(); setStep("why"); }}>
            <input className="gb-input" type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
            <div className="gb-modal-actions">
              <button type="button" className="gb-btn ghost" onClick={onClose}>Cancel</button>
              <span className="spacer" />
              <button type="button" className="gb-btn ghost" onClick={() => { setTime(""); setStep("why"); }}>Not sure</button>
              <button type="submit" className="gb-btn bad">Next</button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="gb-modal" role="dialog" aria-modal="true">
      <div className="gb-sheet">
        <p className="gb-eyebrow">Digging for the root · level {chain.length + 1}</p>
        {chain.length > 0 && (
          <ol className="gb-trail">
            {chain.map((c, i) => (
              <li key={i}><span className="q">Why {i + 1}</span><span>{c.a}</span></li>
            ))}
          </ol>
        )}
        <h2>{question}</h2>
        <form className="gb-stack" onSubmit={(e) => { e.preventDefault(); addWhy(); }}>
          {causes.length > 0 && (
            <select className="gb-input" aria-label="Pick a common root cause" value="" onChange={(e) => e.target.value && setText(e.target.value)}>
              <option value="">Pick one of your triggers…</option>
              {causes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
          <textarea className="gb-input" rows={3} required={chain.length === 0} placeholder="Be honest. Write what was really going on." value={text} onChange={(e) => setText(e.target.value)} />
          <div className="gb-modal-actions">
            <button type="button" className="gb-btn ghost" onClick={onClose}>Cancel</button>
            <span className="spacer" />
            <button type="button" className="gb-btn ghost" onClick={finish}>I&apos;ve hit the root cause</button>
            <button type="submit" className="gb-btn bad">Next why</button>
          </div>
        </form>
      </div>
    </div>
  );
}
