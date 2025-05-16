import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Shift, User, Availability, hubEnum, userRoleEnum } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useSwaps } from "@/hooks/use-swaps";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Link } from "wouter";

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Loader2, UserCheck, Search, AlertCircle, Calendar, Clock, CheckCircle } from "lucide-react";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";

interface AutoMatchFinderProps {
  isOpen: boolean;
  onClose: () => void;
  shiftId?: number;
}

interface MatchFilters {
  hub: string;
  clinicalGrade: string;
}

export default function AutoMatchFinder({
  isOpen,
  onClose,
  shiftId
}: AutoMatchFinderProps) {
  const { user } = useAuth();
  const { findPotentialSwaps, createSwapRequest } = useSwaps();
  const { toast } = useToast();
  
  const [isSearching, setIsSearching] = useState(false);
  const [searchComplete, setSearchComplete] = useState(false);
  const [potentialMatches, setPotentialMatches] = useState<{ user: User, availability: Availability }[]>([]);
  const [requestedMatches, setRequestedMatches] = useState<Set<number>>(new Set());
  
  // Filters
  const [filters, setFilters] = useState<MatchFilters>({
    hub: "All Hubs",
    clinicalGrade: "All Grades"
  });
  
  const hubOptions = [
    "All Hubs",
    ...hubEnum.enumValues
  ];
  
  const gradeOptions = [
    "All Grades",
    "Student Paramedic",
    "Technician",
    "Paramedic"
  ];
  
  const gradeMapping: Record<string, string> = {
    "Student Paramedic": "student_paramedic",
    "Technician": "technician",
    "Paramedic": "paramedic"
  };
  
  // State for shift selection
  const [selectedShiftId, setSelectedShiftId] = useState<number | undefined>(shiftId);
  
  // Load user's shifts for selection if no shift is provided
  const { data: userShifts, isLoading: isLoadingUserShifts, refetch: refetchUserShifts } = useQuery<Shift[]>({
    queryKey: ['/api/shifts/me'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/shifts/me', undefined);
      return res.json();
    },
    enabled: isOpen
  });
  
  // Reload shifts when dialog opens
  useEffect(() => {
    if (isOpen) {
      refetchUserShifts();
    }
  }, [isOpen, refetchUserShifts]);
  
  // Get selected shift details
  const { data: shift } = useQuery({
    queryKey: ['/api/shifts', selectedShiftId],
    queryFn: async () => {
      if (!selectedShiftId) return null;
      const res = await apiRequest('GET', `/api/shifts/${selectedShiftId}`, undefined);
      return res.json();
    },
    enabled: !!selectedShiftId
  });
  
  const handleSearch = async () => {
    if (!selectedShiftId) {
      toast({
        variant: "destructive",
        title: "Please select a shift",
        description: "You need to select a shift from your calendar first"
      });
      return;
    }
    
    setIsSearching(true);
    setSearchComplete(false);
    setPotentialMatches([]);
    setRequestedMatches(new Set());
    
    try {
      // Show searching message first by delaying the actual search
      // This is for demonstration purposes to show the searching message
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Fetch potential matches from the API
      const matches = await findPotentialSwaps(selectedShiftId);
      
      // Apply filters
      const filteredMatches = matches.filter(match => {
        // Hub filter
        const hubMatches = filters.hub === "All Hubs" || match.user.hub === filters.hub;
        
        // Clinical grade filter
        const gradeMatches = filters.clinicalGrade === "All Grades" || 
          match.user.clinicalGrade === gradeMapping[filters.clinicalGrade];
        
        // Only include users with swapUrgency of "urgent" or "normal" (actively seeking or open to swaps)
        const statusMatches = match.user.swapUrgency === "urgent" || match.user.swapUrgency === "normal";
        
        // Only include matches where the shift date has a REST DAY
        // This logic would be handled on the server side in a real implementation
        // Here we're simply using the matches returned from the API
        
        return hubMatches && gradeMatches && statusMatches;
      });
      
      setPotentialMatches(filteredMatches);
      
      // Show success or no matches toast
      if (filteredMatches.length > 0) {
        toast({
          title: `${filteredMatches.length} potential matches found`,
          description: "Select a clinician to request a swap",
          duration: 5000
        });
      } else {
        toast({
          variant: "destructive",
          title: "No matches found",
          description: "Try adjusting your filters or try again later",
          duration: 5000
        });
      }
    } catch (error) {
      console.error("Error finding potential swaps:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to find matching clinicians"
      });
    } finally {
      setIsSearching(false);
      setSearchComplete(true);
    }
  };
  
  const handleCreateSwapRequest = async (match: { user: User, availability: Availability }) => {
    if (!selectedShiftId) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "No shift selected for swap"
      });
      return;
    }
    
    try {
      await createSwapRequest({
        requesterShiftId: selectedShiftId,
        responderId: match.user.id,
        responderAvailabilityId: match.availability.id,
        status: "pending",
        grsSubmitted: false,
        grsApproved: false
      });
      
      // Add the user ID to the set of requested matches
      setRequestedMatches(prev => new Set(prev).add(match.user.id));
      
      toast({
        title: "Swap request created",
        description: `Swap request sent to ${match.user.firstName} ${match.user.lastName}`,
        duration: 3000
      });
    } catch (error) {
      console.error("Error creating swap request:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to create swap request"
      });
    }
  };
  
  // Get initials for avatar
  const getInitials = (firstName: string, lastName: string) => {
    return (firstName[0] + lastName[0]).toUpperCase();
  };
  
  // Get status badge color and text based on swap urgency
  const getStatusInfo = (urgency: string | null) => {
    switch (urgency) {
      case "urgent":
        return { 
          color: "bg-green-100 text-green-800 border-green-200", 
          text: "Actively seeking swaps",
          indicator: "bg-green-500" 
        };
      case "normal":
        return { 
          color: "bg-orange-100 text-orange-800 border-orange-200", 
          text: "Open to swaps",
          indicator: "bg-orange-500" 
        };
      default:
        return { 
          color: "bg-red-100 text-red-800 border-red-200", 
          text: "Not seeking swaps",
          indicator: "bg-red-500" 
        };
    }
  };
  
  // Format clinical grade for display
  const formatClinicalGrade = (grade: string) => {
    return grade.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) onClose();
    }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Auto Match Finder</DialogTitle>
          <DialogDescription>
            Find clinicians with REST DAYS matching your shift
          </DialogDescription>
        </DialogHeader>
        
        <div className="py-4 space-y-4">
          {/* Filter section */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Filter Options</h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="hub-filter">Hub</Label>
                <Select 
                  value={filters.hub} 
                  onValueChange={(value) => setFilters({...filters, hub: value})}
                >
                  <SelectTrigger id="hub-filter">
                    <SelectValue placeholder="Select hub" />
                  </SelectTrigger>
                  <SelectContent>
                    {hubOptions.map((hub) => (
                      <SelectItem key={hub} value={hub}>
                        {hub}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label htmlFor="grade-filter">Clinical Grade</Label>
                <Select 
                  value={filters.clinicalGrade} 
                  onValueChange={(value) => setFilters({...filters, clinicalGrade: value})}
                >
                  <SelectTrigger id="grade-filter">
                    <SelectValue placeholder="Select grade" />
                  </SelectTrigger>
                  <SelectContent>
                    {gradeOptions.map((grade) => (
                      <SelectItem key={grade} value={grade}>
                        {grade}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <Button 
              className="w-full mt-2" 
              onClick={handleSearch}
              disabled={isSearching}
            >
              {isSearching ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Searching for matches...
                </>
              ) : (
                <>
                  <Search className="mr-2 h-4 w-4" />
                  Search for Matches
                </>
              )}
            </Button>
          </div>
          
          {/* Shift details */}
          <Card>
            <CardContent className="pt-6">
              {shift ? (
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-900">Your Selected Shift</h3>
                    <div className="flex items-center space-x-2 mt-1">
                      <Calendar className="h-4 w-4 text-gray-500" />
                      <span>{format(new Date(shift.date), 'EEEE, MMMM d, yyyy')}</span>
                    </div>
                    <div className="flex items-center space-x-2 mt-1">
                      <Clock className="h-4 w-4 text-gray-500" />
                      <span className="capitalize">{shift.shiftType.replace('_', ' ')}</span>
                      {shift.startTime && shift.endTime && (
                        <span>• {shift.startTime} - {shift.endTime}</span>
                      )}
                    </div>
                  </div>
                  <Badge className={shift.shiftType === 'day' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'}>
                    {shift.shiftType === 'day' ? 'Day Shift' : 'Night Shift'}
                  </Badge>
                </div>
              ) : (
                <>
                  <h3 className="font-semibold text-gray-900 mb-4">Select a Shift to Swap</h3>
                  {isLoadingUserShifts ? (
                    <div className="flex items-center justify-center py-4">
                      <Loader2 className="h-8 w-8 animate-spin text-primary" />
                      <span className="ml-2 text-gray-600">Loading your shifts...</span>
                    </div>
                  ) : userShifts && userShifts.length > 0 ? (
                    <>
                      <p className="text-sm text-gray-500 mb-2">Select a shift below to search for potential matches:</p>
                      <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
                        {userShifts.map((userShift: Shift) => (
                          <div 
                            key={userShift.id}
                            className={`p-3 rounded-md border flex justify-between items-center cursor-pointer transition-colors
                              ${selectedShiftId === userShift.id ? 'bg-green-50 border-green-300' : 'hover:bg-gray-50'}`}
                            onClick={() => setSelectedShiftId(userShift.id)}
                          >
                            <div>
                              <p className="font-medium">{format(new Date(userShift.date), 'EEE, MMM d')}</p>
                              <div className="flex items-center text-sm text-gray-500">
                                <span className="capitalize">{userShift.shiftType.replace('_', ' ')}</span>
                                {userShift.startTime && userShift.endTime && (
                                  <span className="ml-2">• {userShift.startTime} - {userShift.endTime}</span>
                                )}
                              </div>
                            </div>
                            {selectedShiftId === userShift.id && (
                              <CheckCircle className="h-5 w-5 text-green-500" />
                            )}
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="text-center py-4 border rounded-lg">
                      <p className="text-gray-500 mb-2">No shifts found in your calendar</p>
                      <Link to="/calendar" className="text-primary text-sm inline-block">
                        Go to Calendar to add shifts
                      </Link>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
          
          {/* Search results */}
          {isSearching ? (
            <div className="text-center py-12 border rounded-lg">
              <Loader2 className="h-12 w-12 text-primary animate-spin mx-auto mb-3" />
              <h3 className="text-lg font-medium text-gray-900">Searching for matches</h3>
              <p className="text-gray-500 mt-1">
                Thank you for using ShiftSync. We are doing our best to match you with a potential shift swap.
                Searching, please hang tight...
              </p>
            </div>
          ) : searchComplete ? (
            potentialMatches.length > 0 ? (
              <div className="space-y-4">
                <div className="text-center py-2 border-b pb-4">
                  <div className="flex items-center justify-center mb-2">
                    <CheckCircle className="h-6 w-6 text-green-600 mr-2" />
                    <h3 className="text-lg font-medium text-green-700">
                      Great! We found {potentialMatches.length} potential clinician {potentialMatches.length === 1 ? 'match' : 'matches'}
                    </h3>
                  </div>
                  <p className="text-gray-600">
                    Please select clinicians below to negotiate via chat
                  </p>
                </div>
                
                {/* Using standard overflow instead of ScrollArea */}
                <div className="max-h-[400px] overflow-y-auto pr-1">
                  <div className="space-y-3">
                    {potentialMatches.map((match) => {
                      const statusInfo = getStatusInfo(match.user.swapUrgency || null);
                      
                      return (
                        <div 
                          key={match.user.id}
                          className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50"
                        >
                          <div className="flex items-center space-x-4">
                            <div className="relative">
                              <Avatar className="h-12 w-12">
                                <AvatarFallback>{getInitials(match.user.firstName, match.user.lastName)}</AvatarFallback>
                              </Avatar>
                              <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ${statusInfo.indicator} border-2 border-white`}></span>
                            </div>
                            <div>
                              <h4 className="font-medium">{match.user.firstName} {match.user.lastName}</h4>
                              <div className="flex items-center space-x-2 text-sm text-gray-500">
                                <span>{match.user.paramedicId}</span>
                                <span>•</span>
                                <span>{formatClinicalGrade(match.user.clinicalGrade)}</span>
                                <span>•</span>
                                <span>{match.user.hub}</span>
                              </div>
                              <div className="flex items-center mt-1">
                                <Badge variant="outline" className={`${statusInfo.color}`}>
                                  {statusInfo.text}
                                </Badge>
                                <Badge className="ml-2 bg-blue-100 text-blue-800 border-blue-300">
                                  REST DAY available
                                </Badge>
                              </div>
                            </div>
                          </div>
                          <Button 
                            size="sm" 
                            className={requestedMatches.has(match.user.id) 
                              ? "bg-gray-400 hover:bg-gray-400 cursor-not-allowed" 
                              : "bg-green-600 hover:bg-green-700"}
                            onClick={() => handleCreateSwapRequest(match)}
                            disabled={requestedMatches.has(match.user.id)}
                          >
                            <UserCheck className="mr-1 h-4 w-4" />
                            {requestedMatches.has(match.user.id) ? "Requested" : "Request"}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 border rounded-lg bg-gray-50">
                <AlertCircle className="h-12 w-12 text-orange-500 mx-auto mb-3" />
                <h3 className="text-lg font-medium text-gray-900">No matches found</h3>
                <p className="text-gray-600 mt-1 max-w-md mx-auto">
                  We couldn't find any clinicians with REST DAYS on your selected shift date.
                  Try adjusting your filters or try again later.
                </p>
                <Button 
                  className="mt-4" 
                  variant="outline"
                  onClick={handleSearch}
                >
                  Search Again
                </Button>
              </div>
            )
          ) : null}
        </div>
        
        <DialogFooter className="gap-2 sm:gap-0">
          <div className="flex items-center mr-auto">
            {requestedMatches.size > 0 && (
              <Badge variant="secondary" className="mr-2">
                {requestedMatches.size} {requestedMatches.size === 1 ? 'request' : 'requests'} made
              </Badge>
            )}
          </div>
          
          <Button 
            type="button" 
            variant="outline" 
            onClick={onClose}
          >
            {requestedMatches.size > 0 ? "Done" : "Cancel"}
          </Button>
          
          {searchComplete && potentialMatches.length > 0 && (
            <Button 
              type="button" 
              onClick={handleSearch}
              variant="secondary"
            >
              <Search className="mr-2 h-4 w-4" />
              Search Again
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}