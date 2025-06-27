import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Shift, InsertShift, Availability, InsertAvailability } from "@shared/schema";
import { addDays, addMonths, startOfMonth, endOfMonth, format, parseISO, isAfter, isBefore, isSameDay } from "date-fns";

interface CalendarContextType {
  currentDate: Date;
  shifts: Shift[];
  availabilities: Availability[];
  isLoading: boolean;
  setCurrentDate: (date: Date) => void;
  addShift: (shift: any) => Promise<void>;  // Changed to any to handle string dates
  updateShift: (id: number, shift: any) => Promise<void>;  // Changed to any to handle string dates
  deleteShift: (id: number) => Promise<void>;
  toggleAvailability: (date: Date, status: "available" | "unavailable") => Promise<void>;
  getShiftsByDay: (day: Date) => Shift[];
  getAvailabilityForDay: (day: Date) => Availability | undefined;
  isRestDay: (day: Date) => boolean;
  refreshCalendar: () => Promise<void>;
  canAddShiftType: (date: Date, shiftType: string) => { canAdd: boolean; reason?: string };
  getShiftTypeDisplayName: (shiftType: string) => string;
}

const CalendarContext = createContext<CalendarContextType | null>(null);

export const CalendarProvider = ({ children }: { children: ReactNode }) => {
  const { toast } = useToast();
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  
  // Fetch all shifts without date range restrictions to show full imported data
  const { 
    data: apiShifts = [], 
    isLoading: isLoadingShifts,
    refetch: refetchShifts
  } = useQuery<Shift[]>({ 
    queryKey: ['/api/shifts'],
    staleTime: 300000, // 5 minutes for longer cache since we're fetching more data
  });
  
  // Use API shifts only - blank calendar for new users
  const shifts = apiShifts;
  
  // Calculate date range from actual shifts for availability fetching
  const getShiftDateRange = () => {
    if (shifts.length === 0) {
      const today = new Date();
      return {
        startDate: today,
        endDate: addMonths(today, 12)
      };
    }
    
    const dates = shifts.map(shift => new Date(shift.date));
    const minDate = new Date(Math.min(...dates.map(d => d.getTime())));
    const maxDate = new Date(Math.max(...dates.map(d => d.getTime())));
    
    return {
      startDate: minDate,
      endDate: maxDate
    };
  };
  
  const { startDate, endDate } = getShiftDateRange();
  
  // Fetch availabilities for the same date range as shifts
  const { 
    data: availabilities = [], 
    isLoading: isLoadingAvailabilities,
    refetch: refetchAvailabilities
  } = useQuery<Availability[]>({ 
    queryKey: ['/api/availability', format(startDate, 'yyyy-MM-dd'), format(endDate, 'yyyy-MM-dd')],
    staleTime: 300000, // 5 minutes for longer cache
    enabled: shifts.length > 0, // Only fetch if we have shifts
  });
  
  // Add shift mutation
  const addShiftMutation = useMutation({
    mutationFn: async (shiftData: any) => {
      // Ensure we're sending the right format to the API
      const dataToSend = {
        ...shiftData,
        // Make sure date is an ISO string if it's not already
        date: typeof shiftData.date === 'string' 
          ? shiftData.date 
          : shiftData.date.toISOString()
      };
      
      console.log("Sending shift data to API:", dataToSend);
      const res = await apiRequest('POST', '/api/shifts', dataToSend);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/shifts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/shifts', 'user-availability'] });
      toast({
        title: "Shift added",
        description: "Your shift has been added to the calendar.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Failed to add shift",
        description: error.message || "Something went wrong. Please try again.",
      });
    }
  });
  
  // Update shift mutation
  const updateShiftMutation = useMutation({
    mutationFn: async ({ id, shift }: { id: number, shift: any }) => {
      // Ensure we're sending the right format to the API
      const dataToSend = {
        ...shift,
        // Make sure date is an ISO string if it exists and is not already
        date: shift.date 
          ? (typeof shift.date === 'string' 
             ? shift.date 
             : shift.date.toISOString())
          : undefined
      };
      
      console.log("Updating shift data:", dataToSend);
      const res = await apiRequest('PATCH', `/api/shifts/${id}`, dataToSend);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/shifts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/shifts', 'user-availability'] });
      toast({
        title: "Shift updated",
        description: "Your shift has been updated on the calendar.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Failed to update shift",
        description: error.message || "Something went wrong. Please try again.",
      });
    }
  });
  
  // Delete shift mutation
  const deleteShiftMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest('DELETE', `/api/shifts/${id}`, undefined);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/shifts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/shifts', 'user-availability'] });
      toast({
        title: "Shift deleted",
        description: "Your shift has been removed from the calendar.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Failed to delete shift",
        description: error.message || "Something went wrong. Please try again.",
      });
    }
  });
  
  // Toggle availability mutation
  const toggleAvailabilityMutation = useMutation({
    mutationFn: async ({ date, status }: { date: Date, status: "available" | "unavailable" }) => {
      // Check if availability already exists for this date
      const existingAvailability = availabilities.find(a => 
        isSameDay(new Date(a.date), date)
      );
      
      if (existingAvailability) {
        // Update existing availability
        const res = await apiRequest(
          'PATCH', 
          `/api/availability/${existingAvailability.id}`, 
          { status }
        );
        return res.json();
      } else {
        // Create new availability
        const res = await apiRequest(
          'POST', 
          '/api/availability', 
          { date, status }
        );
        return res.json();
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/availability'] });
      toast({
        title: "Availability updated",
        description: "Your availability has been updated on the calendar.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Failed to update availability",
        description: error.message || "Something went wrong. Please try again.",
      });
    }
  });
  
  // Helper function to get shifts for a specific day
  const getShiftsByDay = (day: Date) => {
    return shifts.filter(shift => {
      const shiftDate = new Date(shift.date);
      return isSameDay(shiftDate, day);
    });
  };
  
  // Helper function to get availability for a specific day
  const getAvailabilityForDay = (day: Date) => {
    return availabilities.find(availability => {
      const availabilityDate = new Date(availability.date);
      return isSameDay(availabilityDate, day);
    });
  };
  
  // Helper function to determine if a day is a rest day
  // Rest days are Fridays, Saturdays, and Sundays
  const isRestDay = (day: Date) => {
    // Skip past dates
    if (isBefore(day, new Date()) && !isSameDay(day, new Date())) {
      return false;
    }
    
    // Get day of week (0 = Sunday, 1 = Monday, ..., 6 = Saturday)
    const dayOfWeek = day.getDay();
    
    // Check if it's Friday (5), Saturday (6), or Sunday (0)
    return dayOfWeek === 5 || dayOfWeek === 6 || dayOfWeek === 0;
  };
  
  // Check if adding a shift would violate constraints
  const canAddShiftType = (date: Date, shiftType: string): { canAdd: boolean; reason?: string } => {
    const existingShifts = getShiftsByDay(date);
    
    // Check if this shift type already exists on this date
    const hasExistingType = existingShifts.some(shift => shift.shiftType === shiftType);
    if (hasExistingType) {
      const displayName = getShiftTypeDisplayName(shiftType);
      return { 
        canAdd: false, 
        reason: `You already have a ${displayName} scheduled for this date. Only one entry per category is allowed per day.` 
      };
    }
    
    // Check if user would exceed maximum of 2 entries per day
    if (existingShifts.length >= 2) {
      return { 
        canAdd: false, 
        reason: `You can only have a maximum of 2 entries per day. Please remove an existing entry before adding a new one.` 
      };
    }
    
    return { canAdd: true };
  };

  // Helper function to get display names for shift types
  const getShiftTypeDisplayName = (shiftType: string): string => {
    switch (shiftType) {
      case 'day': return 'Day Shift';
      case 'night': return 'Night Shift';
      case 'rest_day': return 'Rest Day';
      case 'annual_leave': return 'Annual Leave';
      case 'seeking_coverage': return 'Seeking Coverage';
      default: return shiftType;
    }
  };

  // Add a shift
  const addShift = async (shiftData: Omit<InsertShift, 'userId'>) => {
    await addShiftMutation.mutateAsync(shiftData);
  };
  
  // Update a shift
  const updateShift = async (id: number, shiftData: Partial<InsertShift>) => {
    await updateShiftMutation.mutateAsync({ id, shift: shiftData });
  };
  
  // Delete a shift
  const deleteShift = async (id: number) => {
    await deleteShiftMutation.mutateAsync(id);
  };
  
  // Toggle availability for a day
  const toggleAvailability = async (date: Date, status: "available" | "unavailable") => {
    await toggleAvailabilityMutation.mutateAsync({ date, status });
  };
  
  // Refresh calendar data
  const refreshCalendar = async () => {
    await Promise.all([refetchShifts(), refetchAvailabilities()]);
  };
  
  // Load new data when month changes
  useEffect(() => {
    refreshCalendar();
  }, [currentDate]);
  
  return (
    <CalendarContext.Provider
      value={{
        currentDate,
        shifts,
        availabilities,
        isLoading: isLoadingShifts || isLoadingAvailabilities,
        setCurrentDate,
        addShift,
        updateShift,
        deleteShift,
        toggleAvailability,
        getShiftsByDay,
        getAvailabilityForDay,
        isRestDay,
        refreshCalendar,
        canAddShiftType,
        getShiftTypeDisplayName
      }}
    >
      {children}
    </CalendarContext.Provider>
  );
};

export const useCalendar = (): CalendarContextType => {
  const context = useContext(CalendarContext);
  if (context === null) {
    throw new Error("useCalendar must be used within a CalendarProvider");
  }
  return context;
};
