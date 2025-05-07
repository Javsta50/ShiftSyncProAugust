import { Shift } from "@shared/schema";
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
        return "bg-primary-100 text-primary-800";
      case "night":
        return "bg-indigo-100 text-indigo-800";
      case "study_leave":
        return "bg-yellow-100 text-yellow-800";
      case "holiday":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };
  
  const getShiftIcon = () => {
    switch (shift.shiftType) {
      case "day":
        return <span className="w-2 h-2 rounded-full bg-primary-500 mr-1"></span>;
      case "night":
        return <span className="w-2 h-2 rounded-full bg-indigo-500 mr-1"></span>;
      case "study_leave":
        return <span className="w-2 h-2 rounded-full bg-yellow-500 mr-1"></span>;
      case "holiday":
        return <span className="w-2 h-2 rounded-full bg-red-500 mr-1"></span>;
      default:
        return <span className="w-2 h-2 rounded-full bg-gray-500 mr-1"></span>;
    }
  };
  
  const getShiftLabel = () => {
    switch (shift.shiftType) {
      case "day":
        return `${shift.startTime}-${shift.endTime} Day Shift`;
      case "night":
        return `${shift.startTime}-${shift.endTime} Night Shift`;
      case "study_leave":
        return "Study Leave";
      case "holiday":
        return "Holiday";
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
            
            {shift.isProtected && (
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Protected:</span>
                <Badge variant="outline" className="bg-yellow-100 text-yellow-800 border-yellow-300">
                  Yes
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
            {!shift.isProtected && (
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
