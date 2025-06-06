// Custom interface for shift data with string date
export interface ShiftFormData {
  date: string;
  userId?: number;
  shiftType: "day" | "night" | "study_leave" | "holiday" | "rest_day" | "available_off_day" | "annual_leave" | "seeking_coverage";
  startTime: string;
  endTime: string;
  location: string;
  isProtected: boolean;
  notes: string;
  restDayShiftInterest?: boolean;
}