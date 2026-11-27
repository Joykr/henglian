"use client";

import { useMemo, useState } from "react";
import { BODY_PARTS, BODY_PART_LABEL, filterExercises, type BodyPart } from "@/lib/body-part";
import { EQUIPMENT_LABEL } from "@/lib/copy";
import { ExerciseThumb } from "@/components/marks";
import { AddIcon, FilterIcon, SearchIcon } from "@/components/pictograms";
import { allExercises } from "@/lib/exercises";
import type { Equipment, Exercise } from "@/lib/types";

export function ExercisePicker({
  modeLimit,
  addedIds,
  onAdd,
  eligible,
  customExercises = [],
  testId = "exercise-picker",
}: {
  modeLimit: "travel" | "any";
  addedIds: string[];
  onAdd: (exercise: Exercise) => void;
  eligible?: (exercise: Exercise) => boolean;
  customExercises?: readonly Exercise[];
  testId?: string;
}) {
  const [query, setQuery] = useState("");
  const [part, setPart] = useState<BodyPart | "all">("all");
  const [equipment, setEquipment] = useState<Equipment | "all">(modeLimit === "travel" ? "bodyweight" : "all");
  const [chosen, setChosen] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const added = useMemo(() => new Set(addedIds), [addedIds]);
  const catalog = useMemo(() => allExercises(customExercises), [customExercises]);
  const results = useMemo(
    () => filterExercises(catalog, { query, part, equipment, modeLimit }),
    [catalog, equipment, modeLimit, part, query],
  );

  function clearFilters() {
    setQuery("");
    setPart("all");
    setEquipment(modeLimit === "travel" ? "bodyweight" : "all");
  }

  function addOne(exercise: Exercise) {
    if (added.has(exercise.id)) return;
    if (eligible && !eligible(exercise)) return;
    onAdd(exercise);
    setChosen((current) => current.filter((id) => id !== exercise.id));
    setNotice(`已加入 ${exercise.name}`);
  }

  function addChosen() {
    const batch = results.filter((exercise) => chosen.includes(exercise.id) && !added.has(exercise.id) && (!eligible || eligible(exercise)));
    batch.forEach(onAdd);
    setChosen([]);
    if (batch.length > 0) setNotice(`已加入 ${batch.length} 个动作`);
  }

  return (
    <div data-testid={testId} data-mode-limit={modeLimit} className="rounded-2xl bg-secondary/35 p-3">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            id={`${testId}-search`}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索动作名或肌群"
            aria-label="搜索动作"
            className="pill-input h-10 w-full pl-10 pr-3 text-sm outline-none transition-shadow focus:shadow-[0_0_0_2px_color-mix(in_oklch,var(--primary)_30%,transparent)]"
          />
        </div>
        <button type="button" className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full px-3 text-[11px] text-primary/80 hover:bg-primary/10 hover:text-primary" onClick={clearFilters}>
          <FilterIcon className="size-3.5" />清除
        </button>
      </div>
      <div className="no-scrollbar -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-0.5" role="group" aria-label="部位">
        <Chip pressed={part === "all"} onClick={() => setPart("all")}>全部</Chip>
        {BODY_PARTS.map((item) => <Chip key={item} pressed={part === item} onClick={() => setPart(item)}>{BODY_PART_LABEL[item]}</Chip>)}
      </div>
      <div className="no-scrollbar -mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-0.5" role="group" aria-label="器械">
        <Chip pressed={equipment === "all"} onClick={() => setEquipment("all")} disabled={modeLimit === "travel"}>全部器械</Chip>
        <Chip pressed={equipment === "bodyweight"} onClick={() => setEquipment("bodyweight")}>徒手</Chip>
        <Chip pressed={equipment === "dumbbell"} onClick={() => setEquipment("dumbbell")} disabled={modeLimit === "travel"}>哑铃</Chip>
      </div>
      {modeLimit === "travel" ? <p className="mt-2 text-xs text-muted-foreground">出差模式只列出徒手。清除筛选也不会加入哑铃。</p> : null}
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground" role="status">{notice || `${results.length} 个动作`}</p>
        <button type="button" className="inline-flex h-8 items-center gap-1 rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground shadow-[0_4px_12px_-6px_var(--primary)] disabled:opacity-40" disabled={chosen.length === 0} onClick={addChosen}><AddIcon className="size-3.5" />加入所选</button>
      </div>
      <ul className="mt-2 max-h-64 space-y-0.5 overflow-auto pr-1">
        {results.length === 0 ? <li className="px-1 py-4 text-sm text-muted-foreground">没有匹配的动作。换个词，或清除筛选。</li> : null}
        {results.map((exercise) => {
          const already = added.has(exercise.id);
          const allowed = !eligible || eligible(exercise);
          return (
            <li key={exercise.id} className="flex items-center gap-2 rounded-xl px-1.5 py-1 hover:bg-card/70">
              <ExerciseThumb id={exercise.id} name={exercise.name} size={36} />
              <span className="min-w-0 flex-1 truncate text-[13px]">
                {exercise.name}
                <span className="ml-1 text-[11px] text-muted-foreground">{EQUIPMENT_LABEL[exercise.equipment]}</span>
              </span>
              {already ? <span className="text-[11px] text-muted-foreground">已加入</span> : allowed ? (
                <>
                  <input type="checkbox" aria-label={`选择${exercise.name}`} checked={chosen.includes(exercise.id)} onChange={(event) => setChosen((current) => event.target.checked ? [...current, exercise.id] : current.filter((id) => id !== exercise.id))} />
                  <button type="button" className="inline-flex size-7 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 disabled:opacity-40" aria-label={`加入${exercise.name}`} onClick={() => addOne(exercise)}><AddIcon className="size-3.5" /></button>
                </>
              ) : <span className="text-[11px] text-muted-foreground">部位或器械不同</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Chip({ pressed, disabled, onClick, children }: { pressed: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={pressed} disabled={disabled} className={`h-8 shrink-0 whitespace-nowrap rounded-full px-3.5 text-xs font-medium transition-all disabled:opacity-40 ${pressed ? "bg-primary text-primary-foreground shadow-[0_4px_12px_-6px_var(--primary)]" : "bg-card/70 text-muted-foreground hover:text-foreground"}`} onClick={onClick}>
      {children}
    </button>
  );
}
