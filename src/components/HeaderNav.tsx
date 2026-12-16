"use client";

import { type ComponentType, useState } from "react";
import { ClipboardCheck, CookingPot, Menu, Settings, X } from "lucide-react";
import { useStore, View } from "@/lib/store";
import { DigitalScale } from "./icons";

const ITEMS: { id: View; label: string; Icon: ComponentType<{ size?: string | number }> }[] = [
  { id: "settings", label: "Settings", Icon: Settings },
  { id: "weight", label: "Weight Tracking", Icon: DigitalScale },
  { id: "recipes", label: "Recipes & Meal Prep", Icon: CookingPot },
  { id: "routine", label: "Routine", Icon: ClipboardCheck },
];

/** Top-right menu. A menu button opens the shortcuts, which stack downward, one under another. */
export function HeaderNav() {
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  const [open, setOpen] = useState(false);

  const go = (id: View) => setView(id);

  return (
    <nav aria-label="Secondary" className="fixed right-3 top-3 z-40 flex flex-col-reverse items-end gap-1 rounded-2xl border border-line bg-surface/90 p-1 shadow-dock backdrop-blur sm:right-5 sm:flex-row sm:items-center sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none">
      <div id="secondary-menu" className={`${open ? "flex" : "hidden"} flex-col items-center gap-1 sm:flex sm:flex-row-reverse`}>
        {ITEMS.map(({ id, label, Icon }) => {
          const active = view === id;
          return (
            <div key={id} className="group relative">
              <button
                onClick={() => go(id)}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={`grid h-10 w-10 place-items-center rounded-xl transition active:scale-90 ${active ? "bg-brand text-white shadow-lg shadow-brand/30" : "text-subtle hover:bg-muted hover:text-fg"}`}
              >
                <Icon size={19} />
              </button>
              <span className="pointer-events-none absolute right-full top-1/2 mr-2 hidden -translate-y-1/2 whitespace-nowrap rounded-lg bg-fg px-2 py-1 text-xs text-bg opacity-0 transition group-hover:opacity-100 md:block">{label}</span>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="secondary-menu"
        className="grid h-10 w-10 place-items-center rounded-xl text-subtle transition hover:bg-muted hover:text-fg active:scale-90 sm:hidden"
      >
        {open ? <X size={19} /> : <Menu size={19} />}
      </button>
    </nav>
  );
}
