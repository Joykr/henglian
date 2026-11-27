"use client";

import { useEffect, useState } from "react";
import { BODY_PARTS, BODY_PART_LABEL, type BodyPart } from "@/lib/body-part";
import { EQUIPMENT_LABEL, EXPERIENCE_LABEL } from "@/lib/copy";
import {
  emptyCustomInput,
  inputFromExercise,
  linesToList,
  validateCustomInput,
  type CustomExerciseInput,
} from "@/lib/custom-exercises";
import type { Equipment, Exercise, Experience } from "@/lib/types";
import { DesignIcon, EquipmentIcon } from "@/components/marks";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export function CustomExerciseFormDialog({
  open,
  exercise,
  existing,
  onClose,
  onSave,
}: {
  open: boolean;
  exercise: Exercise | null;
  existing: readonly Exercise[];
  onClose: () => void;
  onSave: (input: CustomExerciseInput) => void;
}) {
  const [draft, setDraft] = useState<CustomExerciseInput>(() => emptyCustomInput());
  const [cuesText, setCuesText] = useState("");
  const [mistakesText, setMistakesText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    const next = exercise ? inputFromExercise(exercise) : emptyCustomInput();
    setDraft(next);
    setCuesText(next.cues.join("\n"));
    setMistakesText(next.mistakes.join("\n"));
    setErrors([]);
  }, [exercise, open]);

  function submit() {
    const input: CustomExerciseInput = {
      ...draft,
      cues: linesToList(cuesText),
      mistakes: linesToList(mistakesText),
    };
    const others = existing.filter((item) => item.id !== input.id);
    const nextErrors = validateCustomInput(input, others);
    setErrors(nextErrors);
    if (nextErrors.length > 0) return;
    onSave(input);
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{exercise ? "编辑自定义动作" : "录入动作"}</DialogTitle>
          <DialogDescription>只保存在你的账号里，可加入模板和今日训练。</DialogDescription>
        </DialogHeader>

        <div className="space-y-3.5">
          <label className="block text-sm">
            动作名称
            <Input
              className="mt-1"
              value={draft.name}
              maxLength={24}
              placeholder="例如：弹力带划船"
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
            />
          </label>

          <div>
            <p className="text-sm">主要部位</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {BODY_PARTS.map((part) => (
                <PartPick
                  key={part}
                  part={part}
                  current={draft.part === part}
                  onClick={() => setDraft((current) => ({ ...current, part }))}
                />
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm">器械</p>
            <div className="mt-1.5 flex gap-1.5">
              {(["bodyweight", "dumbbell"] as Equipment[]).map((equipment) => (
                <button
                  key={equipment}
                  type="button"
                  aria-pressed={draft.equipment === equipment}
                  className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-medium transition-all ${
                    draft.equipment === equipment
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary/60 text-muted-foreground hover:text-foreground"
                  }`}
                  onClick={() => setDraft((current) => ({ ...current, equipment }))}
                >
                  <EquipmentIcon equipment={equipment} className="size-4" />
                  {EQUIPMENT_LABEL[equipment]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm">难度</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {(["new", "some", "regular"] as Experience[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={draft.level === level}
                  className={`inline-flex h-8 items-center rounded-full px-3 text-xs font-medium ${
                    draft.level === level
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary/60 text-muted-foreground"
                  }`}
                  onClick={() => setDraft((current) => ({ ...current, level }))}
                >
                  {EXPERIENCE_LABEL[level]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-sm">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={draft.timed}
                onChange={(event) => setDraft((current) => ({ ...current, timed: event.target.checked }))}
              />
              按秒计时
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={draft.perSide}
                onChange={(event) => setDraft((current) => ({ ...current, perSide: event.target.checked }))}
              />
              左右各做
            </label>
          </div>

          <label className="block text-sm">
            做法说明
            <textarea
              className="mt-1 min-h-[4.5rem] w-full rounded-xl border border-foreground/10 bg-background px-3 py-2 text-sm outline-none focus:border-primary/40"
              value={draft.howTo}
              maxLength={240}
              placeholder="可选。简要写站位、幅度和节奏。"
              onChange={(event) => setDraft((current) => ({ ...current, howTo: event.target.value }))}
            />
          </label>

          <label className="block text-sm">
            发力要点
            <textarea
              className="mt-1 min-h-[3.5rem] w-full rounded-xl border border-foreground/10 bg-background px-3 py-2 text-sm outline-none focus:border-primary/40"
              value={cuesText}
              placeholder="可选。每行一条。"
              onChange={(event) => setCuesText(event.target.value)}
            />
          </label>

          <label className="block text-sm">
            常见错误
            <textarea
              className="mt-1 min-h-[3.5rem] w-full rounded-xl border border-foreground/10 bg-background px-3 py-2 text-sm outline-none focus:border-primary/40"
              value={mistakesText}
              placeholder="可选。每行一条。"
              onChange={(event) => setMistakesText(event.target.value)}
            />
          </label>

          <label className="block text-sm">
            注意事项
            <Input
              className="mt-1"
              value={draft.caution ?? ""}
              maxLength={80}
              placeholder="可选。例如肩不适时减小幅度。"
              onChange={(event) => setDraft((current) => ({ ...current, caution: event.target.value }))}
            />
          </label>

          {errors.length > 0 ? (
            <ul className="space-y-1 rounded-xl bg-destructive/8 px-3 py-2 text-xs text-destructive">
              {errors.map((error) => <li key={error}>{error}</li>)}
            </ul>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>取消</Button>
            <Button type="button" onClick={submit}>{exercise ? "保存修改" : "加入动作库"}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PartPick({ part, current, onClick }: { part: BodyPart; current: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={current}
      onClick={onClick}
      className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-all ${
        current
          ? "bg-primary text-primary-foreground"
          : "bg-secondary/60 text-muted-foreground hover:text-foreground"
      }`}
    >
      <DesignIcon name={part} selected={current} className="size-3.5" />
      {BODY_PART_LABEL[part]}
    </button>
  );
}
