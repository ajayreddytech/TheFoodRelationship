"use client";

import { CSSProperties, ReactNode, useState } from "react";
import {
  buildSeries, DayMap, fmtDM, GRANS, Gran, keyOf, pad, parseKey, pctOf, periodLabel, RECENT_N,
  rankCauses, runsOf, Run, shortLabel, summarize, tally, timeBucket, todayKey, TimeBucket, WEEKDAYS_FULL,
} from "@/lib/goodBad";
import { useGoodBadDays } from "@/lib/useGoodBadDays";
import { SignInNote } from "./SignInNote";
import { PageHeader } from "../ui";

// A slip logged without a time is spread over the day like this (past days only).
const PAST_UNKNOWN_SPLIT: Record<"Night" | "Morning" | "Afternoon" | "Evening", number> = { Night: 0.55, Morning: 0.25, Afternoon: 0.1, Evening: 0.1 };

const kpi = (n: string | number, label: string, cls = "") => (
  <div className={`gb-stat ${cls}`}><div className="gb-num">{n}</div><div className="gb-lbl">{label}</div></div>
);

export function GoodBadInsights() {
  const { signedIn, days, error } = useGoodBadDays();
  if (!signedIn) return <SignInNote />;
  return <div className="gb"><PageHeader title="Change Day Insights" subtitle="What your good and bad days are telling you" />{error && <p className="gb-sub" role="alert">{error}</p>}{days.size ? <Insights days={days} /> : (
    <section className="gb-card"><h3>No data yet</h3><p className="gb-sub">Insights appear here after your first logged day.</p></section>
  )}</div>;
}

