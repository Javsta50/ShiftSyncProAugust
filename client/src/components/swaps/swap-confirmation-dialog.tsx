import { useState, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import { User, Availability, Shift } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useCalendar } from "@/hooks/use-calendar";
import { useQuery } from "@tanstack/react-query";

// Interface for agreed swap data from API
interface AgreedSwap {
  id: number;
  requesterId: number;
  responderId: number | null;
  requesterShiftId: number;
  responderRestDayId: number | null;
  status: string;
  requesterAgreed: boolean;
  responderAgreed: boolean;
  requesterShiftDate: string | null;
  requesterShiftUserId: number | null;
  responderRestDayDate: string | null;
}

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
import { Checkbox } from "@/components/ui/checkbox";
import { Clock, MapPin, Calendar } from "lucide-react";

interface SwapConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  selectedUser: User | null;
  restDayAvailability?: Availability | null;
  shiftId?: number;
  selectedRestDay?: Shift | null;
  seekingCoverageShifts?: Shift[];
}

export function SwapConfirmationDialog({
  isOpen,
  onClose,
  selectedUser,
  restDayAvailability,
  shiftId,
  selectedRestDay,
  seekingCoverageShifts = []
}: SwapConfirmationDialogProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const { shifts } = useCalendar();
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<"selectShift" | "selectCoverage" | "confirm" | "message">("selectShift");
  const [selectedMyShift, setSelectedMyShift] = useState<string>("");
  const [selectedCoverageShifts, setSelectedCoverageShifts] = useState<string[]>([]);
  const [isSending, setIsSending] = useState(false);

  // Fetch agreed swaps to filter out shifts that are already part of completed deals
  const { data: agreedSwaps = [] } = useQuery<AgreedSwap[]>({
    queryKey: ['/api/swap-requests/agreed'],
    queryFn: async () => {
      try {
        const res = await apiRequest("GET", "/api/swap-requests/agreed");
        return await res.json();
      } catch (error) {
        console.error("Error fetching agreed swaps:", error);
        return [];
      }
    }
  });

  // Create a Set of shift IDs that are part of agreed swaps for quick lookup
  const agreedShiftIds = useMemo(() => {
    const ids = new Set<number>();
    agreedSwaps.forEach(swap => {
      if (swap.requesterShiftId) {
        ids.add(swap.requesterShiftId);
      }
    });
    return ids;
  }, [agreedSwaps]);

  // Filter out seeking coverage shifts that have already been agreed upon
  const availableSeekingCoverageShifts = useMemo(() => {
    return seekingCoverageShifts.filter(shift => !agreedShiftIds.has(shift.id));
  }, [seekingCoverageShifts, agreedShiftIds]);

  // Get user's swappable shifts (future shifts)
  // Exclude seeking_coverage shifts to prevent duplicates
  const swappableShifts = shifts.filter(shift => 
    shift.userId === user?.id &&
    new Date(shift.date) > new Date() &&
    shift.shiftType !== "rest_day" &&
    shift.shiftType !== "annual_leave" &&
    shift.shiftType !== "seeking_coverage"
  );

  const handleConnect = () => {
    if (step === "selectShift" && selectedMyShift) {
      setStep("selectCoverage");
    } else if (step === "selectCoverage") {
      setStep("confirm");
    } else if (step === "confirm") {
      setStep("message");
    }
  };

  const handleCoverageShiftToggle = (shiftId: string) => {
    setSelectedCoverageShifts(prev => {
      if (prev.includes(shiftId)) {
        return prev.filter(id => id !== shiftId);
      } else if (prev.length < 3) {
        return [...prev, shiftId];
      } else {
        toast({
          title: "Selection Limit",
          description: "You can select up to 3 coverage shifts to offer.",
          variant: "destructive"
        });
        return prev;
      }
    });
  };

  const handleClose = () => {
    setStep("selectShift");
    setSelectedMyShift("");
    setSelectedCoverageShifts([]);
    onClose();
  };

  const handleSendMessage = async () => {
    if (!selectedUser || !selectedMyShift || !selectedRestDay || !user) return;
    
    setIsSending(true);
    try {
      const myShiftId = parseInt(selectedMyShift);
      
      // First create a swap request using the user's selected shift
      // Include selected responder shift IDs for tracking which shifts the requester is offering to help with
      const swapRequestResponse = await apiRequest("POST", "/api/swap-requests", {
        requesterShiftId: myShiftId,
        responderId: selectedUser.id,
        responderAvailabilityId: restDayAvailability?.id || null,
        selectedResponderShiftIds: selectedCoverageShifts.map(id => parseInt(id))
      });
      
      if (!swapRequestResponse.ok) {
        throw new Error("Failed to create swap request");
      }
      
      const swapRequest = await swapRequestResponse.json();
      
      // Get the selected shift details for the message
      const myShift = swappableShifts.find(s => s.id === myShiftId);
      const myShiftDate = myShift ? format(new Date(myShift.date), 'EEEE, MMMM do, yyyy') : "";
      const restDayDate = format(new Date(selectedRestDay.date), 'EEEE, MMMM do, yyyy');
      
      // Generate coverage shifts text for selected shifts
      const coverageShiftsText = selectedCoverageShifts.length > 0 
        ? selectedCoverageShifts.map(shiftId => {
            const shift = availableSeekingCoverageShifts.find(s => s.id.toString() === shiftId);
            return shift ? `${format(new Date(shift.date), 'dd/MM/yyyy')}${shift.startTime && shift.endTime ? ` (${shift.startTime} - ${shift.endTime})` : ''}` : '';
          }).filter(Boolean).join(', ')
        : '';

      // Create the pre-filled message with the exact specification
      const prefilledMessage = `Hi ${selectedUser.firstName},

I noticed you've listed availability on your rest days in the swap market, and I'd like to offer you a shift swap. I'm looking for coverage for my shift on ${format(new Date(myShift?.date || ''), 'dd/MM/yyyy')}${myShift?.startTime && myShift?.endTime ? ` (${myShift.startTime} - ${myShift.endTime})` : ''}, and saw that you have an Available off day on that date.

${selectedCoverageShifts.length > 0 ? `I also noticed you're actively looking for coverage for a shift/s too ${coverageShiftsText}, which I'm happy to assist with in return, let me know which of the shifts you want me to help you with in return.` : ''}

Please let me know if you're open to arranging this swap. I'm happy to coordinate further to confirm the details.

Kind regards,

${user.firstName || user.username}.`;
      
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
      case "selectCoverage":
        return "Select Coverage Shifts to Offer";
      case "confirm":
        return "Confirm Swap Details";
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
      case "selectCoverage":
        return `Select up to 3 of ${selectedUser?.firstName}'s coverage shifts you can help with`;
      case "confirm":
        return `Review your swap proposal with ${selectedUser?.firstName}`;
      case "message":
        return `Send your swap request to ${selectedUser?.firstName}`;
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
                      <SelectItem value="none" disabled>Ensure you have a 'Seeking coverage shift'</SelectItem>
                    ) : (
                      swappableShifts.map((shift) => (
                        <SelectItem key={shift.id} value={shift.id.toString()}>
                          {format(new Date(shift.date), 'EEE, MMM d, yyyy')} - {shift.shiftType === "day" ? "Day" : "Night"} ({shift.startTime && shift.endTime ? `${shift.startTime} - ${shift.endTime}` : shift.location})
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {step === "selectCoverage" && (
            <div className="space-y-4">
              <div className="p-3 bg-blue-50 rounded-md border border-blue-200">
                <div className="font-medium text-blue-800">Selected Rest Day:</div>
                <div className="text-blue-700 mt-1">
                  {selectedRestDay && format(new Date(selectedRestDay.date), 'EEEE, MMMM do, yyyy')}
                </div>
              </div>
              
              <div className="space-y-3">
                <Label className="text-sm font-medium">
                  Select coverage shifts to offer (up to 3):
                  <span className="ml-2 text-xs text-gray-500">
                    {selectedCoverageShifts.length}/3 selected
                  </span>
                </Label>
                
                {availableSeekingCoverageShifts.length === 0 ? (
                  <div className="text-center py-4 text-gray-500">
                    No coverage shifts available
                  </div>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {availableSeekingCoverageShifts.map((shift) => (
                      <div 
                        key={shift.id}
                        className="border rounded-lg p-3 hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex items-start space-x-3">
                          <Checkbox
                            checked={selectedCoverageShifts.includes(shift.id.toString())}
                            onCheckedChange={() => handleCoverageShiftToggle(shift.id.toString())}
                            disabled={!selectedCoverageShifts.includes(shift.id.toString()) && selectedCoverageShifts.length >= 3}
                          />
                          <div className="flex-1">
                            <div className="flex items-center mb-1">
                              <Calendar className="h-4 w-4 text-gray-500 mr-2" />
                              <span className="font-medium">
                                {format(new Date(shift.date), 'EEEE, MMMM do, yyyy')}
                              </span>
                            </div>
                            
                            {shift.startTime && shift.endTime && (
                              <div className="flex items-center mb-1">
                                <Clock className="h-4 w-4 text-gray-500 mr-2" />
                                <span className="text-sm text-gray-600">
                                  {shift.startTime} - {shift.endTime}
                                </span>
                              </div>
                            )}
                            
                            {shift.location && (
                              <div className="flex items-center mb-1">
                                <MapPin className="h-4 w-4 text-gray-500 mr-2" />
                                <span className="text-sm text-gray-600">
                                  {shift.location}
                                </span>
                              </div>
                            )}
                            
                            {shift.notes && (
                              <div className="text-sm text-gray-600 mt-2 p-2 bg-gray-50 rounded">
                                <strong>Notes:</strong> {shift.notes}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {(step === "confirm" || step === "message") && selectedRestDay && (
            <div className="space-y-4">
              <div className="p-3 bg-green-50 rounded-md border border-green-200">
                <div className="font-medium text-green-800">Selected Rest Day:</div>
                <div className="text-green-700 mt-1">
                  {format(new Date(selectedRestDay.date), 'EEEE, MMMM do, yyyy')}
                </div>
              </div>
              
              {selectedCoverageShifts.length > 0 && (
                <div className="p-3 bg-orange-50 rounded-md border border-orange-200">
                  <div className="font-medium text-orange-800 mb-2">
                    Coverage Shifts You'll Offer ({selectedCoverageShifts.length}):
                  </div>
                  <div className="space-y-2">
                    {selectedCoverageShifts.map(shiftId => {
                      const shift = availableSeekingCoverageShifts.find(s => s.id.toString() === shiftId);
                      return shift ? (
                        <div key={shiftId} className="text-sm text-orange-700 bg-white rounded p-2">
                          <div className="font-medium">
                            {format(new Date(shift.date), 'EEE, MMM d, yyyy')}
                          </div>
                          {shift.startTime && shift.endTime && (
                            <div className="text-xs">
                              {shift.startTime} - {shift.endTime}
                            </div>
                          )}
                        </div>
                      ) : null;
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
          
          {step === "confirm" && (
            <p className="text-sm text-gray-600 mt-4">
              Review your swap proposal above and proceed when ready.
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
          
          {step === "selectCoverage" && (
            <div className="flex gap-2">
              <Button 
                variant="outline"
                onClick={() => setStep("selectShift")}
              >
                Back
              </Button>
              <Button 
                onClick={handleConnect} 
                className="bg-green-600 hover:bg-green-700"
                disabled={selectedCoverageShifts.length === 0}
              >
                Continue
              </Button>
            </div>
          )}
          
          {step === "confirm" && (
            <Button onClick={handleConnect} className="bg-green-600 hover:bg-green-700">
              Send Request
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