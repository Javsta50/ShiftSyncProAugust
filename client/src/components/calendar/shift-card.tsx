import { Shift, shiftTypeEnum } from "@shared/schema";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface ShiftCardProps {
  shift: Shift;
}

export default function ShiftCard({ shift }: ShiftCardProps) {
  const [showDetails, setShowDetails] = useState(false);
  
  const getShiftClassName = () => {
    switch (shift.shiftType) {
      case "day":
        return "bg-green-100 text-green-800"; // Green for day shifts
      case "night":
        return "bg-red-100 text-red-800"; // Red for night shifts
      case "seeking_coverage":
        return "bg-yellow-100 text-yellow-800"; // Yellow for seeking coverage
      case "rest_day":
        // Navy blue for rest days with shift interest, blue for regular rest days
        return shift.restDayShiftInterest 
          ? "bg-navy-100 text-navy-800" 
          : "bg-blue-100 text-blue-800";
      case "annual_leave":
        return "bg-orange-100 text-orange-800"; // Orange for annual leave
      default:
        return "bg-gray-100 text-gray-800";
    }
  };
  
  const getShiftIcon = () => {
    switch (shift.shiftType) {
      case "day":
        return <span className="w-2 h-2 rounded-full bg-green-500 mr-1"></span>; // Green for day shifts
      case "night":
        return <span className="w-2 h-2 rounded-full bg-red-500 mr-1"></span>; // Red for night shifts
      case "seeking_coverage":
        return <span className="w-2 h-2 rounded-full bg-yellow-500 mr-1"></span>; // Yellow for seeking coverage
      case "rest_day":
        // Navy blue for rest days with shift interest, blue for regular rest days
        return shift.restDayShiftInterest 
          ? <span className="w-2 h-2 rounded-full bg-navy-700 mr-1"></span>
          : <span className="w-2 h-2 rounded-full bg-blue-500 mr-1"></span>;
      case "annual_leave":
        return <span className="w-2 h-2 rounded-full bg-orange-500 mr-1"></span>; // Orange for annual leave
      default:
        return <span className="w-2 h-2 rounded-full bg-gray-500 mr-1"></span>;
    }
  };
  
  const getShiftLabel = () => {
    switch (shift.shiftType) {
      case "day":
        return shift.startTime && shift.endTime 
          ? `${shift.startTime}-${shift.endTime} Day Shift`
          : `06:00-18:00 Day Shift`;
      case "night":
        return shift.startTime && shift.endTime 
          ? `${shift.startTime}-${shift.endTime} Night Shift`
          : `18:00-06:00 Night Shift`;
      case "seeking_coverage":
        return shift.startTime && shift.endTime 
          ? `${shift.startTime}-${shift.endTime} Seeking Coverage`
          : `Seeking Coverage`;
      case "rest_day":
        return shift.restDayShiftInterest ? "Available Off Day" : "Rest Day";
      case "annual_leave":
        return "A/L"; // Abbreviated as requested
      default:
        return shift.shiftType;
    }
  };
  
  return (
    <>
      <div 
        className={cn("mt-1 text-xs p-1 rounded cursor-pointer", getShiftClassName())}
        onClick={() => setShowDetails(true)}
      >
        <div className="flex items-center">
          {getShiftIcon()}
          <span className="truncate">{getShiftLabel()}</span>
        </div>
      </div>
      
      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Shift Details</DialogTitle>
            <DialogDescription>
              {format(new Date(shift.date), 'EEEE, MMMM d, yyyy')}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Shift Type:</span>
              <Badge variant="outline" className={cn("capitalize", getShiftClassName())}>
                {shift.shiftType.replace('_', ' ')}
              </Badge>
            </div>
            
            {(shift.startTime && shift.endTime) && (
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Time:</span>
                <span className="text-sm">{shift.startTime} - {shift.endTime}</span>
              </div>
            )}
            
            {shift.shiftType === "annual_leave" && (
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Leave Type:</span>
                <Badge variant="outline" className="bg-yellow-100 text-yellow-800 border-yellow-300">
                  Annual Leave
                </Badge>
              </div>
            )}
            
            {shift.notes && (
              <div className="space-y-2">
                <span className="text-sm font-medium">Notes:</span>
                <p className="text-sm bg-gray-50 p-2 rounded">{shift.notes}</p>
              </div>
            )}
          </div>
          
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowDetails(false)}
            >
              Close
            </Button>
            {shift.shiftType !== "annual_leave" && shift.shiftType !== "rest_day" && (
              <Button>
                Request Swap
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