function Insights({ days }: { days: DayMap }) {
  const entries = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
  const now = new Date();
  const tk = todayKey();
  const yr = String(now.getFullYear());
  const mo = tk.slice(0, 7);
  const moLabel = now.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const all = summarize(entries);
  const ySum = summarize(entries.filter((e) => e.date.startsWith(yr)));
  const mSum = summarize(entries.filter((e) => e.date.startsWith(mo)));

  // Good streaks only.
  const todayLogged = days.has(tk);
  const goodRuns = runsOf(entries, "good", tk, todayLogged);
  const curGood = goodRuns.find((r) => r.active)?.len ?? 0;
  const topStreaks = [...goodRuns].sort((a, b) => b.len - a.len || b.start.localeCompare(a.start)).slice(0, 10);
  const recentStreaks = [...goodRuns].sort((a, b) => b.start.localeCompare(a.start));

  // Bad days by time of day.
  const badEntries = entries.filter((e) => e.result === "bad");
  const timeCounts: Record<"Morning" | "Afternoon" | "Evening" | "Night", number> = { Morning: 0, Afternoon: 0, Evening: 0, Night: 0 };
  badEntries.forEach((e) => {
    const b: TimeBucket = timeBucket(e.approxTime);
    if (b !== "Unknown") { timeCounts[b]++; return; }
    if (e.date < tk) (Object.keys(PAST_UNKNOWN_SPLIT) as (keyof typeof PAST_UNKNOWN_SPLIT)[]).forEach((k) => { timeCounts[k] += PAST_UNKNOWN_SPLIT[k]; });
    else timeCounts.Night++;
  });
  const tMax = Math.max(1, ...Object.values(timeCounts));

  // Bad days by weekday (Monday first).
  const wd = Array.from({ length: 7 }, () => ({ good: 0, bad: 0 }));
  entries.forEach((e) => { wd[(parseKey(e.date).getDay() + 6) % 7][e.result]++; });
  const wdMax = Math.max(1, ...wd.map((w) => w.bad));

  const topCauses = rankCauses(badEntries);

  // Month by month and year by year: percentages only. The current month and year count days so far.
  const tm = tk.slice(0, 7);
  const [fy, fm] = entries[0].date.split("-").map(Number);
  const monthKeys: string[] = [];
  for (let y = fy, m = fm; `${y}-${pad(m)}` <= tm;) {
    monthKeys.push(`${y}-${pad(m)}`);
    m++;
    if (m > 12) { m = 1; y++; }
  }
  const firstYear = Number(entries[0].date.slice(0, 4));
  const curYear = now.getFullYear();
  const years: number[] = [];
  for (let y = curYear; y >= firstYear; y--) years.push(y);

  const streakRow = (r: Run) => (
    <li key={r.start} className="gb-row-line">
      <b>{r.len} day{r.len > 1 ? "s" : ""}</b>
      <span>{fmtDM(r.start)} → {fmtDM(r.end)}</span>
      {r.active && <span className="gb-tag">current</span>}
    </li>
  );

  return (
    <div className="gb-grid two">
      <section className="gb-card gb-wide">
        <h3>Overall</h3>
        <div className="gb-stat-grid">
          {kpi(all.total, "Days logged")}
          {kpi(all.good, "Good days", "g")}
          {kpi(all.bad, "Bad days", "b")}
          {kpi(all.pct + "%", "Good Rate", "gold")}
        </div>
      </section>

      <section className="gb-card">
        <h3>This year · {yr}</h3>
        <div className="gb-stat-grid">
          {kpi(ySum.total, "Logged")}
          {kpi(ySum.good, "Good", "g")}
          {kpi(ySum.bad, "Bad", "b")}
          {kpi(ySum.pct + "%", "Good Rate", "gold")}
        </div>
      </section>

      <section className="gb-card">
        <h3>This month · {moLabel}</h3>
        <div className="gb-stat-grid">
          {kpi(mSum.total, "Logged")}
          {kpi(mSum.good, "Good", "g")}
          {kpi(mSum.bad, "Bad", "b")}
          {kpi(mSum.pct + "%", "Good Rate", "gold")}
        </div>
      </section>

      <section className="gb-card gb-wide">
        <h3>Top good streaks</h3>
        <div className="gb-stat-grid" style={{ marginBottom: 14 }}>{kpi(curGood, "Current good streak", "g")}</div>
        <PreviewList title="Top good streaks" items={topStreaks} render={streakRow} />
      </section>

      <ProgressCard days={days} tk={tk} />

      <section className="gb-card">
        <h3>All good streaks ({goodRuns.length})</h3>
        {goodRuns.length ? <PreviewList title="All good streaks" items={recentStreaks} render={streakRow} /> : <p className="gb-sub">No good streaks yet.</p>}
      </section>

      <section className="gb-card">
        <h3>Month by month</h3>
        <ul className="gb-entries scroll">
          {[...monthKeys].reverse().map((k) => {
            const [y, m] = k.split("-").map(Number);
            const isCur = k === tm;
            const t = tally(days, `${k}-01`, isCur ? tk : keyOf(new Date(y, m, 0)), tk);
            const label = new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
            return <li key={k} className="gb-row-line"><b>{label}{isCur ? " (so far)" : ""}</b><span>{pctOf(t)}</span></li>;
          })}
        </ul>
      </section>

      <section className="gb-card">
        <h3>Year by year</h3>
        <ul className="gb-entries">
          {years.map((y) => {
            const ys = String(y);
            const t = tally(days, `${ys}-01-01`, y === curYear ? tk : `${ys}-12-31`, tk);
            return <li key={ys} className="gb-row-line"><b>{ys}{y === curYear ? " (so far)" : ""}</b><span>{pctOf(t)}</span></li>;
          })}
        </ul>
      </section>

      <section className="gb-card">
        <h3>When do bad days happen?</h3>
        {(Object.keys(timeCounts) as (keyof typeof timeCounts)[]).map((b) => (
          <div key={b} className="gb-bar-row"><span>{b}</span><div className="gb-bar"><i style={{ width: `${(timeCounts[b] / tMax) * 100}%` }} /></div><b>{Math.round(timeCounts[b])}</b></div>
        ))}
      </section>

      <section className="gb-card">
        <h3>Bad days by weekday</h3>
        {wd.map((w, i) => (
          <div key={WEEKDAYS_FULL[i]} className="gb-bar-row"><span>{WEEKDAYS_FULL[i].slice(0, 3)}</span><div className="gb-bar"><i style={{ width: `${(w.bad / wdMax) * 100}%` }} /></div><b>{w.bad}/{w.good + w.bad}</b></div>
        ))}
      </section>

      <section className="gb-card">
        <h3>Top root causes</h3>
        {topCauses.length ? (
          <ul className="gb-entries">
            {topCauses.map((c) => <li key={c.text} className="gb-row-line gb-cause-row"><span>{c.text}</span><b>{c.n}×</b></li>)}
          </ul>
        ) : <p className="gb-sub">No root causes logged yet.</p>}
      </section>

      <section className="gb-card gb-wide">
        <h3>Root causes chart</h3>
        {topCauses.length ? <CauseBars list={topCauses} /> : <p className="gb-sub">No root causes logged yet.</p>}
      </section>
    </div>
  );
}

/** Shows the first RECENT_N items; "Show more" opens the whole list in a popup. */
function PreviewList<T>({ title, items, render }: { title: string; items: T[]; render: (t: T) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ul className="gb-entries">{items.slice(0, RECENT_N).map(render)}</ul>
      {items.length > RECENT_N && <button className="gb-btn ghost gb-more" type="button" onClick={() => setOpen(true)}>Show more ({items.length - RECENT_N})</button>}
      {open && (
        <div className="gb-modal" role="dialog" aria-modal="true">
          <div className="gb-sheet">
            <h3>{title}</h3>
            <ul className="gb-entries scroll">{items.map(render)}</ul>
            <div className="gb-modal-actions"><button className="gb-btn ghost" type="button" onClick={() => setOpen(false)}>Close</button></div>
          </div>
        </div>
      )}
    </>
  );
}

