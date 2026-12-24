"use client";

import { ReactNode, useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Gran, GRANS, PeriodWindow, canGoNext, shiftAnchor, windowFor } from "@/lib/period";
import { todayISO } from "@/lib/dates";
import { toTitleCase } from "@/lib/text";

export function PageHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-start justify-between gap-3 pr-14 sm:pr-0">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{toTitleCase(title)}</h1>
        {subtitle && <p className="text-sm text-subtle">{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}

/** A clearly bounded block with a tinted header strip. */
/** `accent` (a hex colour) recolours the whole section: border, header, icon and body. Without it the section uses brand green. */
export function Section({ title, subtitle, icon, right, below, headerCentered = false, children, className = "", collapsed = false, onHeaderClick, expanded, accent, titleColor }: { title: string; subtitle?: string; icon?: ReactNode; right?: ReactNode; below?: ReactNode; headerCentered?: boolean; children: ReactNode; className?: string; collapsed?: boolean; onHeaderClick?: () => void; expanded?: boolean; accent?: string; titleColor?: string }) {
  return (
    <section className={`overflow-hidden rounded-3xl border border-line bg-surface/90 shadow-sm backdrop-blur-sm ${className}`} style={accent ? { borderColor: `${accent}66` } : undefined}>
      <div role={onHeaderClick ? "button" : undefined} aria-expanded={onHeaderClick ? expanded : undefined} onClick={onHeaderClick}
        style={accent ? { backgroundImage: `linear-gradient(90deg, ${accent}40, ${accent}14 60%, transparent)` } : undefined}
        className={`flex items-center justify-between gap-3 ${below ? "flex-wrap" : ""} ${collapsed ? "" : "border-b border-line"} bg-gradient-to-r from-brand/15 via-brand/5 to-transparent px-4 py-3 sm:px-5 ${onHeaderClick ? "cursor-pointer select-none" : ""}`}>
        <div className={`flex items-center gap-3 ${headerCentered ? "w-full justify-center sm:w-auto sm:justify-start" : ""}`}>
          {icon &&<span className="grid h-9 w-9 place-items-center rounded-xl bg-brand/15 text-brand" style={accent ? { backgroundColor: `${accent}26`, color: accent } : undefined}>{icon}</span>}
          <div className={headerCentered ? "text-left" : undefined}>
            <h2 className="font-semibold leading-tight" style={titleColor ? { color: titleColor } : undefined}>{toTitleCase(title)}</h2>
            {subtitle && <p className="text-xs text-subtle">{subtitle}</p>}
          </div>
        </div>
        {right}
        {below}
      </div>
      {!collapsed && <div className="p-4 sm:p-5" style={accent ? { backgroundColor: `${accent}0d` } : undefined}>{children}</div>}
    </section>
  );
}

export function ProgressBar({ value, max, color = "bg-brand", over = "bg-bad" }: { value: number; max: number; color?: string; over?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemax={Math.round(max)}>
      <motion.div className={`h-full rounded-full ${value > max ? over : color}`} initial={false} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-subtle">{children}</div>;
}

/** Open pop-ups, oldest first. The last one is the one in front. */
const modalStack: symbol[] = [];
const modalListeners = new Set<() => void>();
const emitModal = () => modalListeners.forEach((f) => f());
const subscribeModal = (cb: () => void) => { modalListeners.add(cb); return () => { modalListeners.delete(cb); }; };

/** Rendered in a portal so ancestors with transform/backdrop-filter/overflow can't shrink or clip it.
 *  Only the pop-up in front has a close button and takes clicks; the ones behind it are inactive. */
export function Modal({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title: string }) {
  const id = useRef<symbol>(Symbol("modal")).current;
  useEffect(() => {
    if (!open) return;
    modalStack.push(id);
    emitModal();
    return () => { const i = modalStack.indexOf(id); if (i >= 0) modalStack.splice(i, 1); emitModal(); };
  }, [open, id]);
  const isTop = useSyncExternalStore(subscribeModal, () => modalStack[modalStack.length - 1] === id, () => false);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/50 p-0 sm:place-items-center sm:p-4" onClick={onClose}>
      <motion.div
        role="dialog"
        aria-label={title}
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className={"relative max-h-[90vh] w-full max-w-2xl overflow-auto rounded-t-3xl border border-line bg-surface p-5 shadow-dock sm:rounded-3xl" + (isTop ? "" : " pointer-events-none")}
      >
        {isTop && <button type="button" aria-label="Close" title="Close" onClick={onClose} className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-xl text-subtle transition hover:bg-muted hover:text-fg active:scale-90"><X size={18} /></button>}
        {children}
      </motion.div>
    </div>,
    document.body,
  );
}

export const fmt = (n: number | null | undefined, d = 0) => (n == null ? "—" : n.toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: 0 }));

const GRAN_LABEL: Record<Gran, string> = { day: "Day", week: "Week", month: "Month", year: "Year" };

/** Day/Week/Month/Year buttons, back/forward arrows, and a "jump to current" dropdown. */
export function PeriodControls({ gran, anchor, setGran, setAnchor, trail = 7 }: { gran: Gran; anchor: string; setGran: (g: Gran) => void; setAnchor: (a: string) => void; trail?: number }) {
  const w: PeriodWindow = windowFor(gran, anchor, trail);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex rounded-xl bg-muted p-1" role="group" aria-label="Period">
        {GRANS.map((g) => (
          <button key={g} aria-pressed={gran === g} onClick={() => setGran(g)} className={`rounded-lg px-3 py-1.5 text-sm transition ${gran === g ? "bg-brand text-white shadow" : "text-subtle hover:text-fg"}`}>{GRAN_LABEL[g]}</button>
        ))}
      </div>
      <div className="flex items-center gap-1">
        <button aria-label="Previous period" className="btn-ghost px-2.5" onClick={() => setAnchor(shiftAnchor(gran, anchor, -1))}><ChevronLeft size={16} /></button>
        <span className="min-w-[10.5rem] text-center text-sm font-semibold">{w.label}</span>
        <button aria-label="Next period" className="btn-ghost px-2.5" disabled={!canGoNext(gran, anchor, trail)} onClick={() => setAnchor(shiftAnchor(gran, anchor, 1))}><ChevronRight size={16} /></button>
      </div>
      <select aria-label="Jump to current" className="input w-auto" value="" onChange={(e) => { const g = e.target.value as Gran; if (g) { setGran(g); setAnchor(todayISO()); } }}>
        <option value="">Jump to…</option>
        <option value="day">Current Day</option>
        <option value="week">Current Week</option>
        <option value="month">Current Month</option>
        <option value="year">Current Year</option>
      </select>
    </div>
  );
}
