import { EXERCISE_GLYPHS, type SolidSpec } from "@/lib/exercise-glyphs";

function Torso({ torso }: { torso: SolidSpec["torso"] }) {
  const [cx, cy, rx, ry, rot = 0] = torso;
  return (
    <ellipse
      cx={cx}
      cy={cy}
      rx={rx}
      ry={ry}
      fill="none"
      stroke="currentColor"
      strokeWidth={3.4}
      strokeLinejoin="round"
      transform={`rotate(${rot} ${cx} ${cy})`}
    />
  );
}

/** 动作缩略图：圆头、空心躯干、均匀细肢体的简笔线条小人，颜色跟着文字走。 */
export function ExerciseGlyph({ id, className }: { id: string; className?: string }) {
  const spec = EXERCISE_GLYPHS[id] ?? EXERCISE_GLYPHS["bw-squat"];
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" fill="none">
      {spec.limbs.map((limb) => {
        const [x1, y1, x2, y2, width = 12] = limb;
        return (
          <path
            key={`${x1}-${y1}-${x2}-${y2}`}
            d={`M${x1} ${y1}L${x2} ${y2}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={Math.max(2.6, Math.min(4, width * 0.3))}
            strokeLinecap="round"
          />
        );
      })}
      <Torso torso={spec.torso} />
      <circle cx={spec.head[0]} cy={spec.head[1]} r={4.6} fill="none" stroke="currentColor" strokeWidth={3.2} />
      {spec.gear.map((d, index) => (
        <path
          key={`${index}-${d.slice(0, 18)}`}
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.4}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
