import { useState, useMemo } from "react";
import { InsertShift, Shift } from "@shared/schema";
import { ShiftFormData } from "@/hooks/calendar-types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Switch } from "@/components/ui/switch";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { useCalendar } from "@/hooks/use-calendar";

interface ShiftEditorProps {
  shift?: Shift;
  date: Date;
  isOpen: boolean;
  onClose: () => void;
  onSave: (shift: ShiftFormData) => Promise<void>;  // Use our custom interface
  onDelete?: () => Promise<void>;
}

export function ShiftEditor({ 
  shift, 
  date, 
  isOpen, 
  onClose, 
  onSave,
  onDelete
}: ShiftEditorProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { shifts } = useCalendar();
  const isNewShift = !shift;
  
  // Create time options with 15-minute increments (12-hour format)
  const generateTimeOptions = () => {
    const options = [];
    for (let hour = 0; hour < 24; hour++) {
      const hourText = hour === 0 ? '12' : hour > 12 ? (hour - 12).toString() : hour.toString();
      const ampm = hour < 12 ? 'AM' : 'PM';
      const zeroPadded = hour < 10 ? `0${hour}` : hour.toString();
      
      // Add all 15-minute increments
      options.push({ 
        value: `${zeroPadded}:00`, 
        label: `${hourText}:00 ${ampm}` 
      });
      options.push({ 
        value: `${zeroPadded}:15`, 
        label: `${hourText}:15 ${ampm}` 
      });
      options.push({ 
        value: `${zeroPadded}:30`, 
        label: `${hourText}:30 ${ampm}` 
      });
      options.push({ 
        value: `${zeroPadded}:45`, 
        label: `${hourText}:45 ${ampm}` 
      });
    }
    return options;
  };
  
  const timeOptions = generateTimeOptions();
  
  // Analyze user's calendar to find most common shift times
  const calendarAnalysis = useMemo(() => {
    console.log("Analyzing shifts for time patterns:", shifts);
    
    const dayShifts = shifts.filter(s => {
      const hasValidTimes = s.shiftType === 'day' && 
                           s.startTime && s.startTime !== null && s.startTime.trim() !== '' &&
                           s.endTime && s.endTime !== null && s.endTime.trim() !== '';
      if (s.shiftType === 'day') {
        console.log(`Day shift ${s.id}: startTime='${s.startTime}', endTime='${s.endTime}', valid=${hasValidTimes}`);
      }
      return hasValidTimes;
    });
    
    const nightShifts = shifts.filter(s => {
      const hasValidTimes = s.shiftType === 'night' && 
                           s.startTime && s.startTime !== null && s.startTime.trim() !== '' &&
                           s.endTime && s.endTime !== null && s.endTime.trim() !== '';
      if (s.shiftType === 'night') {
        console.log(`Night shift ${s.id}: startTime='${s.startTime}', endTime='${s.endTime}', valid=${hasValidTimes}`);
      }
      return hasValidTimes;
    });
    
    console.log(`Found ${dayShifts.length} day shifts with valid times`, dayShifts);
    console.log(`Found ${nightShifts.length} night shifts with valid times`, nightShifts);
    
    // Find most common day shift times
    const dayTimeCombos = dayShifts.reduce((acc, shift) => {
      const combo = `${shift.startTime}-${shift.endTime}`;
      acc[combo] = (acc[combo] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    // Find most common night shift times
    const nightTimeCombos = nightShifts.reduce((acc, shift) => {
      const combo = `${shift.startTime}-${shift.endTime}`;
      acc[combo] = (acc[combo] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    console.log("Day time combinations:", dayTimeCombos);
    console.log("Night time combinations:", nightTimeCombos);
    
    const getMostCommon = (combos: Record<string, number>) => {
      const entries = Object.entries(combos);
      if (entries.length === 0) return null;
      
      const sorted = entries.sort((a, b) => b[1] - a[1]);
      const [timeCombo] = sorted[0];
      const [start, end] = timeCombo.split('-');
      return { start, end, combo: timeCombo };
    };
    
    const result = {
      dayTimes: getMostCommon(dayTimeCombos),
      nightTimes: getMostCommon(nightTimeCombos)
    };
    
    console.log("Calendar analysis result:", result);
    return result;
  }, [shifts]);
  
  // Default start and end times based on shift type and user's calendar
  const getDefaultTimes = (shiftType: string) => {
    switch(shiftType) {
      case 'day':
        return calendarAnalysis.dayTimes 
          ? { start: calendarAnalysis.dayTimes.start, end: calendarAnalysis.dayTimes.end }
          : { start: '07:00', end: '19:00' }; // Fallback to standard times
      case 'night':
        return calendarAnalysis.nightTimes 
          ? { start: calendarAnalysis.nightTimes.start, end: calendarAnalysis.nightTimes.end }
          : { start: '19:00', end: '07:00' }; // Fallback to standard times
      case 'seeking_coverage':
        // Use day shift times as default for seeking coverage
        return calendarAnalysis.dayTimes 
          ? { start: calendarAnalysis.dayTimes.start, end: calendarAnalysis.dayTimes.end }
          : { start: '07:00', end: '19:00' };
      default:
        return { start: '', end: '' };
    }
  };
  
  // Get display text for shift types including actual times from calendar
  const getShiftTypeDisplay = (shiftType: string) => {
    switch(shiftType) {
      case 'day':
        return calendarAnalysis.dayTimes 
          ? `Day Shift (${calendarAnalysis.dayTimes.combo})`
          : 'Day Shift';
      case 'night':
        return calendarAnalysis.nightTimes 
          ? `Night Shift (${calendarAnalysis.nightTimes.combo})`
          : 'Night Shift';
      case 'seeking_coverage':
        return 'Seeking Coverage';
      default:
        return shiftType;
    }
  };
  
  // Initialize form state
  const [formState, setFormState] = useState({
    userId: shift?.userId,
    shiftType: shift?.shiftType || 'day',
    startTime: shift?.startTime || getDefaultTimes('day').start,
    endTime: shift?.endTime || getDefaultTimes('day').end,
    isProtected: shift?.isProtected || false,
    restDayShiftInterest: shift?.restDayShiftInterest || false,
  });
  
  // Update times when shift type changes
  const handleShiftTypeChange = (value: string) => {
    let actualShiftType: "day" | "night" | "rest_day" | "annual_leave" | "seeking_coverage";
    let restDayShiftInterest = false;
    
    // Handle the special "rest_day_shift_interest" option
    if (value === "rest_day_shift_interest") {
      actualShiftType = "rest_day";
      restDayShiftInterest = true;
    } else {
      actualShiftType = value as "day" | "night" | "rest_day" | "annual_leave" | "seeking_coverage";
      restDayShiftInterest = value === "rest_day" ? false : formState.restDayShiftInterest;
    }
    
    const newState = { 
      ...formState, 
      shiftType: actualShiftType, 
      restDayShiftInterest 
    };
    
    if (actualShiftType === 'day' || actualShiftType === 'night' || actualShiftType === 'seeking_coverage') {
      const times = getDefaultTimes(actualShiftType);
      newState.startTime = times.start;
      newState.endTime = times.end;
    } else {
      // For non-shift types, clear the times
      newState.startTime = '';
      newState.endTime = '';
    }
    
    setFormState(newState);
  };
  
  const handleSubmit = async () => {
    try {
      console.log("Submitting shift with date:", date);
      
      // Convert date to ISO string format for API compatibility
      // Handle the special "rest_day_shift_interest" case
      let actualShiftType = formState.shiftType;
      let restDayShiftInterest = formState.restDayShiftInterest;
      
      if ((formState.shiftType as string) === "rest_day_shift_interest") {
        actualShiftType = "rest_day";
        restDayShiftInterest = true;
      }
      
      const formDataWithDateObject = {
        ...formState,
        shiftType: actualShiftType,
        date: date.toISOString(), // Convert to ISO string for consistency with CalendarDayCell
        location: "",  // Empty string for location since we removed the field
        notes: "",     // Empty string for notes since we removed the field
        restDayShiftInterest
      };
      
      console.log("Form data being sent:", formDataWithDateObject);
      
      await onSave(formDataWithDateObject);
      toast({
        title: isNewShift ? "Shift added" : "Shift updated",
        description: `Shift for ${format(date, 'MMM d, yyyy')} has been ${isNewShift ? 'added' : 'updated'}.`,
      });
      onClose();
      
      // Invalidate relevant queries - this will trigger an automatic refresh of the calendar
      queryClient.invalidateQueries({ queryKey: ['/api/shifts'] });
      
      // Also invalidate any specific date range queries that might be cached
      const monthKey = format(date, 'yyyy-MM-dd');
      queryClient.invalidateQueries({ queryKey: ['/api/shifts', monthKey] });
    } catch (error) {
      console.error("Error submitting shift:", error);
      
      // Show detailed error information
      const errorMessage = error instanceof Error 
        ? error.message 
        : "Unknown error occurred";
      
      toast({
        title: "Error Adding Shift",
        description: `Failed to ${isNewShift ? 'add' : 'update'} shift: ${errorMessage}`,
        variant: "destructive",
      });
    }
  };
  
  const handleDelete = async () => {
    if (!onDelete) return;
    
    try {
      await onDelete();
      toast({
        title: "Shift deleted",
        description: `Shift for ${format(date, 'MMM d, yyyy')} has been deleted.`,
      });
      onClose();
      
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: ['/api/shifts'] });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete shift. Please try again.",
        variant: "destructive",
      });
      console.error(error);
    }
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{isNewShift ? "Add New Shift" : "Edit Shift"}</DialogTitle>
          <DialogDescription>
            {format(date, 'EEEE, MMMM do, yyyy')}
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="shift-type">Shift Type</Label>
            <Select 
              value={formState.shiftType} 
              onValueChange={handleShiftTypeChange}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select shift type" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Shift Types</SelectLabel>
                  <SelectItem value="day">{getShiftTypeDisplay('day')}</SelectItem>
                  <SelectItem value="night">{getShiftTypeDisplay('night')}</SelectItem>
                  <SelectItem value="seeking_coverage" className="text-yellow-600 font-medium">{getShiftTypeDisplay('seeking_coverage')}</SelectItem>
                </SelectGroup>
                <SelectGroup>
                  <SelectLabel>Leave Types</SelectLabel>
                  <SelectItem value="annual_leave">Annual Leave (A/L)</SelectItem>
                  <SelectItem value="rest_day">Rest Day</SelectItem>
                  <SelectItem value="rest_day_shift_interest">Rest Day Shift Interest</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          
          {(formState.shiftType === 'day' || formState.shiftType === 'night' || formState.shiftType === 'seeking_coverage') && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="start-time">Start Time</Label>
                  <Select 
                    value={formState.startTime} 
                    onValueChange={(value) => setFormState({...formState, startTime: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select start time" />
                    </SelectTrigger>
                    <SelectContent>
                      {timeOptions.map(option => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="grid gap-2">
                  <Label htmlFor="end-time">End Time</Label>
                  <Select 
                    value={formState.endTime} 
                    onValueChange={(value) => setFormState({...formState, endTime: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select end time" />
                    </SelectTrigger>
                    <SelectContent>
                      {timeOptions.map(option => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </>
          )}
          
          <div className="flex items-center space-x-2">
            <Switch 
              id="protected" 
              checked={formState.isProtected} 
              onCheckedChange={(checked) => setFormState({...formState, isProtected: checked})}
            />
            <Label htmlFor="protected">Protected Date (cannot be swapped)</Label>
          </div>
          
          {formState.shiftType === 'rest_day' && (
            <div className="flex items-center space-x-2">
              <Switch 
                id="rest-day-interest" 
                checked={formState.restDayShiftInterest} 
                onCheckedChange={(checked) => setFormState({...formState, restDayShiftInterest: checked})}
              />
              <Label htmlFor="rest-day-interest">Rest Day Shift Interest (available for swaps)</Label>
            </div>
          )}
        </div>
        
        <DialogFooter className="flex justify-between">
          <div>
            {!isNewShift && onDelete && (
              <Button 
                variant="destructive" 
                onClick={handleDelete}
              >
                Delete
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleSubmit}
            >
              {isNewShift ? "Add Shift" : "Save Changes"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}