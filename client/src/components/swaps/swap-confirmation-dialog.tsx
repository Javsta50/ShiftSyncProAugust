import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { User, Availability, Shift } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";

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
    if (!selectedUser || !shiftId) return;
    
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
      
      // Then send an automatic message
      const messageResponse = await apiRequest("POST", "/api/messages", {
        swapRequestId: swapRequest.id,
        content: "Hello, it appears you are also searching for a swap and your rest day aligns with my potential swap day, are you willing to swap?"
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