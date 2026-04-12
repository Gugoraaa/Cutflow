interface SummaryCardProps {
  label: string;
  value: string;
  color: string;
  /** Subtítulo opcional debajo del valor */
  sub?: string;
}

export default function SummaryCard({ label, value, color, sub }: SummaryCardProps) {
  return (
    <div className="bg-[#16161F] border border-gray-800 rounded-2xl p-4">
      <p className="text-[10px] font-bold uppercase tracking-widest text-gray-600 mb-2">{label}</p>
      <p className={`text-xl font-bold ${color}`}>{value}</p>
      {sub && <p className="text-[11px] text-gray-600 mt-1">{sub}</p>}
    </div>
  );
}
