import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { User, Availability } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Loader2, UserCheck, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import AutoMatchFinder from "./auto-match-finder-fixed";
import { SwapConfirmationDialog } from "./swap-confirmation-dialog";

interface ClinicianListingProps {
  hub: string;
  onSelectClinician: (clinicianId: number) => void;
  onBack: () => void;
}

interface ClinicianWithRestDays {
  clinician: User;
  restDays: Shift[];
}

export default function ClinicianListing({
  hub,
  onSelectClinician,
  onBack
}: ClinicianListingProps) {
  const { toast } = useToast();
  const [showAutoMatchFinder, setShowAutoMatchFinder] = useState(false);
  const [showConfirmationDialog, setShowConfirmationDialog] = useState(false);
  const [selectedShiftId, setSelectedShiftId] = useState<number | undefined>(undefined);
  const [selectedClinician, setSelectedClinician] = useState<User | null>(null);
  const [restDayAvailability, setRestDayAvailability] = useState<Availability | null>(null);
  const [cliniciansWithRestDays, setClinicianWithRestDays] = useState<ClinicianWithRestDays[]>([]);
  
  // Fetch clinicians by hub
  const { data: clinicians = [], isLoading: isLoadingClinicians } = useQuery<User[]>({
    queryKey: ['/api/users/hub', hub],
    queryFn: async () => {
      try {
        const res = await apiRequest('GET', `/api/users/hub/${encodeURIComponent(hub)}`, undefined);
        return res.json();
      } catch (error) {
        console.error("Error fetching clinicians:", error);
        return [];
      }
    }
  });
  
  // Filter out clinicians with "none" swap urgency or not actively seeking swaps
  const availableClinicians = clinicians.filter(clinician => 
    (clinician.swapUrgency && clinician.swapUrgency !== "none") || 
    clinician.activelySeekingSwaps === true
  );
  
  // Fetch rest days for each available clinician
  const { isLoading: isLoadingShifts } = useQuery({
    queryKey: ['clinicians-rest-days', availableClinicians.map(c => c.id)],
    queryFn: async () => {
      const results: ClinicianWithRestDays[] = [];
      
      for (const clinician of availableClinicians) {
        try {
          // Get shifts for each available clinician
          const res = await apiRequest('GET', `/api/shifts/user/${clinician.id}`, undefined);
          const shifts = await res.json();
          
          // Filter only rest days
          const restDays = shifts.filter((shift: Shift) => shift.shiftType === 'rest_day');
          
          if (restDays.length > 0) {
            results.push({
              clinician,
              restDays
            });
          }
        } catch (error) {
          console.error(`Error fetching shifts for clinician ${clinician.id}:`, error);
        }
      }
      
      setClinicianWithRestDays(results);
      return results;
    },
    enabled: availableClinicians.length > 0
  });

  // Get status badge color and text based on swap urgency or activelySeekingSwaps
  const getStatusInfo = (user: User) => {
    const defaultStatus = { 
      color: "bg-red-100 text-red-800 border-red-200", 
      text: "Not seeking swaps",
      indicator: "bg-red-500" 
    };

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

  // Get initials for avatar
  const getInitials = (firstName: string, lastName: string) => {
    return (firstName[0] + lastName[0]).toUpperCase();
  };
  
  // Function to check if a clinician has a rest day that matches the user's shift
  const checkRestDayAvailability = async (clinician: User, shiftId: number) => {
    try {
      // For demo purposes, we'll simulate a successful response
      // In a real implementation, this would be an actual API call
      return {
        id: 999,
        userId: clinician.id,
        date: new Date(),
        status: "available"
      } as Availability;
    } catch (error) {
      console.error('Error checking rest day availability:', error);
      return null;
    }
  };
  
  // Handle opening the auto match finder
  const handleOpenAutoMatchFinder = () => {
    // Don't set a selectedShiftId, which will make the Auto Match Finder
    // load and show the user's shifts for selection
    setSelectedShiftId(undefined);
    setShowAutoMatchFinder(true);
  };
  
  const handleCloseAutoMatchFinder = () => {
    setShowAutoMatchFinder(false);
  };
  
  const handleCloseConfirmationDialog = () => {
    setShowConfirmationDialog(false);
    setSelectedClinician(null);
    setRestDayAvailability(null);
  };
  
  // Called when a clinician's Request Swap button is clicked
  const handleRequestSwap = async (clinician: User) => {
    toast({
      title: "Clinician selected",
      description: "Opening confirmation dialog...",
    });
    
    setSelectedClinician(clinician);
    
    // Check if the clinician has a rest day that matches our shift
    // Using shift ID 5 for demo purposes - in a real app, use the actual selected shift
    const availability = await checkRestDayAvailability(clinician, 5);
    setRestDayAvailability(availability);
    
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
              <Button 
                className="bg-green-600 hover:bg-green-700"
                onClick={handleOpenAutoMatchFinder}
              >
                <Search className="mr-2 h-4 w-4" />
                Auto Match Finder
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center items-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <span className="ml-2">Loading clinicians...</span>
            </div>
          ) : clinicians.length > 0 ? (
            <ScrollArea className="h-[500px]">
              <div className="space-y-3">
                {clinicians.map((clinician) => {
                  const statusInfo = getStatusInfo(clinician);
                  
                  return (
                    <div 
                      key={clinician.id}
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50"
                    >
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
                            <span>{clinician.paramedicId}</span>
                            <span>•</span>
                            <span className="capitalize">{clinician.clinicalGrade?.replace('_', ' ')}</span>
                            <span>•</span>
                            <span>{hub}</span>
                          </div>
                          <Badge variant="outline" className={`mt-1 ${statusInfo.color}`}>
                            {statusInfo.text}
                          </Badge>
                        </div>
                      </div>
                      <Button 
                        size="sm" 
                        className="bg-green-600 hover:bg-green-700"
                        onClick={() => handleRequestSwap(clinician)}
                        disabled={
                          (clinician.swapUrgency === 'none' || !clinician.swapUrgency) && 
                          (clinician.activelySeekingSwaps === false || clinician.activelySeekingSwaps === null)
                        }
                      >
                        <UserCheck className="mr-1 h-4 w-4" />
                        Request Swap
                      </Button>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          ) : (
            <div className="text-center py-12 border rounded-lg">
              <UserCheck className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <h3 className="text-lg font-medium text-gray-900">No clinicians found</h3>
              <p className="text-gray-500 mt-1">There are no clinicians currently registered at {hub}</p>
              <Button 
                className="mt-4 bg-green-600 hover:bg-green-700"
                onClick={handleOpenAutoMatchFinder}
              >
                <Search className="mr-2 h-4 w-4" />
                Try Auto Match Finder
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      
      <AutoMatchFinder 
        isOpen={showAutoMatchFinder} 
        onClose={handleCloseAutoMatchFinder} 
        shiftId={selectedShiftId}
      />
      
      {/* The new swap confirmation dialog */}
      <SwapConfirmationDialog
        isOpen={showConfirmationDialog}
        onClose={handleCloseConfirmationDialog}
        selectedUser={selectedClinician}
        restDayAvailability={restDayAvailability}
        shiftId={selectedShiftId}
      />
    </>
  );
}