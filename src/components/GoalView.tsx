"use client";

import { type FormEvent, type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, type AnimationControls, motion, useAnimationControls, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { Check, Minus, RotateCcw, Trophy, TrendingDown, TrendingUp, X } from "lucide-react";
import { GoalBoardIcon } from "./GoalBoardIcon";
import { DigitalScale } from "./icons";
import { useStore } from "@/lib/store";
import { KCAL_PER_KG, kgToLb, lbToKg, round } from "@/lib/calc";
import { todayISO } from "@/lib/dates";
import { GoalDay, computeGoal } from "@/lib/goal";
import { Empty, PageHeader, ProgressBar, Section, fmt } from "./ui";

const BOX_W = 170; // width of the front face
const BOX_MAX = 250; // tallest the box gets, when the starting distance is at least REF_MIN
const BOX_MIN = 70; // shortest the box gets for a very small starting distance
const DEPTH = 36; // how deep the box is, so it reads as a solid
const REF_MIN = 500; // KCal floor for the baseline, so a tiny gap still gets a sensible scale
const SPRING = { type: "spring", stiffness: 80, damping: 16 } as const;
const CONFETTI_COLORS = ["#34d399", "#fbbf24", "#f472b6", "#60a5fa", "#a78bfa", "#fb923c", "#ffffff"];
/** Body fat colour: one flat yellow, no texture. Front and side use the same colour. */
const FAT_COLOR = "#FFC107";
const FAT_FRONT = FAT_COLOR;
const FAT_SIDE = FAT_COLOR;
const BUBBLES = [
  { left: 18, size: 6, delay: 0, dur: 3.6 },
  { left: 46, size: 4, delay: 1.1, dur: 4.4 },
  { left: 70, size: 7, delay: 2.0, dur: 3.9 },
  { left: 32, size: 3, delay: 2.7, dur: 4.1 },
];

const fmtDay = (d: string) => new Date(d + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

/** Rolling wave on the liquid surface. `slosh` jolts the whole surface whenever the fill moves. */
function Wave({ slosh }: { slosh?: AnimationControls }) {
  return (
    <motion.div className="pointer-events-none absolute -top-2.5 left-0 right-0 h-5" animate={slosh}>
      <div className="h-full w-full overflow-hidden">
        <motion.svg viewBox="0 0 400 20" preserveAspectRatio="none" className="h-full w-[200%]" animate={{ x: ["0%", "-50%"] }} transition={{ duration: 2.6, repeat: Infinity, ease: "linear" }}>
          <path d="M0 10 Q50 0 100 10 T200 10 T300 10 T400 10 V20 H0 Z" fill="rgba(255,255,255,0.5)" />
        </motion.svg>
      </div>
    </motion.div>
  );
}

/** The liquid. The same liquid is drawn on the front and the side, so the box reads as solid glass. */
function Liquid({ height, shade, bubbles, slosh }: { height: number; shade: string; bubbles?: boolean; slosh?: AnimationControls }) {
  return (
    <motion.div className="absolute inset-x-0 bottom-0 overflow-visible" animate={{ height }} transition={SPRING}>
      {/* Laptop-only: the browser's dark reader dims this colour, so brighten it back on desktop widths. Mobile is untouched. */}
      <div className="absolute inset-0 md:brightness-[1.6]" style={{ background: shade }} />
      {bubbles && (
        <>
          <Wave slosh={slosh} />
          {BUBBLES.map((b) => (
            <motion.span
              key={b.left}
              aria-hidden
              className="absolute bottom-[8%] rounded-full bg-white/60"
              style={{ left: `${b.left}%`, width: b.size, height: b.size }}
              animate={{ y: [0, -200], x: [0, (b.left % 5) - 2, 0], opacity: [0, 0.9, 0.9, 0], scale: [0.6, 1, 0.9, 0.8] }}
              transition={{ duration: b.dur, delay: b.delay, repeat: Infinity, ease: "easeIn" }}
            />
          ))}
        </>
      )}
    </motion.div>
  );
}

/** Paper pieces burst up from the middle of the screen, hang in the air, then fall. A new burst for each reach. */
function Confetti({ burst }: { burst: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 120 }, (_, i) => {
        const shape = i % 3; // 0 = square, 1 = dot, 2 = ribbon
        return {
          id: i,
          vx: (Math.random() - 0.5) * 760,
          up: -(180 + Math.random() * 260),
          delay: Math.random() * 0.15,
          dur: 3 + Math.random() * 1.6,
          spin: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 900),
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          shape,
          w: shape === 2 ? 4 : 7 + Math.random() * 5,
          h: shape === 2 ? 16 + Math.random() * 8 : 9 + Math.random() * 7,
        };
      }),
    [burst],
  );
  if (burst === 0) return null;
  return (
    <div key={burst} aria-hidden className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className="absolute left-1/2 top-[42%] block"
          style={{ width: p.w, height: p.h, backgroundColor: p.color, borderRadius: p.shape === 1 ? "9999px" : p.shape === 2 ? "2px" : "1px" }}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 0.3 }}
          animate={{ x: [0, p.vx * 0.7, p.vx], y: [0, p.up, "70vh"], rotate: p.spin, opacity: [1, 1, 1, 0], scale: [0.3, 1, 1, 1] }}
          transition={{ duration: p.dur, delay: p.delay, times: [0, 0.3, 1], ease: ["easeOut", [0.4, 0, 0.8, 0.6]] }}
        />
      ))}
    </div>
  );
}

