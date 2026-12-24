"use client";

import { useCallback, useEffect, useState } from "react";
import { useStore } from "./store";
import { useContent } from "./contentStore";
import { DayMap, deleteGoodBadDay, GBDay, listGoodBadDays, saveGoodBadDay } from "./goodBad";

// TEMPORARY PREVIEW (remove when done): ?gbpreview=1 in the address shows sample days without signing in.
const PREVIEW = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("gbpreview");
function sampleDays(): DayMap {
  const m: DayMap = new Map();
  const reasons = [
    ["Late-night snacking after dinner", "Sweets and chocolate in the cupboard"],
    ["Skipped lunch, then overate at dinner", "Ate out at a party"],
    ["Stress at work, ate biscuits", "Felt bored in the evening"],
  ];
  for (let i = 0; i < 60; i++) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (i === 3 || i === 9 || i === 20) continue; // a few unlogged days
    if (i % 4 === 1) {
      const r = reasons[i % reasons.length];
      m.set(key, { date: key, result: "bad", approxTime: i % 3 === 0 ? "21:30" : "14:10", chain: [{ q: "Why did it happen?", a: r[0] }, { q: "Why was that?", a: r[1] }], rootCause: r[1] });
    } else {
      m.set(key, { date: key, result: "good", approxTime: null, chain: [], rootCause: "" });
    }
  }
  return m;
}

/**
 * Keeps My Why's triggers in step with the days. A bad day's root cause becomes a trigger (action left blank for you).
 * Clearing a day, or changing it to good or to a new cause, removes what that day created:
 * a trigger goes only when no other bad day still uses it. Triggers you typed yourself are never removed.
 */
function syncTriggersForDay(date: string, reason: string | null) {
  const cur = useContent.getState().reflection;
  let triggers = cur.triggers
    .map((x) => (x.days?.includes(date) ? { ...x, days: x.days.filter((d) => d !== date) } : x))
    .filter((x) => !(x.days && x.days.length === 0));
  const t = reason?.trim() ?? "";
  if (t) {
    const hit = triggers.findIndex((x) => x.trigger.trim().toLowerCase() === t.toLowerCase());
    if (hit === -1) triggers = [...triggers, { trigger: t, action: "", days: [date] }];
    // A trigger you typed yourself (no days list) stays as it is and is not claimed by the day.
    else if (triggers[hit].days) triggers = triggers.map((x, i) => (i === hit ? { ...x, days: [...(x.days ?? []), date] } : x));
  }
  if (JSON.stringify(triggers) !== JSON.stringify(cur.triggers)) useContent.getState().saveReflection({ ...cur, triggers });
}

/** The signed-in user's good / bad days, kept in step with the cloud. */
export function useGoodBadDays() {
  const uid = useStore((s) => s.userId);
  const [days, setDays] = useState<DayMap>(() => (PREVIEW ? sampleDays() : new Map()));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) return;
    let alive = true;
    listGoodBadDays(uid)
      .then((list) => { if (alive) setDays(new Map(list.map((d) => [d.date, d]))); })
      .catch((e) => { if (alive) setError(e instanceof Error ? e.message : "Could not load your days."); });
    return () => { alive = false; };
  }, [uid]);

  const save = useCallback(async (day: GBDay) => {
    setDays((prev) => new Map(prev).set(day.date, day));
    syncTriggersForDay(day.date, day.result === "bad" ? day.rootCause : null);
    if (!uid) return; // preview: only the screen changes
    try { await saveGoodBadDay(uid, day); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not save."); }
  }, [uid]);

  const remove = useCallback(async (date: string) => {
    setDays((prev) => { const m = new Map(prev); m.delete(date); return m; });
    syncTriggersForDay(date, null);
    if (!uid) return; // preview: only the screen changes
    try { await deleteGoodBadDay(uid, date); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not delete."); }
  }, [uid]);

  return { signedIn: !!uid || PREVIEW, days, error, save, remove };
}
