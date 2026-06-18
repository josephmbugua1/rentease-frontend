export default function StatCard({
  title,
  value,
  sub,
  color = "blue",
}: {
  title: string;
  value: string | number;
  sub?: string;
  color?: "blue" | "green" | "yellow" | "red";
}) {
  const colors = {
    blue: "bg-blue-600",
    green: "bg-emerald-500",
    yellow: "bg-yellow-500",
    red: "bg-red-500",
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex items-center gap-4">
      <div className={`w-2 self-stretch rounded-full ${colors[color]}`} />
      <div>
        <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">{title}</p>
        <p className="text-2xl font-bold text-gray-800 mt-0.5">{value}</p>
        {sub && <p className="text-xs text-gray-500 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}
