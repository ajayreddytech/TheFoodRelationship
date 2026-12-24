"use client";

import { useState } from "react";
import { fmtShort, fmtTime, pad, todayKey, GBDay } from "@/lib/goodBad";
import { useGoodBadDays } from "@/lib/useGoodBadDays";
import { GoodBadFlow } from "./GoodBadFlow";
import { SignInNote } from "./SignInNote";
import { PageHeader } from "../ui";

export function GoodBadCalendar() {
  const { signedIn, days, error, save, remove } = useGoodBadDays();
  const [month, setMonth] = useState(() => new Date());
  const [selected, setSelected] = useState<string | null>(null);
  const [badDate, setBadDate] = useState<string | null>(null);

  if (!signedIn) return <SignInNote />;

  const y = month.getFullYear();
  const m = month.getMonth();
  const offset = (new Date(y, m, 1).getDay() + 6) % 7; // Monday first
  const n = new Date(y, m + 1, 0).getDate();
  const today = todayKey();
  const title = new Date(y, m, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const e = selected ? days.get(selected) : undefined;

  return (
    <div className="gb">
      <PageHeader title="Change Day Calendar" subtitle="See your good and bad days month by month" />
      {error && <p className="gb-sub" role="alert">{error}</p>}
      <div className="gb-grid gb-cal-layout">
        <section className="gb-card">
          <div className="gb-cal-head">
            <button className="gb-btn ghost" type="button" aria-label="Previous month" onClick={() => { setMonth(new Date(y, m - 1, 1)); setSelected(null); }}>‹</button>
            <h2>{title}</h2>
            <button className="gb-btn ghost" type="button" aria-label="Next month" onClick={() => { setMonth(new Date(y, m + 1, 1)); setSelected(null); }}>›</button>
          </div>
          <div className="gb-weekdays">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => <span key={w}>{w}</span>)}</div>
          <div className="gb-cal">
            {Array.from({ length: offset }, (_, i) => <span key={`b${i}`} className="gb-cell blank" />)}
            {Array.from({ length: n }, (_, i) => {
              const d = i + 1;
              const k = `${y}-${pad(m + 1)}-${pad(d)}`;
              const entry = days.get(k);
              const cls = [entry ? entry.result : "", k === today ? "today" : "", selected === k ? "sel" : ""].join(" ");
              return (
                <button key={k} className={`gb-cell ${cls}`} type="button" aria-label={fmtShort(k)} onClick={() => setSelected(k)}>{d}</button>
              );
            })}
          </div>
          <div className="gb-legend"><span className="gb-dot good" />Good<span className="gb-dot bad" />Bad</div>
        </section>

        <section className="gb-card">
          {!selected ? (
            <p className="gb-sub">Tap a day to see it, or to fix it.</p>
          ) : (
            <DayDetail
              k={selected}
              entry={e}
              onGood={() => { save({ date: selected, result: "good", approxTime: null, chain: [], rootCause: "" }); }}
              onBad={() => setBadDate(selected)}
              onDelete={() => { if (confirm("Delete this entry permanently?")) { remove(selected); setSelected(null); } }}
            />
          )}
        </section>
      </div>

      {badDate && (
        <GoodBadFlow
          date={badDate}
          days={days}
          onSave={(d: GBDay) => save(d)}
          onClose={() => setBadDate(null)}
        />
      )}
    </div>
  );
}

function DayDetail({ k, entry, onGood, onBad, onDelete }: { k: string; entry: GBDay | undefined; onGood: () => void; onBad: () => void; onDelete: () => void }) {
  const actions = (
    <div className="gb-row">
      <button className="gb-btn good" type="button" onClick={onGood}>Mark good</button>
      <button className="gb-btn bad" type="button" onClick={onBad}>Mark bad</button>
      {entry && <button className="gb-btn ghost" type="button" onClick={onDelete}>Delete</button>}
    </div>
  );
  if (!entry) return <><p className="gb-eyebrow">{fmtShort(k)}</p><h3>No entry for this day</h3>{actions}</>;
  if (entry.result === "good") return <><p className="gb-eyebrow">{fmtShort(k)}</p><h3 className="gb-h-good">Good day</h3>{actions}</>;
  return (
    <>
      <p className="gb-eyebrow">{fmtShort(k)}</p>
      <h3 className="gb-h-bad">Bad day · {fmtTime(entry.approxTime)}</h3>
      {entry.chain.length > 0 && (
        <ol className="gb-trail">
          {entry.chain.map((c, i) => <li key={i}><span className="q">Why {i + 1}</span><span>{c.a}</span></li>)}
        </ol>
      )}
      <p className="gb-root"><b>Root cause:</b> {entry.rootCause || "—"}</p>
      {actions}
    </>
  );
}
