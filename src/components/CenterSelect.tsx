"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

/**
 * A dropdown that is only as wide as its longest option, sits centred, and centres its text
 * both in the box and in the open list (native select popups do not centre reliably).
 */
export function CenterSelect({ label, value, options, onChange, accent }: {
  label: string; value: string; options: { id: string; label: string }[]; onChange: (id: string) => void; accent?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.id === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative mx-auto w-max max-w-full">
      <button type="button" aria-label={label} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        style={accent ? { borderColor: accent, color: accent } : undefined}
        className="input flex h-12 !w-auto items-center justify-center gap-2 px-10 text-center font-medium">
        <span>{current?.label}</span>
        <ChevronDown size={16} className={`shrink-0 text-subtle transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul role="listbox" aria-label={label} className="absolute left-1/2 top-full z-30 mt-1 max-h-72 w-max min-w-full -translate-x-1/2 overflow-auto rounded-xl border border-line bg-surface p-1 shadow-lg">
          {options.map((o) => {
            const selected = o.id === value;
            return (
              <li key={o.id} role="option" aria-selected={selected}>
                <button type="button" onClick={() => { onChange(o.id); setOpen(false); }}
                  className={`block w-full whitespace-nowrap rounded-lg px-4 py-2 text-center text-sm ${selected ? "bg-brand/15 font-semibold text-brand" : "hover:bg-muted"}`}>
                  {o.label}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