/** Sparkles that pop out of the centre of the box the moment it fills. */
function Sparkles() {
  return (
    <>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return (
          <motion.span
            key={i}
            aria-hidden
            className="absolute left-1/2 top-1/2 h-2 w-2 rounded-full bg-white shadow-[0_0_8px_3px_rgba(255,220,120,0.9)]"
            initial={{ x: 0, y: 0, opacity: 0, scale: 0 }}
            animate={{ x: Math.cos(a) * 110, y: Math.sin(a) * 110, opacity: [0, 1, 0], scale: [0, 1.3, 0] }}
            transition={{ duration: 1.3, delay: 0.1 + i * 0.03, ease: "easeOut" }}
          />
        );
      })}
    </>
  );
}

/**
 * A solid glass box that starts empty. Each day's KCal toward the goal fill it with fat-coloured liquid. A day
 * that goes the wrong way drains it. The box floats and tilts toward your pointer. When full, the goal is reached:
 * it glows, sparkles, a check mark draws itself, and confetti bursts out.
 */
export function GoalBox({ progress, base, reached, today = null }: { progress: number; base: number; reached: boolean; today?: number | null }) {
  const reduce = useReducedMotion();
  const ref = Math.max(base, REF_MIN);
  const k = BOX_MAX / ref; // px per KCal, so the box height follows the starting distance
  const boxH = Math.max(BOX_MIN, base * k);
  const fillH = Math.min(boxH, Math.max(0, progress) * k);
  const full = reached || base <= 0 || progress >= base;

  const [burst, setBurst] = useState(0);
  const wasFull = useRef(full);
  useEffect(() => {
    // Celebrate only the moment the goal is reached, not every time the page opens.
    if (full && !wasFull.current) setBurst((b) => b + 1);
    wasFull.current = full;
  }, [full]);

  // The surface sloshes each time the liquid moves, like a glass being nudged.
  const slosh = useAnimationControls();
  const lastFill = useRef<number | null>(null);
  useEffect(() => {
    if (lastFill.current !== null && lastFill.current !== fillH && !reduce) {
      slosh.start({ y: [0, -7, 3, -1.5, 0], transition: { duration: 0.9, ease: "easeOut" } });
    }
    lastFill.current = fillH;
  }, [fillH, slosh, reduce]);

  // Pointer tilt: the box leans toward the cursor on a mouse. Touch is left alone.
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const tiltY = useSpring(useTransform(px, [0, 1], [-22, -6]), { stiffness: 120, damping: 14 });
  const tiltX = useSpring(useTransform(py, [0, 1], [10, -10]), { stiffness: 120, damping: 14 });
  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType === "touch") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  }
  function onPointerLeave() {
    px.set(0.5);
    py.set(0.5);
  }

  return (
    <div
      className="relative mx-auto translate-x-4"
      style={{ width: BOX_W + DEPTH, maxWidth: "100%", perspective: 900 }}
      role="img"
      aria-label={full ? "Goal reached" : "Progress to goal"}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <Confetti burst={burst} />
      {/* Today's number, shown above the box. */}
      {/* Today's number gets its own row. The box starts below it, with more room on laptops. */}
      <div className="pointer-events-none relative flex h-16 items-start justify-center pt-1 sm:h-20">
        {today == null ? (
          <span className="inline-flex items-center rounded-full bg-muted/60 px-4 py-1.5 text-xs text-subtle ring-1 ring-line">Nothing logged today</span>
        ) : (
          <motion.span
            key={today}
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}
            className={`inline-flex items-baseline gap-2 rounded-full px-4 py-1.5 ring-1 ${today > 0 ? "bg-good/15 text-good ring-good/40" : today < 0 ? "bg-bad/15 text-bad ring-bad/40" : "bg-muted text-subtle ring-line"}`}
          >
            <span className="text-xl font-bold tabular-nums">
              {today > 0 ? "+" : today < 0 ? "−" : ""}
              {fmt(Math.round(Math.abs(today)))}
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wider opacity-80">KCal today</span>
          </motion.span>
        )}
      </div>
      {/* Entrance: the box rises and settles into place. */}
      <motion.div
        className="relative w-full"
        style={{ transformStyle: "preserve-3d", height: boxH + DEPTH }}
        initial={reduce ? false : { opacity: 0, y: 36, rotateX: 24 }}
        animate={{ opacity: 1, y: 0, rotateX: 0 }}
        transition={{ type: "spring", stiffness: 90, damping: 14 }}
      >
        {/* Pointer tilt. */}
        <motion.div className="relative h-full w-full" style={{ transformStyle: "preserve-3d", rotateX: tiltX, rotateY: tiltY }}>
          {/* Idle float: a slow sway left and right, a bob, and a light wobble. */}
          <motion.div
            className="relative h-full w-full"
            style={{ transformStyle: "preserve-3d" }}
            animate={reduce ? undefined : { x: [0, -9, 0, 9, 0], y: [0, -5, 0, -5, 0], rotateZ: [0, -1.5, 0, 1.5, 0] }}
            transition={{
              x: { duration: 8, repeat: Infinity, ease: "easeInOut" },
              y: { duration: 2.4, repeat: Infinity, ease: "easeInOut" },
              rotateZ: { duration: 4, repeat: Infinity, ease: "easeInOut" },
            }}
          >
            {/* Top face */}
            <div
              aria-hidden
              className="absolute rounded-sm border border-white/30 bg-gradient-to-b from-white/50 to-white/15"
              style={{ left: 0, top: -DEPTH / 2, width: BOX_W, height: DEPTH, transform: "rotateX(90deg)" }}
            />
            {/* Side face */}
            <div
              aria-hidden
              className="absolute overflow-hidden border border-white/20 bg-[#04221a]/80"
              style={{ left: BOX_W - DEPTH / 2, top: 0, width: DEPTH, height: boxH, transform: "rotateY(90deg)" }}
            >
              <Liquid height={full ? boxH : fillH} shade={FAT_SIDE} />
            </div>
            {/* Front face */}
            <motion.div
              className="absolute left-0 top-0 overflow-hidden rounded-2xl border-2 border-white/30 bg-muted/40 shadow-inner"
              style={{ width: BOX_W, transform: `translateZ(${DEPTH / 2}px)` }}
              animate={{
                height: boxH,
                boxShadow: full
                  ? ["0 0 22px 2px rgba(255,193,7,0.35)", "0 0 46px 10px rgba(255,193,7,0.65)", "0 0 22px 2px rgba(255,193,7,0.35)"]
                  : "0 0 0 0 rgba(255,193,7,0)",
              }}
              transition={{ height: SPRING, boxShadow: full ? { duration: 2.4, repeat: Infinity, ease: "easeInOut" } : { duration: 0.4 } }}
            >
              <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/25 via-transparent to-transparent" />
              {/* Glass sheen that sweeps across the front now and then. */}
              <motion.div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                initial={{ left: "-60%" }}
                animate={reduce ? undefined : { left: ["-60%", "130%"] }}
                transition={{ duration: 3.4, repeat: Infinity, repeatDelay: 3, ease: "easeInOut" }}
              />
              <Liquid height={full ? boxH : fillH} shade={FAT_FRONT} bubbles slosh={slosh} />
              {full && (
                <>
                  <Sparkles />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 180, damping: 12 }}
                    className="absolute inset-0 grid place-items-center"
                  >
                    <div className="flex flex-col items-center gap-2 rounded-2xl bg-surface/85 px-4 py-3 text-center backdrop-blur-sm">
                      <span className="grid h-12 w-12 place-items-center rounded-full bg-good text-white shadow-lg">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.25, ease: "easeOut" }} />
                        </svg>
                      </span>
                      <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="text-base font-bold tracking-wide text-[#1f1600]">
                        Goal reached
                      </motion.span>
                    </div>
                  </motion.div>
                </>
              )}
            </motion.div>
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
  );
}

