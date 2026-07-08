// Small shared month picker (YYYY-MM) used by both the portal report and the
// agency workspace report page — GET .../report?month=YYYY-MM per
// STAGE2_SPEC.md #4.

export function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export default function MonthPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (month: string) => void;
}) {
  return (
    <input
      type="month"
      className="input w-auto"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
