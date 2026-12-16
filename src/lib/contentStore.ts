"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { FAQS, Faq, GUIDE_SECTIONS, GuideSection, PROPORTIONS, RECIPE_CATEGORIES, RECIPE_TIPS, RecipeCategory, TRY_IDEAS, WEEK_PLAN } from "./guide";
import type { FoodItem } from "./types";
import { EMPTY_REFLECTION, Reflection } from "./reflection";
import { todayISO } from "./dates";
import { pullContent, pushContent, syncMessage } from "./supabase";
import { useStore } from "./store";

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

const defaultRecipes = (): RecipeCategory[] => [
  ...clone(RECIPE_CATEGORIES).filter((c) => c.id !== "try"),
  { id: "try", title: "Try", emoji: "🧪", items: [...TRY_IDEAS] },
];

const PROPORTIONS_SUBTITLE = "Trailblazers follow for peak performance";

const tipsSection = (points: string[]): GuideSection => ({ id: "tips", title: "Tips", subtitle: "Small habits that make it easier", emoji: "💡", points });

const defaultGuide = (): GuideSection[] => [
  ...clone(GUIDE_SECTIONS),
  tipsSection([...RECIPE_TIPS]),
  { id: "proportions", title: "Proportions & Week Plan", subtitle: PROPORTIONS_SUBTITLE, emoji: "🎯", points: [...PROPORTIONS, `Week plan: ${WEEK_PLAN}`] },
];

type List = "recipes" | "guide";

interface ContentData {
  /** One whole-day meal per date (ISO). */
  plans: Record<string, FoodItem[]>;
  recipes: RecipeCategory[];
  guide: GuideSection[];
  faqs: Faq[];
  /** My Why: purpose, triggers and actions, doomed-life lines, and your own sections. */
  reflection: Reflection;
}

interface ContentState extends ContentData {
  saveReflection: (r: Reflection) => void;
  addItem: (list: List, id: string, text: string) => void;
  editItem: (list: List, id: string, index: number, text: string) => void;
  removeItem: (list: List, id: string, index: number) => void;
  addModule: (list: List, title: string, emoji: string) => string;
  renameModule: (list: List, id: string, title: string, emoji: string) => void;
  removeModule: (list: List, id: string) => void;
  addFaq: (q: string, a: string) => void;
  editFaq: (index: number, q: string, a: string) => void;
  removeFaq: (index: number) => void;
  addPlan: (date: string, items: FoodItem[]) => void;
  clearPlan: (date: string) => void;
  /** Replaces the whole plan for a date, optionally moving it to another date. */
  replacePlan: (from: string, to: string, items: FoodItem[]) => void;
  /** The last deleted plan, so it can be brought back. Kept on this device only. */
  lastDeleted: { date: string; items: FoodItem[] } | null;
  restorePlan: () => void;
  /** Drops plans for days before today. */
  pruneOldPlans: () => void;
  hydrateContent: (uid: string) => Promise<void>;
}

const mapList = (st: ContentData, list: List, id: string, f: (items: string[]) => string[]) =>
  list === "recipes"
    ? { recipes: st.recipes.map((c) => (c.id === id ? { ...c, items: f(c.items) } : c)) }
    : { guide: st.guide.map((c) => (c.id === id ? { ...c, points: f(c.points) } : c)) };

let timer: ReturnType<typeof setTimeout> | undefined;
/** True from a local edit until its upload finishes, so a background pull can't overwrite it. */
let dirty = false;
const pick = (s: ContentData): ContentData => ({ plans: s.plans, recipes: s.recipes, guide: s.guide, faqs: s.faqs, reflection: s.reflection });

/** Debounced upload of all editable content for the signed-in user. */
function schedulePush() {
  dirty = true;
  clearTimeout(timer);
  timer = setTimeout(() => {
    const uid = useStore.getState().userId;
    if (!uid) { dirty = false; return; }
    pushContent(uid, pick(useContent.getState())).then(
      () => { dirty = false; useStore.setState({ syncError: null }); },
      (e: unknown) => { useStore.setState({ syncError: syncMessage(e) }); timer = setTimeout(schedulePush, 15000); },
          );
        }, 500);
      }