/** Column chart of the top root causes, largest first. Hover or tap a bar to name it. */
function CauseBars({ list }: { list: { text: string; n: number }[] }) {
  const [on, setOn] = useState<number | null>(null);
  const max = Math.max(1, ...list.map((c) => c.n));
  const pct = (v: number) => Math.round((v / max) * 100);
  const ticks = [...new Set([max, Math.round(max / 2), 0])];
  const shade = (i: number) => (list.length > 1 ? 34 + (i / (list.length - 1)) * 46 : 34);
  const info = on !== null ? list[on] : null;
  return (
    <>
      <p className="gb-cc-info">{info ? <><b>{info.text}</b> · {info.n} day{info.n > 1 ? "s" : ""}</> : "Hover or tap a bar to see its root cause."}</p>
      <div className="gb-cc-body">
        <span className="gb-cc-ytitle">Days</span>
        <div className="gb-cc-area">
          {ticks.map((v) => (
            <span key={v}>
              <i className="gb-cc-grid" style={{ ["--p" as string]: pct(v) } as CSSProperties} />
              <span className="gb-cc-y" style={{ ["--p" as string]: pct(v) } as CSSProperties}>{v}</span>
            </span>
          ))}
          {list.map((c, i) => (
            <button
              key={c.text}
              type="button"
              className={`gb-col${on === i ? " on" : ""}`}
              onMouseEnter={() => setOn(i)}
              onMouseLeave={() => setOn(null)}
              onClick={() => setOn(i)}
              aria-label={`${c.text}: ${c.n} time${c.n > 1 ? "s" : ""}`}
              style={{ ["--h" as string]: pct(c.n), ["--l" as string]: `${shade(i).toFixed(0)}%` } as CSSProperties}
            >
              <span className="gb-col-bar" />
              <span className="gb-col-val">{c.n}</span>
            </button>
          ))}
        </div>
        <div className="gb-cc-names">{list.map((c) => <span key={c.text} className="gb-cc-name" title={c.text}>{c.text}</span>)}</div>
      </div>
    </>
  );
}

/** Good rate per day, week, month or year, or cumulative. */
function ProgressCard({ days, tk }: { days: DayMap; tk: string }) {
  const [gran, setGran] = useState<Gran>("month");
  const [cum, setCum] = useState(false);
  const series = buildSeries(days, gran, tk);

  const toggles = (
    <div className="gb-chart-head">
      <div className="gb-seg">
        {GRANS.map(([g, label]) => <button key={g} type="button" className={`gb-seg-btn${g === gran ? " active" : ""}`} onClick={() => setGran(g)}>{label}</button>)}
      </div>
      <div className="gb-seg">
        <button type="button" className={`gb-seg-btn${!cum ? " active" : ""}`} onClick={() => setCum(false)}>Per period</button>
        <button type="button" className={`gb-seg-btn${cum ? " active" : ""}`} onClick={() => setCum(true)}>Cumulative</button>
      </div>
    </div>
  );

  if (series.length < 2) {
    return <section className="gb-card gb-wide"><h3>Good Rate</h3>{toggles}<p className="gb-sub">Need at least two periods of data to draw the chart.</p></section>;
  }

  let values: number[];
  if (cum) {
    let g = 0, d = 0;
    values = series.map((s) => { g += s.good; d += s.days; return d ? (g / d) * 100 : 0; });
  } else {
    values = series.map((s) => (s.days ? (s.good / s.days) * 100 : 0));
  }

  const W = 600, H = 240, L = 40, R = 14, T = 16, B = 30;
  const n = values.length;
  const x = (i: number) => L + (i * (W - L - R)) / (n - 1);
  const y = (v: number) => T + (1 - v / 100) * (H - T - B);
  const pts = values.map((v, i) => [x(i), y(v)] as [number, number]);
  const line = gran === "day" && !cum ? linePath(pts) : smoothPath(pts);
  const area = `${line} L${x(n - 1).toFixed(1)} ${H - B} L${x(0).toFixed(1)} ${H - B} Z`;
  const last = values[n - 1];
  const title = cum ? "Cumulative" : "Good Rate";

  return (
    <section className="gb-card gb-wide">
      <div className="gb-chart-title">
        <h3>{title} · by {gran}</h3>
        <b className="gb-chart-now">{last.toFixed(1)}%</b>
      </div>
      {toggles}
      <svg className="gb-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title} by ${gran}`}>
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="gb-grid-line" />
            <text x={L - 8} y={y(v) + 4} className="gb-axis" textAnchor="end">{v}%</text>
          </g>
        ))}
        <path d={area} fill="rgba(255, 224, 138, .25)" />
        <path d={line} fill="none" stroke="#ffd77a" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        {n <= 60 && pts.map(([px, py], i) => (
          <circle key={series[i].key} cx={px} cy={py} r={3.4} className="gb-dot-pt"><title>{`${periodLabel(series[i].key, gran)}: ${values[i].toFixed(1)}%`}</title></circle>
        ))}
        <text x={x(0)} y={H - 8} className="gb-axis" textAnchor="start">{shortLabel(series[0].key, gran)}</text>
        <text x={x(n - 1)} y={H - 8} className="gb-axis" textAnchor="end">{shortLabel(series[n - 1].key, gran)}</text>
      </svg>
    </section>
  );
}

// Catmull-Rom through the points, as Bezier segments: a smooth curve.
function smoothPath(pts: [number, number][]) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

// Straight segments: used for the daily chart so each day stays at 0% or 100%.
function linePath(pts: [number, number][]) {
  return pts.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join(" ");
}
