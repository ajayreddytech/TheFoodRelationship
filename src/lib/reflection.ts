/** My Why: the purpose, triggers and actions, and doomed-life lines, plus any sections you add yourself. */

export interface TriggerPair {
  trigger: string;
  action: string;
  /** Bad-day dates that created this trigger. Missing on triggers you typed yourself, which no day can remove. */
  days?: string[];
}

export interface CustomSection {
  id: string;
  title: string;
  /** Hex colour from SECTION_COLORS. */
  color: string;
  /** "list" keeps items; "pairs" keeps trigger and action rows. */
  kind: "list" | "pairs";
  items?: string[];
  pairs?: TriggerPair[];
}

export interface Reflection {
  whys: string[];
  dooms: string[];
  triggers: TriggerPair[];
  sections: CustomSection[];
}

export const EMPTY_REFLECTION: Reflection = { whys: [], dooms: [], triggers: [], sections: [] };

/** Colours you can pick for a custom section, taken from this app's accent colours. */
export const SECTION_COLORS: [string, string][] = [
  ["Amber", "#f59e0b"],
  ["Emerald", "#10b981"],
  ["Red", "#ef4444"],
  ["Green", "#22c55e"],
  ["Blue", "#3b82f6"],
  ["Purple", "#8b5cf6"],
  ["Pink", "#ec4899"],
  ["Teal", "#14b8a6"],
];

export const newSecId = () => "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
