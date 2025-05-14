import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { User, Availability } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";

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
}

export function SwapConfirmationDialog({
  isOpen,
  onClose,
  selectedUser,
  restDayAvailability,
  shiftId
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
            {step === "initial" ? "Thank you for using ShiftSync" : "Connect with Clinician"}
          </DialogTitle>
          <DialogDescription>
            {step === "initial" 
              ? "Would you like to connect with this clinician's calendar?" 
              : "It appears this clinician has a rest day on the shift you have requested."}
          </DialogDescription>
        </DialogHeader>
        
        <div className="mt-4">
          {step === "initial" ? (
            <p className="text-sm text-gray-600">
              Connecting will check for compatible rest days and availability for potential swaps.
            </p>
          ) : (
            <p className="text-sm text-gray-600">
              Would you like to send them a message to request a swap?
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