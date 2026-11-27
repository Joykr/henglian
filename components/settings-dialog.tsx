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

const GOAL_BLURB: Record<Goal, string> = {
  muscle: "偏重量 · 约 8–12 次",
  shape: "均衡 · 约 12–15 次",
  cut: "偏次数 · 约 15–20 次",
};

export function SettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { state, dispatch } = useStore();
  const settings = state.settings;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="settings-dialog flex max-h-[88vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="settings-dialog-head shrink-0 px-5 pb-3 pt-5 sm:px-6">
          <DialogTitle className="font-heading text-[1.35rem] font-semibold tracking-tight">训练设置</DialogTitle>
          <DialogDescription className="text-[12px]">改动只影响之后的建议 · 已有记录保留</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pb-4 sm:px-6">
          <fieldset className="settings-section">
            <legend className="settings-legend">目标</legend>
            <div className="settings-choice-grid" role="radiogroup" aria-label="训练目标">
              {goals.map((goal) => {
                const active = settings.goal === goal;
                return (
                  <label key={goal} data-active={active ? "true" : "false"} className="settings-choice">
                    <input
                      className="sr-only"
                      type="radio"
                      name="goal"
                      value={goal}
                      checked={active}
                      onChange={() => dispatch({ type: "patch-settings", goal })}
                    />
                    <span className="settings-choice-title">{GOAL_LABEL[goal]}</span>
                    <span className="settings-choice-blurb">{GOAL_BLURB[goal]}</span>
                  </label>
                );
              })}
            </div>
            <p className="settings-hint">{GOAL_SUMMARY[settings.goal]}</p>
          </fieldset>

          <fieldset className="settings-section">
            <legend className="settings-legend">经验</legend>
            <div className="settings-choice-grid" role="radiogroup" aria-label="训练经验">
              {experiences.map((experience) => {
                const active = settings.experience === experience;
                return (
                  <label key={experience} data-active={active ? "true" : "false"} className="settings-choice">
                    <input
                      className="sr-only"
                      type="radio"
                      name="experience"
                      value={experience}
                      checked={active}
                      onChange={() => dispatch({ type: "patch-settings", experience })}
                    />
                    <span className="settings-choice-title">{EXPERIENCE_LABEL[experience]}</span>
                  </label>
                );
              })}
            </div>
            <p className="settings-hint">{EXPERIENCE_DETAIL[settings.experience]}</p>
          </fieldset>

          <fieldset className="settings-section">
            <legend className="settings-legend">每周力量训练</legend>
            <div className="settings-seg" role="radiogroup" aria-label="每周次数">
              {frequencies.map((frequency) => {
                const active = settings.frequency === frequency;
                return (
                  <label key={frequency} data-active={active ? "true" : "false"} className="settings-seg-item">
                    <input
                      className="sr-only"
                      type="radio"
                      name="frequency"
                      value={frequency}
                      checked={active}
                      onChange={() => dispatch({ type: "patch-settings", frequency })}
                    />
                    <span className="font-digit text-base font-semibold tabular-nums leading-none">{frequency}</span>
                    <span className="mt-1 text-[10px] tracking-wide">天</span>
                    <span className="sr-only">{FREQUENCY_LABEL[frequency]}</span>
                  </label>
                );
              })}
            </div>
            <p className="settings-hint">{FREQUENCY_DETAIL[settings.frequency]}</p>
          </fieldset>

          <fieldset className="settings-section">
            <legend className="settings-legend">身高</legend>
            <p className="settings-hint !mt-0">用于估算 BMI；记体态时也会带上这个默认身高。</p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <label className="settings-date" htmlFor="settings-height">
                <span className="sr-only">身高厘米</span>
                <input
                  id="settings-height"
                  type="number"
                  inputMode="decimal"
                  min={100}
                  max={250}
                  step={0.1}
                  placeholder="cm"
                  value={settings.heightCm || ""}
                  onChange={(event) => {
                    const raw = event.target.value;
                    if (raw === "") {
                      dispatch({ type: "patch-settings", heightCm: 0 });
                      return;
                    }
                    const next = Number(raw);
                    if (Number.isFinite(next)) dispatch({ type: "patch-settings", heightCm: Math.round(next * 10) / 10 });
                  }}
                />
              </label>
              <span className="text-[12px] text-muted-foreground">厘米</span>
              {settings.heightCm ? (
                <button
                  type="button"
                  className="text-[12px] text-muted-foreground transition-colors hover:text-primary"
                  onClick={() => dispatch({ type: "patch-settings", heightCm: 0 })}
                >
                  清除
                </button>
              ) : null}
            </div>
          </fieldset>

          <fieldset className="settings-section">
            <legend className="settings-legend">训练起点</legend>
            <p className="settings-hint !mt-0">早就开始练、只是没记明细时，标一个起点即可，不必虚构每天动作。</p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <label className="settings-date" htmlFor="training-started-on">
                <span className="sr-only">从哪天开始坚持</span>
                <input
                  id="training-started-on"
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  value={settings.trainingStartedOn || ""}
                  onChange={(event) => dispatch({ type: "patch-settings", trainingStartedOn: event.target.value })}
                />
              </label>
              {settings.trainingStartedOn ? (
                <button
                  type="button"
                  className="text-[12px] text-muted-foreground transition-colors hover:text-primary"
                  onClick={() => dispatch({ type: "patch-settings", trainingStartedOn: "" })}
                >
                  清除
                </button>
              ) : (
                <span className="text-[12px] text-muted-foreground">未设置</span>
              )}
            </div>
          </fieldset>
        </div>

        <div className="settings-dialog-foot shrink-0 px-5 py-4 sm:px-6">
          <p className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground" title={DISCLAIMER}>
            <InfoIcon className="size-3.5 shrink-0" />
            非医疗建议 · 详见「帮助」
          </p>
          <Button
            type="button"
            className="h-10 min-w-[5.5rem] px-5"
            onClick={() => {
              dispatch({ type: "patch-settings", setupDismissed: true });
              onOpenChange(false);
            }}
          >
            完成
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
