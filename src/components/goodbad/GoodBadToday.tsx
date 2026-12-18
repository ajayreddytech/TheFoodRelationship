"use client";

import { useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import { addDays, DayMap, fmtLong, fmtTime, goodStats, keyOf, parseKey, todayKey, GBDay } from "@/lib/goodBad";
import { useGoodBadDays } from "@/lib/useGoodBadDays";
import { useStore } from "@/lib/store";
import { loadGoodBadIntro, saveGoodBadIntro } from "@/lib/goodBad";
import { GoodBadFlow } from "./GoodBadFlow";
import { SignInNote } from "./SignInNote";
import { PageHeader } from "../ui";

/** The day the Today card is about: the day after the latest logged day, so an unlogged day stays until it is logged. */
function pendingKey(days: DayMap) {
  const tk = todayKey();
  let anchor: string | null = null;
  for (const k of days.keys()) if (k < tk && (!anchor || k > anchor)) anchor = k;
  if (!anchor) return tk;
  const next = keyOf(addDays(parseKey(anchor), 1));
  return next <= tk ? next : tk;
}

/** The wording at the top of this screen. It can be edited; the edited text is kept on this device. */
const INTRO_KEY = "gb-intro-v1";
const DEFAULT_INTRO = {
  question: "Did you keep a good relationship with food today?",
  sub: "Good means you ate in a way you feel good about. Bad means you binged, overate, or ate against what you decided. Be honest here.",
};

export function GoodBadToday() {
  const { signedIn, days, error, save, remove } = useGoodBadDays();
  const uid = useStore((s) => s.userId);
  const [editing, setEditing] = useState(false);
  const [badDate, setBadDate] = useState<string | null>(null);
  const [intro, setIntro] = useState(DEFAULT_INTRO);
  const [editIntro, setEditIntro] = useState(false);
  const [draft, setDraft] = useState(DEFAULT_INTRO);

  // Loads the heading from the account (so every device shows it). The browser copy is only a fallback.
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    loadGoodBadIntro(uid)
      .then((cloud) => { if (alive && cloud) setIntro(cloud); })
      .catch(() => { /* keep the last known wording */ });
    return () => { alive = false; };
  }, [uid]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(INTRO_KEY);
      if (saved) setIntro({ ...DEFAULT_INTRO, ...JSON.parse(saved) });
    } catch { /* keep the default wording */ }
  }, []);

  const saveIntro = async () => {
    setIntro(draft);
    try { localStorage.setItem(INTRO_KEY, JSON.stringify(draft)); } catch { /* not saved on this device */ }
    setEditIntro(false);
    if (uid) { try { await saveGoodBadIntro(uid, draft); } catch { /* kept on this device; will retry on next save */ } }
  };

  if (!signedIn) return <SignInNote />;

  const k = pendingKey(days);
  const isToday = k === todayKey();
  const e = days.get(k);
  const s = goodStats(days);
  const showAnswers = !e || editing;
  const te = days.get(todayKey());

  const answerGood = (date: string) => {
    const existing = days.get(date);
    if (existing?.result === "bad" && !confirm("Change this day to good? Its saved reasons will be removed.")) return;
    save({ date, result: "good", approxTime: null, chain: [], rootCause: "" });
    setEditing(false);
  };

  const clear = (date: string) => { setEditing(false); remove(date); };

  return (
    <div className="gb">
      <PageHeader title="Change Day Log" subtitle="Tell us how each day with food went" />
      {error && <p className="gb-sub" role="alert">{error}</p>}
      <div className="gb-grid gb-today-layout">
        <section className="gb-card gb-relative">
          <button className="gb-edit" type="button" aria-label="Edit this text" title="Edit this text" onClick={() => { setDraft(intro); setEditIntro(true); }}>
            <Pencil size={16} />
          </button>
          <p className="gb-eyebrow">{fmtLong(parseKey(k))}{isToday ? "" : " · not logged yet"}</p>
          {editIntro ? (
            <form className="gb-stack" onSubmit={(e) => { e.preventDefault(); saveIntro(); }}>
              <input className="gb-input" aria-label="Question" value={draft.question} onChange={(e) => setDraft({ ...draft, question: e.target.value })} />
              <textarea className="gb-input" aria-label="Explanation" rows={4} value={draft.sub} onChange={(e) => setDraft({ ...draft, sub: e.target.value })} />
              <div className="gb-row">
                <button type="button" className="gb-btn ghost" onClick={() => setEditIntro(false)}>Cancel</button>
                <button type="submit" className="gb-btn good">Save</button>
              </div>
            </form>
          ) : (
            <>
              <h2 className="gb-question">{intro.question}</h2>
              <p className="gb-sub">{intro.sub}</p>
            </>
          )}

          {showAnswers ? (
            <div className="gb-answers">
              <button className="gb-answer good" type="button" onClick={() => answerGood(k)}><span className="gb-big">Good</span></button>
              <button className="gb-answer bad" type="button" onClick={() => setBadDate(k)}><span className="gb-big">Bad</span></button>
            </div>
          ) : (
            <div className={`gb-status ${e.result}`}>
              <div>
                <span className="gb-big">{e.result === "good" ? "Good day" : "Bad day"}</span>
                {e.result === "good"
                  ? <p>Good day logged. Keep building.</p>
                  : <><p>Time: {fmtTime(e.approxTime)}</p><p>Root cause: {e.rootCause || "—"}</p></>}
              </div>
              <div className="gb-row">
                <button className="gb-btn ghost" type="button" onClick={() => setEditing(true)}>Change answer</button>
                {isToday && <button className="gb-btn ghost" type="button" onClick={() => clear(k)}>Clear</button>}
              </div>
            </div>
          )}
          {editing && <button className="gb-link" type="button" onClick={() => setEditing(false)}>Cancel</button>}

          {!isToday && te && (
            <div className="gb-row">
              <span className="gb-sub">Today: {te.result === "good" ? "Good" : "Bad"}</span>
              <button className="gb-btn ghost" type="button" onClick={() => clear(todayKey())}>Clear today</button>
            </div>
          )}
        </section>

        <section className="gb-stack-col" style={{ display: "grid", gap: 16 }}>
          <div className="gb-stat-grid">
            <div className="gb-stat gold"><div className="gb-num">{s.cur}</div><div className="gb-lbl">Current streak</div></div>
            <div className="gb-stat gold"><div className="gb-num">{s.best}</div><div className="gb-lbl">Overall best streak</div></div>
            <div className="gb-stat g"><div className="gb-num">{s.good}</div><div className="gb-lbl">Overall good days</div></div>
            <div className="gb-stat b"><div className="gb-num">{s.bad}</div><div className="gb-lbl">Overall bad days</div></div>
          </div>
          <section className="gb-card">
            <h3>Last 7 days</h3>
            <div className="gb-week">
              {Array.from({ length: 7 }, (_, i) => {
                const d = addDays(new Date(), -i);
                const key = keyOf(d);
                const entry = days.get(key);
                const wd = parseKey(key).toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2);
                return (
                  <div key={key} className={`gb-wd ${entry ? entry.result : ""} ${key === todayKey() ? "today" : ""}`}>
                    <span>{wd}</span><i title={key} />
                  </div>
                );
              })}
            </div>
          </section>
        </section>
      </div>

      {badDate && (
        <GoodBadFlow
          date={badDate}
          days={days}
          onSave={(d: GBDay) => save(d)}
          onClose={() => { setBadDate(null); setEditing(false); }}
        />
      )}
    </div>
  );
}
