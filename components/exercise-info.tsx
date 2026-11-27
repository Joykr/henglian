import { EffortGuide } from "@/components/effort-guide";

export function ExerciseInfo({
  exerciseId,
  howTo,
  cues,
  mistakes,
  caution,
  showStop = true,
  showMap = true,
  showDrive = true,
}: {
  exerciseId: string;
  howTo: string;
  cues: string[];
  mistakes: string[];
  caution?: string;
  showStop?: boolean;
  showMap?: boolean;
  showDrive?: boolean;
}) {
  return (
    <div className="space-y-3 text-sm leading-6">
      <EffortGuide exerciseId={exerciseId} showStop={showStop} showMap={showMap} showDrive={showDrive} />
      <details>
        <summary className="cursor-pointer font-medium text-muted-foreground transition-colors hover:text-primary">步骤与常见错误</summary>
        <p className="mt-2">{howTo}</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          {cues.map((cue) => <li key={cue}>{cue}</li>)}
        </ul>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          {mistakes.map((mistake) => <li key={mistake}>{mistake}</li>)}
        </ul>
      </details>
      {caution ? <p className="note-caution rounded-xl px-3 py-2 text-xs">{caution}</p> : null}
    </div>
  );
}
