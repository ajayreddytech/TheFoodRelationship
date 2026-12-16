"use client";

import { useState } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";

/** Display only: capitalises the first letter of every word. The stored text is not changed. */
const capEachWord = (s: string) => s.replace(/(^|\s)(\p{L})/gu, (_, sp: string, c: string) => sp + c.toUpperCase());

/** The Edit / Done toggle, icon only. Put it in a section header (Section `right`) and pass the same state to EditableList with toolbar={false}. */
export function EditToggle({ manage, onToggle }: { manage: boolean; onToggle: () => void }) {
  return (
    <button type="button" aria-label={manage ? "Done editing" : "Edit"} title={manage ? "Done" : "Edit"} onClick={onToggle}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition active:scale-90 ${manage ? "bg-brand text-white shadow-lg shadow-brand/30" : "text-subtle hover:bg-muted hover:text-fg"}`}>
      {manage ? <Check size={16} /> : <Pencil size={16} />}
    </button>
  );
}

/** A clean list; edit mode reveals per-item edit/delete and an add box. The Edit toggle is shown here unless toolbar={false}. */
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
  const [editing, setEditing] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState("");

  const save = () => { if (text.trim()) onEdit(editing!, text); setEditing(null); };
  const add = () => { if (draft.trim()) { onAdd(draft); setDraft(""); } };
  const done = () => { setManage(false); setEditing(null); };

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
            {manage && editing === i ? (
              <>
                <textarea autoFocus aria-label="Edit item" rows={2} className="input min-w-0 flex-1 !py-1.5 text-sm" value={text} onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); save(); } if (e.key === "Escape") setEditing(null); }} />
                <button aria-label="Save" className="text-good" onClick={save}><Check size={16} /></button>
                <button aria-label="Cancel" className="text-subtle" onClick={() => setEditing(null)}><X size={16} /></button>
              </>
            ) : (
              <>
                <span className={`min-w-0 flex-1 ${centered ? "text-center" : ""}`}>{capEachWord(t)}</span>
                {manage && (
                  <span className="flex shrink-0 gap-2 text-subtle">
                    <button aria-label="Edit" className="hover:text-brand" onClick={() => { setEditing(i); setText(t); }}><Pencil size={14} /></button>
                    <button aria-label="Delete" className="hover:text-bad" onClick={() => confirm("Delete this item?") && onRemove(i)}><Trash2 size={14} /></button>
                  </span>
                )}
              </>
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
