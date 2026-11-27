import { MUSCLE_LABEL, getMuscleTarget, rolesIn, type MuscleId, type MuscleRole, type MuscleView } from "@/lib/muscle-targets";

type Pt = [number, number];

const PRIMARY = "#c44536";
const ASSIST = "#e08a3c";
const TEAM = "#d97858";

const FRONT: Partial<Record<MuscleId, Pt[]>> = {
  "pec-major": [[0.33, 0.198], [0.47, 0.192], [0.475, 0.275], [0.36, 0.30], [0.30, 0.25]],
  "delt-front": [[0.26, 0.168], [0.38, 0.162], [0.37, 0.235], [0.27, 0.25]],
  "delt-mid": [[0.14, 0.175], [0.26, 0.16], [0.27, 0.25], [0.15, 0.275]],
  biceps: [[0.11, 0.275], [0.22, 0.27], [0.21, 0.40], [0.10, 0.39]],
  brachialis: [[0.08, 0.31], [0.15, 0.30], [0.15, 0.40], [0.07, 0.39]],
  triceps: [[0.055, 0.25], [0.12, 0.24], [0.12, 0.40], [0.045, 0.39]],
  forearm: [[0.04, 0.42], [0.16, 0.415], [0.13, 0.55], [0.03, 0.54]],
  abs: [[0.43, 0.325], [0.55, 0.325], [0.54, 0.49], [0.44, 0.49]],
  oblique: [[0.32, 0.35], [0.43, 0.36], [0.42, 0.50], [0.31, 0.48]],
  serratus: [[0.30, 0.29], [0.40, 0.30], [0.39, 0.37], [0.29, 0.36]],
  trap: [[0.40, 0.155], [0.49, 0.15], [0.47, 0.22], [0.38, 0.21]],
  "hip-flexor": [[0.40, 0.50], [0.48, 0.505], [0.46, 0.57], [0.38, 0.56]],
  quad: [[0.28, 0.55], [0.46, 0.545], [0.44, 0.75], [0.27, 0.735]],
  calf: [[0.30, 0.77], [0.42, 0.77], [0.40, 0.91], [0.29, 0.90]],
};

const BACK: Partial<Record<MuscleId, Pt[]>> = {
  trap: [[0.38, 0.155], [0.49, 0.145], [0.46, 0.26], [0.40, 0.25]],
  "delt-rear": [[0.16, 0.175], [0.30, 0.165], [0.31, 0.25], [0.17, 0.27]],
  rhomboid: [[0.40, 0.23], [0.475, 0.22], [0.465, 0.305], [0.40, 0.30]],
  lat: [[0.22, 0.26], [0.40, 0.28], [0.38, 0.36], [0.42, 0.42], [0.30, 0.44], [0.20, 0.34]],
  erector: [[0.44, 0.32], [0.49, 0.32], [0.49, 0.50], [0.44, 0.50]],
  "glute-med": [[0.28, 0.48], [0.42, 0.49], [0.40, 0.55], [0.27, 0.54]],
  "glute-max": [[0.27, 0.53], [0.48, 0.52], [0.47, 0.64], [0.28, 0.63]],
  hamstring: [[0.30, 0.64], [0.45, 0.645], [0.43, 0.78], [0.29, 0.77]],
  triceps: [[0.08, 0.26], [0.18, 0.25], [0.17, 0.42], [0.07, 0.41]],
  calf: [[0.30, 0.79], [0.42, 0.79], [0.40, 0.92], [0.29, 0.91]],
};

const SIZE = {
  front: { w: 386, h: 1110, src: "/muscles/front.jpg", cx: 0.49 },
  back: { w: 385, h: 1094, src: "/muscles/back.jpg", cx: 0.488 },
} as const;

function paint(role: MuscleRole) {
  if (role === "primary") return PRIMARY;
  if (role === "assist") return ASSIST;
  return TEAM;
}

function mirror(poly: Pt[], cx: number): Pt[] {
  return poly.map(([x, y]) => [cx * 2 - x, y]);
}

function centroid(poly: Pt[]): Pt {
  const x = poly.reduce((sum, pt) => sum + pt[0], 0) / poly.length;
  const y = poly.reduce((sum, pt) => sum + pt[1], 0) / poly.length;
  return [x, y];
}