function DayRow({ d, remainingLabel, live }: { d: GoalDay; remainingLabel: string; live?: boolean }) {
  const good = d.effect > 0;
  const away = d.effect < 0;
  // Burned more than eaten: green, up arrow. Ate more than burned: red, down arrow.
  const burned = d.net < 0;
  const added = d.net > 0;
  const Icon = burned ? TrendingUp : added ? TrendingDown : Minus;
  const tone = burned ? "text-good" : added ? "text-bad" : "text-subtle";
  const badge = good ? "bg-good/15 text-good" : away ? "bg-bad/15 text-bad" : "bg-muted text-subtle";
  const verdict = good ? "Good" : away ? "Bad" : "Neutral";
  const amount = fmt(Math.round(Math.abs(d.net)));
  const text = burned ? `Burned ${amount} KCal` : added ? `Added ${amount} KCal of fat` : `Even ${amount} KCal`;

  return (
    <motion.li initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
      <span className="w-28 shrink-0 font-medium">{live ? "Today" : fmtDay(d.date)}{live && <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-subtle">Live</span>}</span>
      <span className={`flex items-center gap-1.5 font-semibold tabular-nums ${tone}`}>
        <Icon size={16} />
        {text}
      </span>
      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badge}`}>{verdict}</span>
      <span className="ml-auto text-xs tabular-nums text-subtle">{remainingLabel}</span>
    </motion.li>
  );
}

/** kg / lbs switch, the same one the Weight section uses. Saves the unit to the profile. */
function UnitToggle({ imperial, onChange }: { imperial: boolean; onChange: (unit: "metric" | "imperial") => void }) {
  return (
    <div className="flex rounded-xl bg-muted p-1 text-sm" role="group" aria-label="Weight unit">
      {(["metric", "imperial"] as const).map((u) => (
        <button type="button" key={u} aria-pressed={imperial === (u === "imperial")} onClick={() => onChange(u)}
          className={`rounded-lg px-3 py-1 ${imperial === (u === "imperial") ? "bg-brand text-white" : "text-subtle"}`}>{u === "metric" ? "kg" : "lbs"}</button>
      ))}
    </div>
  );
}

/** Start (or restart) a goal: sets today's current weight and the target. Restarting from zero is the same action. */
function GoalSetup({ imperial, unit, startValue, submitLabel }: { imperial: boolean; unit: string; startValue: string; submitLabel: string }) {
  const addWeight = useStore((s) => s.addWeight);
  const setProfile = useStore((s) => s.setProfile);
  const setGoalSince = useStore((s) => s.setGoalSince);
  const [current, setCurrent] = useState(startValue);
  const [target, setTarget] = useState("");
  const [startDay, setStartDay] = useState(todayISO);
  const [error, setError] = useState<string | null>(null);

  function start(e: FormEvent) {
    e.preventDefault();
    const c = Number(current);
    const t = Number(target);
    if (!(c > 0) || !(t > 0)) {
      setError("Enter both your current weight and your goal weight.");
      return;
    }
    if (c === t) {
      setError("Goal weight must be different from your current weight.");
      return;
    }
    if (!startDay || startDay < todayISO()) {
      setError("Pick today or a later date to start from.");
      return;
    }
    // A fresh weigh-in anchors the count, so progress starts from zero today.
    addWeight(todayISO(), round(imperial ? lbToKg(c) : c, 2));
    setProfile({ targetWeightKg: round(imperial ? lbToKg(t) : t, 2) });
    // The energy count starts on the chosen day (never a past day).
    setGoalSince(startDay);
    setError(null);
  }

  // Switching unit converts the numbers already typed, so the same weights stay in place.
  function switchUnit(u: "metric" | "imperial") {
    if (u === (imperial ? "imperial" : "metric")) return;
    const convert = (v: string) => (v === "" || !(Number(v) > 0) ? v : String(round(u === "imperial" ? kgToLb(Number(v)) : lbToKg(Number(v)), 1)));
    setCurrent(convert(current));
    setTarget(convert(target));
    setProfile({ unitSystem: u });
  }

  return (
    <form className="space-y-3" onSubmit={start}>
      <div className="flex justify-end"><UnitToggle imperial={imperial} onChange={switchUnit} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="goal-current">Current weight ({unit})</label>
          <input id="goal-current" type="number" step="0.1" min="0" className="input" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="goal-target">Goal weight ({unit})</label>
          <input id="goal-target" type="number" step="0.1" min="0" className="input" value={target} onChange={(e) => setTarget(e.target.value)} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="goal-start">Starting from</label>
        <input id="goal-start" type="date" min={todayISO()} className="input" value={startDay} onChange={(e) => setStartDay(e.target.value)} />
      </div>
      {error && <p className="text-sm text-bad">{error}</p>}
      <button type="submit" className="btn-primary w-full">{submitLabel}</button>
    </form>
  );
}

/** Log today's weight straight from the goal. Same as the Weight page: a new weigh-in restarts the energy count. */
function WeighIn({ imperial, unit, onSaved }: { imperial: boolean; unit: string; onSaved?: () => void }) {
  const addWeight = useStore((s) => s.addWeight);
  const [val, setVal] = useState("");
  const num = Number(val);
  const valid = num > 0;

  function save(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    addWeight(todayISO(), round(imperial ? lbToKg(num) : num, 2));
    setVal("");
    onSaved?.();
  }

  return (
    <form onSubmit={save} className="mx-auto mt-4 flex w-full max-w-xs items-center gap-2">
      <label htmlFor="goal-weigh-in" className="sr-only">Current weight in {unit}</label>
      <input
        id="goal-weigh-in"
        type="number"
        inputMode="decimal"
        step="0.1"
        min="0"
        placeholder={`Today's weight (${unit})`}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        className="input flex-1"
      />
      <button type="submit" className="btn-primary px-3 py-2 text-sm" disabled={!valid}>Log weight</button>
    </form>
  );
}

