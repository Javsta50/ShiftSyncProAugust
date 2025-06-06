import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { User, Availability, Shift } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useCalendar } from "@/hooks/use-calendar";

import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

interface SwapConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  selectedUser: User | null;
  restDayAvailability?: Availability | null;
  shiftId?: number;
  selectedRestDay?: Shift | null;
}

export function SwapConfirmationDialog({
  isOpen,
  onClose,
  selectedUser,
  restDayAvailability,
  shiftId,
  selectedRestDay
}: SwapConfirmationDialogProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const { shifts } = useCalendar();
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<"selectShift" | "confirm" | "message">("selectShift");
  const [selectedMyShift, setSelectedMyShift] = useState<string>("");
  const [isSending, setIsSending] = useState(false);

  // Get user's swappable shifts (future shifts that aren't protected)
  const swappableShifts = shifts
    .filter(shift => 
      shift.userId === user?.id &&
      !shift.isProtected && 
      new Date(shift.date) > new Date() &&
      shift.shiftType !== "rest_day" &&
      shift.shiftType !== "annual_leave"
    )
    // Remove duplicates based on date, shift type, and times
    .filter((shift, index, self) => 
      index === self.findIndex(s => 
        s.date === shift.date && 
        s.shiftType === shift.shiftType &&
        s.startTime === shift.startTime &&
        s.endTime === shift.endTime
      )
    );

  const handleConnect = () => {
    if (step === "selectShift" && selectedMyShift) {
      setStep("confirm");
    } else if (step === "confirm") {
      setStep("message");
    }
  };

  const handleClose = () => {
    setStep("selectShift");
    setSelectedMyShift("");
    onClose();
  };

  const handleSendMessage = async () => {
    if (!selectedUser || !selectedMyShift || !selectedRestDay || !user) return;
    
    setIsSending(true);
    try {
      const myShiftId = parseInt(selectedMyShift);
      
      // First create a swap request using the user's selected shift
      const swapRequestResponse = await apiRequest("POST", "/api/swap-requests", {
        requesterShiftId: myShiftId,
        responderId: selectedUser.id,
        responderAvailabilityId: restDayAvailability?.id || null
      });
      
      if (!swapRequestResponse.ok) {
        throw new Error("Failed to create swap request");
      }
      
      const swapRequest = await swapRequestResponse.json();
      
      // Get the selected shift details for the message
      const myShift = swappableShifts.find(s => s.id === myShiftId);
      const myShiftDate = myShift ? format(new Date(myShift.date), 'EEEE, MMMM do, yyyy') : "";
      const restDayDate = format(new Date(selectedRestDay.date), 'EEEE, MMMM do, yyyy');
      
      // Create the pre-filled message with specific details
      const prefilledMessage = `Hi ${selectedUser.firstName}, I hope you're doing well.
I saw your have shift interest rest days on the swap market. I'd like to propose an offer — I'm looking to get cover for my shift on ${myShiftDate} ${myShift?.startTime && myShift?.endTime ? `${myShift.startTime} - ${myShift.endTime}` : ''}, and I saw you're potentially availiable to work a swap that date. I see that you urgently need to get a shift/s covered too which I am availiable and willing to help to cover for you! 
Let me know and we can arrange up this swap.`;
      
      // Send the pre-filled message
      const messageResponse = await apiRequest("POST", "/api/messages", {
        swapRequestId: swapRequest.id,
        content: prefilledMessage
      });
      
      if (!messageResponse.ok) {
        throw new Error("Failed to send message");
      }
      
      // Invalidate queries to refresh the UI
      queryClient.invalidateQueries({ queryKey: ["/api/swap-requests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/messages"] });
      
      toast({
        title: "Message sent",
        description: "Your swap request and message have been sent successfully.",
      });
      
      handleClose();
      
      // Navigate to the messages page with the new swap request
      setLocation(`/messages?request=${swapRequest.id}`);
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    } finally {
      setIsSending(false);
    }
  };

  const getStepTitle = () => {
    switch (step) {
      case "selectShift":
        return "Select Your Shift to Swap";
      case "confirm":
        return "Confirm Rest Day Selection";
      case "message":
        return "Request Swap with Clinician";
      default:
        return "Request Swap";
    }
  };

  const getStepDescription = () => {
    switch (step) {
      case "selectShift":
        return `Choose which of your shifts you'd like to swap with ${selectedUser?.firstName}`;
      case "confirm":
        return `You've selected ${selectedUser?.firstName}'s rest day for a potential swap`;
      case "message":
        return `You're requesting to swap with ${selectedUser?.firstName}'s rest day`;
      default:
        return "";
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{getStepTitle()}</DialogTitle>
          <DialogDescription>{getStepDescription()}</DialogDescription>
        </DialogHeader>
        
        <div className="mt-4">
          {step === "selectShift" && (
            <div className="space-y-4">
              <div className="p-3 bg-blue-50 rounded-md border border-blue-200">
                <div className="font-medium text-blue-800">Their Available Rest Day:</div>
                <div className="text-blue-700 mt-1">
                  {selectedRestDay && format(new Date(selectedRestDay.date), 'EEEE, MMMM do, yyyy')}
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="shift-select">Select your shift to swap:</Label>
                <Select value={selectedMyShift} onValueChange={setSelectedMyShift}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a shift to swap" />
                  </SelectTrigger>
                  <SelectContent>
                    {swappableShifts.length === 0 ? (
                      <SelectItem value="none" disabled>No swappable shifts available</SelectItem>
                    ) : (
                      swappableShifts.map((shift) => {
                        // Format shift times for display
                        const shiftTimes = shift.startTime && shift.endTime 
                          ? `(${shift.startTime} - ${shift.endTime})` 
                          : shift.shiftType === "day" 
                            ? "(07:00 - 19:00)" 
                            : shift.shiftType === "night" 
                              ? "(19:00 - 07:00)" 
                              : "";
                        
                        const shiftTypeDisplay = shift.shiftType === "day" ? "Day" : 
                                               shift.shiftType === "night" ? "Night" : 
                                               shift.shiftType === "seeking_coverage" ? "Seeking Coverage" : 
                                               shift.shiftType;
                        
                        return (
                          <SelectItem key={shift.id} value={shift.id.toString()}>
                            {format(new Date(shift.date), 'EEE, MMM d, yyyy')} - {shiftTypeDisplay} {shiftTimes} {shift.location ? `- ${shift.location}` : ''}
                          </SelectItem>
                        );
                      })
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {(step === "confirm" || step === "message") && selectedRestDay && (
            <div className="p-3 bg-green-50 rounded-md border border-green-200 mb-4">
              <div className="font-medium text-green-800">Selected Rest Day:</div>
              <div className="text-green-700 mt-1">
                {format(new Date(selectedRestDay.date), 'EEEE, MMMM do, yyyy')}
              </div>
            </div>
          )}
          
          {step === "confirm" && (
            <p className="text-sm text-gray-600">
              Would you like to proceed with requesting this rest day for a swap?
            </p>
          )}
          
          {step === "message" && (
            <p className="text-sm text-gray-600">
              Would you like to send a message to request this swap?
            </p>
          )}
        </div>
        
        <DialogFooter className="flex gap-2 sm:justify-between mt-6">
          <Button variant="outline" onClick={handleClose}>
            No, Cancel
          </Button>
          
          {step === "selectShift" && (
            <Button 
              onClick={handleConnect} 
              className="bg-green-600 hover:bg-green-700"
              disabled={!selectedMyShift}
            >
              Next
            </Button>
          )}
          
          {step === "confirm" && (
            <Button onClick={handleConnect} className="bg-green-600 hover:bg-green-700">
              Yes, Connect
            </Button>
          )}
          
          {step === "message" && (
            <Button 
              onClick={handleSendMessage} 
              className="bg-green-600 hover:bg-green-700"
              disabled={isSending}
            >
              {isSending ? "Sending..." : "Yes, Send Message"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}