import clsx from "clsx";

type BadgeVariant = "green" | "yellow" | "red" | "blue" | "gray";

const VARIANTS: Record<BadgeVariant, string> = {
  green: "bg-green-100 text-green-700",
  yellow: "bg-yellow-100 text-yellow-700",
  red: "bg-red-100 text-red-700",
  blue: "bg-blue-100 text-blue-700",
  gray: "bg-gray-100 text-gray-600",
};

export default function Badge({
  label,
  variant = "gray",
}: {
  label: string;
  variant?: BadgeVariant;
}) {
  return (
    <span className={clsx("px-2 py-0.5 rounded-full text-xs font-medium", VARIANTS[variant])}>
      {label}
    </span>
  );
}
