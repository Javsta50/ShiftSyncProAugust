import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { format } from "date-fns";
import { 
  Calendar, 
  Clock, 
  MapPin, 
  User, 
  AlertCircle,
  Users
} from "lucide-react";

interface CoverageShift {
  id: number;
  userId: number;
  date: Date;
  shiftType: "seeking_coverage";
  startTime: string;
  endTime: string;
  location: string;
  notes: string;
  user: {
    id: number;
    firstName: string;
    lastName: string;
    paramedicId: string;
    clinicalGrade: string;
    hub: string;
  };
}

interface CoverageRequiredProps {
  dateRange?: {
    from?: Date;
    to?: Date;
  };
}

export default function CoverageRequired({ dateRange }: CoverageRequiredProps) {
  const { toast } = useToast();
  const { user: currentUser } = useAuth();
  
  // Fetch seeking coverage shifts
  const { 
    data: rawCoverageShifts = [], 
    isLoading: isLoadingCoverage,
    refetch: refetchCoverage
  } = useQuery<CoverageShift[]>({
    queryKey: [
      '/api/shifts/seeking-coverage',
      ...(dateRange?.from && dateRange?.to 
        ? [dateRange.from.toISOString(), dateRange.to.toISOString()] 
        : []
      )
    ],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (dateRange?.from && dateRange?.to) {
        params.append('startDate', dateRange.from.toISOString());
        params.append('endDate', dateRange.to.toISOString());
      }
      
      const url = `/api/shifts/seeking-coverage${params.toString() ? `?${params.toString()}` : ''}`;
      console.log('Fetching coverage shifts from:', url);
      
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error('Failed to fetch coverage shifts');
      }
      return response.json();
    },
    staleTime: 60000, // 1 minute
  });

  const handleOfferCoverage = (shift: CoverageShift) => {
    toast({
      title: "Feature Coming Soon",
      description: `Offering coverage for ${shift.user.firstName} ${shift.user.lastName}'s shift on ${format(new Date(shift.date), 'MMM d, yyyy')}`,
    });
  };

  const getShiftTypeDisplay = (startTime: string, endTime: string) => {
    if (startTime.includes("07:00") || startTime.includes("08:00")) {
      return "Day Shift";
    } else if (startTime.includes("19:00") || startTime.includes("20:00")) {
      return "Night Shift";
    }
    return `${startTime} - ${endTime}`;
  };

  const getClinicalGradeColor = (grade: string) => {
    switch (grade) {
      case "paramedic":
        return "bg-blue-100 text-blue-800 border-blue-300";
      case "technician":
        return "bg-green-100 text-green-800 border-green-300";
      case "student_paramedic":
        return "bg-purple-100 text-purple-800 border-purple-300";
      default:
        return "bg-gray-100 text-gray-800 border-gray-300";
    }
  };

  // Frontend safety filter: exclude current user's shifts
  const coverageShifts = rawCoverageShifts.filter(shift => 
    !currentUser || shift.user.id !== currentUser.id
  );

  if (isLoadingCoverage) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <AlertCircle className="h-5 w-5 mr-2 text-orange-600" />
            Coverage Required
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
            <p className="text-gray-500 mt-2">Loading shifts requiring coverage...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="flex items-center">
          <AlertCircle className="h-5 w-5 mr-2 text-orange-600" />
          Coverage Required
          <span className="ml-2 text-sm text-gray-500">({coverageShifts.length})</span>
        </CardTitle>
        <p className="text-sm text-gray-600">
          Shifts that need coverage from clinicians across all hubs
        </p>
      </CardHeader>
      <CardContent>
        {coverageShifts.length > 0 ? (
          <div className="space-y-4">
            {coverageShifts.map((shift) => (
              <div 
                key={shift.id} 
                className="border rounded-lg p-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    {/* Header with date and shift type */}
                    <div className="flex items-center mb-2">
                      <Calendar className="h-4 w-4 text-gray-500 mr-2" />
                      <span className="font-semibold text-lg">
                        {format(new Date(shift.date), 'EEEE, MMMM do, yyyy')}
                      </span>
                    </div>
                    
                    {/* Time and location */}
                    <div className="flex items-center gap-4 mb-2">
                      <div className="flex items-center">
                        <Clock className="h-4 w-4 text-gray-500 mr-1" />
                        <span className="text-sm font-medium">
                          {getShiftTypeDisplay(shift.startTime, shift.endTime)}
                        </span>
                      </div>
                      {shift.location && (
                        <div className="flex items-center">
                          <MapPin className="h-4 w-4 text-gray-500 mr-1" />
                          <span className="text-sm text-gray-600">{shift.location}</span>
                        </div>
                      )}
                    </div>
                    
                    {/* User information */}
                    <div className="flex items-center gap-2 mb-2">
                      <User className="h-4 w-4 text-gray-500" />
                      <span className="text-sm font-medium">
                        {shift.user.firstName} {shift.user.lastName}
                      </span>
                      <Badge 
                        variant="outline" 
                        className={`text-xs ${getClinicalGradeColor(shift.user.clinicalGrade)}`}
                      >
                        {shift.user.clinicalGrade.replace('_', ' ').toUpperCase()}
                      </Badge>
                      <span className="text-xs text-gray-500">
                        ID: {shift.user.paramedicId}
                      </span>
                    </div>
                    
                    {/* Hub information */}
                    <div className="flex items-center text-xs text-gray-500 mb-2">
                      <span>{shift.user.hub}</span>
                    </div>
                    
                    {/* Notes if available */}
                    {shift.notes && (
                      <div className="mt-2 p-2 bg-gray-50 rounded text-sm text-gray-600">
                        <strong>Notes:</strong> {shift.notes}
                      </div>
                    )}
                  </div>
                  
                  {/* Action button */}
                  <div className="ml-4">
                    <Button 
                      onClick={() => handleOfferCoverage(shift)}
                      className="bg-orange-600 hover:bg-orange-700 text-white"
                    >
                      Offer Coverage
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <Users className="h-12 w-12 text-gray-300 mx-auto mb-3" />
            <h3 className="text-lg font-medium text-gray-900">No Coverage Required</h3>
            <p className="text-gray-500 mt-1">
              {dateRange?.from 
                ? "No shifts requiring coverage in the selected date range"
                : "All shifts are currently covered"
              }
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}