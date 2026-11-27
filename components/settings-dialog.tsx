"use client";

import { DISCLAIMER, EXPERIENCE_DETAIL, EXPERIENCE_LABEL, FREQUENCY_DETAIL, FREQUENCY_LABEL, GOAL_LABEL, GOAL_SUMMARY } from "@/lib/copy";
import type { Experience, Frequency, Goal } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useStore } from "@/components/store";
import { InfoIcon } from "@/components/pictograms";

const goals: Goal[] = ["muscle", "shape", "cut"];
const experiences: Experience[] = ["new", "some", "regular"];
const frequencies: Frequency[] = [3, 4, 5];

export function SettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { state, dispatch } = useStore();
  const settings = state.settings;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">训练设置</DialogTitle>
          <DialogDescription>改动只影响之后的建议 · 已有记录和模板都保留</DialogDescription>
        </DialogHeader>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">目标</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {goals.map((goal) => (
              <label key={goal} className={`cursor-pointer rounded-xl p-3 ring-1 ${settings.goal === goal ? "bg-primary text-primary-foreground ring-primary" : "bg-card ring-foreground/10"}`}>
                <input
                  className="sr-only"
                  type="radio"
                  name="goal"
                  value={goal}
                  checked={settings.goal === goal}
                  onChange={() => dispatch({ type: "patch-settings", goal })}
                />
                <span className="block font-medium">{GOAL_LABEL[goal]}</span>
                <span className={`mt-1 block text-xs leading-5 ${settings.goal === goal ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{GOAL_SUMMARY[goal]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">训练经验</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {experiences.map((experience) => (
              <label key={experience} className={`cursor-pointer rounded-xl p-3 ring-1 ${settings.experience === experience ? "bg-primary text-primary-foreground ring-primary" : "bg-card ring-foreground/10"}`}>
                <input
                  className="sr-only"
                  type="radio"
                  name="experience"
                  value={experience}
                  checked={settings.experience === experience}
                  onChange={() => dispatch({ type: "patch-settings", experience })}
                />
                <span className="block font-medium">{EXPERIENCE_LABEL[experience]}</span>
                <span className={`mt-1 block text-xs leading-5 ${settings.experience === experience ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{EXPERIENCE_DETAIL[experience]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">训练起点</legend>
          <p className="text-xs leading-5 text-muted-foreground">如果你早就开始练、只是没记明细，先标一个起点日期即可，不必虚构每天的动作。</p>
          <label className="block text-xs" htmlFor="training-started-on">从哪天开始坚持
            <input
              id="training-started-on"
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              value={settings.trainingStartedOn || ""}
              onChange={(event) => dispatch({ type: "patch-settings", trainingStartedOn: event.target.value })}
              className="mt-1 h-9 w-full max-w-xs rounded-lg border bg-card px-2"
            />
          </label>
          {settings.trainingStartedOn ? (
            <button type="button" className="text-xs text-muted-foreground underline" onClick={() => dispatch({ type: "patch-settings", trainingStartedOn: "" })}>清除起点</button>
          ) : null}
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">每周力量训练次数</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {frequencies.map((frequency) => (
              <label key={frequency} className={`cursor-pointer rounded-xl px-3 py-2 text-center ring-1 ${settings.frequency === frequency ? "bg-primary text-primary-foreground ring-primary" : "bg-card ring-foreground/10"}`}>
                <input
                  className="sr-only"
                  type="radio"
                  name="frequency"
                  value={frequency}
                  checked={settings.frequency === frequency}
                  onChange={() => dispatch({ type: "patch-settings", frequency })}
                />
                {FREQUENCY_LABEL[frequency]}
              </label>
            ))}
          </div>
          <details className="text-xs text-muted-foreground"><summary className="cursor-pointer">频率说明</summary><p className="mt-1 leading-5">{FREQUENCY_DETAIL[settings.frequency]}</p></details>
        </fieldset>
        <p className="inline-flex items-center gap-1 text-xs text-muted-foreground" title={DISCLAIMER}><InfoIcon className="size-3.5" />非医疗建议 · 详见「帮助」</p>
        <div className="flex justify-end">
          <Button type="button" className="h-10 px-4" onClick={() => { dispatch({ type: "patch-settings", setupDismissed: true }); onOpenChange(false); }}>
            完成
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
