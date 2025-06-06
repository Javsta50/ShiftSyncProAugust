import { useState } from "react";
import { SwapRequest, Message } from "@shared/schema";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useSwaps } from "@/hooks/use-swaps";
import { useToast } from "@/hooks/use-toast";
import { AlertCircle, AlertTriangle, CheckCircle, Clock, MessageSquare } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface SwapStatusProps {
  swapRequest: SwapRequest;
  requesterShift: any;
  responderUser: any;
  isRequester: boolean;
  onMessageClick: () => void;
}

export function SwapStatus({ 
  swapRequest, 
  requesterShift, 
  responderUser, 
  isRequester,
  onMessageClick
}: SwapStatusProps) {
  const { updateSwapRequest } = useSwaps();
  const { toast } = useToast();
  
  const [grsSubmitted, setGrsSubmitted] = useState(swapRequest.grsSubmitted);
  const [grsApproved, setGrsApproved] = useState(swapRequest.grsApproved);
  
  // Update the swap request status when either checkbox is toggled
  const handleGRSSubmittedChange = async (checked: boolean) => {
    try {
      await updateSwapRequest(swapRequest.id, { grsSubmitted: checked });
      setGrsSubmitted(checked);
      
      toast({
        title: checked ? "GRS Submission Marked" : "GRS Submission Unmarked",
        description: checked 
          ? "You've marked that you've submitted this swap in GRS." 
          : "You've unmarked the GRS submission.",
      });
    } catch (error) {
      toast({
        title: "Update Failed",
        description: "Failed to update the GRS submission status. Please try again.",
        variant: "destructive"
      });
    }
  };
  
  const handleGRSApprovedChange = async (checked: boolean) => {
    try {
      // Only allow marking as approved if it was already submitted
      if (checked && !grsSubmitted) {
        toast({
          title: "Action Required",
          description: "You must mark the swap as submitted to GRS before marking it as approved.",
          variant: "destructive"
        });
        return;
      }
      
      await updateSwapRequest(swapRequest.id, { grsApproved: checked });
      setGrsApproved(checked);
      
      toast({
        title: checked ? "GRS Approval Marked" : "GRS Approval Unmarked",
        description: checked 
          ? "You've marked that this swap has been approved in GRS." 
          : "You've unmarked the GRS approval.",
      });
    } catch (error) {
      toast({
        title: "Update Failed",
        description: "Failed to update the GRS approval status. Please try again.",
        variant: "destructive"
      });
    }
  };
  
  // Handle accepting the swap request
  const handleAcceptSwap = async () => {
    try {
      await updateSwapRequest(swapRequest.id, { status: "accepted" });
      
      toast({
        title: "Swap Accepted",
        description: "You've accepted the swap request. Connect with your swap partner to finalize details.",
      });
    } catch (error) {
      toast({
        title: "Action Failed",
        description: "Failed to accept the swap request. Please try again.",
        variant: "destructive"
      });
    }
  };
  
  // Handle declining the swap request
  const handleDeclineSwap = async () => {
    try {
      await updateSwapRequest(swapRequest.id, { status: "declined" });
      
      toast({
        title: "Swap Declined",
        description: "You've declined the swap request.",
      });
    } catch (error) {
      toast({
        title: "Action Failed",
        description: "Failed to decline the swap request. Please try again.",
        variant: "destructive"
      });
    }
  };

  // Handle undoing a declined swap request
  const handleUndoDecline = async () => {
    try {
      const response = await fetch(`/api/swap-requests/${swapRequest.id}/undo-decline`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to undo decline');
      }

      toast({
        title: "Decline Undone",
        description: "The swap request has been restored to pending status.",
      });
      
      // Trigger a refresh of the swap requests to show updated status
      window.location.reload();
    } catch (error) {
      toast({
        title: "Action Failed",
        description: error instanceof Error ? error.message : "Failed to undo the decline. Please try again.",
        variant: "destructive"
      });
    }
  };
  
  // Handle completing the swap after GRS approval
  const handleCompleteSwap = async () => {
    try {
      await updateSwapRequest(swapRequest.id, { status: "completed" });
      
      toast({
        title: "Swap Completed",
        description: "This swap has been completed successfully!",
      });
    } catch (error) {
      toast({
        title: "Action Failed",
        description: "Failed to mark the swap as completed. Please try again.",
        variant: "destructive"
      });
    }
  };
  
  // Format shift type for display
  const formatShiftType = (type: string) => {
    return type.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
  };
  
  // Get status badge color and text
  const getStatusBadge = () => {
    switch (swapRequest.status) {
      case "pending":
        return <Badge variant="outline" className="bg-yellow-50">
          <Clock className="h-3 w-3 mr-1" /> Pending
        </Badge>;
      case "accepted":
        return <Badge variant="outline" className="bg-blue-50">
          <CheckCircle className="h-3 w-3 mr-1" /> Accepted
        </Badge>;
      case "declined":
        return <Badge variant="outline" className="bg-red-50">
          <AlertTriangle className="h-3 w-3 mr-1" /> Declined
        </Badge>;
      case "completed":
        return <Badge variant="outline" className="bg-green-50">
          <CheckCircle className="h-3 w-3 mr-1" /> Completed
        </Badge>;
      case "cancelled":
        return <Badge variant="outline" className="bg-gray-100">
          <AlertCircle className="h-3 w-3 mr-1" /> Cancelled
        </Badge>;
      default:
        return <Badge variant="outline">Unknown</Badge>;
    }
  };
  
  // Render appropriate status message based on the current swap request status
  const renderStatusMessage = () => {
    switch (swapRequest.status) {
      case "pending":
        return isRequester 
          ? "Waiting for response from your match." 
          : "Please review and respond to this swap request.";
      case "accepted":
        return "Swap deal agreed! Complete the GRS process to finalize.";
      case "declined":
        return isRequester 
          ? "This swap request was declined by the responder." 
          : "You declined this swap request.";
      case "completed":
        return "This swap has been completed successfully!";
      case "cancelled":
        return "This swap request was cancelled.";
      default:
        return "";
    }
  };
  
  // The main render for the GRS process section
  const renderGRSProcess = () => {
    if (swapRequest.status !== "accepted") return null;
    
    return (
      <div className="space-y-4 mt-4 p-4 border rounded-md bg-gray-50">
        <h3 className="font-semibold">GRS Submission Checklist</h3>
        <p className="text-sm text-gray-600">
          Complete these steps to finalize your swap in GRS
        </p>
        
        <div className="flex items-start space-x-2">
          <Checkbox 
            id="grs-submitted" 
            checked={grsSubmitted || false} 
            onCheckedChange={handleGRSSubmittedChange}
          />
          <div className="grid gap-1.5 leading-none">
            <Label htmlFor="grs-submitted">I have submitted the swap request in GRS</Label>
            <p className="text-sm text-muted-foreground">
              Check this when you have manually logged into GRS and submitted the swap
            </p>
          </div>
        </div>
        
        <div className="flex items-start space-x-2">
          <Checkbox 
            id="grs-approved" 
            checked={grsApproved || false}
            disabled={!grsSubmitted} 
            onCheckedChange={handleGRSApprovedChange}
          />
          <div className="grid gap-1.5 leading-none">
            <Label htmlFor="grs-approved">The swap has been approved in GRS</Label>
            <p className="text-sm text-muted-foreground">
              Check this when you have received confirmation that the swap is approved
            </p>
          </div>
        </div>
        
        {grsSubmitted && grsApproved && (
          <Button 
            className="w-full mt-2" 
            onClick={handleCompleteSwap}
          >
            Mark Swap as Completed
          </Button>
        )}
      </div>
    );
  };
  
  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex justify-between items-center">
          <CardTitle>Swap Request Status</CardTitle>
          {getStatusBadge()}
        </div>
        <CardDescription>
          {renderStatusMessage()}
        </CardDescription>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Swap Details */}
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 p-3 border rounded-md">
            <p className="text-sm font-semibold">Requester's Shift</p>
            <p>{requesterShift ? format(new Date(requesterShift.date), 'EEEE, MMM d, yyyy') : 'Unknown'}</p>
            {requesterShift && (
              <Badge variant={requesterShift.shiftType === 'day' ? 'default' : 'destructive'}>
                {formatShiftType(requesterShift.shiftType)}
              </Badge>
            )}
          </div>
          <div className="flex items-center justify-center">↔️</div>
          <div className="flex-1 p-3 border rounded-md">
            <p className="text-sm font-semibold">Responder's Rest Day</p>
            {/* Show either the availability date or "Pending Response" */}
            <p>{responderUser ? 'Available for this date' : 'Pending Response'}</p>
            <Badge variant="secondary">Rest Day</Badge>
          </div>
        </div>
        
        {/* Response Actions for responder only during pending status */}
        {!isRequester && swapRequest.status === "pending" && (
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={handleDeclineSwap}>
              Decline
            </Button>
            <Button onClick={handleAcceptSwap}>
              Accept Swap
            </Button>
          </div>
        )}
        
        {/* Undo decline action for responder */}
        {!isRequester && swapRequest.status === "declined" && (
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={handleUndoDecline}>
              Undo Decline
            </Button>
          </div>
        )}
        
        {/* GRS Process Section */}
        {renderGRSProcess()}
        
        {/* Communication Button */}
        <Button 
          variant="outline" 
          className="w-full mt-2" 
          onClick={onMessageClick}
        >
          <MessageSquare className="h-4 w-4 mr-2" />
          Message Swap Partner
        </Button>
      </CardContent>
    </Card>
  );
}