interface AttendanceStatProps {
  label: string;
  value: number;
  tone: string;
}

export function AttendanceStat({
  label,
  value,
  tone,
}: AttendanceStatProps) {
  return (
    <div className={`rounded-lg p-2 text-center ${tone}`}>
      <p className="text-xl font-bold">{value.toLocaleString("en-IN")}</p>
      <p className="text-[11px] font-semibold uppercase">{label}</p>
    </div>
  );
}