/** Pop-up for logging today's weight. Closes with the X, a click outside it, Escape, or after saving. */
function WeighPopup({ open, onClose, imperial, unit }: { open: boolean; onClose: () => void; imperial: boolean; unit: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div key="weigh-popup" className="fixed inset-0 z-[70] grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div aria-hidden className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="weigh-popup-title"
            className="card relative w-full max-w-sm space-y-3"
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="weigh-popup-title" className="font-semibold">Log weight</h3>
                <p className="text-xs text-subtle">Saved as today's weight and used everywhere in the app.</p>
              </div>
              <button type="button" onClick={onClose} aria-label="Close" className="btn-ghost p-2">
                <X size={16} />
              </button>
            </div>
            <WeighIn imperial={imperial} unit={unit} onSaved={onClose} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function GoalView() {
  const weights = useStore((s) => s.weights);
  const logs = useStore((s) => s.logs);
  const profile = useStore((s) => s.profile);
  const goalSince = useStore((s) => s.goalSince);
  const goalStartKg = useStore((s) => s.goalStartKg);
  const goalSetOn = useStore((s) => s.goalSetOn);
  const setProfile = useStore((s) => s.setProfile);
  const imperial = profile.unitSystem === "imperial";
  const unit = imperial ? "lbs" : "kg";
  const conv = (kg: number) => (imperial ? kgToLb(kg) : kg);
  const startValue = String(round(conv(profile.weightKg), 1));

  // Re-check the date every minute so the count moves on at midnight without a reload.
  const [weighOpen, setWeighOpen] = useState(false);
  const closeWeigh = useMemo(() => () => setWeighOpen(false), []);
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const id = window.setInterval(() => setToday(todayISO()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const snap = useMemo(() => computeGoal(logs, weights, profile, { since: goalSince, setOn: goalSetOn, startKg: goalStartKg }, today), [logs, weights, profile, goalSince, goalSetOn, goalStartKg, today]);

  function resetGoal() {
    if (window.confirm("Reset the goal? The target and energy progress start over from zero.")) setProfile({ targetWeightKg: null });
  }

  if (!snap) {
    return (
      <div className="space-y-5 pb-10">
        <PageHeader title="Goal" subtitle="Set a target and watch the box fill up" />
        <Section title="Start a goal" subtitle="Enter where you are now and where you want to be" icon={<GoalBoardIcon size={18} />}>
          <GoalSetup imperial={imperial} unit={unit} startValue={startValue} submitLabel="Start goal" />
          <p className="mt-3 text-xs text-subtle">Energy progress counts from the day you start, and the box fills as you log.</p>
        </Section>
      </div>
    );
  }

  if (snap.reached) {
    return (
      <div className="space-y-5 pb-10">
        <PageHeader title="Goal" subtitle="You did it" />
        <Section title="Goal reached" subtitle={`${fmt(conv(snap.current), 1)} ${unit} — your target was ${fmt(conv(snap.target), 1)} ${unit}`} icon={<Trophy size={18} />}>
          <div className="flex items-start gap-3 rounded-2xl border border-good/40 bg-good/10 p-4">
            <Trophy size={20} className="mt-0.5 shrink-0 text-good" />
            <div className="text-sm">
              <p className="font-semibold">Congratulations, you reached {fmt(conv(snap.target), 1)} {unit}!</p>
              <p className="text-subtle">That took consistency, and it's yours to keep. Ready for the next one? Start a new goal below and the box and daily log begin fresh from today.</p>
            </div>
          </div>
        </Section>
        <Section title="Start a new goal" subtitle="Enter your current and goal weight" icon={<RotateCcw size={18} />}>
          <GoalSetup imperial={imperial} unit={unit} startValue={startValue} submitLabel="Start new goal" />
        </Section>
      </div>
    );
  }

  const toGoKg = Math.max(0, snap.remainingKcal) / KCAL_PER_KG;
  const gapKg = Math.abs(snap.target - snap.current);
  const headline = snap.wrong ? "Moving away" : "To go";
  const tone = snap.wrong ? "text-bad" : "text-brand";
  const gapWord = snap.mode === "lose" ? "to lose" : snap.mode === "gain" ? "to gain" : "— at target";
  const weighButton = (
    <button type="button" className="btn-ghost p-2" aria-label="Log weight" title="Log weight" onClick={() => setWeighOpen(true)}>
      <DigitalScale size={15} />
    </button>
  );
  const resetButton = (
    <button type="button" className="btn-ghost p-2" aria-label="Reset goal" title="Reset goal" onClick={resetGoal}>
      <RotateCcw size={15} />
    </button>
  );

  return (
    <div className="space-y-5 pb-10">
      <PageHeader title="Goal" subtitle="Your path from current weight to target — shrinks as you close in" />
      <WeighPopup open={weighOpen} onClose={closeWeigh} imperial={imperial} unit={unit} />

      <Section
        title="Distance to goal"
        subtitle={`${fmt(conv(snap.current), 1)} ${unit} now → ${fmt(conv(snap.target), 1)} ${unit} target`}
        icon={<GoalBoardIcon size={18} />}
        right={
          <div className="hidden items-center gap-2 sm:flex">
            <UnitToggle imperial={imperial} onChange={(u) => setProfile({ unitSystem: u })} />
            {weighButton}
            {resetButton}
          </div>
        }
        headerCentered
        below={
          // Mobile only: the header grows a row, with the unit switch bottom-left and reset bottom-right.
          <div className="flex w-full items-center justify-between pt-3 sm:hidden">
            <UnitToggle imperial={imperial} onChange={(u) => setProfile({ unitSystem: u })} />
            <div className="flex items-center gap-2">
              {weighButton}
              {resetButton}
            </div>
          </div>
        }
      >
        {/* The box sits in the middle of its own space, so it is vertically centred in the card. */}
        <div className="flex min-h-[380px] items-center justify-center sm:min-h-[440px]">
          <GoalBox progress={snap.progressKcal} base={snap.baseKcal} reached={snap.reached} today={snap.liveDay?.effect ?? null} />
        </div>
        <div className="mt-6 flex flex-col items-center text-center">
          <p className={`text-xs font-semibold uppercase tracking-[0.18em] ${tone}`}>{headline}</p>
          <motion.p key={`${fmt(conv(toGoKg), 1)}-${unit}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-1 text-4xl font-bold tabular-nums">
            {fmt(conv(toGoKg), 1)} <span className="text-base font-semibold text-subtle">{unit}</span>
          </motion.p>
          <p className="mt-1 text-sm text-subtle tabular-nums">{fmt(Math.round(Math.max(0, snap.remainingKcal)))} KCal to go</p>
          <div className="mt-5 w-full max-w-xs">
            <ProgressBar value={Math.max(0, snap.progressKcal)} max={snap.baseKcal} color={snap.wrong ? "bg-bad" : "bg-good"} />
            <p className="mt-2 text-xs tabular-nums text-subtle">
              {snap.baseKcal > 0 ? `${Math.round(Math.min(100, Math.max(0, (snap.progressKcal / snap.baseKcal) * 100)))}% there` : "At target"}
            </p>
          </div>
          <p className="mt-5 text-sm text-subtle">
            Weight gap <b className="tabular-nums text-fg">{fmt(conv(gapKg), 1)} {unit}</b> {gapWord}
          </p>
        </div>
      </Section>

      <Section title="Daily log" subtitle={snap.days.length ? `${snap.days.length} day${snap.days.length === 1 ? "" : "s"} counted` : "No days counted yet"} icon={<TrendingDown size={18} />}>
        {snap.days.length === 0 && !snap.liveDay ? (
          <Empty>No finished days counted since {fmtDay(snap.countingFrom)} yet. Today is counted once it's over.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {snap.liveDay && (
              <DayRow
                key="live"
                d={snap.liveDay}
                live
                remainingLabel={snap.liveDay.remainingAfter <= 0 ? "Reached" : `${fmt(Math.round(snap.liveDay.remainingAfter))} KCal left`}
              />
            )}
            {[...snap.days].reverse().map((d) => (
              <DayRow
                key={d.date}
                d={d}
                remainingLabel={d.remainingAfter <= 0 ? "Reached" : `${fmt(Math.round(d.remainingAfter))} KCal left`}
              />
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
