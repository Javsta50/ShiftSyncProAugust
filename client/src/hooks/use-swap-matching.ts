import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { isFuture } from "date-fns";
import { Shift } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { dayKey } from "@/components/swaps/swap-sections";
import { useAuth } from "@/hooks/use-auth";
import { useCalendar } from "@/hooks/use-calendar";

interface AgreedSwap {
  requesterId: number;
  responderId: number | null;
  requesterShiftDate: string | null;
  requesterShiftUserId: number | null;
  selectedResponderShiftDates: string[];
}

const userDayKey = (userId: number | null, date: string | Date) => `${userId}:${dayKey(date)}`;
const isWorkingShift = (shift: Shift) => shift.shiftType === "day" || shift.shiftType === "night";

/** Compares other people's days with the signed-in user's calendar and the swaps already agreed. */
export function useSwapMatching() {
  const { user } = useAuth();
  const { shifts, isLoading } = useCalendar();

  const { data: agreedSwaps = [] } = useQuery<AgreedSwap[]>({
    queryKey: ['/api/swap-requests/agreed'],
    queryFn: async () => {
      try {
        const res = await apiRequest("GET", "/api/swap-requests/agreed");
        return await res.json();
      } catch (error) {
        console.error("Error fetching agreed swaps:", error);
        return [];
      }
    }
  });

  // Who has already given away, or taken on, a shift on which day
  const { givenAway, takenOn } = useMemo(() => {
    const givenAway = new Set<string>();
    const takenOn = new Set<string>();
    agreedSwaps.forEach(swap => {
      if (swap.requesterShiftDate) {
        givenAway.add(userDayKey(swap.requesterShiftUserId, swap.requesterShiftDate));
        takenOn.add(userDayKey(swap.responderId, swap.requesterShiftDate));
      }
      (swap.selectedResponderShiftDates || []).forEach(date => {
        givenAway.add(userDayKey(swap.responderId, date));
        takenOn.add(userDayKey(swap.requesterId, date));
      });
    });
    return { givenAway, takenOn };
  }, [agreedSwaps]);

  const myShiftsByDay = useMemo(() => {
    const byDay = new Map<string, Shift[]>();
    shifts.filter(shift => shift.userId === user?.id).forEach(shift => {
      const key = dayKey(shift.date);
      byDay.set(key, [...(byDay.get(key) || []), shift]);
    });
    return byDay;
  }, [shifts, user?.id]);

  const isGivenAway = (userId: number, date: string | Date) => givenAway.has(userDayKey(userId, date));

  /** The user's shifts that someone who is free on this day could work for them. */
  const getMyDay = (date: string | Date) => {
    const mine = myShiftsByDay.get(dayKey(date)) || [];
    const seeking = mine.filter(shift => shift.shiftType === "seeking_coverage");
    const working = mine.filter(isWorkingShift);
    // "Seeking coverage" is normally an extra entry alongside the shift itself, so only fall back to it
    const candidates = working.length > 0 ? working : seeking;
    const alreadySwapped = !!user && isGivenAway(user.id, date);
    return {
      offerable: alreadySwapped ? [] : candidates.filter(shift => isFuture(new Date(shift.date))),
      needsCover: seeking.length > 0,
      alreadySwapped,
      hasShift: candidates.length > 0,
    };
  };

  /** Why the user may not be able to work on this day, or null if they look free. */
  const getClash = (date: string | Date) => {
    if (!user) return null;
    if (takenOn.has(userDayKey(user.id, date))) return "You've already agreed to cover a shift this day";
    const mine = myShiftsByDay.get(dayKey(date)) || [];
    if (mine.some(shift => shift.shiftType === "annual_leave")) return "You're on annual leave this day";
    if (!isGivenAway(user.id, date) && mine.some(shift => isWorkingShift(shift) || shift.shiftType === "seeking_coverage")) {
      return "You're already working this day";
    }
    return null;
  };

  return { isLoading, isGivenAway, getMyDay, getClash };
}
