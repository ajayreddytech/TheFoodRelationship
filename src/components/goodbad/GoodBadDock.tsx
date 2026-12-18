"use client";

import type { ComponentType } from "react";
import { CalendarDays, CircleCheck, Gauge } from "lucide-react";
import { useStore, View } from "@/lib/store";
import "./goodbad.css";

/** The good / bad sections, plus My Why as the last item. Shown beside the main bar: on the right of it on laptops, above it on phones. */
const ITEMS: { id: View; label: string; Icon: ComponentType<{ size?: number | string }> }[] = [
  { id: "gbLog", label: "Change Day Log", Icon: CircleCheck },
  { id: "gbCalendar", label: "Good / Bad Calendar", Icon: CalendarDays },
  { id: "gbInsights", label: "Good / Bad Insights", Icon: Gauge },
];

export function GoodBadDock() {
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  // On phones, Log and Plan share the row with the voice bar, so this bar sits on the left there; elsewhere it is centred.
  const sharesWithVoice = view === "log" || view === "plan";

  return (
    <nav
      aria-label="Good and bad days"
      className={`fixed bottom-[76px] z-40 flex gap-0 rounded-2xl border border-line bg-surface/90 px-1 py-1.5 shadow-dock backdrop-blur md:gap-1 md:p-2 md:bottom-auto md:left-[88px] md:top-1/2 md:-translate-y-1/2 md:translate-x-0 md:flex-col md:p-2 ${sharesWithVoice ? "left-3" : "left-1/2 -translate-x-1/2"}`}
    >
      {ITEMS.map(({ id, label, Icon }) => {
        const active = view === id;
        return (
          <div key={id} className="group relative">
            <button
              onClick={() => setView(id)}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={`grid h-11 w-11 place-items-center rounded-xl transition active:scale-90 ${
                active ? "bg-brand text-white shadow-lg shadow-brand/30" : "text-subtle hover:bg-muted hover:text-fg"
              }`}
            >
              <Icon size={20} />
            </button>
            <span className="pointer-events-none absolute left-full top-1/2 ml-3 hidden -translate-y-1/2 whitespace-nowrap rounded-lg bg-fg px-2 py-1 text-xs text-bg opacity-0 transition group-hover:opacity-100 md:block">
              {label}
            </span>
          </div>
        );
      })}
    </nav>
  );
}
