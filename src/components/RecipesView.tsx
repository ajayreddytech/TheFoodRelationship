"use client";

import { useState } from "react";
import { useContent } from "@/lib/contentStore";
import { PageHeader, Section } from "./ui";
import { EditableList, EditToggle } from "./EditableList";
import { CenterSelect } from "./CenterSelect";
import { accentFor } from "@/lib/sectionTheme";

export function RecipesView() {
  const { recipes, addItem, editItem, removeItem } = useContent();
  const [active, setActive] = useState(recipes[0]?.id ?? "");
  const [manage, setManage] = useState(false);
  const cat = recipes.find((c) => c.id === active) ?? recipes[0];

  return (
    <div className="space-y-5 pb-10">
      <PageHeader title="Recipes & Meal Prep" subtitle="Quick ideas to keep the food relationship simple — add, edit or delete any" />

      <CenterSelect label="Recipe categories" value={cat.id} onChange={setActive} accent={accentFor(cat.emoji)}
        options={recipes.map((c) => ({ id: c.id, label: `${c.emoji} ${c.title}` }))} />

      {cat &&<Section title={cat.title} subtitle={`${cat.items.length} ideas`} icon={<span aria-hidden>{cat.emoji}</span>} accent={accentFor(cat.emoji)}
        right={<EditToggle manage={manage} onToggle={() => setManage((m) => !m)} />}>
        <EditableList items={cat.items} centered manage={manage} onManageChange={setManage} toolbar={false} onAdd={(t) => addItem("recipes", cat.id, t)} onEdit={(i, t) => editItem("recipes", cat.id, i, t)} onRemove={(i) => removeItem("recipes", cat.id, i)} />
      </Section>}
    </div>
  );
}
