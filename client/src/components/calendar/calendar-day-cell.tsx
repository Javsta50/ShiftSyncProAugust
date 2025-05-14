import { useState } from "react";
import { Shift } from "@shared/schema";
import { ShiftFormData } from "@/hooks/calendar-types";
import { format, isToday, isSameMonth, isWeekend, addDays, isSameDay } from "date-fns";
import { useCalendar } from "@/hooks/use-calendar";
import { ShiftEditor } from "./shift-editor";
import ShiftCard from "./shift-card";
import { cn } from "@/lib/utils";
import { PlusCircle, Sunset } from "lucide-react";

interface CalendarDayCellProps {
  date: Date;
  shifts: Shift[];
}

export function CalendarDayCell({ date, shifts }: CalendarDayCellProps) {
  const { currentDate, addShift, updateShift, deleteShift, shifts: allShifts } = useCalendar();
  const [isAddingShift, setIsAddingShift] = useState(false);
  const [editingShift, setEditingShift] = useState<Shift | null>(null);
  
  const isCurrentMonth = isSameMonth(date, currentDate);
  const isWeekendDay = isWeekend(date);
  
  // Check if this is a day after a night shift
  const isPostNightShift = () => {
    const previousDay = addDays(date, -1);
    const previousDayShifts = allShifts.filter(shift => {
      const shiftDate = new Date(shift.date);
      return isSameDay(shiftDate, previousDay);
    });
    
    return previousDayShifts.some(shift => shift.shiftType === 'night');
  };
  
  const handleAddShift = async (shiftData: ShiftFormData) => {
    console.log("Adding shift with data:", shiftData);
    await addShift(shiftData);
    setIsAddingShift(false);
  };
  
  const handleUpdateShift = async (shiftData: ShiftFormData) => {
    if (editingShift) {
      console.log("Updating shift with data:", shiftData);
      await updateShift(editingShift.id, shiftData);
      setEditingShift(null);
    }
  };
  
  const handleDeleteShift = async () => {
    if (editingShift) {
      await deleteShift(editingShift.id);
      setEditingShift(null);
    }
  };
  
  return (
    <div 
      className={cn(
        "min-h-[100px] border p-1 relative",
        !isCurrentMonth && "bg-gray-50",
        isToday(date) && "border-primary-500 border-2",
        isWeekendDay && "bg-blue-50/30"
      )}
    >
      <div className="flex justify-between items-start">
        <span
          className={cn(
            "text-sm font-medium",
            !isCurrentMonth && "text-gray-400",
            isToday(date) && "text-primary-600 font-bold",
            isWeekendDay && "text-blue-600"
          )}
        >
          {format(date, "d")}
        </span>
        
        <button
          className="text-primary-500 hover:text-primary-700 focus:outline-none"
          onClick={() => setIsAddingShift(true)}
          aria-label={`Add shift for ${format(date, "MMMM d, yyyy")}`}
        >
          <PlusCircle className="h-4 w-4" />
        </button>
      </div>
      
      <div className="mt-1">
        {shifts.map((shift) => (
          <div key={shift.id} onClick={() => setEditingShift(shift)}>
            <ShiftCard shift={shift} />
          </div>
        ))}
        
        {/* Post Night Shift Indicator */}
        {isPostNightShift() && shifts.length === 0 && (
          <div className="mt-1 text-xs p-1 rounded bg-orange-100 text-orange-800 flex items-center">
            <Sunset className="h-3 w-3 mr-1" />
            <em>Exiting a night shift</em>
          </div>
        )}
      </div>
      
      {/* Add Shift Modal */}
      <ShiftEditor
        date={date}
        isOpen={isAddingShift}
        onClose={() => setIsAddingShift(false)}
        onSave={handleAddShift}
      />
      
      {/* Edit Shift Modal */}
      {editingShift && (
        <ShiftEditor
          shift={editingShift}
          date={new Date(editingShift.date)}
          isOpen={!!editingShift}
          onClose={() => setEditingShift(null)}
          onSave={handleUpdateShift}
          onDelete={handleDeleteShift}
        />
      )}
    </div>
  );
}