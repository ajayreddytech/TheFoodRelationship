"use client";

import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, Compass, Pencil, Plus, Sun, X, Zap } from "lucide-react";
import { useContent } from "@/lib/contentStore";
import { CustomSection, EMPTY_REFLECTION, Reflection, SECTION_COLORS, TriggerPair, newSecId } from "@/lib/reflection";
import { PageHeader, Section } from "./ui";

/** Accent colours for the three fixed sections. Triggers use the brand colour (no accent). */
const WHY_ACCENT = "#d9b25f";
/** Edge colours that rotate through the items of My Why and My Doomed Life, as in the original. */
const PASTELS = ["#ffb3c6", "#a8e6cf", "#c5b3ff", "#ffe59a", "#a7d8ff", "#ffc9a3"];
const pastelItem = (c: string): CSSProperties => ({
  background: `linear-gradient(135deg, ${c}38, ${c}0d)`, border: `1px solid ${c}73`, borderLeft: `4px solid ${c}`,
});
const ROW: CSSProperties = { background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.14)" };
const TRIG_BOX: CSSProperties = {
  background: "linear-gradient(135deg, rgba(255,59,78,.2), rgba(255,59,78,.05))", border: "1px solid rgba(255,59,78,.45)",
  borderLeft: "4px solid #ff4d63", borderRight: "4px solid #ff4d63",
};
const ACT_BOX: CSSProperties = {
  background: "linear-gradient(135deg, rgba(16,217,138,.18), rgba(16,217,138,.04))", border: "1px solid rgba(43,227,160,.45)",
  borderLeft: "4px solid #2be3a0", borderRight: "4px solid #2be3a0",
};
const ARROW: CSSProperties = { color: "#FFB347", filter: "drop-shadow(0 0 6px rgba(255,122,26,.7))" };
const DOOM_ACCENT = "#ff3b4e";
const TRIG_ACCENT = "#FF7A1A";

const blank = (): TriggerPair => ({ trigger: "", action: "" });
const trimPair = (x: TriggerPair): TriggerPair => ({ ...x, trigger: x.trigger.trim(), action: x.action.trim() });
const keepPair = (x: TriggerPair) => Boolean(x.trigger || x.action);
const trimList = (xs: string[]) => xs.map((t) => t.trim()).filter(Boolean);

