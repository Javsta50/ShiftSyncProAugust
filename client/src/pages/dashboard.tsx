import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { useCalendar } from "@/hooks/use-calendar";
import { useSwaps } from "@/hooks/use-swaps";
import { CalendarProvider } from "@/hooks/use-calendar";
import { SwapProvider } from "@/hooks/use-swaps";
import { Helmet } from "react-helmet-async";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { format, addDays, isSameDay } from "date-fns";
import { Calendar as CalendarIcon, RefreshCw, MessageSquare, Clock, AlertTriangle, Users, MapPin, Search } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import HubSelectionModal from "@/components/swaps/hub-selection-modal";
import ClinicianListing from "@/components/swaps/clinician-listing";
import WelcomePopup from "@/components/dashboard/welcome-popup";

export default function Dashboard() {
  return (
    <CalendarProvider>
      <SwapProvider>
        <DashboardContent />
      </SwapProvider>
    </CalendarProvider>
  );
}

function DashboardContent() {
  const { user } = useAuth();
  const { shifts, getShiftsByDay, availabilities, isRestDay } = useCalendar();
  const { swapRequests } = useSwaps();
  const { toast } = useToast();

  // Hub selection and clinician listing state
  const [showHubSelection, setShowHubSelection] = useState(false);
  const [selectedHub, setSelectedHub] = useState<string | null>(null);

  // Hub selection handlers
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
    toast({
      title: "Clinician selected",
      description: "Opening Auto Match Finder...",
    });
  };

  // Query the next 7 days of shifts
  const today = new Date();
  const nextWeekShifts = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i);
    return {
      date,
      shifts: getShiftsByDay(date),
      isRest: isRestDay(date)
    };
  });

  // Get pending swap requests
  const pendingRequests = swapRequests.filter(req => req.status === "pending");

  return (
    <>
      <Helmet>
        <title>ShiftSyncpro - Dashboard</title>
        <meta name="description" content="ShiftSyncpro dashboard - View your upcoming shifts, swap requests, and manage your paramedic schedule." />
      </Helmet>

      {/* Welcome Popup for First-Time Users */}
      <WelcomePopup />

      <div className="container mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Welcome, {user?.firstName}</h1>
          <p className="text-gray-600">Here's an overview of your upcoming shifts and swap requests</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Column 1: Upcoming Shifts Card */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center">
                <CalendarIcon className="h-5 w-5 mr-2 text-primary-500" />
                Upcoming Shifts
              </CardTitle>
              <CardDescription>Your next 7 days</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {nextWeekShifts.map((day) => (
                  <div key={format(day.date, 'yyyy-MM-dd')} className="flex justify-between items-center border-b pb-2 last:border-0">
                    <div>
                      <p className="font-medium">{format(day.date, 'EEEE')}</p>
                      <p className="text-sm text-gray-500">{format(day.date, 'MMM d')}</p>
                    </div>
                    <div>
                      {day.shifts.length > 0 ? (
                        day.shifts.map((shift) => (
                          <div 
                            key={shift.id} 
                            className={`px-2 py-1 rounded text-xs ${
                              shift.shiftType === 'day' 
                                ? 'bg-green-100 text-green-800' 
                                : shift.shiftType === 'night' 
                                ? 'bg-red-100 text-red-800' 
                                : shift.shiftType === 'rest_day'
                                ? shift.restDayShiftInterest 
                                  ? 'bg-navy-100 text-navy-800'
                                  : 'bg-blue-100 text-blue-800'
                                : shift.shiftType === 'annual_leave'
                                ? 'bg-yellow-100 text-yellow-800'
                                : 'bg-gray-100 text-gray-800'
                            }`}
                          >
                            {shift.shiftType === 'day' && 'Day Shift'}
                            {shift.shiftType === 'night' && 'Night Shift'}
                            {shift.shiftType === 'annual_leave' && 'A/L'}
                            {shift.shiftType === 'rest_day' && (shift.restDayShiftInterest ? 'Available Off Day' : 'Rest Day')}
                          </div>
                        ))
                      ) : (
                        day.isRest ? (
                          <div className="px-2 py-1 rounded text-xs bg-blue-100 text-blue-800">
                            Rest Day
                          </div>
                        ) : (
                          <div className="text-xs text-gray-500">No shift</div>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4">
                <Link href="/calendar">
                  <Button variant="outline" className="w-full">View Full Schedule</Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Column 2: Browse by Hub + Swap Requests stacked */}
          <div className="space-y-6">
            {/* Browse by Hub Card */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center">
                  <Users className="h-5 w-5 mr-2 text-primary-500" />
                  Browse by Hub
                </CardTitle>
                <CardDescription>Find clinicians and create swaps</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="py-4 text-center">
                  <MapPin className="h-8 w-8 text-gray-300 mx-auto mb-2" />
                  <p className="text-gray-500 text-sm mb-4">Select a hub to browse available clinicians</p>
                  <Button onClick={handleOpenHubSelection} className="w-full">
                    <MapPin className="mr-2 h-4 w-4" />
                    Select Hub & Browse
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Swap Requests Card */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center">
                  <RefreshCw className="h-5 w-5 mr-2 text-primary-500" />
                  Swap Requests
                </CardTitle>
                <CardDescription>Active and pending requests</CardDescription>
              </CardHeader>
              <CardContent>
                {pendingRequests.length > 0 ? (
                  <div className="space-y-4">
                    {pendingRequests.slice(0, 3).map((request) => {
                      const requesterShift = (request as any).requesterShift;
                      return (
                        <div key={request.id} className="border rounded-md p-2">
                          <div className="flex justify-between">
                            <p className="text-sm font-medium">
                              {requesterShift && requesterShift.date 
                                ? format(new Date(requesterShift.date), 'MMM d, yyyy')
                                : 'Swap request'}
                            </p>
                            <span className="px-2 py-0.5 rounded-full text-xs bg-yellow-100 text-yellow-800">
                              Pending
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 mt-1">
                            {request.responderId ? "Awaiting response" : "Looking for match"}
                          </p>
                        </div>
                      );
                    })}
                    {pendingRequests.length > 3 && (
                      <p className="text-xs text-gray-500 text-center">
                        +{pendingRequests.length - 3} more requests
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="py-4 text-center">
                    <RefreshCw className="h-8 w-8 text-gray-300 mx-auto mb-2" />
                    <p className="text-gray-500 text-sm">No active swap requests</p>
                  </div>
                )}
                <div className="mt-4">
                  <Link href="/swap-requests">
                    <Button variant="outline" className="w-full">Manage Swap Requests</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Column 3: Inbox Requests - Conversations with unread indicators */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center">
                <MessageSquare className="h-5 w-5 mr-2 text-primary-500" />
                Inbox Requests
              </CardTitle>
              <CardDescription>People negotiating swaps with you</CardDescription>
            </CardHeader>
            <CardContent>
              {swapRequests.length > 0 ? (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {swapRequests.map((request) => {
                    const isRequester = request.requesterId === user?.id;
                    const otherPerson = isRequester 
                      ? (request as any).responderUser 
                      : (request as any).requesterUser;
                    const unreadCount = (request as any).unreadCount || 0;
                    const hasUnread = unreadCount > 0;
                    
                    if (!otherPerson) return null;
                    
                    return (
                      <Link key={request.id} href={`/messages/${request.id}`}>
                        <a 
                          className={`flex items-center p-3 rounded-md border cursor-pointer transition-colors ${
                            hasUnread 
                              ? 'bg-green-50 border-green-300 hover:bg-green-100' 
                              : 'hover:bg-gray-50'
                          }`}
                          data-testid={`inbox-request-${request.id}`}
                        >
                          {hasUnread && (
                            <div className="w-3 h-3 bg-red-500 rounded-full mr-2 flex-shrink-0 animate-pulse"></div>
                          )}
                          <div className="flex-grow min-w-0">
                            <p className="font-medium text-sm truncate">
                              {otherPerson.firstName} {otherPerson.lastName}
                            </p>
                            <p className="text-xs text-gray-500 truncate">
                              {otherPerson.hub || otherPerson.paramedicBase || 'Unknown hub'}
                            </p>
                          </div>
                          {hasUnread && (
                            <span className="ml-2 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-bold flex-shrink-0">
                              {unreadCount > 9 ? '9+' : unreadCount}
                            </span>
                          )}
                        </a>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <div className="py-4 text-center">
                  <MessageSquare className="h-8 w-8 text-gray-300 mx-auto mb-2" />
                  <p className="text-gray-500 text-sm">No active conversations</p>
                </div>
              )}
              <div className="mt-4">
                <Link href="/messages">
                  <Button variant="outline" className="w-full">View All Messages</Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Notifications Card */}
          <Card className="lg:col-span-3">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Notifications & Alerts</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-md bg-yellow-50 p-4">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <AlertTriangle className="h-5 w-5 text-yellow-400" />
                  </div>
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-yellow-800">Attention Required</h3>
                    <div className="mt-2 text-sm text-yellow-700">
                      <p>Thank you for using ShiftSyncPro. Our mission is to help you find and organise shift swaps with ease. Before arranging your first shift swap, please read and understand the Guide section in your profile.</p>
                      <p className="mt-2">Make sure your status is set to green so other clinicians can see you on browse hub. Also, ensure you upload your shifts correctly—either manually or via XLS Upload—to get the most out of ShiftSyncPro.</p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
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
    </>
  );
}
