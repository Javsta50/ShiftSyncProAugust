import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Shift, InsertShift, Availability, InsertAvailability } from "@shared/schema";
import { addDays, startOfMonth, endOfMonth, format, parseISO, isAfter, isBefore, isSameDay } from "date-fns";

interface CalendarContextType {
  currentDate: Date;
  shifts: Shift[];
  availabilities: Availability[];
  isLoading: boolean;
  setCurrentDate: (date: Date) => void;
  addShift: (shift: Omit<InsertShift, 'userId'>) => Promise<void>;
  updateShift: (id: number, shift: Partial<InsertShift>) => Promise<void>;
  deleteShift: (id: number) => Promise<void>;
  toggleAvailability: (date: Date, status: "available" | "unavailable") => Promise<void>;
  getShiftsByDay: (day: Date) => Shift[];
  getAvailabilityForDay: (day: Date) => Availability | undefined;
  isRestDay: (day: Date) => boolean;
  refreshCalendar: () => Promise<void>;
}

const CalendarContext = createContext<CalendarContextType | null>(null);

export const CalendarProvider = ({ children }: { children: ReactNode }) => {
  const { toast } = useToast();
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  
  // Calculate date range for current month view
  const startDate = startOfMonth(currentDate);
  const endDate = endOfMonth(currentDate);
  
  // Sample shifts for demo (4 weeks pattern: 2 day shifts, 2 night shifts, 3 rest days)
  const generateSampleShifts = (): Shift[] => {
    const sampleShifts: Shift[] = [];
    let shiftId = 1;
    const baseDate = startOfMonth(new Date());
    
    // Generate 4 weeks of shifts
    for (let week = 0; week < 4; week++) {
      const weekStartDay = addDays(baseDate, week * 7);
      
      // Monday - Day shift
      sampleShifts.push({
        id: shiftId++,
        date: addDays(weekStartDay, 0),
        userId: 1,
        shiftType: "day",
        startTime: "06:00",
        endTime: "18:00",
        isProtected: false,
        notes: null
      });
      
      // Tuesday - Day shift
      sampleShifts.push({
        id: shiftId++,
        date: addDays(weekStartDay, 1),
        userId: 1,
        shiftType: "day",
        startTime: "06:00",
        endTime: "18:00",
        isProtected: false,
        notes: null
      });
      
      // Wednesday - Night shift
      sampleShifts.push({
        id: shiftId++,
        date: addDays(weekStartDay, 2),
        userId: 1,
        shiftType: "night",
        startTime: "18:00",
        endTime: "06:00",
        isProtected: false,
        notes: null
      });
      
      // Thursday - Night shift
      sampleShifts.push({
        id: shiftId++,
        date: addDays(weekStartDay, 3),
        userId: 1,
        shiftType: "night",
        startTime: "18:00",
        endTime: "06:00",
        isProtected: false,
        notes: null
      });
      
      // Friday, Saturday, Sunday are rest days (no shifts)
    }
    
    return sampleShifts;
  };
  
  // Fetch shifts for date range
  const { 
    data: apiShifts = [], 
    isLoading: isLoadingShifts,
    refetch: refetchShifts
  } = useQuery<Shift[]>({ 
    queryKey: ['/api/shifts', format(startDate, 'yyyy-MM-dd'), format(endDate, 'yyyy-MM-dd')],
    staleTime: 60000, // 1 minute
  });
  
  // Combine API shifts with sample shifts if needed
  const shifts = apiShifts.length > 0 ? apiShifts : generateSampleShifts();
  
  // Fetch availabilities for date range
  const { 
    data: availabilities = [], 
    isLoading: isLoadingAvailabilities,
    refetch: refetchAvailabilities
  } = useQuery<Availability[]>({ 
    queryKey: ['/api/availability', format(startDate, 'yyyy-MM-dd'), format(endDate, 'yyyy-MM-dd')],
    staleTime: 60000, // 1 minute
  });
  
  // Add shift mutation
  const addShiftMutation = useMutation({
    mutationFn: async (shiftData: Omit<InsertShift, 'userId'>) => {
      const res = await apiRequest('POST', '/api/shifts', shiftData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/shifts'] });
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
    mutationFn: async ({ id, shift }: { id: number, shift: Partial<InsertShift> }) => {
      const res = await apiRequest('PATCH', `/api/shifts/${id}`, shift);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/shifts'] });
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
        refreshCalendar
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
