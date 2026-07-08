// Minimal inline-SVG sparkline — no chart library (STAGE3_SPEC #1: "Tailwind
// + inline SVG sparklines — no chart library"). Renders a single polyline
// over a fixed viewBox; values are normalized client-side so callers can
// just pass raw series data.

export default function Sparkline({
  values,
  width = 96,
  height = 28,
  strokeClassName = "stroke-accent-400",
  fillClassName = "fill-accent-500/10",
}: {
  values: number[];
  width?: number;
  height?: number;
  strokeClassName?: string;
  fillClassName?: string;
}) {
  if (values.length === 0) {
    return <div style={{ width, height }} className="text-xs text-slate-600" />;
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const stepX = values.length > 1 ? width / (values.length - 1) : 0;
  const pad = 2;

  const points = values.map((v, i) => {
    const x = values.length > 1 ? i * stepX : width / 2;
    const y = pad + (height - pad * 2) * (1 - (v - min) / range);
    return [x, y] as const;
  });

  const linePath = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const areaPath = `0,${height} ${linePath} ${width},${height}`;
  const last = points[points.length - 1];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      className="overflow-visible"
      aria-hidden="true"
    >
      <polygon points={areaPath} className={fillClassName} stroke="none" />
      <polyline
        points={linePath}
        fill="none"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={strokeClassName}
      />
      <circle cx={last[0]} cy={last[1]} r={2} className={strokeClassName} fill="currentColor" />
    </svg>
  );
}
