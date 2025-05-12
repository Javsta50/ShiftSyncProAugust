import { useState } from "react";
import { InsertShift, Shift } from "@shared/schema";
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

interface ShiftEditorProps {
  shift?: Shift;
  date: Date;
  isOpen: boolean;
  onClose: () => void;
  onSave: (shift: Partial<InsertShift>) => Promise<void>;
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
  
  // Create time options for every hour (12-hour format)
  const generateTimeOptions = () => {
    const options = [];
    for (let hour = 0; hour < 24; hour++) {
      const hourText = hour === 0 ? '12' : hour > 12 ? (hour - 12).toString() : hour.toString();
      const ampm = hour < 12 ? 'AM' : 'PM';
      const zeroPadded = hour < 10 ? `0${hour}` : hour.toString();
      options.push({ 
        value: `${zeroPadded}:00`, 
        label: `${hourText}:00 ${ampm}` 
      });
    }
    return options;
  };
  
  const timeOptions = generateTimeOptions();
  
  // Default start and end times based on shift type
  const getDefaultTimes = (shiftType: string) => {
    switch(shiftType) {
      case 'day':
        return { start: '06:00', end: '18:00' };
      case 'night':
        return { start: '18:00', end: '06:00' };
      default:
        return { start: '', end: '' };
    }
  };
  
  // Initialize form state
  const [formState, setFormState] = useState({
    userId: shift?.userId,
    date: date.toISOString(),
    shiftType: shift?.shiftType || 'day',
    startTime: shift?.startTime || getDefaultTimes('day').start,
    endTime: shift?.endTime || getDefaultTimes('day').end,
    location: shift?.location || '',
    notes: shift?.notes || '',
    isProtected: shift?.isProtected || false,
  });
  
  // Update times when shift type changes
  const handleShiftTypeChange = (value: string) => {
    const newType = value as "day" | "night" | "rest_day" | "study_leave" | "annual_leave" | "holiday";
    const newState = { ...formState, shiftType: newType };
    
    if (newType === 'day' || newType === 'night') {
      const times = getDefaultTimes(newType);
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
      // Convert string date to Date object for API
      const formDataWithDateObject = {
        ...formState,
        date: new Date(formState.date)
      };
      
      await onSave(formDataWithDateObject);
      toast({
        title: isNewShift ? "Shift added" : "Shift updated",
        description: `Shift for ${format(date, 'MMM d, yyyy')} has been ${isNewShift ? 'added' : 'updated'}.`,
      });
      onClose();
      
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: ['/api/shifts'] });
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to ${isNewShift ? 'add' : 'update'} shift. Please try again.`,
        variant: "destructive",
      });
    }
  };
  
  const handleDelete = async () => {
    if (!shift || !onDelete) return;
    
    try {
      await onDelete();
      toast({
        title: "Shift deleted",
        description: `Shift for ${format(date, 'MMM d, yyyy')} has been removed.`,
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
    }
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{isNewShift ? "Add Shift" : "Edit Shift"}</DialogTitle>
          <DialogDescription>
            {format(date, 'EEEE, MMMM d, yyyy')}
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
                  <SelectLabel>Work Shifts</SelectLabel>
                  <SelectItem value="day">Day Shift</SelectItem>
                  <SelectItem value="night">Night Shift</SelectItem>
                </SelectGroup>
                <SelectGroup>
                  <SelectLabel>Leave Types</SelectLabel>
                  <SelectItem value="annual_leave">Annual Leave (A/L)</SelectItem>
                  <SelectItem value="study_leave">Study Leave</SelectItem>
                  <SelectItem value="holiday">Holiday</SelectItem>
                  <SelectItem value="rest_day">Rest Day</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          
          {(formState.shiftType === 'day' || formState.shiftType === 'night') && (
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
              
              <div className="grid gap-2">
                <Label htmlFor="location">Location</Label>
                <Input 
                  id="location" 
                  value={formState.location || ''} 
                  onChange={(e) => setFormState({...formState, location: e.target.value})}
                  placeholder="Enter location"
                />
              </div>
            </>
          )}
          
          <div className="grid gap-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea 
              id="notes" 
              value={formState.notes || ''} 
              onChange={(e) => setFormState({...formState, notes: e.target.value})}
              placeholder="Add any notes about this shift"
              rows={3}
            />
          </div>
          
          <div className="flex items-center space-x-2 pt-2">
            <Switch 
              id="protected" 
              checked={formState.isProtected || false}
              onCheckedChange={(checked) => setFormState({...formState, isProtected: checked})}
            />
            <Label htmlFor="protected" className="cursor-pointer">Mark as protected date (cannot be swapped)</Label>
          </div>
        </div>
        
        <DialogFooter className="flex justify-between sm:justify-between">
          <div>
            {!isNewShift && onDelete && (
              <Button variant="destructive" onClick={handleDelete}>
                Delete
              </Button>
            )}
          </div>
          <div className="flex space-x-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" onClick={handleSubmit}>
              Save
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}