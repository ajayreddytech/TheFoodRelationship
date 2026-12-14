"use client";

import { useState } from "react";
import { Check, ChevronDown, HelpCircle, Pencil, Plus, Trash2, X } from "lucide-react";
import { useContent } from "@/lib/contentStore";
import { PageHeader, Section } from "./ui";
import { EditableList, EditToggle } from "./EditableList";
import { CenterSelect } from "./CenterSelect";
import { accentFor } from "@/lib/sectionTheme";

export function GuideView() {
  const { guide, faqs, addItem, editItem, removeItem, addFaq, editFaq, removeFaq } = useContent();
  const [tab, setTab] = useState<string>(guide[0]?.id ?? "faq");
  const [listManage, setListManage] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [manage, setManage] = useState(false);
  const [edit, setEdit] = useState<{ i: number | null; q: string; a: string } | null>(null);
  const section = guide.find((s) => s.id === tab);

  const saveFaq = () => {
    if (!edit || !edit.q.trim() || !edit.a.trim()) return;
    if (edit.i == null) addFaq(edit.q, edit.a); else editFaq(edit.i, edit.q, edit.a);
    setEdit(null);
  };

  return (
    <div className="space-y-5 pb-10">
      <PageHeader title="Guide" subtitle="Safe practices, true satvik food, how the best eat, proportions, and answers to “what if”" />

      <CenterSelect label="Guide sections" value={tab} onChange={setTab} accent={accentFor(section ? section.emoji : "❓")}
        options={[...guide.map((s) => ({ id: s.id, label: `${s.emoji} ${s.title}` })), { id: "faq", label: "❓ What if (FAQ)" }]} />

      {section ? (
        <Section title={section.title} subtitle={section.subtitle} icon={<span aria-hidden>{section.emoji}</span>} accent={accentFor(section.emoji)}
          right={<EditToggle manage={listManage} onToggle={() => setListManage((m) => !m)} />}>
          <EditableList numbered toolbar={false} manage={listManage} onManageChange={setListManage} layout="md:grid-cols-2" items={section.points} placeholder="Add a new point…"
            onAdd={(t) => addItem("guide", section.id, t)} onEdit={(i, t) => editItem("guide", section.id, i, t)} onRemove={(i) => removeItem("guide", section.id, i)} />
        </Section>
      ) : (
        <Section title="What if…" subtitle="Quick answers for tricky moments" icon={<HelpCircle size={18} />} accent={accentFor("❓")}
          right={manage ? (
          <div className="flex gap-2">
            <button className="btn-ghost !py-1.5" onClick={() => setEdit({ i: null, q: "", a: "" })}><Plus size={14} />Add</button>
            <button className="btn-primary !py-1.5" onClick={() => { setManage(false); setEdit(null); }}><Check size={14} />Done</button>
          </div>
        ) : <button type="button" aria-label="Edit" title="Edit" className="grid h-9 w-9 place-items-center rounded-xl text-subtle transition hover:bg-muted hover:text-fg active:scale-90" onClick={() => setManage(true)}><Pencil size={16} /></button>}>
          {manage && edit && (
            <div className="mb-3 space-y-2 rounded-xl border border-brand/40 bg-muted/40 p-3">
              <input aria-label="Question" autoFocus className="input" placeholder="What if…" value={edit.q} onChange={(e) => setEdit({ ...edit, q: e.target.value })} />
              <textarea aria-label="Answer" rows={3} className="input" placeholder="Answer" value={edit.a} onChange={(e) => setEdit({ ...edit, a: e.target.value })} />
              <div className="flex gap-2"><button className="btn-primary" onClick={saveFaq} disabled={!edit.q.trim() || !edit.a.trim()}><Check size={16} />Save</button><button className="btn-ghost" onClick={() => setEdit(null)}><X size={16} />Cancel</button></div>
            </div>
          )}
          <div className="space-y-2">
            {faqs.map((f, i) => (
              <div key={i} className="rounded-xl border border-line bg-muted/40">
                <div className="flex items-center gap-2 p-3">
                  <button className="flex flex-1 items-center justify-between gap-3 text-left text-sm font-semibold" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                    {f.q}<ChevronDown size={16} className={`shrink-0 text-subtle transition ${open === i ? "rotate-180" : ""}`} />
                  </button>
                  {manage && <button aria-label="Edit question" className="text-subtle hover:text-brand" onClick={() => setEdit({ i, q: f.q, a: f.a })}><Pencil size={14} /></button>}
                  {manage && <button aria-label="Delete question" className="text-subtle hover:text-bad" onClick={() => confirm("Delete this question?") && removeFaq(i)}><Trash2 size={14} /></button>}
                </div>
                {open === i && <p className="border-t border-line p-3 text-sm">{f.a}</p>}
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}
