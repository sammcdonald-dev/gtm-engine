import { usageBarColor, usagePercent } from "@/lib/format";

export default function UsageBar({
  label,
  used,
  limit,
  suffix,
}: {
  label: string;
  used: number;
  limit: number;
  suffix?: string;
}) {
  const percent = usagePercent(used, limit);
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-sm">
        <span className="text-slate-300">{label}</span>
        <span className="text-slate-500">
          {used} / {limit}
          {suffix ? ` ${suffix}` : ""}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-base-800">
        <div
          className={`h-full rounded-full transition-all ${usageBarColor(percent)}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
