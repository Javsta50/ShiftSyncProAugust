import { ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

type Day = "day" | "night" | "rest" | "cover" | "free";

// Same colours as the calendar's shift cards
const dayStyles: Record<Day, { label: string; className: string }> = {
  day: { label: "Day", className: "bg-green-100 text-green-800" },
  night: { label: "Night", className: "bg-red-100 text-red-800" },
  rest: { label: "Rest", className: "bg-blue-100 text-blue-800" },
  cover: { label: "Cover", className: "bg-yellow-300 text-yellow-950 font-bold" },
  free: { label: "Free", className: "bg-navy-700 text-white font-bold" },
};

const week: { name: string; you: Day; colleague: Day }[] = [
  { name: "Mon", you: "day", colleague: "rest" },
  { name: "Tue", you: "day", colleague: "rest" },
  { name: "Wed", you: "day", colleague: "rest" },
  { name: "Thu", you: "cover", colleague: "free" },
  { name: "Fri", you: "rest", colleague: "day" },
  { name: "Sat", you: "free", colleague: "cover" },
  { name: "Sun", you: "rest", colleague: "night" },
];

function DayCell({ day }: { day: Day }) {
  const { label, className } = dayStyles[day];
  return (
    <div className={cn("flex h-12 items-center justify-center rounded text-[11px] font-medium sm:text-xs", className)}>
      {label}
    </div>
  );
}

/** Example of two rotas that fit together. The caption says the same thing in words. */
export default function RotaMatch() {
  return (
    <figure className="rounded-xl bg-white p-4 text-gray-900 shadow-2xl sm:p-6">
      <div aria-hidden="true">
        <p className="mb-2 text-sm font-semibold">Your week</p>
        <div className="grid grid-cols-7 gap-1">
          {week.map(({ name, you, colleague }) => {
            const isMatch = you === "cover" || you === "free";
            return (
              <div key={name} className={cn("rounded-lg p-0.5", isMatch && "bg-primary-100 ring-2 ring-primary-600")}>
                <div className="py-1 text-center text-xs text-gray-600">{name}</div>
                <DayCell day={you} />
                <div className="flex h-9 items-center justify-center">
                  {isMatch && <ArrowUpDown className="h-5 w-5 text-primary-700" />}
                </div>
                <DayCell day={colleague} />
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-sm font-semibold">Your colleague's week</p>
      </div>
      <figcaption className="mt-4 border-t border-gray-200 pt-4 text-pretty text-sm text-gray-700">
        <strong className="font-semibold text-gray-900">An example match.</strong> You need Thursday covered and your
        colleague is free. They need Saturday covered and you're free.
      </figcaption>
    </figure>
  );
}
