"use client";

import { BODYWEIGHT_BACK_LIMIT, DISCLAIMER, NO_SPOT_REDUCTION, STORAGE_NOTICE } from "@/lib/copy";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function HelpDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>帮助与边界</DialogTitle>
        </DialogHeader>
        <section className="space-y-2 text-sm leading-6">
          <h2 className="font-medium">不是医疗建议</h2>
          <p>{DISCLAIMER}</p>
          <p>{NO_SPOT_REDUCTION}</p>
        </section>
        <section className="space-y-2 text-sm leading-6">
          <h2 className="font-medium">徒手背部的限度</h2>
          <p>{BODYWEIGHT_BACK_LIMIT}</p>
        </section>
        <section className="space-y-2 text-sm leading-6">
          <h2 className="font-medium">数据只在这台设备</h2>
          <p>{STORAGE_NOTICE}</p>
        </section>
        <section className="space-y-2 text-sm leading-6">
          <h2 className="font-medium">动作图</h2>
          <p>线稿标着「示意图 · 非真人」。少数许可图来自 wger，作者和许可写在项目的 ATTRIBUTION 说明里。没有把许可不清的图库放进应用。</p>
        </section>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>关闭</Button>
      </DialogContent>
    </Dialog>
  );
}
