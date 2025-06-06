import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { User, Availability, Shift } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Loader2, UserCheck, Search, Calendar, UserX, Filter, CalendarRange } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";

import { SwapConfirmationDialog } from "./swap-confirmation-dialog";
import CoverageRequired from "./coverage-required";
import { format, isSameDay, isWithinInterval, parseISO, addDays } from "date-fns";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { DateRange } from "react-day-picker";
import { Label } from "@/components/ui/label";
import { useCalendar } from "@/hooks/use-calendar";

interface ClinicianListingProps {
  hub: string;
  onSelectClinician: (clinicianId: number) => void;
  onBack: () => void;
}

interface ClinicianWithRestDays {
  clinician: User;
  restDays: Shift[]; // Available Off Days
  seekingCoverageShifts: Shift[];
}

export default function ClinicianListing({
  hub,
  onSelectClinician,
  onBack
}: ClinicianListingProps) {
  const { toast } = useToast();

  const [showConfirmationDialog, setShowConfirmationDialog] = useState(false);
  const [selectedShiftId, setSelectedShiftId] = useState<number | undefined>(undefined);
  const [selectedClinician, setSelectedClinician] = useState<User | null>(null);
  const [restDayAvailability, setRestDayAvailability] = useState<Availability | null>(null);
  const [cliniciansWithRestDays, setClinicianWithRestDays] = useState<ClinicianWithRestDays[]>([]);
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [filteredClinicianList, setFilteredClinicianList] = useState<ClinicianWithRestDays[]>([]);
  const { shifts: myShifts } = useCalendar();
  

  
  // Fetch clinicians by hub with their rest days - REAL USERS ONLY
  const { data: clinicianData = [], isLoading: isLoadingClinicians } = useQuery({
    queryKey: ['/api/users/hub', hub, dateRange?.from?.toISOString(), dateRange?.to?.toISOString()],
    queryFn: async () => {
      try {
        let url = `/api/users/hub/${encodeURIComponent(hub)}`;
        
        // Add date range parameters if they exist
        if (dateRange?.from && dateRange?.to) {
          const fromDateStr = dateRange.from.toISOString();
          const toDateStr = dateRange.to.toISOString();
          url += `?fromDate=${encodeURIComponent(fromDateStr)}&toDate=${encodeURIComponent(toDateStr)}`;
        }
        
        console.log(`Fetching real users for hub: ${hub} with date range: ${dateRange?.from?.toLocaleDateString()} - ${dateRange?.to?.toLocaleDateString()}`);
        const res = await apiRequest("GET", url);
        const data = await res.json();
        console.log("Received users from database:", data);
        return data;
      } catch (error) {
        console.error("Error fetching clinicians:", error);
        return [];
      }
    }
  });
  
  // No more demo users - all data comes from the database now
  
  // Process clinician data from real database users with proper structure handling
  useEffect(() => {
    try {
      if (clinicianData && Array.isArray(clinicianData) && clinicianData.length > 0) {
        console.log("Processing real clinician data from database:", clinicianData);
        
        // Map the API response to our component's data structure with safety checks
        const formattedData: ClinicianWithRestDays[] = [];
        
        for (const item of clinicianData) {
          // Use the clinician property now that the server is consistently returning it
          const userData = item.clinician;
          const restDaysData = item.restDays;
          
          if (!userData || !Array.isArray(restDaysData)) {
            console.log("Skipping invalid user data format:", item);
            continue;
          }
          
          try {
            // Create a properly typed User object from API response
            const clinician: User = {
              id: userData.id || 0,
              firstName: userData.firstName || '',
              lastName: userData.lastName || '',
              paramedicId: userData.paramedicId || '',
              email: userData.email || '',
              username: userData.username || '',
              clinicalGrade: (userData.clinicalGrade as "student_paramedic" | "technician" | "paramedic") || 'paramedic',
              hub: userData.hub || '',
              swapUrgency: (userData.swapUrgency === "urgent" || userData.swapUrgency === "not_available" ? userData.swapUrgency : "none"),
              activelySeekingSwaps: !!userData.activelySeekingSwaps,
              createdAt: userData.createdAt ? new Date(userData.createdAt) : new Date(),
              password: '', // Required by User type but not used here
              // Add null values for optional fields
              paramedicBase: userData.paramedicBase || null,
              phoneNumber: null,
              experience: userData.experience || null,
              lastLoginAt: userData.lastLoginAt ? new Date(userData.lastLoginAt) : null
            };
            
            // Convert rest days to properly typed Shift objects
            const restDays: Shift[] = restDaysData.map(shift => ({
              id: shift.id,
              userId: shift.userId,
              date: new Date(shift.date),
              shiftType: (shift.shiftType as "day" | "night" | "rest_day" | "available_off_day" | "annual_leave"),
              startTime: shift.startTime || "",
              endTime: shift.endTime || "",
              location: shift.location || "",
              isProtected: !!shift.isProtected,
              notes: shift.notes || "",
              restDayShiftInterest: shift.restDayShiftInterest || false
            }));

            // Convert seeking coverage shifts to properly typed Shift objects
            const seekingCoverageShifts: Shift[] = (item.seekingCoverageShifts || []).map((shift: any) => ({
              id: shift.id,
              userId: shift.userId,
              date: new Date(shift.date),
              shiftType: (shift.shiftType as "seeking_coverage"),
              startTime: shift.startTime || "",
              endTime: shift.endTime || "",
              location: shift.location || "",
              isProtected: !!shift.isProtected,
              notes: shift.notes || "",
              restDayShiftInterest: shift.restDayShiftInterest || false
            }));
            
            formattedData.push({
              clinician,
              restDays,
              seekingCoverageShifts
            });
            
            console.log(`Successfully processed user: ${clinician.firstName} ${clinician.lastName} with ${restDays.length} rest days`);
          } catch (err) {
            console.error("Error formatting user data:", err, item);
          }
        }
        
        console.log(`Successfully formatted ${formattedData.length} real users with rest days`);
        setClinicianWithRestDays(formattedData);
        setFilteredClinicianList(formattedData);
        
        // Log information about rest days for debugging
        formattedData.forEach(data => {
          console.log(`User ${data.clinician.firstName} ${data.clinician.lastName} has ${data.restDays.length} rest days`);
          data.restDays.forEach(shift => {
            console.log(`  - Rest day on ${new Date(shift.date).toLocaleDateString()}`);
          });
        });
      } else {
        console.log("No clinician data available from database:", clinicianData);
        setClinicianWithRestDays([]);
        setFilteredClinicianList([]);
      }
    } catch (error) {
      console.error("Error processing clinician data:", error);
      toast({
        title: "Error",
        description: "There was a problem loading user data. Please try again.",
        variant: "destructive"
      });
      setClinicianWithRestDays([]);
      setFilteredClinicianList([]);
    }
  }, [clinicianData, toast]);
  
  // The isLoadingShifts state is no longer needed since shifts are loaded with users
  const isLoadingShifts = false;
  
  // Filter clinicians by date range
  useEffect(() => {
    if (!dateRange || !dateRange.from) {
      // If no date range is selected, show all clinicians with rest days
      setFilteredClinicianList(cliniciansWithRestDays);
      return;
    }
    
    console.log("Filtering clinicians by date range:", dateRange);
    console.log("Total clinicians before filtering:", cliniciansWithRestDays.length);
    
    // Count and log rest days to help with debugging
    let totalRestDays = 0;
    cliniciansWithRestDays.forEach(item => {
      totalRestDays += item.restDays.length;
      console.log(`User ${item.clinician.firstName} ${item.clinician.lastName} has ${item.restDays.length} rest days`);
      
      // Log each rest day date for this user
      item.restDays.forEach(restDay => {
        const restDate = new Date(restDay.date);
        console.log(`  - Rest day on ${restDate.toLocaleDateString()} (${restDay.shiftType})`);
      });
    });
    console.log(`Total rest days across all users: ${totalRestDays}`);
    
    // Show all clinicians regardless of date filter - temporary fix to debug the empty results
    setFilteredClinicianList(cliniciansWithRestDays);
    
    // Uncomment original filtering once you can see valid user data:
    /*
    // Filter to clinicians who have rest days within the selected date range
    const filtered = cliniciansWithRestDays.filter(item => {
      return item.restDays.some(restDay => {
        const restDate = new Date(restDay.date);
        
        // If only start date is selected
        if (dateRange.from && !dateRange.to) {
          return isSameDay(restDate, dateRange.from);
        }
        
        // If date range is selected
        if (dateRange.from && dateRange.to) {
          return isWithinInterval(restDate, {
            start: dateRange.from,
            end: dateRange.to
          });
        }
        
        return false;
      });
    });
    
    setFilteredClinicianList(filtered);
    */
  }, [dateRange, cliniciansWithRestDays]);

  // Get status badge color and text based on swap urgency or activelySeekingSwaps
  const getStatusInfo = (user: any) => {
    // Default status - used if user object is malformed or no status info available
    const defaultStatus = { 
      color: "bg-red-100 text-red-800 border-red-200", 
      text: "Not seeking swaps",
      indicator: "bg-red-500" 
    };

    // Safety check - if user is undefined, return default status
    if (!user) {
      return defaultStatus;
    }

    // First check for swap urgency (newer field)
    if (user.swapUrgency) {
      if (user.swapUrgency === "urgent") {
        return { 
          color: "bg-green-100 text-green-800 border-green-200", 
          text: "Urgent - Actively seeking swaps",
          indicator: "bg-green-500" 
        };
      } else if (user.swapUrgency === "normal") {
        return { 
          color: "bg-orange-100 text-orange-800 border-orange-200", 
          text: "Open to swaps",
          indicator: "bg-orange-400" 
        };
      } else if (user.swapUrgency === "none") {
        return defaultStatus;
      }
    }
    
    // Fall back to the activelySeekingSwaps boolean if swapUrgency isn't set
    return user.activelySeekingSwaps ? 
      { 
        color: "bg-green-100 text-green-800 border-green-200", 
        text: "Actively seeking swaps",
        indicator: "bg-green-500" 
      } : defaultStatus;
  };

  // Get initials for avatar with safety checks
  const getInitials = (firstName?: string, lastName?: string) => {
    const firstInitial = firstName && firstName.length > 0 ? firstName[0] : '';
    const lastInitial = lastName && lastName.length > 0 ? lastName[0] : '';
    return (firstInitial + lastInitial).toUpperCase() || 'U'; // U for Unknown if no initials
  };
  
  // Selected rest day for swap
  const [selectedRestDay, setSelectedRestDay] = useState<Shift | null>(null);
  

  
  const handleCloseConfirmationDialog = () => {
    setShowConfirmationDialog(false);
    setSelectedClinician(null);
    setSelectedClinicianData(null);
    setRestDayAvailability(null);
    setSelectedRestDay(null);
  };
  
  // Store selected clinician data for the dialog
  const [selectedClinicianData, setSelectedClinicianData] = useState<ClinicianWithRestDays | null>(null);

  // Called when a clinician's Request Swap button is clicked
  const handleRequestSwap = async (clinician: User, restDay: Shift) => {
    // Find the clinician in our data structure
    const clinicianData = cliniciansWithRestDays.find(c => c.clinician.id === clinician.id);
    
    if (!clinicianData) {
      toast({
        title: "Error",
        description: "Could not find clinician data",
        variant: "destructive"
      });
      return;
    }
    
    // Set the selected rest day and clinician
    setSelectedRestDay(restDay);
    setSelectedClinician(clinician);
    setSelectedClinicianData(clinicianData);
    
    // Create availability from rest day
    const availability: Availability = {
      id: 0, // Will be assigned by the server
      userId: clinician.id,
      date: new Date(restDay.date),
      status: "available"
    };
    setRestDayAvailability(availability);
    
    toast({
      title: "Rest day selected",
      description: `Selected ${format(new Date(restDay.date), 'EEEE, MMMM do, yyyy')}`,
    });
    
    // Show confirmation dialog
    setShowConfirmationDialog(true);
  };

  return (
    <>
      <Card className="w-full">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Clinicians at {hub}</CardTitle>
              <CardDescription>
                View clinicians or use the Auto Match Finder
              </CardDescription>
            </div>
            <div className="flex space-x-2">
              <Button 
                variant="outline" 
                onClick={onBack}
              >
                Back to Hubs
              </Button>
            </div>
          </div>
        </CardHeader>
        
        {/* Date filter for rest days */}
        <div className="px-6 pb-4">
          <div className="p-4 border rounded-lg bg-gray-50">
            <div className="flex flex-col md:flex-row items-start gap-4">
              <div className="w-full md:w-auto">
                <h3 className="text-sm font-medium mb-2 flex items-center">
                  <CalendarRange className="w-4 h-4 mr-1" /> 
                  Filter by Date Range
                </h3>
                <CalendarComponent
                  mode="range"
                  selected={dateRange}
                  onSelect={setDateRange}
                  className="border rounded-md bg-white"
                  numberOfMonths={2}
                />
              </div>
              
              <div className="w-full md:w-auto flex-1">
                {dateRange?.from ? (
                  <div className="h-full flex flex-col justify-between">
                    <div className="p-3 bg-green-50 rounded-md border border-green-200">
                      <p className="font-medium text-sm flex items-center">
                        <CalendarRange className="w-4 h-4 mr-1" />
                        Date Range Selected
                      </p>
                      <div className="my-2">
                        <p className="text-green-700 font-medium">
                          From: {format(dateRange.from, 'EEE, MMM do, yyyy')}
                        </p>
                        {dateRange.to && (
                          <p className="text-green-700 font-medium">
                            To: {format(dateRange.to, 'EEE, MMM do, yyyy')}
                          </p>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 mt-2">
                        Showing {filteredClinicianList.length} clinicians with rest days in selected range
                      </p>
                    </div>
                    <Button 
                      variant="outline" 
                      onClick={() => setDateRange(undefined)}
                      className="mt-2"
                    >
                      Show All Rest Days
                    </Button>
                  </div>
                ) : (
                  <div className="h-full flex items-center justify-center p-4 border rounded-md bg-white">
                    <p className="text-center text-gray-500">
                      Select a date range to filter clinicians with rest days within that period
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        

        
        <CardContent>
          {isLoadingClinicians || isLoadingShifts ? (
            <div className="flex justify-center items-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <span className="ml-2">Loading clinicians and shift data...</span>
            </div>
          ) : filteredClinicianList.length > 0 ? (
            <ScrollArea className="h-[500px]">
              <div className="space-y-5">
                {filteredClinicianList.map(({ clinician, restDays, seekingCoverageShifts }) => {
                  const statusInfo = getStatusInfo(clinician);
                  
                  return (
                    <div 
                      key={clinician.id}
                      className="p-4 border rounded-lg hover:bg-gray-50"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center space-x-4">
                          <div className="relative">
                            <Avatar className="h-12 w-12">
                              <AvatarFallback>{getInitials(clinician.firstName, clinician.lastName)}</AvatarFallback>
                            </Avatar>
                            <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ${statusInfo.indicator} border-2 border-white`}></span>
                          </div>
                          <div>
                            <h4 className="font-medium">{clinician.firstName} {clinician.lastName}</h4>
                            <div className="flex items-center space-x-2 text-sm text-gray-500">
                              <span className="capitalize">{clinician.clinicalGrade?.replace('_', ' ')}</span>
                              <span>•</span>
                              <span>{hub}</span>
                            </div>
                            <Badge variant="outline" className={`mt-1 ${statusInfo.color}`}>
                              {statusInfo.text}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      
                      {/* Seeking Coverage Shifts Section */}
                      {seekingCoverageShifts && seekingCoverageShifts.length > 0 && (
                        <div className="mt-3">
                          <div className="text-sm font-medium mb-2 flex items-center">
                            <span className="text-orange-600 font-semibold">Seeking Coverage:</span>
                            <span className="ml-2 text-gray-500">({seekingCoverageShifts.length})</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 mb-4">
                            {seekingCoverageShifts.map((shift: any) => (
                              <div 
                                key={shift.id}
                                className="border border-orange-200 bg-orange-50 rounded-lg p-2"
                              >
                                <div className="font-medium text-orange-700">
                                  {format(new Date(shift.date), 'EEE, MMM d, yyyy')}
                                </div>
                                <div className="text-xs text-orange-600">
                                  {shift.startTime && shift.endTime 
                                    ? `${shift.startTime} - ${shift.endTime}`
                                    : "Time TBD"
                                  }
                                </div>
                                {shift.location && (
                                  <div className="text-xs text-gray-600 mt-1">
                                    {shift.location}
                                  </div>
                                )}
                                {shift.notes && (
                                  <div className="text-xs text-gray-600 mt-1 italic">
                                    {shift.notes}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Available Rest Days Section */}
                      <div className="mt-3">
                        <div className="text-sm font-medium mb-2 flex items-center justify-between">
                          <div className="flex items-center">
                            <Calendar className="h-4 w-4 mr-1 text-green-600" />
                            <span>Available Off Days</span> 
                            <span className="ml-2 text-gray-500">({restDays.length})</span>
                          </div>
                          {restDays.length > 0 && (
                            <div className="flex items-center text-xs text-gray-500">
                              <span className="mr-2">★ = Available for swaps</span>
                            </div>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                          {restDays.map(restDay => (
                            <Button 
                              key={restDay.id}
                              variant="outline" 
                              className={`text-left justify-start p-2 h-auto relative ${
                                restDay.shiftType === 'available_off_day'
                                  ? 'border-green-300 bg-green-50 hover:bg-green-100' 
                                  : 'border-gray-200 bg-gray-50 hover:bg-gray-100'
                              }`}
                              onClick={() => handleRequestSwap(clinician, restDay)}
                            >
                              <div className="flex items-center justify-between w-full">
                                <div>
                                  <div className={`font-medium ${
                                    restDay.shiftType === 'available_off_day' ? 'text-green-700' : 'text-gray-600'
                                  }`}>
                                    {format(new Date(restDay.date), 'EEE, MMM d')}
                                  </div>
                                  <div className="text-xs text-gray-500">
                                    {format(new Date(restDay.date), 'yyyy')}
                                    {restDay.shiftType === 'available_off_day' && (
                                      <span className="ml-1 text-green-600">• Available</span>
                                    )}
                                  </div>
                                </div>
                                {restDay.shiftType === 'available_off_day' && (
                                  <div className="text-xs text-green-600 font-medium">
                                    ★
                                  </div>
                                )}
                              </div>
                            </Button>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          ) : (
            <div className="text-center py-12 border rounded-lg">
              <UserX className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <h3 className="text-lg font-medium text-gray-900">No clinicians found</h3>
              {dateRange?.from ? (
                <>
                  <p className="text-gray-500 mt-1">
                    No clinicians found with rest days in the selected date range at {hub === "All Hubs" ? "any hub" : hub}
                  </p>
                  <div className="flex flex-col gap-2 mt-4">
                    <div className="flex justify-center gap-3">
                      <Button 
                        variant="outline"
                        onClick={() => setDateRange(undefined)}
                      >
                        Clear Date Filter
                      </Button>
                    </div>
                    <p className="text-sm text-gray-500 mt-2">
                      Try expanding your date range or selecting a different hub to find more clinicians.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-gray-500 mt-1">
                    {hub === "All Hubs" 
                      ? "No clinicians with available rest days found across all hubs who match your clinical grade and are accepting swap requests"
                      : `No clinicians with available rest days found at ${hub} who match your clinical grade and are accepting swap requests`
                    }
                  </p>
                  <div className="flex flex-col gap-2 mt-4">
                    <p className="text-sm text-gray-500 mt-1">
                      {hub === "All Hubs" 
                        ? "Try selecting a specific hub or ensure clinicians have added rest days to their calendars and set their swap urgency preferences."
                        : "Try selecting 'All Hubs' to expand your search, or ensure clinicians at this hub have added rest days to their calendars and set their swap urgency preferences."
                      }
                    </p>
                  </div>
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>
      

      
      {/* The new swap confirmation dialog */}
      <SwapConfirmationDialog
        isOpen={showConfirmationDialog}
        onClose={handleCloseConfirmationDialog}
        selectedUser={selectedClinician}
        restDayAvailability={restDayAvailability}
        selectedRestDay={selectedRestDay}
        shiftId={selectedShiftId || (selectedRestDay?.id ?? undefined)}
        seekingCoverageShifts={selectedClinicianData?.seekingCoverageShifts || []}
      />
    </>
  );
}