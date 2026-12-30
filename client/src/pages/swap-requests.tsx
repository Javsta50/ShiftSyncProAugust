import { useState, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { CalendarProvider } from "@/hooks/use-calendar";
import { SwapProvider } from "@/hooks/use-swaps";
import { useSwaps } from "@/hooks/use-swaps";
import { useCalendar } from "@/hooks/use-calendar";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { 
  RefreshCw, RefreshCcw, Check, X, ChevronRight, 
  CheckCircle, Calendar, MessageSquare, Plus, Clock,
  MapPin, Users, ArrowRight, Search
} from "lucide-react";
import HubSelectionModal from "@/components/swaps/hub-selection-modal";
import ClinicianListing from "@/components/swaps/clinician-listing";
import SwapRequestModal from "@/components/swaps/swap-request-modal";
import { Link } from "wouter";
import { format } from "date-fns";
import { SwapFinder } from "@/components/swaps/swap-finder";
import { SwapStatus } from "@/components/swaps/swap-status";
import { SwapMessages } from "@/components/swaps/swap-messages";
import { DeleteSwapRequestDialog } from "@/components/swaps/delete-swap-request-dialog";


// Wrapper component to provide context
export default function SwapRequests() {
  return (
    <CalendarProvider>
      <SwapProvider>
        <SwapRequestsContent />
      </SwapProvider>
    </CalendarProvider>
  );
}

function SwapRequestsContent() {
  const { user } = useAuth();
  const { swapRequests, isLoading, refreshSwapRequests, messages } = useSwaps();
  const { shifts } = useCalendar();
  const { toast } = useToast();
  
  // State variables for managing swap request details and UI
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(null);
  const [showMessageDialog, setShowMessageDialog] = useState(false);
  const [showSwapFinderDialog, setShowSwapFinderDialog] = useState(false);

  const [isCreatingSwap, setIsCreatingSwap] = useState(false);
  
  // Hub selection and clinician listing state
  const [showHubSelection, setShowHubSelection] = useState(false);
  const [selectedHub, setSelectedHub] = useState<string | null>(null);
  
  // Hub selection and clinician listing handlers
  const handleOpenHubSelection = () => {
    setShowHubSelection(true);
  };
  
  const handleHubSelected = (hub: string) => {
    setSelectedHub(hub);
    setShowHubSelection(false);
    toast({
      title: "Hub selected",
      description: `Showing clinicians at ${hub}`,
    });
  };
  
  const handleBackToHubs = () => {
    setSelectedHub(null);
  };
  
  const handleSelectClinician = (clinicianId: number) => {
    // Directly pass to the Auto Match Finder instead of the swap finder dialog
    toast({
      title: "Clinician selected",
      description: "Opening Auto Match Finder...",
    });
  };
  
  // Filter swap requests by status
  const pendingRequests = swapRequests.filter(req => req.status === "pending");
  const acceptedRequests = swapRequests.filter(req => req.status === "accepted");
  const completedRequests = swapRequests.filter(req => req.status === "completed");
  const cancelledRequests = swapRequests.filter(req => 
    req.status === "declined" || req.status === "cancelled"
  );

  // Find shifts that can be swapped (not protected)
  // Exclude seeking_coverage shifts to prevent duplicates
  const swappableShifts = shifts.filter(shift => 
    !shift.isProtected && 
    new Date(shift.date) > new Date() && // Only future shifts
    shift.shiftType !== "rest_day" &&
    shift.shiftType !== "annual_leave" &&
    shift.shiftType !== "seeking_coverage"
  );

  // Get the selected swap request details
  const selectedRequest = swapRequests.find(req => req.id === selectedRequestId);
  
  // Get the shift associated with the swap request
  const requestShift = selectedRequest 
    ? shifts.find(s => s.id === selectedRequest.requesterShiftId) 
    : null;
    
  // Get messages for the selected swap request
  const requestMessages = selectedRequest 
    ? messages.filter(m => m.swapRequestId === selectedRequest.id) 
    : [];
  
  // Open message dialog for a specific swap request
  const handleOpenMessages = (requestId: number) => {
    setSelectedRequestId(requestId);
    setShowMessageDialog(true);
  };

  const getStatusBadge = (status: string, request: any) => {
    const bothAgreed = request.requesterAgreed && request.responderAgreed;
    
    // Show Accepted only when both parties have agreed
    if (bothAgreed) {
      return <Badge variant="outline" className="bg-green-100 text-green-800 border-green-300">Accepted</Badge>;
    }
    
    // Show Pending when one or both haven't agreed (and status isn't completed/declined/cancelled)
    if (status === "pending" || status === "accepted") {
      return <Badge variant="outline" className="bg-yellow-100 text-yellow-800 border-yellow-300">Pending</Badge>;
    }
    
    switch (status) {
      case "completed":
        return <Badge variant="outline" className="bg-green-100 text-green-800 border-green-300">Completed</Badge>;
      case "declined":
        return <Badge variant="outline" className="bg-red-100 text-red-800 border-red-300">Declined</Badge>;
      case "cancelled":
        return <Badge variant="outline" className="bg-gray-100 text-gray-800 border-gray-300">Cancelled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <>
      <Helmet>
        <title>ShiftSyncpro - Swap Requests</title>
        <meta name="description" content="Manage your paramedic shift swap requests. Create new swap requests, review pending swaps, and track swap history." />
      </Helmet>

      <div className="container mx-auto px-4 py-6">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Shift Swap Requests</h1>
            <p className="text-gray-600">Create and manage your swap requests</p>
          </div>
        </div>

        {/* Find Matches Section */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Search className="mr-2 h-5 w-5" />
              Find Matches
            </CardTitle>
            <CardDescription>
              Pick one of your shifts to see who is available to cover it
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => setShowSwapFinderDialog(true)} className="w-full sm:w-auto">
              <Search className="mr-2 h-4 w-4" />
              Find Matches
            </Button>
          </CardContent>
        </Card>

        {/* Browse by Hub Section */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Users className="mr-2 h-5 w-5" />
              Browse by Hub
            </CardTitle>
            <CardDescription>
              Select a hub to browse available clinicians and create swap requests
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={handleOpenHubSelection} className="w-full sm:w-auto">
              <MapPin className="mr-2 h-4 w-4" />
              Select Hub & Browse Clinicians
            </Button>
          </CardContent>
        </Card>

        {/* Swap Requests Section */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center">
              <RefreshCw className="mr-2 h-5 w-5" />
              Swap Requests
            </CardTitle>
            <CardDescription>
              Active and pending requests
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <div className="flex items-center">
                  <div className="h-8 w-8 rounded-full bg-yellow-100 flex items-center justify-center mr-3">
                    <RefreshCw className="h-4 w-4 text-yellow-600" />
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-yellow-800">{pendingRequests.length}</div>
                    <div className="text-sm text-yellow-600">Pending</div>
                  </div>
                </div>
              </div>

              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-center">
                  <div className="h-8 w-8 rounded-full bg-green-100 flex items-center justify-center mr-3">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-green-800">{completedRequests.length}</div>
                    <div className="text-sm text-green-600">Completed</div>
                  </div>
                </div>
              </div>
            </div>

            {swapRequests.length > 0 && (
              <div className="space-y-3">
                {swapRequests.slice(0, 5).map(request => {
                  const requesterShift = (request as any).requesterShift;
                  const isRequester = request.requesterId === user?.id;
                  const otherPerson = isRequester 
                    ? (request as any).responderUser 
                    : (request as any).requesterUser;
                  const otherPersonName = otherPerson 
                    ? `${otherPerson.firstName} ${otherPerson.lastName}` 
                    : 'Unknown';
                  
                  return (
                    <div key={request.id} className="flex justify-between items-center border border-gray-200 p-3 rounded-lg hover:bg-gray-50">
                      <div>
                        <div className="flex items-center flex-wrap gap-1">
                          <Badge variant="outline" className={isRequester ? "bg-blue-50 text-blue-700 border-blue-200 text-xs" : "bg-purple-50 text-purple-700 border-purple-200 text-xs"}>
                            {isRequester ? "Outgoing" : "Received"}
                          </Badge>
                          <span className="font-medium text-sm ml-1">
                            {otherPersonName}
                          </span>
                        </div>
                        <div className="flex items-center mt-1">
                          <Calendar className="h-3 w-3 text-gray-500 mr-1" />
                          <span className="text-xs text-gray-600">
                            {requesterShift ? format(new Date(requesterShift.date), 'MMM d, yyyy') : 'Unknown date'}
                          </span>
                          <span className="text-gray-400 text-xs ml-2">
                            {requesterShift?.shiftType === 'day' ? 'Day Shift' : requesterShift?.shiftType === 'night' ? 'Night Shift' : requesterShift?.shiftType || 'Unknown'}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-gray-400">
                          {requesterShift?.startTime && requesterShift?.endTime 
                            ? `${requesterShift.startTime} - ${requesterShift.endTime}`
                            : 'Time TBD'}
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        {getStatusBadge(request.status, request)}
                        {request.requesterId === user?.id && !(request.requesterAgreed && request.responderAgreed) && (
                          <DeleteSwapRequestDialog 
                            swapRequest={request} 
                            variant="ghost" 
                            size="sm"
                            className="h-8 px-2 text-xs"
                          />
                        )}
                        <Link href={`/messages/${request.id}`}>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <ChevronRight className="h-3 w-3" />
                          </Button>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}


          </CardContent>
        </Card>


      </div>

      {/* Hub Selection Modal */}
      <HubSelectionModal
        isOpen={showHubSelection}
        onClose={() => setShowHubSelection(false)}
        onHubSelected={handleHubSelected}
      />

      {/* Conditional rendering based on hub selection */}
      {selectedHub && (
        <div className="fixed inset-0 bg-white z-50 p-4 pb-36 md:pb-20 overflow-auto">
          <ClinicianListing
            hub={selectedHub}
            onSelectClinician={handleSelectClinician}
            onBack={handleBackToHubs}
          />
        </div>
      )}

      {/* Swap Request Modal */}
      <SwapRequestModal
        isOpen={showSwapFinderDialog}
        onClose={() => setShowSwapFinderDialog(false)}
        onSwapCreated={refreshSwapRequests}
      />


    </>
  );
}
