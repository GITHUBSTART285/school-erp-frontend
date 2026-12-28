import { formatRupees } from "@/lib/format";

interface AmountProps {
  label: string;
  value: number;
  tone: string;
}

export function Amount({ label, value, tone }: AmountProps) {
  return (
    <div className={`rounded-lg p-3 ${tone}`}>
      <p className="text-xs font-semibold uppercase">{label}</p>
      <p className="text-lg font-bold">{formatRupees(value)}</p>
    </div>
  );
}