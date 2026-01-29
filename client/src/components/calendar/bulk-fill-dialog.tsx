import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { useToast } from "@/hooks/use-toast";
import { useCalendar } from "@/hooks/use-calendar";
import { DateRange } from "react-day-picker";
import { format, eachDayOfInterval, addDays } from "date-fns";
import { Loader2 } from "lucide-react";

interface BulkFillDialogProps {
  isOpen: boolean;
  onClose: () => void;
  initialMonth?: Date;
}

export function BulkFillDialog({ isOpen, onClose, initialMonth }: BulkFillDialogProps) {
  const { toast } = useToast();
  const { addShift, refreshCalendar } = useCalendar();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [shiftType, setShiftType] = useState<string>("day");
  const [startTime, setStartTime] = useState<string>("07:00");
  const [endTime, setEndTime] = useState<string>("19:00");
  const [calendarMonth, setCalendarMonth] = useState<Date>(initialMonth || new Date());

  useEffect(() => {
    if (isOpen && initialMonth) {
      setCalendarMonth(initialMonth);
    }
  }, [isOpen, initialMonth]);

  const generateTimeOptions = () => {
    const options = [];
    for (let hour = 0; hour < 24; hour++) {
      const hourText = hour === 0 ? '12' : hour > 12 ? (hour - 12).toString() : hour.toString();
      const ampm = hour < 12 ? 'AM' : 'PM';
      const zeroPadded = hour < 10 ? `0${hour}` : hour.toString();
      options.push({ value: `${zeroPadded}:00`, label: `${hourText}:00 ${ampm}` });
      options.push({ value: `${zeroPadded}:15`, label: `${hourText}:15 ${ampm}` });
      options.push({ value: `${zeroPadded}:30`, label: `${hourText}:30 ${ampm}` });
      options.push({ value: `${zeroPadded}:45`, label: `${hourText}:45 ${ampm}` });
    }
    return options;
  };

  const timeOptions = generateTimeOptions();

  const handleShiftTypeChange = (value: string) => {
    setShiftType(value);
    if (value === 'day') {
      setStartTime('07:00');
      setEndTime('19:00');
    } else if (value === 'night') {
      setStartTime('19:00');
      setEndTime('07:00');
    } else if (value === 'rest_day' || value === 'available_off_day' || value === 'annual_leave') {
      setStartTime('');
      setEndTime('');
    }
  };

  const handleSubmit = async () => {
    if (!dateRange?.from) {
      toast({
        variant: "destructive",
        title: "Please select dates",
        description: "Select at least one date to fill.",
      });
      return;
    }

    setIsSubmitting(true);
    const endDate = dateRange.to || dateRange.from;
    const dates = eachDayOfInterval({ start: dateRange.from, end: endDate });

    try {
      let successCount = 0;
      for (const date of dates) {
        const isRestType = shiftType === 'rest_day' || shiftType === 'available_off_day' || shiftType === 'annual_leave';
        const actualShiftType = shiftType === 'available_off_day' ? 'rest_day' : shiftType;
        const shiftData: any = {
          date: format(date, 'yyyy-MM-dd'),
          shiftType: actualShiftType,
          startTime: isRestType ? null : startTime,
          endTime: isRestType ? null : endTime,
          restDayShiftInterest: shiftType === 'available_off_day' ? true : (shiftType === 'rest_day' ? false : undefined),
        };
        
        await addShift(shiftData);
        successCount++;
      }

      await refreshCalendar();
      
      toast({
        title: "Shifts added successfully",
        description: `Added ${successCount} ${shiftType.replace(/_/g, ' ')} entries to your calendar.`,
      });

      setDateRange(undefined);
      onClose();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to add shifts",
        description: error instanceof Error ? error.message : "An error occurred while adding shifts.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      setDateRange(undefined);
      onClose();
    }
  };

  const selectedDaysCount = dateRange?.from 
    ? dateRange.to 
      ? eachDayOfInterval({ start: dateRange.from, end: dateRange.to }).length
      : 1
    : 0;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bulk Fill Calendar</DialogTitle>
          <DialogDescription>
            Select a date range and shift type to fill multiple days at once.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Select Date Range</Label>
            <div className="flex justify-center border rounded-lg p-2">
              <Calendar
                mode="range"
                selected={dateRange}
                onSelect={setDateRange}
                month={calendarMonth}
                onMonthChange={setCalendarMonth}
                numberOfMonths={1}
                className="rounded-md"
                fixedWeeks
              />
            </div>
            {selectedDaysCount > 0 && (
              <p className="text-sm text-green-600 font-medium">
                {selectedDaysCount} day{selectedDaysCount > 1 ? 's' : ''} selected
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="shiftType">Shift Type</Label>
            <Select value={shiftType} onValueChange={handleShiftTypeChange}>
              <SelectTrigger>
                <SelectValue placeholder="Select shift type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="day">Day Shift</SelectItem>
                <SelectItem value="night">Night Shift</SelectItem>
                <SelectItem value="seeking_coverage">Seeking Coverage</SelectItem>
                <SelectItem value="rest_day">Rest Day</SelectItem>
                <SelectItem value="available_off_day">Available Off Day</SelectItem>
                <SelectItem value="annual_leave">Annual Leave</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {shiftType !== 'rest_day' && shiftType !== 'available_off_day' && shiftType !== 'annual_leave' && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="startTime">Start Time</Label>
                <Select value={startTime} onValueChange={setStartTime}>
                  <SelectTrigger>
                    <SelectValue placeholder="Start time" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[200px]">
                    {timeOptions.map(option => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="endTime">End Time</Label>
                <Select value={endTime} onValueChange={setEndTime}>
                  <SelectTrigger>
                    <SelectValue placeholder="End time" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[200px]">
                    {timeOptions.map(option => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {dateRange?.from && (
            <div className="p-3 bg-gray-50 rounded-lg border">
              <p className="text-sm font-medium text-gray-700">Summary</p>
              <p className="text-sm text-gray-600">
                Add <span className="font-semibold">{shiftType.replace(/_/g, ' ')}</span> to {selectedDaysCount} day{selectedDaysCount > 1 ? 's' : ''}
                {shiftType !== 'rest_day' && shiftType !== 'available_off_day' && shiftType !== 'annual_leave' && (
                  <span> ({startTime} - {endTime})</span>
                )}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {format(dateRange.from, 'MMM d, yyyy')}
                {dateRange.to && dateRange.to !== dateRange.from && (
                  <span> to {format(dateRange.to, 'MMM d, yyyy')}</span>
                )}
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button 
            onClick={handleSubmit} 
            disabled={isSubmitting || !dateRange?.from}
            className="bg-green-600 hover:bg-green-700"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Adding...
              </>
            ) : (
              `Fill ${selectedDaysCount} Day${selectedDaysCount !== 1 ? 's' : ''}`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
