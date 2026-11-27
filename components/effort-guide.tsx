import { EFFORT_SOURCE, getCoaching } from "@/lib/coaching";
import { MuscleMap } from "@/components/muscle-map";

export function EffortGuide({
  exerciseId,
  showStop = true,
  showMap = true,
  showDrive = true,
  legacy = false,
}: {
  exerciseId: string;
  showStop?: boolean;
  showMap?: boolean;
  showDrive?: boolean;
  legacy?: boolean;
}) {
  const guide = getCoaching(exerciseId);
  if (!guide) return null;
  if (legacy) {
    return (
      <div data-testid={`effort-${exerciseId}`} className="space-y-2 text-sm leading-6">
        {showMap ? <MuscleMap exerciseId={exerciseId} size={210} /> : null}
        <p><span className="font-medium">主肌群</span>　{guide.muscles}</p>
        <p className="text-muted-foreground">{guide.drive}</p>
        {showStop ? <p className="note-caution rounded-lg px-3 py-2">{guide.stop}</p> : null}
        <details>
          <summary className="cursor-pointer text-sm">发力技巧与体感</summary>
          <div className="mt-2 space-y-1 text-muted-foreground">
            <p>起始：{guide.start}</p>
            <p>还原：{guide.ease}</p>
            <p>体感：{guide.feel}</p>
            <p>代偿：{guide.swap}</p>
            <p>稳住：{guide.synergists}</p>
            <p className="text-xs">{EFFORT_SOURCE}</p>
          </div>
        </details>
      </div>
    );
  }
  const rows: Array<[string, string]> = [
    ["起始", guide.start],
    ["还原", guide.ease],
    ["体感", guide.feel],
    ["代偿", guide.swap],
    ["稳住", guide.synergists],
  ];
  return (
    <div data-testid={`effort-${exerciseId}`} className="space-y-2 text-sm leading-6">
      {showMap ? <MuscleMap exerciseId={exerciseId} size={210} /> : null}
      <p><span className="font-medium">主肌群</span>　{guide.muscles}</p>
      {showDrive ? <p className="text-muted-foreground">{guide.drive}</p> : null}
      <details>
        <summary className="cursor-pointer text-sm font-medium text-muted-foreground transition-colors hover:text-primary">发力技巧与体感</summary>
        <div className="mt-3 space-y-2">
          {rows.map(([label, text]) => (
            <p key={label} className="flex gap-3 text-sm leading-6 text-muted-foreground">
              <span className="w-8 shrink-0 text-xs font-medium text-foreground/70">{label}</span>
              <span className="min-w-0 flex-1">{text}</span>
            </p>
          ))}
          <p className="pl-11 text-xs text-muted-foreground/80">{EFFORT_SOURCE}</p>
        </div>
      </details>
      {showStop ? <p className="note-caution mt-2 rounded-xl px-3 py-2 text-xs">{guide.stop}</p> : null}
    </div>
  );
}
