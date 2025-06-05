import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { User, Availability, Shift } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";

import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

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
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<"initial" | "message">("initial");
  const [isSending, setIsSending] = useState(false);

  const handleConnect = () => {
    setStep("message");
  };

  const handleClose = () => {
    setStep("initial");
    onClose();
  };

  const handleSendMessage = async () => {
    if (!selectedUser || !shiftId || !selectedRestDay || !user) return;
    
    setIsSending(true);
    try {
      // First create a swap request
      const swapRequestResponse = await apiRequest("POST", "/api/swap-requests", {
        requesterShiftId: shiftId,
        responderId: selectedUser.id,
        responderAvailabilityId: restDayAvailability?.id || null
      });
      
      if (!swapRequestResponse.ok) {
        throw new Error("Failed to create swap request");
      }
      
      const swapRequest = await swapRequestResponse.json();
      
      // Create the pre-filled message with specific details
      const formattedDate = format(new Date(selectedRestDay.date), 'EEEE, MMMM do, yyyy');
      const prefilledMessage = `Hi ${selectedUser.firstName}, I hope you're doing well. 

I saw you have shift interest rest days on the swap market. I'd like to propose an offer — I'm looking to get cover for my shift on ${formattedDate}, and I saw you're potentially available to work a swap that date. I see that you urgently need to get a shift covered on a date which I am free and willing to cover that for you! 

Let me know and we can arrange this swap.`;
      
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

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {step === "initial" ? "Confirm Rest Day Selection" : "Request Swap with Clinician"}
          </DialogTitle>
          <DialogDescription>
            {step === "initial" 
              ? `You've selected ${selectedUser?.firstName}'s rest day for a potential swap` 
              : `You're requesting to swap with ${selectedUser?.firstName}'s rest day`}
          </DialogDescription>
        </DialogHeader>
        
        <div className="mt-4">
          {selectedRestDay && (
            <div className="p-3 bg-green-50 rounded-md border border-green-200 mb-4">
              <div className="font-medium text-green-800">Selected Rest Day:</div>
              <div className="text-green-700 mt-1">
                {format(new Date(selectedRestDay.date), 'EEEE, MMMM do, yyyy')}
              </div>
            </div>
          )}
          
          {step === "initial" ? (
            <p className="text-sm text-gray-600">
              Would you like to proceed with requesting this rest day for a swap?
            </p>
          ) : (
            <p className="text-sm text-gray-600">
              Would you like to send a message to request this swap?
            </p>
          )}
        </div>
        
        <DialogFooter className="flex gap-2 sm:justify-between mt-6">
          <Button variant="outline" onClick={handleClose}>
            No, Cancel
          </Button>
          
          {step === "initial" ? (
            <Button onClick={handleConnect} className="bg-green-600 hover:bg-green-700">
              Yes, Connect
            </Button>
          ) : (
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