/** A text box that grows to fit its text. */
function Field({ value, onChange, placeholder, className = "" }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };
  useLayoutEffect(fit);
  useEffect(() => {
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return (
    <textarea ref={ref} rows={1} value={value} placeholder={placeholder} aria-label={placeholder} onChange={(e) => onChange(e.target.value)}
      className={`input resize-none overflow-hidden !py-2 ${className}`} />
  );
}

/** A line of text in a card. The left edge takes the section's colour. */
const itemClass = "whitespace-pre-wrap rounded-xl border border-line bg-surface px-3 py-2.5 text-sm leading-relaxed";
const accentEdge = (c?: string) => (c ? { borderLeft: `4px solid ${c}` } : undefined);

/** Editable line in a list: text box with a remove button. */
function ListRow({ value, placeholder, accent, onChange, onRemove }: { value: string; placeholder: string; accent?: string; onChange: (v: string) => void; onRemove: () => void }) {
  return (
    <div className="relative">
      <Field value={value} placeholder={placeholder} onChange={onChange} className="!rounded-xl" />
      {accent && <span className="pointer-events-none absolute inset-y-2 left-0 w-1 rounded-full" style={{ background: accent }} />}
      <button type="button" onClick={onRemove} aria-label="Remove" className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full border border-line bg-muted text-subtle hover:text-bad">
        <X size={12} />
      </button>
    </div>
  );
}

/** A trigger on the left, an arrow, and the action you will take on the right. */
/** The number in a small ring, as in the original. */
const NumBadge = ({ n }: { n: number }) => (
  <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border-[1.5px] border-current text-[11px] font-extrabold leading-none tabular-nums normal-case">{n}</span>
);

/** Trigger, arrow, action. Phones: stacked, with the arrow pointing down in the centre. Laptops: side by side. */
function PairView({ x, n, numbered }: { x: TriggerPair; n: number; numbered: boolean }) {
  return (
    <div className="grid grid-cols-1 items-center gap-1.5 rounded-[18px] p-2.5 sm:grid-cols-[1fr_18px_1fr] sm:gap-2" style={ROW}>
      <div className="whitespace-pre-wrap rounded-xl px-3 py-2.5 text-sm leading-relaxed" style={TRIG_BOX}>
        <span className="mb-1.5 flex items-center gap-1.5 text-[0.66rem] font-bold uppercase tracking-widest text-bad">Trigger{numbered && <NumBadge n={n} />}</span>
        {x.trigger}
      </div>
      <div className="mx-auto grid rotate-90 place-items-center sm:rotate-0" style={ARROW} aria-hidden="true"><ArrowRight size={18} /></div>
      <div className="whitespace-pre-wrap rounded-xl px-3 py-2.5 text-sm leading-relaxed" style={ACT_BOX}>
        <span className="mb-1.5 flex items-center gap-1.5 text-[0.66rem] font-bold uppercase tracking-widest text-good">Action{numbered && <NumBadge n={n} />}</span>
        {x.action}
      </div>
    </div>
  );
}

/** Trigger and action pair being edited. */
function PairEdit({ x, num, onChange, onRemove }: { x: TriggerPair; num?: number; onChange: (f: keyof TriggerPair, v: string) => void; onRemove: () => void }) {
  return (
    <div className="relative grid grid-cols-1 items-center gap-1.5 rounded-[18px] p-2.5 sm:grid-cols-[1fr_18px_1fr] sm:gap-2" style={ROW}>
      {num ? <span className="absolute -left-2.5 -top-2.5 z-10 grid h-[20px] w-[20px] text-[11px] place-items-center rounded-full border-[1.5px] border-current bg-muted font-extrabold leading-none tabular-nums text-brand">{num}</span> : null}
      <Field className="!border !border-bad/45 !border-l-4 !border-r-4 !border-l-bad !border-r-bad !bg-bad/10" value={x.trigger} placeholder="Trigger" onChange={(v) => onChange("trigger", v)} />
      <div className="mx-auto grid rotate-90 place-items-center sm:rotate-0" style={ARROW} aria-hidden="true"><ArrowRight size={18} /></div>
      <Field className="!border !border-good/45 !border-l-4 !border-r-4 !border-l-good !border-r-good !bg-good/10" value={x.action} placeholder="Action" onChange={(v) => onChange("action", v)} />
      <button type="button" onClick={onRemove} aria-label="Remove" className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full border border-line bg-muted text-subtle hover:text-bad">
        <X size={12} />
      </button>
    </div>
  );
}

export function WhyView() {
  const saved = useContent((s) => s.reflection) ?? EMPTY_REFLECTION;
  const saveReflection = useContent((s) => s.saveReflection);
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState<Reflection>(EMPTY_REFLECTION);
  const [openSec, setOpenSec] = useState<string | null>(null);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(false), 2600);
    return () => clearTimeout(t);
  }, [flash]);

  const startEdit = () => {
    setDraft({
      whys: saved.whys.length ? [...saved.whys] : [""],
      dooms: saved.dooms.length ? [...saved.dooms] : [""],
      triggers: saved.triggers.length ? saved.triggers.map((x) => ({ ...x })) : [blank()],
      sections: saved.sections.map((s) => ({
        ...s,
        items: (s.items ?? []).length ? [...(s.items ?? [])] : [""],
        pairs: (s.pairs ?? []).length ? (s.pairs ?? []).map((x) => ({ ...x })) : [blank()],
      })),
    });
    setEdit(true);
  };

  const save = () => {
    const next: Reflection = {
      whys: trimList(draft.whys),
      dooms: trimList(draft.dooms),
      triggers: draft.triggers.map(trimPair).filter(keepPair),
      sections: draft.sections.map((s): CustomSection => {
        const base = { id: s.id, title: s.title.trim() || "Untitled", color: s.color, kind: s.kind };
        return s.kind === "pairs"
          ? { ...base, pairs: (s.pairs ?? []).map(trimPair).filter(keepPair) }
          : { ...base, items: trimList(s.items ?? []) };
      }),
    };
    saveReflection(next);
    setEdit(false);
    setFlash(true);
  };

  const upd = (fn: (d: Reflection) => Reflection) => setDraft((d) => fn(d));
  const setList = (key: "whys" | "dooms", i: number, v: string) => upd((d) => ({ ...d, [key]: d[key].map((t, j) => (j === i ? v : t)) }));
  const addToList = (key: "whys" | "dooms") => upd((d) => ({ ...d, [key]: [...d[key], ""] }));
  const removeFromList = (key: "whys" | "dooms", i: number) => upd((d) => ({ ...d, [key]: d[key].filter((_, j) => j !== i) }));
  const setTrig = (i: number, f: keyof TriggerPair, v: string) => upd((d) => ({ ...d, triggers: d.triggers.map((x, j) => (j === i ? { ...x, [f]: v } : x)) }));
  const addTrig = () => upd((d) => ({ ...d, triggers: [...d.triggers, blank()] }));
  const removeTrig = (i: number) => upd((d) => ({ ...d, triggers: d.triggers.filter((_, j) => j !== i) }));
  const patchSec = (id: string, fn: (s: CustomSection) => CustomSection) => upd((d) => ({ ...d, sections: d.sections.map((s) => (s.id === id ? fn(s) : s)) }));
  const removeSection = (id: string) => upd((d) => ({ ...d, sections: d.sections.filter((s) => s.id !== id) }));
  const addSection = (kind: "list" | "pairs") => upd((d) => {
    const used = d.sections.map((s) => s.color);
    const color = SECTION_COLORS.map(([, c]) => c).find((c) => !used.includes(c)) ?? SECTION_COLORS[0][1];
    return { ...d, sections: [...d.sections, { id: newSecId(), title: "", color, kind, items: [""], pairs: [blank()] }] };
  });

  /** Dropdown behaviour: one open at a time in view mode; everything open while editing. */
  const isOpen = (id: string) => edit || openSec === id;
  const sectionProps = (id: string) => ({
    collapsed: !isOpen(id),
    expanded: isOpen(id),
    right: <ChevronDown size={18} className={`shrink-0 text-subtle transition ${isOpen(id) ? "rotate-180" : ""}`} />,
    onHeaderClick: edit ? undefined : () => setOpenSec((cur) => (cur === id ? null : id)),
  });

  const empty = <p className="text-sm text-subtle">Nothing added yet.</p>;
  const listView = (list: string[], accent?: string, pastel = false) => (list.length
    ? <div className="grid gap-2 md:grid-cols-2">{list.map((t, i) => <div key={i} className={itemClass} style={pastel ? pastelItem(PASTELS[i % PASTELS.length]) : accentEdge(accent)}>{t}</div>)}</div>
    : empty);
  const listEdit = (key: "whys" | "dooms", placeholder: string, accent: string, addLabel: string) => (
    <>
      <div className="grid gap-3 md:grid-cols-2">
        {draft[key].map((t, i) => (
          <ListRow key={i} value={t} placeholder={placeholder} accent={PASTELS[i % PASTELS.length]} onChange={(v) => setList(key, i, v)} onRemove={() => removeFromList(key, i)} />
        ))}
      </div>
      <button type="button" className="btn-ghost mt-3 w-full" onClick={() => addToList(key)}><Plus size={14} />{addLabel}</button>
    </>
  );

  const editButton = (
    <button type="button" className="btn-ghost !p-2" onClick={() => (edit ? save() : startEdit())} aria-label={edit ? "Save" : "Edit"} title={edit ? "Save" : "Edit"}>
      {edit ? <Check size={18} /> : <Pencil size={18} />}
    </button>
  );

  const r = edit ? draft : saved;

  return (
    <div className="why-view space-y-5 pb-32">
      <PageHeader title="My Why" subtitle="Your reasons, your triggers and what you will do about them, kept in one place" right={<div className="-mr-14 ml-auto sm:mr-0">{editButton}</div>} />
      {flash && <p role="status" className="-mt-3 text-sm text-good">Saved.</p>}

      <Section title="My Why" subtitle="The reasons you are doing this" icon={<Compass size={18} />} accent={WHY_ACCENT} titleColor="#f3d68a" className="sec-gold" {...sectionProps("why")}>
        {edit ? listEdit("whys", "Another reason why", WHY_ACCENT, "Add a why") : listView(r.whys, WHY_ACCENT, true)}
      </Section>

      <Section title="My Triggers & Actions" subtitle="What sets you off, and what to do" icon={<Zap size={18} />} accent={TRIG_ACCENT} titleColor="#FFB347" className="sec-orange" {...sectionProps("trig")}>
        {edit ? (
          <>
            <div className="hidden grid-cols-[1fr_18px_1fr] gap-2 px-4 pt-4 text-[0.72rem] font-bold tracking-widest sm:grid">
              <span className="text-bad">Trigger</span><span />
              <span className="text-good">Action</span>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {draft.triggers.map((x, i) => (
                <PairEdit key={i} x={x} num={i + 1} onChange={(f, v) => setTrig(i, f, v)} onRemove={() => removeTrig(i)} />
              ))}
            </div>
            <button type="button" className="btn-ghost mt-3 w-full" onClick={addTrig}><Plus size={14} />Add a trigger</button>
          </>
        ) : r.triggers.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {r.triggers.map((x, i) => <PairView key={i} x={x} n={i + 1} numbered />)}
          </div>
        ) : empty}
      </Section>

      <Section title="My Doomed Life" subtitle="What the slips have cost you" icon={<Sun size={18} />} accent={DOOM_ACCENT} titleColor="#ff7a85" className="sec-red" {...sectionProps("doom")}>
        {edit ? listEdit("dooms", "Another doomed moment", DOOM_ACCENT, "Add a doomed moment") : listView(r.dooms, DOOM_ACCENT, true)}
      </Section>

      {r.sections.map((s) => {
        const isPairs = s.kind === "pairs";
        const id = `c-${s.id}`;
        if (!edit) {
          return (
            <Section key={s.id} title={s.title || "Untitled"} subtitle={isPairs ? "Triggers and actions" : "Your list"} icon={isPairs ? <Zap size={18} /> : <Compass size={18} />} accent={s.color} titleColor={s.color} {...sectionProps(id)}>
              {isPairs
                ? ((s.pairs ?? []).length ? <div className="grid gap-3 md:grid-cols-2">{(s.pairs ?? []).map((x, i) => <PairView key={i} x={x} n={i + 1} numbered={false} />)}</div> : empty)
                : listView(s.items ?? [], s.color)}
            </Section>
          );
        }
        return (
          <Section key={s.id} title={s.title || "Untitled"} subtitle="Editing this section" icon={isPairs ? <Zap size={18} /> : <Compass size={18} />} accent={s.color} collapsed={false}>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <input className="input min-w-0 flex-1" value={s.title} placeholder="Section name" aria-label="Section name" onChange={(e) => patchSec(s.id, (x) => ({ ...x, title: e.target.value }))} />
              <select className="input !w-auto" aria-label="Colour" value={s.color} onChange={(e) => patchSec(s.id, (x) => ({ ...x, color: e.target.value }))}>
                {SECTION_COLORS.map(([n, c]) => <option key={c} value={c}>{n}</option>)}
              </select>
              <button type="button" className="btn-ghost" onClick={() => removeSection(s.id)}>Remove section</button>
            </div>
            {isPairs ? (
              <>
                <div className="grid gap-3 md:grid-cols-2">
                  {(s.pairs ?? []).map((x, i) => (
                    <PairEdit key={i} x={x}
                      onChange={(f, v) => patchSec(s.id, (y) => ({ ...y, pairs: (y.pairs ?? []).map((p, j) => (j === i ? { ...p, [f]: v } : p)) }))}
                      onRemove={() => patchSec(s.id, (y) => ({ ...y, pairs: (y.pairs ?? []).filter((_, j) => j !== i) }))} />
                  ))}
                </div>
                <button type="button" className="btn-ghost mt-3 w-full" onClick={() => patchSec(s.id, (y) => ({ ...y, pairs: [...(y.pairs ?? []), blank()] }))}><Plus size={14} />Add a trigger</button>
              </>
            ) : (
              <>
                <div className="grid gap-3 md:grid-cols-2">
                  {(s.items ?? []).map((t, i) => (
                    <ListRow key={i} value={t} placeholder="Add an item" accent={s.color}
                      onChange={(v) => patchSec(s.id, (y) => ({ ...y, items: (y.items ?? []).map((q, j) => (j === i ? v : q)) }))}
                      onRemove={() => patchSec(s.id, (y) => ({ ...y, items: (y.items ?? []).filter((_, j) => j !== i) }))} />
                  ))}
                </div>
                <button type="button" className="btn-ghost mt-3 w-full" onClick={() => patchSec(s.id, (y) => ({ ...y, items: [...(y.items ?? []), ""] }))}><Plus size={14} />Add an item</button>
              </>
            )}
          </Section>
        );
      })}

      {edit && (
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" className="btn-ghost w-full" onClick={() => addSection("list")}><Plus size={14} />Add a list section</button>
          <button type="button" className="btn-ghost w-full" onClick={() => addSection("pairs")}><Plus size={14} />Add a trigger &amp; action section</button>
        </div>
      )}
    </div>
  );
}
