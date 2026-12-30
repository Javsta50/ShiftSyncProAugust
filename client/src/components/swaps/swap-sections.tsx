import { ReactNode } from "react";
import { format } from "date-fns";
import { AlertTriangle, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { Shift, SwapRequest, User } from "@shared/schema";

export type ShiftSummary = Pick<Shift, "id" | "startTime" | "endTime" | "location" | "shiftType"> & { date: string | Date };

/** A swap request with the details that GET /api/swap-requests adds. */
export type SwapRequestDetails = SwapRequest & {
  requesterUser?: Pick<User, "firstName" | "lastName"> | null;
  responderUser?: Pick<User, "firstName" | "lastName"> | null;
  requesterShift?: ShiftSummary | null;
  responderShifts?: ShiftSummary[];
};

export const dayKey = (date: string | Date) => format(new Date(date), "yyyy-MM-dd");
export const formatDay = (date: string | Date) => format(new Date(date), "EEE d MMM yyyy");

export const describeShift = (shift: ShiftSummary) =>
  [
    shift.startTime && shift.endTime ? `${shift.startTime} – ${shift.endTime}` : "Time not set",
    shift.shiftType === "day" ? "Day" : shift.shiftType === "night" ? "Night" : null,
    shift.location,
  ].filter(Boolean).join(" · ");

export const shiftForMessage = (shift: ShiftSummary) =>
  `${formatDay(shift.date)}${shift.startTime && shift.endTime ? ` (${shift.startTime} - ${shift.endTime})` : ""}`;

export function ShiftDetails({ shift, children }: { shift: ShiftSummary; children?: ReactNode }) {
  return (
    <div className="min-w-0 text-left">
      <div className="text-sm font-medium text-gray-900">{formatDay(shift.date)}</div>
      <div className="text-sm text-gray-600">{describeShift(shift)}</div>
      {children}
    </div>
  );
}

// Colours match the clinician list: green for days they can work, orange for shifts they need covered
export function SwapSection({ direction, hint, children }: { direction: "give" | "take"; hint: string; children: ReactNode }) {
  const give = direction === "give";
  const Icon = give ? ArrowUpRight : ArrowDownLeft;
  return (
    <section className={`rounded-md border p-3 ${give ? "border-green-200 bg-green-50" : "border-orange-200 bg-orange-50"}`}>
      <h3 className={`flex items-center text-sm font-semibold ${give ? "text-green-800" : "text-orange-800"}`}>
        <Icon className="mr-1.5 h-4 w-4" aria-hidden="true" />
        {give ? "You give away" : "You take on"}
      </h3>
      <p className="mb-2 mt-0.5 text-sm text-gray-700">{hint}</p>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

export const rowClass = "rounded border bg-white p-2.5";

export function ClashWarning({ text }: { text: string }) {
  return (
    <p className="mt-1 flex items-center text-sm font-medium text-red-700">
      <AlertTriangle className="mr-1 h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
      {text}
    </p>
  );
}
