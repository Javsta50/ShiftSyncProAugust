import { useState, useEffect } from "react";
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
import { useQueryClient, useQuery } from "@tanstack/react-query";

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
  const isNewShift = !shift;

  // Fetch user's shifts for auto-matching
  const { data: userShifts = [] } = useQuery<Shift[]>({
    queryKey: ['/api/shifts'],
    enabled: isOpen, // Only fetch when dialog is open
  });
  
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
  
  // Find matching shift times for auto-matching
  const findMatchingShiftTimes = (targetDate: Date) => {
    const targetDateStr = targetDate.toDateString();
    
    // Find an existing shift on the same date (excluding seeking_coverage)
    const matchingShift = userShifts.find(existingShift => {
      const shiftDateStr = new Date(existingShift.date).toDateString();
      return shiftDateStr === targetDateStr && 
             existingShift.shiftType !== "seeking_coverage" && 
             existingShift.shiftType !== "rest_day" && 
             existingShift.shiftType !== "annual_leave" &&
             existingShift.startTime && 
             existingShift.endTime &&
             (!shift || existingShift.id !== shift.id); // Exclude current shift if editing
    });
    
    return matchingShift;
  };

  // Default start and end times based on shift type
  const getDefaultTimes = (shiftType: string, targetDate?: Date) => {
    switch(shiftType) {
      case 'day':
        return { start: '07:00', end: '19:00' }; // 7am-7pm (12-hour shift)
      case 'night':
        return { start: '19:00', end: '07:00' }; // 7pm-7am (12-hour shift)
      case 'seeking_coverage':
        // Auto-match with existing shift on the same date
        if (targetDate) {
          const matchingShift = findMatchingShiftTimes(targetDate);
          if (matchingShift) {
            return { 
              start: matchingShift.startTime!, 
              end: matchingShift.endTime!,
              matchedShift: matchingShift
            };
          }
        }
        return { start: '07:00', end: '19:00' }; // Default to day shift times
      default:
        return { start: '', end: '' };
    }
  };
  
  // Initialize form state with proper time handling
  const [formState, setFormState] = useState(() => {
    const initialShiftType = shift?.shiftType || 'day';
    let initialStartTime = shift?.startTime || '';
    let initialEndTime = shift?.endTime || '';
    
    // If no existing times, get defaults based on shift type
    if (!initialStartTime || !initialEndTime) {
      const defaultTimes = getDefaultTimes(initialShiftType, date);
      initialStartTime = initialStartTime || defaultTimes.start;
      initialEndTime = initialEndTime || defaultTimes.end;
    }
    
    return {
      userId: shift?.userId,
      shiftType: initialShiftType,
      startTime: initialStartTime,
      endTime: initialEndTime,
      restDayShiftInterest: shift?.restDayShiftInterest || false,
    };
  });

  // State for showing auto-match information
  const [autoMatchInfo, setAutoMatchInfo] = useState<string | null>(null);

  // Effect to handle auto-matching when userShifts data becomes available
  useEffect(() => {
    // Only run auto-matching for new "seeking_coverage" shifts when shifts data is loaded
    if (!shift && formState.shiftType === 'seeking_coverage' && userShifts.length > 0) {
      const matchingShift = findMatchingShiftTimes(date);
      if (matchingShift && 
          (formState.startTime === '07:00' && formState.endTime === '19:00' || // Default times
           !formState.startTime || !formState.endTime)) { // Empty times
        setFormState(prev => ({
          ...prev,
          startTime: matchingShift.startTime!,
          endTime: matchingShift.endTime!
        }));
        setAutoMatchInfo(`Auto-matched with ${matchingShift.shiftType} shift: ${matchingShift.startTime}-${matchingShift.endTime}`);
      }
    }
  }, [userShifts, formState.shiftType, shift, date]);
  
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
    
    // Clear auto-match info by default
    setAutoMatchInfo(null);
    
    if (actualShiftType === 'day' || actualShiftType === 'night' || actualShiftType === 'seeking_coverage') {
      let newStartTime = '';
      let newEndTime = '';
      
      if (actualShiftType === 'seeking_coverage') {
        // Priority 1: If we're editing an existing shift, use the CURRENT FORM times (which were loaded from the shift)
        if (shift && formState.startTime && formState.endTime && 
            formState.startTime !== '' && formState.endTime !== '') {
          newStartTime = formState.startTime;
          newEndTime = formState.endTime;
          setAutoMatchInfo(`Preserving shift times: ${formState.startTime}-${formState.endTime}`);
        }
        // Priority 2: If editing but form has no times, use original shift times
        else if (shift && shift.shiftType !== 'seeking_coverage' && shift.startTime && shift.endTime) {
          newStartTime = shift.startTime;
          newEndTime = shift.endTime;
          setAutoMatchInfo(`Preserving original shift times: ${shift.startTime}-${shift.endTime}`);
        }
        // Priority 3: Try to find a matching shift on the same date (works for new shifts)
        else {
          const matchingShift = findMatchingShiftTimes(date);
          if (matchingShift) {
            newStartTime = matchingShift.startTime!;
            newEndTime = matchingShift.endTime!;
            setAutoMatchInfo(`Auto-matched with ${matchingShift.shiftType} shift: ${matchingShift.startTime}-${matchingShift.endTime}`);
          }
          // Priority 4: If current form already has valid non-default times, keep them
          else if (formState.startTime && formState.endTime && 
              formState.startTime !== '' && formState.endTime !== '' &&
              !(formState.startTime === '07:00' && formState.endTime === '19:00')) {
            newStartTime = formState.startTime;
            newEndTime = formState.endTime;
            setAutoMatchInfo(`Preserving current times: ${formState.startTime}-${formState.endTime}`);
          } 
          // Priority 5: Use default times as fallback
          else {
            newStartTime = '07:00';
            newEndTime = '19:00';
            setAutoMatchInfo(`Using default times: ${newStartTime}-${newEndTime}`);
          }
        }
      } else {
        // For day/night shifts, use default times
        const times = getDefaultTimes(actualShiftType, date);
        newStartTime = times.start;
        newEndTime = times.end;
      }
      
      newState.startTime = newStartTime;
      newState.endTime = newEndTime;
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
      
      // Invalidate user availability sidebar to show updated rest days and available off days
      queryClient.invalidateQueries({ queryKey: ['/api/shifts', 'user-availability'] });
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
      
      // Invalidate user availability sidebar to show updated rest days and available off days
      queryClient.invalidateQueries({ queryKey: ['/api/shifts', 'user-availability'] });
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
                  <SelectItem value="day">Day Shift</SelectItem>
                  <SelectItem value="night">Night Shift</SelectItem>
                  <SelectItem value="seeking_coverage" className="text-yellow-600 font-medium">Seeking Coverage</SelectItem>
                </SelectGroup>
                <SelectGroup>
                  <SelectLabel>Leave Types</SelectLabel>
                  <SelectItem value="annual_leave">Annual Leave (A/L)</SelectItem>
                  <SelectItem value="rest_day">Rest Day</SelectItem>
                  <SelectItem value="rest_day_shift_interest" className="text-navy-700 font-medium">Available Off Day</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          
          {/* Auto-match information */}
          {autoMatchInfo && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-md">
              <div className="flex items-center">
                <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                <span className="text-sm text-green-700 font-medium">{autoMatchInfo}</span>
              </div>
            </div>
          )}
          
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
          

          
          {formState.shiftType === 'rest_day' && (
            <div className="flex items-center space-x-2">
              <Switch 
                id="rest-day-interest" 
                checked={formState.restDayShiftInterest} 
                onCheckedChange={(checked) => setFormState({...formState, restDayShiftInterest: checked})}
              />
              <Label htmlFor="rest-day-interest">Available Off Day (available for swaps)</Label>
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