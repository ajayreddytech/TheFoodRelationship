"use client";

import { type TextareaHTMLAttributes, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";

/** Display only: capitalises the first letter of every word. The stored text is not changed. */
const capEachWord = (s: string) => s.replace(/(^|\s)(\p{L})/gu, (_, sp: string, c: string) => sp + c.toUpperCase());

/**
 * A text box that grows and shrinks with its text, so every line shows while you type or delete.
 * Used for all edit boxes in the Guide and Recipes.
 */
export function AutoTextarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };
  // Refit after every change to the text, and when the page width changes the wrapping.
  useLayoutEffect(fit, [props.value]);
  useEffect(() => {
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return (
    <textarea
      {...props}
      ref={ref}
      rows={1}
      className={`${props.className ?? ""} resize-none overflow-hidden`}
    />
  );
}

/** The Edit / Done toggle, icon only. Put it in a section header (Section `right`) and pass the same state to EditableList with toolbar={false}. */
export function EditToggle({ manage, onToggle }: { manage: boolean; onToggle: () => void }) {
  return (
    <button type="button" aria-label={manage ? "Done editing" : "Edit"} title={manage ? "Done" : "Edit"} onClick={onToggle}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition active:scale-90 ${manage ? "bg-brand text-white shadow-lg shadow-brand/30" : "text-subtle hover:bg-muted hover:text-fg"}`}>
      {manage ? <Check size={16} /> : <Pencil size={16} />}
    </button>
  );
}

/**
 * A clean list. In edit mode every item is editable at once: type in its box and it saves when you leave the box.
 * Each item keeps its own delete button, and an add box sits at the bottom. The Edit toggle is shown here unless toolbar={false}.
 */
export function EditableList({ items, onAdd, onEdit, onRemove, numbered, layout = "grid-cols-1 sm:grid-cols-2", placeholder = "Add a new item…", manage: manageProp, onManageChange, toolbar = true, centered = false, columns = false }: {
  items: string[]; onAdd: (t: string) => void; onEdit: (i: number, t: string) => void; onRemove: (i: number) => void;
  numbered?: boolean; layout?: string; placeholder?: string;
  manage?: boolean; onManageChange?: (m: boolean) => void; toolbar?: boolean;
  /** Laptops: two columns that fill top to bottom, so numbers run down the left column, then the right. */
  columns?: boolean;
  /** No bullet; each item's text sits in the middle of its box. */
  centered?: boolean;
}) {
  const [manageState, setManageState] = useState(false);
  const manage = manageProp ?? manageState;
  const setManage = onManageChange ?? setManageState;
  /** Text being typed, by item index. Saved to the item when its box loses focus. */
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [draft, setDraft] = useState("");

  const commit = (i: number, original: string) => {
    const v = drafts[i];
    if (v !== undefined && v.trim() && v.trim() !== original) onEdit(i, v.trim());
    setDrafts((d) => { const n = { ...d }; delete n[i]; return n; });
  };
  const remove = (i: number) => {
    if (!confirm("Delete this item?")) return;
    setDrafts({});
    onRemove(i);
  };
  const add = () => { if (draft.trim()) { onAdd(draft); setDraft(""); } };
  const done = () => { setManage(false); setDrafts({}); };

  return (
    <div>
      {toolbar && (
        <div className="mb-3 flex justify-end">
          <EditToggle manage={manage} onToggle={() => (manage ? done() : setManage(true))} />
        </div>
      )}
      <ul className={columns ? "block md:columns-2 md:gap-x-2" : `grid gap-2 ${layout}`}>
        {items.map((t, i) => (
          <li key={i} className={`flex gap-3 rounded-xl bg-muted/50 px-3 py-2.5 text-sm ${centered ? "items-center" : "items-start"} ${columns ? "mb-2 break-inside-avoid" : ""}`}>
            {centered ? null : numbered ? <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand/15 text-xs font-bold text-brand">{i + 1}</span> : <span className="text-brand" aria-hidden>●</span>}
            {manage ? (
              <>
                <AutoTextarea aria-label={`Edit item ${i + 1}`} className="input min-w-0 flex-1 !py-1.5 text-sm" value={drafts[i] ?? t}
                  onChange={(e) => setDrafts((d) => ({ ...d, [i]: e.target.value }))} onBlur={() => commit(i, t)} />
                <button aria-label="Delete" className="shrink-0 self-center text-subtle hover:text-bad" onClick={() => remove(i)}><Trash2 size={14} /></button>
              </>
            ) : (
              <span className={`min-w-0 flex-1 ${centered ? "text-center" : ""}`}>{capEachWord(t)}</span>
            )}
          </li>
        ))}
      </ul>
      {manage && (
        <div className="mt-3 flex gap-2">
          <input aria-label="New item" className="input flex-1" value={draft} placeholder={placeholder} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
          <button className="btn-primary" onClick={add} disabled={!draft.trim()}><Plus size={16} />Add</button>
        </div>
      )}
    </div>
  );
}