function Panel({ view, marks }: { view: MuscleView; marks: Partial<Record<MuscleId, MuscleRole>> }) {
  const spec = SIZE[view];
  const shapes = view === "front" ? FRONT : BACK;
  const pad = 230;
  const active = (Object.keys(shapes) as MuscleId[]).filter((id) => marks[id]);
  const labels = active.map((id) => {
    const poly = shapes[id];
    if (!poly) return null;
    const [x, y] = centroid(poly);
    return { id, role: marks[id] as MuscleRole, x, y };
  }).filter((item): item is { id: MuscleId; role: MuscleRole; x: number; y: number } => Boolean(item));
  labels.sort((a, b) => a.y - b.y);
  let cursor = 0.08;
  const placed = labels.map((item) => {
    const y = Math.max(item.y, cursor);
    cursor = y + 0.075;
    return { ...item, labelY: Math.min(y, 0.94) };
  });
  const toX = (x: number) => x * spec.w;
  const toY = (y: number) => y * spec.h;
  return (
    <svg viewBox={`${-pad} 0 ${spec.w + pad * 2} ${spec.h}`} className="h-auto w-full max-w-[440px]" role="img" aria-label={view === "front" ? "身体正面肌肉示意" : "身体背面肌肉示意"}>
      <image href={spec.src} x="0" y="0" width={spec.w} height={spec.h} />
      {active.map((id) => {
        const poly = shapes[id];
        if (!poly || !marks[id]) return null;
        const role = marks[id];
        const both = [poly, mirror(poly, spec.cx)];
        return both.map((shape, index) => (
          <polygon
            key={`${id}-${index}`}
            data-muscle={id}
            data-role={role}
            points={shape.map(([x, y]) => `${toX(x)},${toY(y)}`).join(" ")}
            fill={paint(role)}
            fillOpacity={0.42}
            stroke={paint(role)}
            strokeWidth={3}
          />
        ));
      })}
      {placed.map((item) => {
        const anchor = centroid(shapes[item.id] ?? [[0.3, item.y]]);
        const x1 = toX(anchor[0]);
        const y1 = toY(anchor[1]);
        const x2 = -12;
        const y2 = toY(item.labelY);
        return (
          <g key={item.id}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#3f332c" strokeWidth={2} />
            <circle cx={x1} cy={y1} r={5} fill={paint(item.role)} stroke="#3f332c" />
            <text x={-20} y={y2 + 8} textAnchor="end" fontSize="26" fill="#2c241f">{MUSCLE_LABEL[item.id]}</text>
          </g>
        );
      })}
      <text x={spec.w / 2} y={spec.h - 18} textAnchor="middle" fontSize="28" fill="#5c493f">{view === "front" ? "正面" : "背面"}</text>
    </svg>
  );
}

export function MuscleMap({ exerciseId }: { exerciseId: string; size?: number }) {
  const target = getMuscleTarget(exerciseId);
  if (!target) return null;
  const primary = rolesIn(target, "primary").map((id) => MUSCLE_LABEL[id]);
  const assist = rolesIn(target, "assist").map((id) => MUSCLE_LABEL[id]);
  const team = rolesIn(target, "team").map((id) => MUSCLE_LABEL[id]);
  return (
    <figure data-testid={`muscle-map-${exerciseId}`} data-views={target.panels.map((panel) => panel.view).join(",")} className="max-w-xl">
      <div className={`grid items-start gap-3 ${target.panels.length > 1 ? "sm:grid-cols-2" : ""}`}>
        {target.panels.map((panel) => <Panel key={panel.view} view={panel.view} marks={panel.marks} />)}
      </div>
      <figcaption className="mt-2 space-y-1 text-xs leading-5">
        {primary.length > 0 ? <p><span className="mr-1 inline-block size-2 align-middle" style={{ background: PRIMARY }} />主发力：{primary.join("、")}</p> : null}
        {assist.length > 0 ? <p><span className="mr-1 inline-block size-2 align-middle" style={{ background: ASSIST }} />辅助稳定：{assist.join("、")}</p> : null}
        {team.length > 0 ? <p><span className="mr-1 inline-block size-2 align-middle" style={{ background: TEAM }} />协同：{team.join("、")}。同色不表示谁更强。</p> : null}
        <p>{target.legend}</p>
        <p className="text-muted-foreground">原创 AI 辅助示意，非医疗诊断。</p>
      </figcaption>
    </figure>
  );
}
