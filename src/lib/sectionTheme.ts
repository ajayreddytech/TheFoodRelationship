/**
 * Each recipe category and guide section gets a colour from its icon (emoji), so the whole section
 * takes that colour when it is opened. Unknown icons (for example ones you add yourself) return
 * undefined and keep the normal brand colour.
 */
const ACCENTS: Record<string, string> = {
  "🥣": "#2196f3", // Quick Meals: blue bowl
  "🥜": "#a16207", // Quick Snacks: nut brown
  "🍨": "#ec4899", // Quick Dessert: pink
  "🥤": "#0ea5e9", // Quick Drinks: sky blue
  "🌅": "#eab308", // Quick Breakfast: sunrise yellow
  "✨": "#8b5cf6", // Easy Add-ons: violet sparkle
  "🧪": "#14b8a6", // Try: teal lab
  "🛡": "#2563eb", // Safe Practices: shield blue
  "🪷": "#84cc16", // True Satvik: lotus lime
  "🧘": "#06b6d4", // Calm / mindful: cyan
  "💡": "#facc15", // Tips: bulb yellow
  "🎯": "#1976d2", // Proportions & Week Plan: target blue
  "❓": "#64748b", // What if (FAQ): slate
};

/** Emoji can carry an invisible variation selector (U+FE0F); strip it so the lookup matches. */
export const accentFor = (emoji: string): string | undefined => ACCENTS[emoji.replace(/️/g, "")];
