import { FoodItem, MEAL_BUCKETS, MealBucket, ParsedFood } from "@/lib/types";

export const WHOLE_DAY = "Whole day";

/** Capitalises the first letter of every word, for display only. */
export const capWords = (s: string) => s.replace(/(^|\s)(\p{L})/gu, (_, sp: string, c: string) => sp + c.toUpperCase());

/** Groups a day's planned items by meal, in meal order. Items from older plans have no meal and show as the whole day. */
/** A colour for each meal title, so the meals are easy to tell apart. */
export const MEAL_COLORS = ["#ffb3c6", "#a8e6cf", "#c5b3ff", "#ffe59a", "#a7d8ff", "#ffc9a3", "#b5f5ec", "#ffadad", "#d7f7a5"];
export const mealColor = (meal: string) => MEAL_COLORS[Math.max(0, (MEAL_BUCKETS as readonly string[]).indexOf(meal)) % MEAL_COLORS.length];

/** Standard abbreviations for the portion words in brackets, at most five letters. A word with no standard short form is cut to five letters. */
export const SHORT_UNITS: Record<string, string> = {
  serving: "srv", servings: "srv", slice: "slc", slices: "slc", spoon: "tbsp", spoons: "tbsp", tablespoon: "tbsp", teaspoon: "tsp",
  medium: "med", small: "sm", large: "lg", piece: "pc", pieces: "pc", glass: "gl", glasses: "gl", bottle: "btl", cup: "cup", cups: "cup",
  packet: "pkt", packets: "pkt", bowl: "bowl", egg: "egg", eggs: "egg", each: "ea",
};
export const shortQty = (q: string) =>
  q.split(" ").map((w) => { const k = w.toLowerCase(); if (SHORT_UNITS[k]) return SHORT_UNITS[k]; return /^[a-z]{6,}$/i.test(w) ? w.slice(0, 5) : w; }).join(" ");

export const byMeal = (items: FoodItem[]): [string, FoodItem[]][] => {
  const groups = new Map<string, FoodItem[]>();
  for (const i of items) { const k = i.planBucket ?? WHOLE_DAY; groups.set(k, [...(groups.get(k) ?? []), i]); }
  const order = (k: string) => { const n = MEAL_BUCKETS.indexOf(k as MealBucket); return n < 0 ? MEAL_BUCKETS.length : n; };
  return [...groups.entries()].sort(([a], [b]) => order(a) - order(b));
};

/** Turns a day's items into meal blocks for the edit pop-up. Older plans without a meal are edited as Lunch. */
export const toMealBlocks = (items: FoodItem[]): ParsedFood[] =>
  byMeal(items).map(([k, its]) => ({ target_bucket: (MEAL_BUCKETS as readonly string[]).includes(k) ? (k as MealBucket) : "Lunch", items: its }));
