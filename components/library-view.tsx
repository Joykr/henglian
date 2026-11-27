"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BODY_PARTS, BODY_PART_LABEL, bodyPartsOf, type BodyPart } from "@/lib/body-part";
import { EQUIPMENT_LABEL } from "@/lib/copy";
import { isCustomExerciseId } from "@/lib/custom-exercises";
import { allExercises, searchText } from "@/lib/exercises";
import { resolveMode } from "@/lib/mode";
import type { Equipment, Exercise, Experience } from "@/lib/types";
import { AddIcon, EditIcon, FilterIcon, InfoIcon, SearchIcon, TrashIcon } from "@/components/pictograms";
import { PoseSteps } from "@/components/pose-steps";
import { DesignIcon, EquipmentIcon, ExerciseThumb } from "@/components/marks";
import { getCoaching } from "@/lib/coaching";
import { CustomExerciseFormDialog } from "@/components/custom-exercise-form";
import { ExerciseInfo } from "@/components/exercise-info";
import { useStore } from "@/components/store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const LEVEL_SHORT: Record<Experience, string> = {
  new: "入门",
  some: "进阶",
  regular: "熟练",
};

export function LibraryView() {
  const router = useRouter();
  const { state, dispatch } = useStore();
  const customExercises = useMemo(() => state.customExercises ?? [], [state.customExercises]);
  const mode = resolveMode(state.settings, new Date()).mode;
  const [part, setPart] = useState<BodyPart | "all">("all");
  const [equipment, setEquipment] = useState<Equipment | "all">(mode === "travel" ? "bodyweight" : "all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState<Exercise | null>(null);
  const [templateId, setTemplateId] = useState(state.templates[0]?.id ?? "");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [deleteError, setDeleteError] = useState("");

  const catalog = useMemo(() => allExercises(customExercises), [customExercises]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((exercise) => {
      if (part !== "all" && !bodyPartsOf(exercise).includes(part)) return false;
      if (equipment !== "all" && exercise.equipment !== equipment) return false;
      if (!q) return true;
      return searchText(exercise).includes(q);
    });
  }, [catalog, equipment, part, query]);

  const customResults = useMemo(
    () => results.filter((exercise) => isCustomExerciseId(exercise.id)),
    [results],
  );

  const builtinResults = useMemo(
    () => results.filter((exercise) => !isCustomExerciseId(exercise.id)),
    [results],
  );

  const grouped = useMemo(() => {
    const browsing = part === "all" && !query.trim();
    if (!browsing) return null;
    return BODY_PARTS.map((item) => ({
      part: item,
      items: builtinResults.filter((exercise) => bodyPartsOf(exercise)[0] === item),
    })).filter((group) => group.items.length > 0);
  }, [builtinResults, part, query]);

  function clearFilters() {
    setQuery("");
    setPart("all");
    setEquipment(mode === "travel" ? "bodyweight" : "all");
  }

  function openCreate() {
    setEditing(null);
    setEditorOpen(true);
    setDeleteError("");
  }

  function openEdit(exercise: Exercise) {
    setEditing(exercise);
    setEditorOpen(true);
    setDeleteError("");
  }

  function removeCustom(exercise: Exercise) {
    setDeleteError("");
    const inTemplate = state.templates.some((template) => template.exercises.some((item) => item.exerciseId === exercise.id));
    const inActive = state.active?.exercises.some((item) => item.exerciseId === exercise.id);
    if (inTemplate) {
      setDeleteError(`「${exercise.name}」还在模板里，先从模板移除再删除。`);
      return;
    }
    if (inActive) {
      setDeleteError(`「${exercise.name}」正在进行的训练里，结束后再删。`);
      return;
    }
    dispatch({ type: "delete-custom-exercise", id: exercise.id });
    if (openId === exercise.id) setOpenId(null);
  }

  const filtered = Boolean(query.trim() || part !== "all" || (mode !== "travel" && equipment !== "all") || (mode === "travel" && equipment !== "bodyweight"));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 pb-8">
      <header className="lib-hero soft-card rounded-3xl px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-heading text-[1.85rem] font-semibold leading-none tracking-[-0.02em] sm:text-[2.1rem]">动作库</h1>
            <p className="mt-2 text-[12px] text-muted-foreground">按部位浏览 · 也可自己录入</p>
          </div>
          <div className="flex items-end gap-3">
            <p className="text-right">
              <span className="font-digit text-2xl font-semibold tabular-nums text-primary">{results.length}</span>
              <span className="ml-1 text-xs text-muted-foreground">个动作</span>
            </p>
            <button
              type="button"
              data-testid="library-add-custom"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-medium text-primary-foreground shadow-[0_4px_12px_-6px_var(--primary)] transition-transform active:scale-[0.97]"
              onClick={openCreate}
            >
              <AddIcon className="size-3.5" />
              录入动作
            </button>
          </div>
        </div>
      </header>

      <div className="lib-filters soft-card sticky top-[3.35rem] z-20 rounded-3xl px-3 py-3 sm:px-4">
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="exercise-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索动作名或肌群"
              aria-label="搜索动作"
              className="pill-input h-10 w-full pl-10 pr-3 text-sm outline-none transition-shadow focus:shadow-[0_0_0_2px_color-mix(in_oklch,var(--primary)_30%,transparent)]"
            />
          </div>
          {filtered ? (
            <button
              type="button"
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full px-3 text-[11px] text-primary/80 transition-colors hover:bg-primary/10 hover:text-primary"
              onClick={clearFilters}
            >
              <FilterIcon className="size-3.5" />
              清除
            </button>
          ) : null}
        </div>

        <div className="no-scrollbar -mx-0.5 mt-3 flex gap-1.5 overflow-x-auto px-0.5 pb-0.5" role="group" aria-label="部位">
          <PartChip current={part === "all"} onClick={() => setPart("all")}>全部</PartChip>
          {BODY_PARTS.map((item) => (
            <PartChip key={item} current={part === item} onClick={() => setPart(item)}>
              <DesignIcon name={item} selected={part === item} className="size-4" />
              {BODY_PART_LABEL[item]}
            </PartChip>
          ))}
        </div>

        <div className="lib-equip mt-2.5" role="group" aria-label="器械">
          <EquipSeg current={equipment === "all"} disabled={mode === "travel"} onClick={() => setEquipment("all")}>
            全部
          </EquipSeg>
          <EquipSeg current={equipment === "bodyweight"} onClick={() => setEquipment("bodyweight")}>
            <EquipmentIcon equipment="bodyweight" className="size-4" />
            徒手
          </EquipSeg>
          <EquipSeg current={equipment === "dumbbell"} disabled={mode === "travel"} onClick={() => setEquipment("dumbbell")}>
            <EquipmentIcon equipment="dumbbell" className="size-4" />
            哑铃
          </EquipSeg>
        </div>
        {mode === "travel" ? (
          <p className="mt-2 px-0.5 text-[11px] text-muted-foreground">出差模式只显示徒手动作</p>
        ) : null}
      </div>

      {deleteError ? (
        <p className="rounded-2xl bg-destructive/8 px-4 py-2.5 text-xs text-destructive" role="alert">{deleteError}</p>
      ) : null}

      {results.length === 0 ? (
        <div className="soft-card rounded-3xl px-5 py-12 text-center">
          <p className="text-sm text-muted-foreground">没有匹配的动作</p>
          <div className="mt-3 flex flex-wrap justify-center gap-3">
            <button type="button" className="text-sm text-primary hover:underline" onClick={clearFilters}>
              清空筛选再看
            </button>
            <button type="button" className="text-sm text-primary hover:underline" onClick={openCreate}>
              录入一个新动作
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {customResults.length > 0 || (!filtered && customExercises.length === 0) ? (
            <section aria-labelledby="lib-custom-heading">
              <div className="mb-2.5 flex items-center gap-2 px-1">
                <h2 id="lib-custom-heading" className="font-heading text-sm font-semibold tracking-wide text-foreground/80">
                  我录入的
                </h2>
                <span className="font-digit text-xs tabular-nums text-muted-foreground">{customResults.length}</span>
                <span className="h-px flex-1 bg-foreground/[0.06]" aria-hidden="true" />
                <button type="button" className="text-[11px] text-primary hover:underline" onClick={openCreate}>
                  继续录入
                </button>
              </div>
              {customResults.length === 0 ? (
                <div className="soft-card rounded-2xl px-4 py-6 text-center">
                  <p className="text-sm text-muted-foreground">还没有自己的动作</p>
                  <button type="button" className="mt-2 text-sm text-primary hover:underline" onClick={openCreate}>
                    录入第一个
                  </button>
                </div>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {customResults.map((exercise) => (
                    <ExerciseCard
                      key={exercise.id}
                      exercise={exercise}
                      custom
                      open={openId === exercise.id}
                      onToggle={() => setOpenId(openId === exercise.id ? null : exercise.id)}
                      onAdd={() => {
                        setAdding(exercise);
                        setTemplateId(state.templates[0]?.id ?? "");
                      }}
                      onEdit={() => openEdit(exercise)}
                      onDelete={() => removeCustom(exercise)}
                    />
                  ))}
                </ul>
              )}
            </section>
          ) : null}

          {grouped ? (
            grouped.map((group) => (
              <section key={group.part} aria-labelledby={`lib-part-${group.part}`}>
                <div className="mb-2.5 flex items-center gap-2 px-1">
                  <DesignIcon name={group.part} className="size-5" />
                  <h2 id={`lib-part-${group.part}`} className="font-heading text-sm font-semibold tracking-wide text-foreground/80">
                    {BODY_PART_LABEL[group.part]}
                  </h2>
                  <span className="font-digit text-xs tabular-nums text-muted-foreground">{group.items.length}</span>
                  <span className="h-px flex-1 bg-foreground/[0.06]" aria-hidden="true" />
                </div>
                <ul className="flex flex-col gap-2.5">
                  {group.items.map((exercise) => (
                    <ExerciseCard
                      key={exercise.id}
                      exercise={exercise}
                      open={openId === exercise.id}
                      onToggle={() => setOpenId(openId === exercise.id ? null : exercise.id)}
                      onAdd={() => {
                        setAdding(exercise);
                        setTemplateId(state.templates[0]?.id ?? "");
                      }}
                    />
                  ))}
                </ul>
              </section>
            ))
          ) : builtinResults.length > 0 ? (
            <section aria-label="内置动作">
              <ul className="flex flex-col gap-2.5">
                {builtinResults.map((exercise) => (
                  <ExerciseCard
                    key={exercise.id}
                    exercise={exercise}
                    open={openId === exercise.id}
                    onToggle={() => setOpenId(openId === exercise.id ? null : exercise.id)}
                    onAdd={() => {
                      setAdding(exercise);
                      setTemplateId(state.templates[0]?.id ?? "");
                    }}
                  />
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}

      <CustomExerciseFormDialog
        open={editorOpen}
        exercise={editing}
        existing={customExercises}
        onClose={() => setEditorOpen(false)}
        onSave={(input) => dispatch({ type: "save-custom-exercise", input })}
      />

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

function ExerciseCard({
  exercise,
  open,
  custom = false,
  onToggle,
  onAdd,
  onEdit,
  onDelete,
}: {
  exercise: Exercise;
  open: boolean;
  custom?: boolean;
  onToggle: () => void;
  onAdd: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const parts = bodyPartsOf(exercise);
  const coaching = getCoaching(exercise.id);

  return (
    <li
      data-testid={`library-${exercise.id}`}
      data-open={open ? "true" : "false"}
      data-custom={custom ? "true" : "false"}
      className="lib-card soft-card overflow-hidden rounded-2xl transition-[box-shadow] duration-200"
    >
      <div className="flex items-stretch gap-3 p-3.5 sm:gap-4 sm:p-4">
        <button
          type="button"
          className="lib-card-main min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2"
          aria-expanded={open}
          aria-label={open ? `收起${exercise.name}讲解` : `查看${exercise.name}讲解`}
          onClick={onToggle}
        >
          <div className="flex items-start gap-3">
            <span className="lib-thumb shrink-0">
              <ExerciseThumb id={exercise.id} name={exercise.name} size={56} />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="truncate text-[15px] font-semibold leading-snug tracking-[-0.01em] sm:text-base">
                  {exercise.name}
                </h3>
                {custom ? <span className="lib-tag lib-tag-custom">自建</span> : null}
              </div>
              {coaching?.muscles ? (
                <p className="mt-1 line-clamp-1 text-[12px] leading-relaxed text-muted-foreground">
                  {coaching.muscles}
                </p>
              ) : exercise.howTo ? (
                <p className="mt-1 line-clamp-1 text-[12px] leading-relaxed text-muted-foreground">
                  {exercise.howTo}
                </p>
              ) : null}
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {parts.map((item) => (
                  <span key={item} className="lib-tag">
                    <DesignIcon name={item} className="size-3.5" />
                    {BODY_PART_LABEL[item]}
                  </span>
                ))}
                <span className="lib-tag">
                  <EquipmentIcon equipment={exercise.equipment} className="size-3.5" />
                  {EQUIPMENT_LABEL[exercise.equipment]}
                </span>
                <span className="lib-tag lib-tag-muted">{LEVEL_SHORT[exercise.level]}</span>
              </div>
            </div>
          </div>
        </button>

        <div className="flex shrink-0 flex-col items-end justify-between gap-2 self-stretch py-0.5">
          <div className="flex items-center gap-0.5">
            {custom && onEdit ? (
              <button type="button" className="lib-icon-btn" aria-label={`编辑${exercise.name}`} title="编辑" onClick={onEdit}>
                <EditIcon className="size-4" />
              </button>
            ) : null}
            {custom && onDelete ? (
              <button type="button" className="lib-icon-btn" aria-label={`删除${exercise.name}`} title="删除" onClick={onDelete}>
                <TrashIcon className="size-4" />
              </button>
            ) : null}
            <button
              type="button"
              className={`lib-icon-btn ${open ? "is-active" : ""}`}
              aria-label={open ? `收起${exercise.name}讲解` : `查看${exercise.name}讲解`}
              title={open ? "收起讲解" : "查看讲解"}
              aria-expanded={open}
              onClick={onToggle}
            >
              <InfoIcon className="size-4" />
            </button>
          </div>
          <button type="button" className="lib-add-btn" onClick={onAdd}>
            <AddIcon className="size-3.5" />
            <span className="hidden sm:inline">加入</span>
          </button>
        </div>
      </div>

      {open ? (
        <div className="lib-detail border-t border-foreground/[0.06] px-3.5 pb-4 pt-3 sm:px-4">
          <PoseSteps exerciseId={exercise.id} name={exercise.name} />
          <div className="mt-3">
            <ExerciseInfo
              exerciseId={exercise.id}
              howTo={exercise.howTo}
              cues={exercise.cues}
              mistakes={exercise.mistakes}
              caution={exercise.caution}
            />
          </div>
        </div>
      ) : null}
    </li>
  );
}

function PartChip({ current, onClick, children }: { current: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={current}
      onClick={onClick}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.97] ${
        current
          ? "bg-primary text-primary-foreground shadow-[0_4px_12px_-6px_var(--primary)]"
          : "bg-card/80 text-muted-foreground ring-1 ring-foreground/8 hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function EquipSeg({
  current,
  disabled,
  onClick,
  children,
}: {
  current: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={current}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-medium transition-all disabled:opacity-40 ${
        current ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}
