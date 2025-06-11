import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useCalendar } from "@/hooks/use-calendar";
import { CalendarDayCell } from "./calendar-day-cell";
import { 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  eachDayOfInterval, 
  startOfWeek,
  endOfWeek,
  format,
  isSameMonth
} from "date-fns";
import { ChevronLeft, ChevronRight, AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function EditableCalendarView() {
  const { currentDate, shifts, setCurrentDate, isLoading } = useCalendar();
  const [showNoShiftsMessage, setShowNoShiftsMessage] = useState(true);
  
  // Handle month navigation
  const goToPreviousMonth = () => setCurrentDate(subMonths(currentDate, 1));
  const goToNextMonth = () => setCurrentDate(addMonths(currentDate, 1));
  const goToCurrentMonth = () => setCurrentDate(new Date());
  
  // Navigate to first and last shift dates
  const goToFirstShift = () => {
    if (shifts.length > 0) {
      const earliestShiftDate = new Date(Math.min(...shifts.map(shift => new Date(shift.date).getTime())));
      setCurrentDate(earliestShiftDate);
    }
  };
  
  const goToLastShift = () => {
    if (shifts.length > 0) {
      const latestShiftDate = new Date(Math.max(...shifts.map(shift => new Date(shift.date).getTime())));
      setCurrentDate(latestShiftDate);
    }
  };
  
  // Calculate all days to display in the calendar grid
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);
  
  // Get all days to display
  const calendarDays = eachDayOfInterval({
    start: calendarStart,
    end: calendarEnd
  });
  
  // Create calendar grid - 7 days per week
  const calendarWeeks = [];
  for (let i = 0; i < calendarDays.length; i += 7) {
    calendarWeeks.push(calendarDays.slice(i, i + 7));
  }
  
  // Helper to get shifts for a specific day
  const getShiftsForDay = (day: Date) => {
    return shifts.filter(shift => {
      const shiftDate = new Date(shift.date);
      return shiftDate.getDate() === day.getDate() && 
             shiftDate.getMonth() === day.getMonth() && 
             shiftDate.getFullYear() === day.getFullYear();
    });
  };
  
  // Hide no shifts message after first month change
  const handleMonthChange = (fn: () => void) => {
    setShowNoShiftsMessage(false);
    fn();
  };
  
  return (
    <Card className="shadow-lg">
      <CardHeader className="pb-3">
        <div className="flex justify-between items-center mb-2">
          <CardTitle>{format(currentDate, 'MMMM yyyy')}</CardTitle>
          <div className="flex space-x-2">
            <Button variant="outline" size="sm" onClick={() => handleMonthChange(goToPreviousMonth)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleMonthChange(goToCurrentMonth)}>
              Today
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleMonthChange(goToNextMonth)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
        {shifts.length > 0 && (
          <div className="flex justify-center space-x-2">
            <Button variant="ghost" size="sm" onClick={() => handleMonthChange(goToFirstShift)} className="text-xs">
              First Shift
            </Button>
            <Button variant="ghost" size="sm" onClick={() => handleMonthChange(goToLastShift)} className="text-xs">
              Last Shift
            </Button>
          </div>
        )}
      </CardHeader>
      
      <CardContent>
        {/* Calendar header with day names */}
        <div className="grid grid-cols-7 gap-px mb-1">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <div key={day} className="text-center text-sm font-medium py-1">
              {day}
            </div>
          ))}
        </div>
        
        {/* Calendar grid */}
        <div className="grid grid-cols-7 gap-px bg-gray-200">
          {calendarWeeks.map((week, weekIndex) => (
            week.map((day, dayIndex) => (
              <CalendarDayCell 
                key={`${weekIndex}-${dayIndex}`} 
                date={day} 
                shifts={getShiftsForDay(day)}
              />
            ))
          ))}
        </div>
        
        {/* Empty calendar message */}
        {shifts.length === 0 && showNoShiftsMessage && isSameMonth(currentDate, new Date()) && (
          <Alert className="mt-4 bg-blue-50 text-blue-800 border-blue-200">
            <AlertCircle className="h-5 w-5 text-blue-600" />
            <AlertTitle>Your calendar is empty</AlertTitle>
            <AlertDescription>
              Click the + button on any day to manually add your shifts. 
              You can add day shifts, night shifts, rest days, and other shift types.
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}