export const useContent = create<ContentState>()(
  persist(
    (set, get) => {
      const upd = (fn: (st: ContentState) => Partial<ContentData>) => { set(fn); schedulePush(); };
      return {
        plans: {},
        lastDeleted: null,
        recipes: defaultRecipes(),
        guide: defaultGuide(),
        faqs: clone(FAQS),
        reflection: clone(EMPTY_REFLECTION),
        saveReflection: (r) => upd(() => ({ reflection: r })),
        addItem: (list, id, text) => upd((st) => mapList(st, list, id, (a) => [...a, text.trim()])),
        editItem: (list, id, index, text) => upd((st) => mapList(st, list, id, (a) => a.map((x, i) => (i === index ? text.trim() : x)))),
        removeItem: (list, id, index) => upd((st) => mapList(st, list, id, (a) => a.filter((_, i) => i !== index))),
        addModule: (list, title, emoji) => {
          const id = `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
          const t = title.trim() || "Untitled";
          const e = emoji.trim() || "📌";
          upd((st) => list === "recipes"
            ? { recipes: [...st.recipes, { id, title: t, emoji: e, items: [] }] }
            : { guide: [...st.guide, { id, title: t, subtitle: "", emoji: e, points: [] }] });
          return id;
        },
        renameModule: (list, id, title, emoji) => upd((st) => list === "recipes"
          ? { recipes: st.recipes.map((m) => (m.id === id ? { ...m, title: title.trim() || m.title, emoji: emoji.trim() || m.emoji } : m)) }
          : { guide: st.guide.map((m) => (m.id === id ? { ...m, title: title.trim() || m.title, emoji: emoji.trim() || m.emoji } : m)) }),
        removeModule: (list, id) => upd((st) => list === "recipes"
          ? { recipes: st.recipes.filter((m) => m.id !== id) }
          : { guide: st.guide.filter((m) => m.id !== id) }),
        addFaq: (q, a) => upd((st) => ({ faqs: [...st.faqs, { q: q.trim(), a: a.trim() }] })),
        editFaq: (index, q, a) => upd((st) => ({ faqs: st.faqs.map((f, i) => (i === index ? { q: q.trim(), a: a.trim() } : f)) })),
        removeFaq: (index) => upd((st) => ({ faqs: st.faqs.filter((_, i) => i !== index) })),
        addPlan: (date, items) => upd((st) => ({ plans: { ...st.plans, [date]: [...(st.plans[date] ?? []), ...items] } })),
        clearPlan: (date) => {
          const items = get().plans[date];
          upd((st) => { const plans = { ...st.plans }; delete plans[date]; return { plans }; });
          if (items?.length) set({ lastDeleted: { date, items } });
        },
        restorePlan: () => {
          const d = get().lastDeleted;
          if (!d) return;
          if (!get().plans[d.date]) upd((st) => ({ plans: { ...st.plans, [d.date]: d.items } }));
          set({ lastDeleted: null });
        },
        replacePlan: (from, to, items) => upd((st) => {
          const plans = { ...st.plans };
          delete plans[from];
          if (items.length) plans[to] = items;
          return { plans };
        }),
        pruneOldPlans: () => {
          const today = todayISO();
          if (Object.keys(get().plans).some((d) => d < today)) upd((st) => ({ plans: Object.fromEntries(Object.entries(st.plans).filter(([d]) => d >= today)) }));
        },
        // Remote wins; if the account has no row yet, this device's content is uploaded.
        hydrateContent: async (uid) => {
          if (dirty) return; // local edits are still uploading; they win
          const r = await pullContent(uid);
          if (dirty) return;
          if (!r) { await pushContent(uid, pick(get())); return; }
          const next = {
            plans: (r.plans as ContentData["plans"]) ?? get().plans,
            recipes: (r.recipes as RecipeCategory[] | null) ?? get().recipes,
            guide: (r.guide as GuideSection[] | null) ?? get().guide,
            faqs: (r.faqs as Faq[] | null) ?? get().faqs,
            reflection: (r.reflection as Reflection | null) ?? get().reflection,
          };
          if (JSON.stringify(next) !== JSON.stringify(pick(get()))) set(next);
          get().pruneOldPlans();
        },
      };
    },
    {
      name: "tfr-content-v1",
      version: 3,
      partialize: (s) => pick(s),
      // v1 kept Tips under Recipes and had no plans; Tips now live in the Guide.
      migrate: (persisted) => {
        const p = (persisted ?? {}) as Partial<ContentData>;
        const recipes = p.recipes ?? defaultRecipes();
        const tips = recipes.find((c) => c.id === "tips");
        // v3: the Proportions subtitle was shortened; saved copies get the new text too.
        const guide = (p.guide ?? defaultGuide()).map((g) => (g.id === "proportions" ? { ...g, subtitle: PROPORTIONS_SUBTITLE } : g));
        if (tips && !guide.some((g) => g.id === "tips")) guide.splice(Math.max(0, guide.length - 1), 0, tipsSection(tips.items));
        return { plans: {}, faqs: clone(FAQS), ...p, recipes: recipes.filter((c) => c.id !== "tips"), guide } as ContentState;
      },
    },
  ),
);
