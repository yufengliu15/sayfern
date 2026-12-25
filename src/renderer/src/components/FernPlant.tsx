// The fern: one leaf per pattern the learner uses on their own (Today, session wrap-up).
// Drawn from the count alone (shared/fern.ts); the count comes from the grammar records (S1-25).
import { useMemo } from "react";
import { FERN_BOX, fernShape } from "../../../shared/fern";
import { cls } from "../lib/format";

export function FernPlant({ own, fresh = 0, dark, label, height = 150 }: { own: number; fresh?: number; dark?: boolean; label: string; height?: number }) {
  const shape = useMemo(() => fernShape(own, fresh), [own, fresh]);
  return (
    <svg
      className={cls("fernp", dark && "dark")}
      viewBox={`0 0 ${FERN_BOX.width} ${FERN_BOX.height}`}
      height={height}
      width={(height * FERN_BOX.width) / FERN_BOX.height}
      role="img"
      aria-label={label}
    >
      {shape.stems.map((d, i) => (
        <path key={`s${i}`} className="fernp-stem" d={d} />
      ))}
      {shape.leaves.map((l, i) => (
        <path key={`l${i}`} className={cls("fernp-leaf", l.fresh && "fresh")} d={l.d} style={l.fresh ? { animationDelay: `${Math.min(i, 12) * 40}ms` } : undefined} />
      ))}
      {shape.bud && <circle className="fernp-bud" cx={shape.bud.x} cy={shape.bud.y} r={2.6} />}
    </svg>
  );
}
