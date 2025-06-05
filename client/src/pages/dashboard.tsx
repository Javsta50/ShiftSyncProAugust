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
        <title>ShiftSync - Dashboard</title>
        <meta name="description" content="ShiftSync dashboard - View your upcoming shifts, swap requests, and manage your paramedic schedule." />
      </Helmet>

      <div className="container mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Welcome, {user?.firstName}</h1>
          <p className="text-gray-600">Here's an overview of your upcoming shifts and swap requests</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Upcoming Shifts Card */}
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
                                ? 'bg-blue-100 text-blue-800'
                                : shift.shiftType === 'annual_leave'
                                ? 'bg-yellow-100 text-yellow-800'
                                : 'bg-gray-100 text-gray-800'
                            }`}
                          >
                            {shift.shiftType === 'day' && 'Day Shift'}
                            {shift.shiftType === 'night' && 'Night Shift'}
                            {shift.shiftType === 'annual_leave' && 'A/L'}
                            {shift.shiftType === 'rest_day' && 'Rest Day'}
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
                  {pendingRequests.slice(0, 4).map((request) => (
                    <div key={request.id} className="border rounded-md p-2">
                      <div className="flex justify-between">
                        <p className="text-sm font-medium">Request #{request.id}</p>
                        <span className="px-2 py-0.5 rounded-full text-xs bg-yellow-100 text-yellow-800">
                          Pending
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {request.responderId ? "Awaiting response" : "Looking for match"}
                      </p>
                    </div>
                  ))}
                  {pendingRequests.length > 4 && (
                    <p className="text-xs text-gray-500 text-center">
                      +{pendingRequests.length - 4} more requests
                    </p>
                  )}
                </div>
              ) : (
                <div className="py-6 text-center">
                  <RefreshCw className="h-12 w-12 text-gray-300 mx-auto mb-2" />
                  <p className="text-gray-500">No active swap requests</p>
                </div>
              )}
              <div className="mt-4">
                <Link href="/swap-requests">
                  <Button variant="outline" className="w-full">Manage Swap Requests</Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Browse by Hub Card */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center">
                <Users className="h-5 w-5 mr-2 text-primary-500" />
                Browse by Hub
              </CardTitle>
              <CardDescription>Find colleagues and create swap requests</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <Link href="/swap-requests">
                    <Button variant="outline" size="sm" className="w-full text-xs">
                      <MapPin className="h-3 w-3 mr-1" />
                      Willenhall
                    </Button>
                  </Link>
                  <Link href="/swap-requests">
                    <Button variant="outline" size="sm" className="w-full text-xs">
                      <MapPin className="h-3 w-3 mr-1" />
                      Coventry
                    </Button>
                  </Link>
                  <Link href="/swap-requests">
                    <Button variant="outline" size="sm" className="w-full text-xs">
                      <MapPin className="h-3 w-3 mr-1" />
                      Dudley
                    </Button>
                  </Link>
                  <Link href="/swap-requests">
                    <Button variant="outline" size="sm" className="w-full text-xs">
                      <MapPin className="h-3 w-3 mr-1" />
                      Erdington
                    </Button>
                  </Link>
                </div>
                <div className="text-center">
                  <Link href="/swap-requests">
                    <Button className="w-full">
                      <Search className="h-4 w-4 mr-2" />
                      Browse All Hubs
                    </Button>
                  </Link>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Notifications Card */}
          <Card className="md:col-span-2">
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
                      <p>Please complete your profile and set up your availability preferences to get the most out of ShiftSync.</p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
