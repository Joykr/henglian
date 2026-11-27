import { EFFORT_SOURCE, getCoaching } from "@/lib/coaching";
import { MuscleMap } from "@/components/muscle-map";

function splitMuscles(muscles: string): string[] {
  return muscles.split(/和|与|、|，|,/).map((part) => part.trim()).filter(Boolean);
}

export function EffortGuide({
  exerciseId,
  showStop = true,
  showMap = true,
  showDrive = true,
  legacy = false,
  tipsOpen = false,
}: {
  exerciseId: string;
  showStop?: boolean;
  showMap?: boolean;
  showDrive?: boolean;
  legacy?: boolean;
  /** 发力技巧与体感是否默认展开；弹框场景建议 true */
  tipsOpen?: boolean;
}) {
  const guide = getCoaching(exerciseId);
  if (!guide) return null;

  const rows: Array<[string, string]> = [
    ["起始", guide.start],
    ["还原", guide.ease],
    ["体感", guide.feel],
    ["代偿", guide.swap],
    ["稳住", guide.synergists],
  ];
  const muscleTags = splitMuscles(guide.muscles);

  if (legacy || tipsOpen) {
    return (
      <div data-testid={`effort-${exerciseId}`} className="effort-panel flex flex-col gap-5 text-left">
        {showMap ? <MuscleMap exerciseId={exerciseId} size={210} /> : null}

        {muscleTags.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {muscleTags.map((tag) => (
              <span key={tag} className="effort-tag">{tag}</span>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground/80">主肌群</span>
            <span className="mx-2 text-foreground/25">·</span>
            {guide.muscles}
          </p>
        )}

        {showDrive ? (
          <p className="effort-drive">{guide.drive}</p>
        ) : null}

        {showStop ? (
          <p className="note-caution rounded-xl px-3.5 py-2.5 text-xs leading-5">{guide.stop}</p>
        ) : null}

        <section className="effort-tips" aria-label="发力技巧与体感">
          <header className="effort-tips-head">
            <span className="effort-tips-kicker">技巧</span>
            <h3 className="effort-tips-title">发力技巧与体感</h3>
          </header>
          <ul className="effort-tips-list">
            {rows.map(([label, text]) => (
              <li key={label} className="effort-tip-row">
                <span className="effort-tip-label">{label}</span>
                <span className="effort-tip-text">{text}</span>
              </li>
            ))}
          </ul>
          <p className="effort-source">{EFFORT_SOURCE}</p>
        </section>
      </div>
    );
  }

  return (
    <div data-testid={`effort-${exerciseId}`} className="space-y-2 text-sm leading-6">
      {showMap ? <MuscleMap exerciseId={exerciseId} size={210} /> : null}
      <p><span className="font-medium">主肌群</span>　{guide.muscles}</p>
      {showDrive ? <p className="text-muted-foreground">{guide.drive}</p> : null}
      <details defaultOpen={tipsOpen}>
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
