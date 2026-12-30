import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { User, Availability, Shift } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Loader2, UserCheck, Search, Calendar, UserX, Filter, CalendarRange, Users, ChevronDown, ChevronUp, CheckCircle, Eye, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";

import { SwapConfirmationDialog } from "./swap-confirmation-dialog";
import CoverageRequired from "./coverage-required";
import UserAvailabilitySidebar from "./user-availability-sidebar";
import { format, isSameDay, isWithinInterval, parseISO, addDays } from "date-fns";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { DateRange } from "react-day-picker";
import { Label } from "@/components/ui/label";
import { useSwapMatching } from "@/hooks/use-swap-matching";
import { formatDay } from "./swap-sections";
import { useAuth } from "@/hooks/use-auth";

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
  selectedResponderShiftIds: number[];
  selectedResponderShiftDates: string[];
}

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
  const { user: currentUser } = useAuth();

  const [showConfirmationDialog, setShowConfirmationDialog] = useState(false);
  const [selectedClinician, setSelectedClinician] = useState<User | null>(null);
  const [restDayAvailability, setRestDayAvailability] = useState<Availability | null>(null);
  const [cliniciansWithRestDays, setClinicianWithRestDays] = useState<ClinicianWithRestDays[]>([]);
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [filteredClinicianList, setFilteredClinicianList] = useState<ClinicianWithRestDays[]>([]);
  const [displayMode, setDisplayMode] = useState<'banner' | 'all' | 'filtered'>('banner');
  const [showDateFilter, setShowDateFilter] = useState(false);
  const [showMyAvailability, setShowMyAvailability] = useState(false);
  const [expandedCards, setExpandedCards] = useState<Set<number>>(new Set());
  const [collapsedSeekingCoverage, setCollapsedSeekingCoverage] = useState<Set<number>>(new Set());
  const [collapsedOffDays, setCollapsedOffDays] = useState<Set<number>>(new Set());
  const [showNotAvailableUsers, setShowNotAvailableUsers] = useState(false);
  const { getMyDay, getClash } = useSwapMatching();
  const [shownOtherDays, setShownOtherDays] = useState<Set<number>>(new Set());
  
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

  // Create a Map of requester (user_id + date) combinations that have agreed swaps
  // This filters seeking coverage shifts by matching user and date
  const agreedRequesterDates = useMemo(() => {
    const dates = new Map<string, boolean>();
    agreedSwaps.forEach(swap => {
      if (swap.requesterShiftDate && swap.requesterShiftUserId) {
        const dateKey = `${swap.requesterShiftUserId}-${swap.requesterShiftDate.split('T')[0]}`;
        dates.set(dateKey, true);
        console.log("Adding agreed requester date key:", dateKey);
      }
    });
    return dates;
  }, [agreedSwaps]);

  // Create a Map of responder (user_id + date) combinations that have agreed swaps
  // This filters rest days by matching user and date
  const agreedResponderDates = useMemo(() => {
    const dates = new Map<string, boolean>();
    agreedSwaps.forEach(swap => {
      if (swap.responderRestDayDate && swap.responderId) {
        const dateKey = `${swap.responderId}-${swap.responderRestDayDate.split('T')[0]}`;
        dates.set(dateKey, true);
        console.log("Adding agreed responder rest day key:", dateKey);
      }
    });
    return dates;
  }, [agreedSwaps]);

  // Create a Map for responder's seeking coverage shifts that are part of agreed swaps
  // These are the shifts the requester agreed to help cover
  const agreedResponderSeekingCoverageDates = useMemo(() => {
    const dates = new Map<string, boolean>();
    agreedSwaps.forEach(swap => {
      if (swap.selectedResponderShiftDates && swap.selectedResponderShiftDates.length > 0 && swap.responderId) {
        swap.selectedResponderShiftDates.forEach(shiftDate => {
          const dateKey = `${swap.responderId}-${new Date(shiftDate).toISOString().split('T')[0]}`;
          dates.set(dateKey, true);
          console.log("Adding agreed responder seeking coverage key:", dateKey);
        });
      }
    });
    return dates;
  }, [agreedSwaps]);

  // Create a Map for requester's rest days that match the responder's seeking coverage dates
  // These are the rest days the requester is offering in the swap
  const agreedRequesterRestDates = useMemo(() => {
    const dates = new Map<string, boolean>();
    agreedSwaps.forEach(swap => {
      if (swap.selectedResponderShiftDates && swap.selectedResponderShiftDates.length > 0 && swap.requesterId) {
        swap.selectedResponderShiftDates.forEach(shiftDate => {
          const dateKey = `${swap.requesterId}-${new Date(shiftDate).toISOString().split('T')[0]}`;
          dates.set(dateKey, true);
          console.log("Adding agreed requester rest day key:", dateKey);
        });
      }
    });
    return dates;
  }, [agreedSwaps]);

  // Function to toggle card expansion (collapsed by default, click to expand)
  const toggleCardExpansion = (clinicianId: number) => {
    const newExpandedCards = new Set(expandedCards);
    if (newExpandedCards.has(clinicianId)) {
      newExpandedCards.delete(clinicianId);
    } else {
      newExpandedCards.add(clinicianId);
    }
    setExpandedCards(newExpandedCards);
  };
  
  // Fetch users with "not available" status for visibility
  interface NotAvailableUser {
    id: number;
    firstName: string;
    lastName: string;
    clinicalGrade: string;
    hub: string;
    swapUrgency: string;
  }
  
  const { data: notAvailableUsers = [] } = useQuery<NotAvailableUser[]>({
    queryKey: ['/api/users/not-available', hub],
    queryFn: async () => {
      try {
        const res = await apiRequest("GET", `/api/users/not-available/${encodeURIComponent(hub)}`);
        return await res.json();
      } catch (error) {
        console.error("Error fetching not available users:", error);
        return [];
      }
    }
  });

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
          console.log(`Fetching real users for hub: ${hub} with date range: ${dateRange?.from?.toLocaleDateString()} - ${dateRange?.to?.toLocaleDateString()}`);
        } else {
          console.log(`Fetching real users for hub: ${hub} without date filter (for clinician list only)`);
        }
        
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
          
          // Frontend safety filter: exclude the current logged-in user
          if (currentUser && userData.id === currentUser.id) {
            console.log("Excluding current user from clinician listing:", userData.firstName, userData.lastName);
            continue;
          }
          
          try {
            // Create a properly typed User object from API response
            const clinician: User = {
              id: userData.id || 0,
              firstName: userData.firstName || '',
              lastName: userData.lastName || '',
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
              shiftType: (shift.shiftType as "day" | "night" | "rest_day" | "annual_leave"),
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
  
  // Filter clinicians by urgent swap status and date range
  useEffect(() => {
    let resultClinicians;
    
    // If date range is selected, show ALL active clinicians with availability within that range
    if (dateRange?.from && dateRange?.to) {
      setDisplayMode('filtered');
      console.log("Filtering ALL active clinicians by date range:", dateRange);
      
      const dateRangeStart = new Date(dateRange.from);
      const dateRangeEnd = new Date(dateRange.to);
      
      // Start with all active clinicians (not just urgent)
      const activeClinicians = cliniciansWithRestDays.filter(item => {
        return item.clinician.swapUrgency === "urgent" || 
               item.clinician.activelySeekingSwaps;
      });
      
      // Filter to only show clinicians who have rest days OR seeking coverage shifts within the date range
      const cliniciansWithAvailabilityInRange = activeClinicians.filter(item => {
        // Check if they have rest days within the date range
        const hasRestDaysInRange = item.restDays.some(restDay => {
          const restDate = new Date(restDay.date);
          return restDate >= dateRangeStart && restDate <= dateRangeEnd;
        });
        
        // Check if they have seeking coverage shifts within the date range
        const hasSeekingCoverageInRange = item.seekingCoverageShifts.some(shift => {
          const shiftDate = new Date(shift.date);
          return shiftDate >= dateRangeStart && shiftDate <= dateRangeEnd;
        });
        
        return hasRestDaysInRange || hasSeekingCoverageInRange;
      });
      
      console.log(`Filtered ${activeClinicians.length} active clinicians to ${cliniciansWithAvailabilityInRange.length} with availability in date range`);
      resultClinicians = cliniciansWithAvailabilityInRange;
      
      // Count and log rest days to help with debugging
      let totalRestDays = 0;
      resultClinicians.forEach(item => {
        const restDaysInRange = item.restDays.filter(restDay => {
          const restDate = new Date(restDay.date);
          return restDate >= dateRangeStart && restDate <= dateRangeEnd;
        });
        totalRestDays += restDaysInRange.length;
        console.log(`User ${item.clinician.firstName} ${item.clinician.lastName} has ${restDaysInRange.length} rest days in selected range`);
        
        // Log each rest day date for this user within range
        restDaysInRange.forEach(restDay => {
          const restDate = new Date(restDay.date);
          console.log(`  - Rest day on ${restDate.toLocaleDateString()} (${restDay.shiftType})`);
        });
      });
      console.log(`Total rest days within date range: ${totalRestDays}`);
    } else {
      // When no date range is selected, show only urgent clinicians (for banner mode)
      const urgentClinicians = cliniciansWithRestDays.filter(item => {
        return item.clinician.swapUrgency === "urgent";
      });
      
      console.log(`Filtered ${cliniciansWithRestDays.length} total clinicians to ${urgentClinicians.length} with urgent swap status`);
      resultClinicians = urgentClinicians;
      
      if (displayMode === 'filtered') {
        // Reset to banner mode when date range is cleared
        setDisplayMode('banner');
      }
    }
    
    // Show filtered clinicians
    setFilteredClinicianList(resultClinicians);
  }, [dateRange, cliniciansWithRestDays, displayMode]);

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
    
    // Show confirmation dialog
    setShowConfirmationDialog(true);
  };

  return (
    <>
      <div className="w-full">
        {/* Main content area */}
        <div className="w-full">
          <Card className="w-full">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Clinicians at {hub}</CardTitle>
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
        <div className="px-6 pb-4" data-testid="date-filter">
          <div className="p-4 border rounded-lg bg-gray-50">
            <div className="flex flex-col gap-4">
              {/* Toggle button for mobile */}
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium flex items-center">
                  <CalendarRange className="w-4 h-4 mr-1" /> 
                  Filter by Date Range
                </h3>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowDateFilter(!showDateFilter)}
                  className="flex items-center"
                >
                  {showDateFilter ? (
                    <>
                      <Calendar className="w-4 h-4 mr-1" />
                      Hide Calendar
                    </>
                  ) : (
                    <>
                      <Calendar className="w-4 h-4 mr-1" />
                      Show Calendar
                    </>
                  )}
                </Button>
              </div>

              {/* Collapsible calendar section */}
              {showDateFilter && (
                <div className="flex flex-col md:flex-row items-start gap-4">
                  <div className="w-full md:w-auto">
                    <CalendarComponent
                      mode="range"
                      selected={dateRange}
                      onSelect={setDateRange}
                      className="border rounded-md bg-white"
                      numberOfMonths={typeof window !== 'undefined' && window.innerWidth < 768 ? 1 : 2}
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
                            Showing {filteredClinicianList.length} clinicians with Available off days in selected range
                          </p>
                        </div>
                        <Button 
                          variant="outline" 
                          onClick={() => setDateRange(undefined)}
                          className="mt-2"
                        >
                          Reset filter by date range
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
              )}
            </div>
          </div>
        </div>

        {/* My Availability toggle section */}
        {currentUser && (
          <div className="px-6 pb-4">
            <div className="p-4 border rounded-lg bg-gray-50">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium flex items-center">
                  <Calendar className="w-4 h-4 mr-1" />
                  My Availability
                </h3>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowMyAvailability(!showMyAvailability)}
                  className="flex items-center"
                >
                  {showMyAvailability ? (
                    <>
                      <UserCheck className="w-4 h-4 mr-1" />
                      Hide Availability
                    </>
                  ) : (
                    <>
                      <UserCheck className="w-4 h-4 mr-1" />
                      Show Availability
                    </>
                  )}
                </Button>
              </div>

              {/* Collapsible availability section */}
              {showMyAvailability && (
                <div className="border rounded-lg bg-white">
                  <UserAvailabilitySidebar userId={currentUser.id} />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Not Available for Swaps section - shows users signed up but not seeking swaps */}
        {notAvailableUsers.length > 0 && (
          <div className="px-6 pb-4">
            <div className="p-4 border rounded-lg bg-gray-50">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-medium flex items-center">
                  <Eye className="w-4 h-4 mr-1 text-gray-500" />
                  Other Registered Clinicians ({notAvailableUsers.length})
                </h3>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowNotAvailableUsers(!showNotAvailableUsers)}
                  className="flex items-center"
                >
                  {showNotAvailableUsers ? "Hide" : "Show"}
                </Button>
              </div>
              <p className="text-xs text-gray-500 mb-2">
                Clinicians who have signed up but are not currently seeking swaps
              </p>

              {/* Collapsible list of not available users */}
              {showNotAvailableUsers && (
                <div className="border rounded-lg bg-white p-3">
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                    {notAvailableUsers.map((user) => (
                      <div 
                        key={user.id}
                        className="flex items-center space-x-2 p-2 bg-gray-50 rounded border border-gray-200"
                      >
                        <div className="relative">
                          <Avatar className="h-6 w-6">
                            <AvatarFallback className="text-xs bg-gray-200 text-gray-600">
                              {(user.firstName?.[0] || '') + (user.lastName?.[0] || '')}
                            </AvatarFallback>
                          </Avatar>
                          <span className="absolute bottom-0 right-0 w-2 h-2 bg-red-500 rounded-full border border-white"></span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium truncate">
                            {user.firstName} {user.lastName}
                          </p>
                          <p className="text-xs text-gray-500 capitalize truncate">
                            {user.clinicalGrade?.replace('_', ' ')}
                          </p>
                          <p className="text-xs text-gray-400 truncate">
                            {user.hub}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <CardContent>
          {isLoadingClinicians || isLoadingShifts ? (
            <div className="flex justify-center items-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <span className="ml-2">Loading clinicians and shift data...</span>
            </div>
          ) : displayMode === 'banner' ? (
            // Banner mode - show count and options
            <div className="space-y-4">
              {/* Banner with clinician count */}
              <div className="text-center py-4 border rounded-lg bg-gradient-to-r from-blue-50 to-indigo-50">
                <div className="flex justify-center items-center mb-2">
                  <Users className="h-5 w-5 text-blue-600 mr-2" />
                  <h3 className="text-base md:text-lg font-semibold text-gray-900">
                    {filteredClinicianList.length} clinicians currently looking for swaps
                  </h3>
                </div>
                <p className="text-gray-600 text-xs md:text-sm">
                  {hub === "All Hubs" ? "Across all hubs" : `At ${hub}`}
                </p>
              </div>
              
              {/* Two options */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* View All Active Users */}
                <Card className="cursor-pointer hover:shadow-lg transition-shadow" 
                      onClick={() => setDisplayMode('all')}>
                  <CardHeader className="text-center pb-2">
                    <UserCheck className="h-6 w-6 text-green-600 mx-auto mb-2" />
                    <CardTitle className="text-sm md:text-base">View All Active Users</CardTitle>
                    <CardDescription className="text-xs md:text-sm">
                      Display the complete list of clinicians currently seeking swaps
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-center pt-2">
                    <Button className="w-full text-xs md:text-sm" size="sm">
                      Show All {filteredClinicianList.length} Clinicians
                    </Button>
                  </CardContent>
                </Card>
                
                {/* Search by Date Range */}
                <Card className="cursor-pointer hover:shadow-lg transition-shadow" 
                      onClick={() => {
                        // Show date filter and scroll to it
                        setShowDateFilter(true);
                        setTimeout(() => {
                          const dateFilterElement = document.querySelector('[data-testid="date-filter"]');
                          if (dateFilterElement) {
                            dateFilterElement.scrollIntoView({ behavior: 'smooth' });
                          }
                        }, 100);
                      }}>
                  <CardHeader className="text-center pb-2">
                    <CalendarRange className="h-6 w-6 text-blue-600 mx-auto mb-2" />
                    <CardTitle className="text-sm md:text-base">Search by Date Range</CardTitle>
                    <CardDescription className="text-xs md:text-sm">
                      Filter clinicians by selecting a specific date range for matches
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-center pt-2">
                    <Button variant="outline" className="w-full text-xs md:text-sm" size="sm">
                      Select Date Range
                    </Button>
                  </CardContent>
                </Card>
              </div>
              
              {filteredClinicianList.length === 0 && (
                <div className="text-center py-8 border rounded-lg bg-gray-50">
                  <UserX className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                  <h3 className="text-lg font-medium text-gray-900">No clinicians currently seeking swaps</h3>
                  <p className="text-gray-500 mt-1">
                    {hub === "All Hubs" 
                      ? "No active clinicians found across all hubs who are currently seeking swaps"
                      : `No active clinicians found at ${hub} who are currently seeking swaps`
                    }
                  </p>
                </div>
              )}
            </div>
          ) : (displayMode === 'all' || displayMode === 'filtered') && filteredClinicianList.length > 0 ? (
            <>
              {/* Show Back to Overview button when in 'all' mode */}
              {displayMode === 'all' && (
                <div className="mb-4 flex items-center justify-between">
                  <Button 
                    variant="outline" 
                    onClick={() => setDisplayMode('banner')}
                    className="flex items-center"
                  >
                    ← Back to Overview
                  </Button>
                  <div className="p-2 bg-blue-50 border border-blue-200 rounded-lg">
                    <p className="text-sm text-blue-700">
                      <Filter className="inline w-4 h-4 mr-1" />
                      Use the date range filter above to view available shifts
                    </p>
                  </div>
                </div>
              )}
              
              <ScrollArea className="h-[500px]">
                <div className="space-y-1.5">
                {filteredClinicianList.map(({ clinician, restDays, seekingCoverageShifts }) => {
                  const statusInfo = getStatusInfo(clinician);
                  const isExpanded = expandedCards.has(clinician.id);
                  // Leave out off days already used in an agreed swap, either to cover someone or in return for cover
                  const availableRestDays = restDays.filter(restDay => {
                    const dateKey = `${clinician.id}-${new Date(restDay.date).toISOString().split('T')[0]}`;
                    return !agreedResponderDates.has(dateKey) && !agreedRequesterRestDates.has(dateKey);
                  });
                  // Only days when the current user has a shift to give away can lead to a swap
                  const days = availableRestDays.map(restDay => ({ restDay, myShifts: getMyDay(restDay.date).offerable }));
                  const matchingDays = days.filter(day => day.myShifts.length > 0);
                  const otherDays = days.filter(day => day.myShifts.length === 0);
                  
                  return (
                    <div 
                      key={clinician.id}
                      className="border rounded hover:bg-gray-50"
                    >
                      {/* Clickable header - compact */}
                      <div 
                        className="px-3 py-2 cursor-pointer flex items-center justify-between"
                        onClick={() => toggleCardExpansion(clinician.id)}
                      >
                        <div className="flex items-center space-x-3">
                          <div className="relative">
                            <Avatar className="h-8 w-8">
                              <AvatarFallback className="text-xs">{getInitials(clinician.firstName, clinician.lastName)}</AvatarFallback>
                            </Avatar>
                            <span className={`absolute bottom-0 right-0 h-2 w-2 rounded-full ${statusInfo.indicator} border border-white`}></span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-col gap-1">
                              <h4 className="text-sm font-medium leading-tight">{clinician.firstName} {clinician.lastName}</h4>
                              <Badge variant="outline" className={`text-xs px-1.5 py-0.5 w-fit ${statusInfo.color}`}>
                                {statusInfo.text}
                              </Badge>
                            </div>
                            <div className="flex items-center space-x-1 text-xs text-gray-500 leading-tight mt-1">
                              <span className="capitalize">{clinician.clinicalGrade?.replace('_', ' ')}</span>
                              <span>•</span>
                              <span className="truncate">{clinician.hub}</span>
                            </div>
                            {matchingDays.length > 0 && (
                              <p className="mt-1 flex items-center text-xs font-medium text-green-700">
                                <Check className="h-3 w-3 mr-1" aria-hidden="true" />
                                Can cover you on {matchingDays.length} {matchingDays.length === 1 ? "day" : "days"}
                              </p>
                            )}
                          </div>
                        </div>
                        {/* Expand/collapse icon */}
                        <div className="flex items-center space-x-1 text-gray-400 flex-shrink-0">
                          <span className="text-xs text-gray-500 hidden md:inline">
                            {isExpanded ? 'Hide' : 'Show'}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </div>
                      </div>
                      
                      {/* Collapsible content - show when expanded */}
                      {isExpanded && (
                        <div className="px-3 pb-3 border-t border-gray-100">
                          {/* Seeking Coverage Shifts Section */}
                          <div className="mt-2">
                            {(() => {
                              // Filter out seeking coverage shifts that are part of agreed swaps (by user + date)
                              // Check both: as requester (their own seeking coverage) AND as responder (their coverage someone else agreed to help with)
                              const availableSeekingCoverageShifts = (seekingCoverageShifts || []).filter((shift: any) => {
                                const shiftDate = new Date(shift.date).toISOString().split('T')[0];
                                const dateKey = `${clinician.id}-${shiftDate}`;
                                const isAgreedAsRequester = agreedRequesterDates.has(dateKey);
                                const isAgreedAsResponder = agreedResponderSeekingCoverageDates.has(dateKey);
                                const isAgreed = isAgreedAsRequester || isAgreedAsResponder;
                                console.log(`Seeking coverage shift ${shift.id} for user ${clinician.id} on ${shiftDate}: asRequester=${isAgreedAsRequester}, asResponder=${isAgreedAsResponder}`);
                                return !isAgreed;
                              });
                              
                              const isSeekingCoverageCollapsed = collapsedSeekingCoverage.has(clinician.id);
                              return (
                                <>
                                  <button 
                                    className="w-full text-sm font-medium mb-1 flex items-center justify-between hover:bg-orange-50 rounded p-1 -ml-1"
                                    onClick={() => {
                                      setCollapsedSeekingCoverage(prev => {
                                        const newSet = new Set(prev);
                                        if (newSet.has(clinician.id)) {
                                          newSet.delete(clinician.id);
                                        } else {
                                          newSet.add(clinician.id);
                                        }
                                        return newSet;
                                      });
                                    }}
                                  >
                                    <div className="flex items-center">
                                      <span className="text-orange-700 font-semibold">Shifts {clinician.firstName} needs covered</span>
                                      <span className="ml-1 text-gray-500">({availableSeekingCoverageShifts.length})</span>
                                    </div>
                                    {isSeekingCoverageCollapsed ? (
                                      <ChevronDown className="h-4 w-4 text-gray-500" />
                                    ) : (
                                      <ChevronUp className="h-4 w-4 text-gray-500" />
                                    )}
                                  </button>
                                  {!isSeekingCoverageCollapsed && (
                                    availableSeekingCoverageShifts.length > 0 ? (
                                      <div className="mb-1">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                                          {availableSeekingCoverageShifts.map((shift: any) => {
                                            const clash = getClash(shift.date);
                                            return (
                                            <div 
                                              key={shift.id}
                                              className="border rounded px-2 py-1 text-xs border-orange-200 bg-orange-50"
                                            >
                                              <div className="font-medium text-orange-700">
                                                {formatDay(shift.date)}
                                              </div>
                                              <div className="text-orange-600">
                                                {shift.startTime && shift.endTime 
                                                  ? `${shift.startTime} - ${shift.endTime}`
                                                  : "Time TBD"
                                                }
                                              </div>
                                              {clash ? (
                                                <div className="mt-0.5 text-gray-600">{clash}</div>
                                              ) : (
                                                <div className="mt-0.5 flex items-center font-medium text-green-700">
                                                  <Check className="h-3 w-3 mr-1" aria-hidden="true" />
                                                  You're free this day
                                                </div>
                                              )}
                                            </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="p-2 bg-gray-50 border border-gray-200 rounded">
                                        <p className="text-xs text-gray-600">
                                          No shifts seeking coverage found.
                                        </p>
                                      </div>
                                    )
                                  )}
                                </>
                              );
                            })()}
                          </div>

                          {/* Available Rest Days Section */}
                          <div className="mt-2">
                            {(() => {
                              const showOtherDays = shownOtherDays.has(clinician.id);
                              
                              const isOffDaysCollapsed = collapsedOffDays.has(clinician.id);
                              return (
                                <>
                                  <button 
                                    className="w-full text-sm font-medium mb-1 flex items-center justify-between hover:bg-green-50 rounded p-1 -ml-1"
                                    onClick={() => {
                                      setCollapsedOffDays(prev => {
                                        const newSet = new Set(prev);
                                        if (newSet.has(clinician.id)) {
                                          newSet.delete(clinician.id);
                                        } else {
                                          newSet.add(clinician.id);
                                        }
                                        return newSet;
                                      });
                                    }}
                                  >
                                    <div className="flex items-center">
                                      <Calendar className="h-3.5 w-3.5 mr-1 text-green-600" />
                                      <span className="text-green-800 font-semibold">Days {clinician.firstName} can work for you</span>
                                      <span className="ml-1 text-gray-500">({matchingDays.length})</span>
                                    </div>
                                    {isOffDaysCollapsed ? (
                                      <ChevronDown className="h-4 w-4 text-gray-500" />
                                    ) : (
                                      <ChevronUp className="h-4 w-4 text-gray-500" />
                                    )}
                                  </button>
                                  {!isOffDaysCollapsed && (
                                    availableRestDays.length > 0 ? (
                                      <div className="space-y-2">
                                        {matchingDays.length > 0 ? (
                                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1">
                                            {matchingDays.map(({ restDay, myShifts }) => (
                                              <Button
                                                key={restDay.id}
                                                variant="outline"
                                                className="justify-start whitespace-normal px-2 py-1 h-auto text-left text-xs border-green-300 bg-green-50 hover:bg-green-100"
                                                size="sm"
                                                onClick={() => handleRequestSwap(clinician, restDay)}
                                              >
                                                <div>
                                                  <div className="font-medium text-green-800">{formatDay(restDay.date)}</div>
                                                  <div className="font-normal text-green-700">
                                                    {myShifts.length > 1
                                                      ? `Can cover one of your ${myShifts.length} shifts`
                                                      : myShifts[0].startTime && myShifts[0].endTime
                                                        ? `Can cover your ${myShifts[0].startTime} – ${myShifts[0].endTime}`
                                                        : "Can cover your shift"}
                                                  </div>
                                                </div>
                                              </Button>
                                            ))}
                                          </div>
                                        ) : (
                                          <p className="rounded border border-gray-200 bg-gray-50 p-2 text-xs text-gray-600">
                                            None of {clinician.firstName}'s off days fall on a shift you can swap.
                                          </p>
                                        )}
                                        {otherDays.length > 0 && (
                                          <div>
                                            <button
                                              type="button"
                                              className="text-xs text-gray-600 underline hover:text-gray-900"
                                              aria-expanded={showOtherDays}
                                              onClick={() => setShownOtherDays(prev => {
                                                const next = new Set(prev);
                                                if (!next.delete(clinician.id)) next.add(clinician.id);
                                                return next;
                                              })}
                                            >
                                              {showOtherDays ? "Hide" : "Show"} {otherDays.length} off {otherDays.length === 1 ? "day" : "days"} when you have no shift to swap
                                            </button>
                                            {showOtherDays && (
                                              <p className="mt-1 text-xs text-gray-600">
                                                {otherDays.map(({ restDay }) => formatDay(restDay.date)).join(", ")}
                                              </p>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="p-2 bg-gray-50 border border-gray-200 rounded">
                                        <p className="text-xs text-gray-600">
                                          {seekingCoverageShifts && seekingCoverageShifts.length > 0 
                                            ? "No off days available."
                                            : "Off days shown when seeking coverage."}
                                        </p>
                                      </div>
                                    )
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
                </div>
              </ScrollArea>
            </>
          ) : (
            <div className="text-center py-12 border rounded-lg">
              <UserX className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <h3 className="text-lg font-medium text-gray-900">No clinicians found</h3>
              <p className="text-gray-500 mt-1">
                {hub === "All Hubs" 
                  ? "No active clinicians found across all hubs who match your clinical grade and are accepting swap requests"
                  : `No active clinicians found at ${hub} who match your clinical grade and are accepting swap requests`
                }
              </p>
              <div className="flex flex-col gap-2 mt-4">
                <p className="text-sm text-gray-500 mt-1">
                  {hub === "All Hubs" 
                    ? "Try selecting a specific hub or ensure clinicians have set their swap urgency preferences to 'urgent'."
                    : "Try selecting 'All Hubs' to expand your search, or ensure clinicians at this hub have set their swap urgency preferences to 'urgent'."
                  }
                </p>
              </div>
            </div>
          )}
        </CardContent>
          </Card>
        </div>
      </div>
      
      {/* The new swap confirmation dialog */}
      <SwapConfirmationDialog
        isOpen={showConfirmationDialog}
        onClose={handleCloseConfirmationDialog}
        selectedUser={selectedClinician}
        restDayAvailability={restDayAvailability}
        selectedRestDay={selectedRestDay}
        seekingCoverageShifts={selectedClinicianData?.seekingCoverageShifts || []}
      />
    </>
  );
}