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
  MapPin, Users, ArrowRight, AlertCircle, Search
} from "lucide-react";
import HubSelectionModal from "@/components/swaps/hub-selection-modal";
import ClinicianListing from "@/components/swaps/clinician-listing";
import SwapRequestModal from "@/components/swaps/swap-request-modal";
import { Link } from "wouter";
import { format } from "date-fns";
import { SwapFinder } from "@/components/swaps/swap-finder";
import { SwapStatus } from "@/components/swaps/swap-status";
import { SwapMessages } from "@/components/swaps/swap-messages";
import AutoMatchFinder from "@/components/swaps/auto-match-finder";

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
  const [selectedShift, setSelectedShift] = useState<any>(null);
  const [showSwapFinderDialog, setShowSwapFinderDialog] = useState(false);
  const [showAutoMatchFinder, setShowAutoMatchFinder] = useState(false);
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
  const swappableShifts = shifts.filter(shift => 
    !shift.isProtected && 
    new Date(shift.date) > new Date() // Only future shifts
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
  
  // Open swap finder dialog with the selected shift
  const handleOpenSwapFinder = (shift: any) => {
    setSelectedShift(shift);
    setShowSwapFinderDialog(true);
  };
  
  // Open message dialog for a specific swap request
  const handleOpenMessages = (requestId: number) => {
    setSelectedRequestId(requestId);
    setShowMessageDialog(true);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="outline" className="bg-yellow-100 text-yellow-800 border-yellow-300">Pending</Badge>;
      case "accepted":
        return <Badge variant="outline" className="bg-blue-100 text-blue-800 border-blue-300">Accepted</Badge>;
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
        <title>ShiftSync - Swap Requests</title>
        <meta name="description" content="Manage your paramedic shift swap requests. Create new swap requests, review pending swaps, and track swap history." />
      </Helmet>

      <div className="container mx-auto px-4 py-6">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Shift Swap Requests</h1>
            <p className="text-gray-600">Create and manage your swap requests</p>
          </div>
          <div className="space-x-2">
            <Button 
              onClick={() => setShowAutoMatchFinder(true)}
              className="bg-green-600 hover:bg-green-700"
            >
              <Search className="mr-2 h-4 w-4" /> 
              Auto Match Finder
            </Button>
            <Button onClick={handleOpenHubSelection}>
              <Users className="mr-2 h-4 w-4" /> 
              Browse by Hub
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center">
                <div className="h-8 w-8 rounded-full bg-yellow-100 flex items-center justify-center mr-2">
                  <RefreshCw className="h-4 w-4 text-yellow-600" />
                </div>
                Pending
              </CardTitle>
              <CardDescription>Awaiting response or match</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{pendingRequests.length}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center">
                <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center mr-2">
                  <Check className="h-4 w-4 text-blue-600" />
                </div>
                Accepted
              </CardTitle>
              <CardDescription>Ready for GRS submission</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{acceptedRequests.length}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center">
                <div className="h-8 w-8 rounded-full bg-green-100 flex items-center justify-center mr-2">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                </div>
                Completed
              </CardTitle>
              <CardDescription>Fully processed swaps</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{completedRequests.length}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="all" className="mb-6">
          <TabsList>
            <TabsTrigger value="all">All Requests</TabsTrigger>
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="accepted">Accepted</TabsTrigger>
            <TabsTrigger value="completed">Completed</TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>All Swap Requests</CardTitle>
                <CardDescription>Complete history of your swap requests</CardDescription>
              </CardHeader>
              <CardContent>
                {swapRequests.length > 0 ? (
                  <div className="space-y-4">
                    {swapRequests.map(request => {
                      const shift = shifts.find(s => s.id === request.requesterShiftId);
                      return (
                        <div key={request.id} className="flex justify-between items-center border p-4 rounded-md hover:bg-gray-50">
                          <div>
                            <div className="flex items-center">
                              <Calendar className="h-4 w-4 text-gray-500 mr-2" />
                              <span className="font-medium">
                                {shift ? format(new Date(shift.date), 'MMM d, yyyy') : 'Unknown date'}
                              </span>
                              <span className="text-gray-500 text-sm ml-2">
                                {shift?.shiftType === 'day' ? 'Day Shift' : 'Night Shift'}
                              </span>
                            </div>
                            <div className="mt-1 text-sm text-gray-500">
                              Request #{request.id} • Created {request.createdAt ? format(new Date(request.createdAt), 'MMM d, yyyy') : 'Unknown'}
                            </div>
                          </div>
                          <div className="flex items-center">
                            {getStatusBadge(request.status)}
                            <Link href={`/messages/${request.id}`}>
                              <Button variant="ghost" size="icon" className="ml-2">
                                <ChevronRight className="h-4 w-4" />
                              </Button>
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <RefreshCcw className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                    <h3 className="text-lg font-medium text-gray-900">No swap requests yet</h3>
                    <p className="text-gray-500 mt-1">Create a new swap request to get started</p>
                    <Button className="mt-4" onClick={handleOpenHubSelection}>
                      Create Swap Request
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="pending" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Pending Requests</CardTitle>
                <CardDescription>Requests awaiting approval or match</CardDescription>
              </CardHeader>
              <CardContent>
                {pendingRequests.length > 0 ? (
                  <div className="space-y-4">
                    {pendingRequests.map(request => {
                      const shift = shifts.find(s => s.id === request.requesterShiftId);
                      return (
                        <div key={request.id} className="flex justify-between items-center border p-4 rounded-md hover:bg-gray-50">
                          <div>
                            <div className="flex items-center">
                              <Calendar className="h-4 w-4 text-gray-500 mr-2" />
                              <span className="font-medium">
                                {shift ? format(new Date(shift.date), 'MMM d, yyyy') : 'Unknown date'}
                              </span>
                              <span className="text-gray-500 text-sm ml-2">
                                {shift?.shiftType === 'day' ? 'Day Shift' : 'Night Shift'}
                              </span>
                            </div>
                            <div className="mt-1 text-sm text-gray-500">
                              {request.responderId ? 'Awaiting response' : 'Looking for matches'}
                            </div>
                          </div>
                          <Link href={`/messages/${request.id}`}>
                            <Button size="sm">View Details</Button>
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <RefreshCw className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                    <h3 className="text-lg font-medium text-gray-900">No pending requests</h3>
                    <p className="text-gray-500 mt-1">All your requests have been processed</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="accepted" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Accepted Requests</CardTitle>
                <CardDescription>Requests that have been accepted but not yet completed</CardDescription>
              </CardHeader>
              <CardContent>
                {acceptedRequests.length > 0 ? (
                  <div className="space-y-4">
                    {acceptedRequests.map(request => {
                      const shift = shifts.find(s => s.id === request.requesterShiftId);
                      return (
                        <div key={request.id} className="flex justify-between items-center border p-4 rounded-md hover:bg-gray-50">
                          <div>
                            <div className="flex items-center">
                              <Calendar className="h-4 w-4 text-gray-500 mr-2" />
                              <span className="font-medium">
                                {shift ? format(new Date(shift.date), 'MMM d, yyyy') : 'Unknown date'}
                              </span>
                              <span className="text-gray-500 text-sm ml-2">
                                {shift?.shiftType === 'day' ? 'Day Shift' : 'Night Shift'}
                              </span>
                            </div>
                            <div className="mt-1 text-sm text-gray-500">
                              {request.grsSubmitted ? 'GRS submitted, awaiting approval' : 'Needs GRS submission'}
                            </div>
                          </div>
                          <div className="flex space-x-2">
                            {!request.grsSubmitted && (
                              <Button size="sm" variant="outline">Mark as Submitted</Button>
                            )}
                            <Link href={`/messages/${request.id}`}>
                              <Button size="sm">View Details</Button>
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Check className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                    <h3 className="text-lg font-medium text-gray-900">No accepted requests</h3>
                    <p className="text-gray-500 mt-1">No swaps currently in progress</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="completed" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Completed Requests</CardTitle>
                <CardDescription>Successfully processed swap requests</CardDescription>
              </CardHeader>
              <CardContent>
                {completedRequests.length > 0 ? (
                  <div className="space-y-4">
                    {completedRequests.map(request => {
                      const shift = shifts.find(s => s.id === request.requesterShiftId);
                      return (
                        <div key={request.id} className="flex justify-between items-center border p-4 rounded-md hover:bg-gray-50">
                          <div>
                            <div className="flex items-center">
                              <Calendar className="h-4 w-4 text-gray-500 mr-2" />
                              <span className="font-medium">
                                {shift ? format(new Date(shift.date), 'MMM d, yyyy') : 'Unknown date'}
                              </span>
                              <span className="text-gray-500 text-sm ml-2">
                                {shift?.shiftType === 'day' ? 'Day Shift' : 'Night Shift'}
                              </span>
                            </div>
                            <div className="mt-1 text-sm text-gray-500">
                              Completed on {request.updatedAt ? format(new Date(request.updatedAt), 'MMM d, yyyy') : 'Unknown'}
                            </div>
                          </div>
                          <Link href={`/messages/${request.id}`}>
                            <Button size="sm" variant="outline">View Details</Button>
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <CheckCircle className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                    <h3 className="text-lg font-medium text-gray-900">No completed requests</h3>
                    <p className="text-gray-500 mt-1">You haven't completed any swaps yet</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Hub Selection Modal */}
      <HubSelectionModal
        isOpen={showHubSelection}
        onClose={() => setShowHubSelection(false)}
        onHubSelected={handleHubSelected}
      />

      {/* Conditional rendering based on hub selection */}
      {selectedHub && (
        <div className="fixed inset-0 bg-white z-50 p-4 overflow-auto">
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
        selectedShiftId={selectedShift?.id || null}
        onSwapCreated={refreshSwapRequests}
      />

      {/* Auto Match Finder */}
      <AutoMatchFinder
        isOpen={showAutoMatchFinder}
        onClose={() => setShowAutoMatchFinder(false)}
        shiftId={selectedShift?.id || 5} // Use a default value if no shift is selected
      />
    </>
  );
}
