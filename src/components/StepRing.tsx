type Props = { steps: number; goal: number; size?: number };

export function StepRing({ steps, goal, size = 240 }: Props) {
  const pct = Math.min(steps / Math.max(goal, 1), 1);
  const stroke = 16;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - pct);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="oklch(0.70 0.19 45)" />
            <stop offset="50%" stopColor="oklch(0.65 0.16 155)" />
            <stop offset="100%" stopColor="oklch(0.60 0.18 245)" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="oklch(0.93 0.01 240)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#ring-grad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 600ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-5xl font-bold tabular-nums">{steps.toLocaleString()}</span>
        <span className="text-sm text-muted-foreground mt-1">of {goal.toLocaleString()} steps</span>
        <span className="text-xs font-medium text-primary mt-2">{Math.round(pct * 100)}%</span>
      </div>
    </div>
  );
}
