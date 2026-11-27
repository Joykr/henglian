"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BODY_PARTS, BODY_PART_LABEL, bodyPartsOf, type BodyPart } from "@/lib/body-part";
import { EQUIPMENT_LABEL, EXPERIENCE_LABEL } from "@/lib/copy";
import { EXERCISES, searchText } from "@/lib/exercises";
import { resolveMode } from "@/lib/mode";
import type { Equipment, Exercise } from "@/lib/types";
import { AddIcon, FilterIcon, InfoIcon, SearchIcon } from "@/components/pictograms";
import { PoseSteps } from "@/components/pose-steps";
import { EquipmentIcon, ExerciseThumb, PartIcon } from "@/components/marks";
import { getCoaching } from "@/lib/coaching";
import { ExerciseInfo } from "@/components/exercise-info";
import { useStore } from "@/components/store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export function LibraryView() {
  const router = useRouter();
  const { state } = useStore();
  const mode = resolveMode(state.settings, new Date()).mode;
  const [part, setPart] = useState<BodyPart | "all">("all");
  const [equipment, setEquipment] = useState<Equipment | "all">(mode === "travel" ? "bodyweight" : "all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState<Exercise | null>(null);
  const [templateId, setTemplateId] = useState(state.templates[0]?.id ?? "");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXERCISES.filter((exercise) => {
      if (part !== "all" && !bodyPartsOf(exercise).includes(part)) return false;
      if (equipment !== "all" && exercise.equipment !== equipment) return false;
      if (!q) return true;
      return searchText(exercise).includes(q);
    });
  }, [equipment, part, query]);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <header>
        <h1 className="text-3xl tracking-tight">动作库</h1>
        <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground" title="动作图为原创线稿示意图，不是真人，也不是医学图谱。点每条动作的信息图标查看讲解。"><InfoIcon className="size-3.5" />示意图 · 非真人</p>
      </header>
      <div className="flex flex-col gap-3">
        <label className="inline-flex items-center gap-1.5 text-sm font-medium" htmlFor="exercise-search"><SearchIcon className="size-4 text-primary" />搜索动作</label>
        <Input id="exercise-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="例如：划船、深蹲、平板" />
        <div className="flex flex-wrap gap-2" role="group" aria-label="部位">
          <FilterButton current={part === "all"} onClick={() => setPart("all")}>全部部位</FilterButton>
          {BODY_PARTS.map((item) => (
            <FilterButton key={item} current={part === item} onClick={() => setPart(item)}>
              <span className="inline-flex items-center gap-1.5"><PartIcon part={item} className="size-6" />{BODY_PART_LABEL[item]}</span>
            </FilterButton>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="器械">
          <FilterButton current={equipment === "all"} onClick={() => setEquipment("all")}><span className="inline-flex items-center gap-1.5"><FilterIcon className="size-4" />全部</span></FilterButton>
          <FilterButton current={equipment === "bodyweight"} onClick={() => setEquipment("bodyweight")}><span className="inline-flex items-center gap-1.5"><EquipmentIcon equipment="bodyweight" className="size-5" />徒手</span></FilterButton>
          <FilterButton current={equipment === "dumbbell"} onClick={() => setEquipment("dumbbell")}><span className="inline-flex items-center gap-1.5"><EquipmentIcon equipment="dumbbell" className="size-5" />哑铃</span></FilterButton>
        </div>
      </div>
      {results.length === 0 ? (
        <p className="rounded-2xl bg-card px-4 py-8 text-sm text-muted-foreground ring-1 ring-foreground/10">没有匹配的动作 · 试试清空搜索或切换筛选</p>
      ) : (
        <ul className="grid gap-3">
          {results.map((exercise) => {
            const open = openId === exercise.id;
            return (
              <li key={exercise.id} data-testid={`library-${exercise.id}`} className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-3">
                      <ExerciseThumb id={exercise.id} name={exercise.name} size={64} />
                      <div>
                        <h2 className="text-lg font-medium">{exercise.name}</h2>
                        <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">{bodyPartsOf(exercise).map((item) => <PartIcon key={item} part={item} className="size-5" />)}{bodyPartsOf(exercise).map((item) => BODY_PART_LABEL[item]).join(" / ")}</span>
                          <span className="inline-flex items-center gap-1"><EquipmentIcon equipment={exercise.equipment} />{EQUIPMENT_LABEL[exercise.equipment]}</span>
                          <span>{EXPERIENCE_LABEL[exercise.level]}</span>
                        </p>
                        <p className="mt-1 line-clamp-1 text-xs">{getCoaching(exercise.id)?.muscles}</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" size="icon" className="size-9" aria-label={open ? `收起${exercise.name}讲解` : `查看${exercise.name}讲解`} title={open ? "收起讲解" : "查看讲解"} aria-expanded={open} onClick={() => setOpenId(open ? null : exercise.id)}><InfoIcon /></Button>
                    <Button type="button" className="h-9" onClick={() => { setAdding(exercise); setTemplateId(state.templates[0]?.id ?? ""); }}><AddIcon />加入模板</Button>
                  </div>
                </div>
                {open ? <div className="mt-4"><PoseSteps exerciseId={exercise.id} name={exercise.name} /><ExerciseInfo exerciseId={exercise.id} howTo={exercise.howTo} cues={exercise.cues} mistakes={exercise.mistakes} caution={exercise.caution} /></div> : null}
              </li>
            );
          })}
        </ul>
      )}
      <Dialog open={Boolean(adding)} onOpenChange={(open) => { if (!open) setAdding(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>把{adding?.name}加入模板</DialogTitle>
            <DialogDescription>选已有模板，或新建一个只含这个动作的模板。</DialogDescription>
          </DialogHeader>
          {state.templates.length === 0 ? <p className="text-sm text-muted-foreground">还没有自定义模板。</p> : (
            <label className="block text-sm">
              选择模板
              <select className="mt-1 h-10 w-full rounded-lg border bg-background px-2" value={templateId} onChange={(event) => setTemplateId(event.target.value)}>
                {state.templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
              </select>
            </label>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => adding && router.push(`/plans?exercise=${adding.id}`)}><AddIcon />新建模板</Button>
            <Button
              type="button"
              disabled={!templateId || !adding}
              onClick={() => {
                if (!adding || !templateId) return;
                const template = state.templates.find((item) => item.id === templateId);
                if (!template) return;
                if (template.exercises.some((item) => item.exerciseId === adding.id)) return;
                router.push(`/plans?edit=${template.id}&add=${adding.id}`);
              }}
            >
              <AddIcon />加入所选
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FilterButton({ current, onClick, children }: { current: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={current} onClick={onClick} className={`inline-flex h-10 items-center rounded-full px-3 text-sm ring-1 transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95 ${current ? "bg-primary text-primary-foreground ring-primary" : "bg-card ring-foreground/15 hover:bg-secondary"}`}>
      {children}
    </button>
  );
}
