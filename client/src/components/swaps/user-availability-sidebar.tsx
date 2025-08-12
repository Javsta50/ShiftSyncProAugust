import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Shift } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Calendar, CheckCircle, Bed, AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import { format, parseISO, isAfter, startOfDay } from "date-fns";
import { Button } from "@/components/ui/button";

interface UserAvailabilitySidebarProps {
  userId: number;
}

export default function UserAvailabilitySidebar({ userId }: UserAvailabilitySidebarProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  
  // Fetch user's own shifts with reactive query key for real-time updates
  const { data: userShifts = [], isLoading } = useQuery({
    queryKey: ['/api/shifts', 'user-availability', userId],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/shifts");
      const data = await res.json();
      return data;
    },
    refetchOnWindowFocus: true,
    staleTime: 30000, // Refetch every 30 seconds to stay updated
  });

  // Filter shifts into categories and only show future dates, then sort chronologically
  const today = startOfDay(new Date());
  
  const availableOffDays = userShifts
    .filter((shift: Shift) => 
      shift.shiftType === 'rest_day' && 
      shift.restDayShiftInterest === true &&
      isAfter(new Date(shift.date), today)
    )
    .sort((a: Shift, b: Shift) => new Date(a.date).getTime() - new Date(b.date).getTime());
  
  const restDays = userShifts
    .filter((shift: Shift) => 
      shift.shiftType === 'rest_day' && 
      shift.restDayShiftInterest !== true &&
      isAfter(new Date(shift.date), today)
    )
    .sort((a: Shift, b: Shift) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const seekingCoverageShifts = userShifts
    .filter((shift: Shift) => 
      shift.shiftType === 'seeking_coverage' &&
      isAfter(new Date(shift.date), today)
    )
    .sort((a: Shift, b: Shift) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const formatShiftDate = (date: string | Date) => {
    try {
      const dateObj = typeof date === 'string' ? parseISO(date) : date;
      return format(dateObj, 'EEE, MMM d');
    } catch {
      return typeof date === 'string' ? date : date.toLocaleDateString();
    }
  };

  const formatShiftTime = (shift: Shift) => {
    if (shift.startTime && shift.endTime) {
      return `${shift.startTime} - ${shift.endTime}`;
    }
    return '';
  };

  return (
    <Card className="w-80 flex-shrink-0">
      <CardHeader className="pb-2 cursor-pointer hover:bg-gray-50 transition-colors" onClick={() => setIsExpanded(!isExpanded)}>
        <CardTitle className="text-sm md:text-base flex items-center justify-between">
          <div className="flex items-center">
            <Calendar className="h-3 w-3 md:h-4 md:w-4 mr-2 text-blue-500" />
            My Availability
          </div>
          {isExpanded ? (
            <ChevronUp className="h-3 w-3 md:h-4 md:w-4 text-gray-400" />
          ) : (
            <ChevronDown className="h-3 w-3 md:h-4 md:w-4 text-gray-400" />
          )}
        </CardTitle>
      </CardHeader>
      
      {isExpanded && (
        <CardContent className="pt-0">
            {isLoading ? (
              <div className="text-center py-4">
                <div className="animate-spin h-4 w-4 border-2 border-blue-500 border-t-transparent rounded-full mx-auto"></div>
                <p className="text-xs md:text-sm text-gray-500 mt-2">Loading your availability...</p>
              </div>
            ) : (
              <ScrollArea className="h-96">
                <div className="space-y-4">
                  {/* Available Off Days Section */}
                  <div>
                    <div className="flex items-center mb-2">
                      <CheckCircle className="h-3 w-3 mr-1 text-green-500" />
                      <h4 className="text-xs md:text-sm font-medium text-gray-900">Available Off Days</h4>
                      <Badge variant="secondary" className="ml-2 text-[10px] md:text-xs">
                        {availableOffDays.length}
                      </Badge>
                    </div>
                    {availableOffDays.length > 0 ? (
                      <div className="space-y-2">
                        {availableOffDays.map((shift: Shift) => (
                          <div
                            key={shift.id}
                            className="p-2 bg-green-50 border border-green-200 rounded-md"
                          >
                            <div className="text-xs md:text-sm font-medium text-green-800">
                              {formatShiftDate(shift.date)}
                            </div>
                            {formatShiftTime(shift) && (
                              <div className="text-[10px] md:text-xs text-green-600">
                                {formatShiftTime(shift)}
                              </div>
                            )}
                            {shift.location && (
                              <div className="text-xs text-gray-500 mt-1">
                                {shift.location}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[10px] md:text-xs text-gray-500 italic">
                        No available off days scheduled
                      </p>
                    )}
                  </div>

                  {/* Rest Days Section */}
                  <div>
                    <div className="flex items-center mb-2">
                      <Bed className="h-3 w-3 mr-1 text-blue-500" />
                      <h4 className="text-xs md:text-sm font-medium text-gray-900">Rest Days</h4>
                      <Badge variant="secondary" className="ml-2 text-[10px] md:text-xs">
                        {restDays.length}
                      </Badge>
                    </div>
                    {restDays.length > 0 ? (
                      <div className="space-y-2">
                        {restDays.map((shift: Shift) => (
                          <div
                            key={shift.id}
                            className="p-2 bg-blue-50 border border-blue-200 rounded-md"
                          >
                            <div className="text-xs md:text-sm font-medium text-blue-800">
                              {formatShiftDate(shift.date)}
                            </div>
                            {formatShiftTime(shift) && (
                              <div className="text-[10px] md:text-xs text-blue-600">
                                {formatShiftTime(shift)}
                              </div>
                            )}
                            {shift.location && (
                              <div className="text-xs text-gray-500 mt-1">
                                {shift.location}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[10px] md:text-xs text-gray-500 italic">
                        No rest days scheduled
                      </p>
                    )}
                  </div>

                  {/* Seeking Coverage Section */}
                  <div>
                    <div className="flex items-center mb-2">
                      <AlertTriangle className="h-3 w-3 mr-1 text-yellow-500" />
                      <h4 className="text-xs md:text-sm font-medium text-gray-900">Your Seeking Coverage Dates</h4>
                      <Badge variant="secondary" className="ml-2 text-[10px] md:text-xs">
                        {seekingCoverageShifts.length}
                      </Badge>
                    </div>
                    {seekingCoverageShifts.length > 0 ? (
                      <div className="space-y-2">
                        {seekingCoverageShifts.map((shift: Shift) => (
                          <div
                            key={shift.id}
                            className="p-2 bg-yellow-50 border border-yellow-200 rounded-md"
                          >
                            <div className="text-xs md:text-sm font-medium text-yellow-800">
                              {formatShiftDate(shift.date)}
                            </div>
                            {formatShiftTime(shift) && (
                              <div className="text-[10px] md:text-xs text-yellow-600">
                                {formatShiftTime(shift)}
                              </div>
                            )}
                            {shift.location && (
                              <div className="text-xs text-gray-500 mt-1">
                                {shift.location}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[10px] md:text-xs text-gray-500 italic">
                        No shifts seeking coverage
                      </p>
                    )}
                  </div>

                  {/* Quick Info */}
                  <div className="pt-2 border-t border-gray-200">
                    <p className="text-[10px] md:text-xs text-gray-500 text-center">
                      Compare your availability with others' shifts needing coverage
                    </p>
                  </div>
                </div>
              </ScrollArea>
            )}
        </CardContent>
      )}
    </Card>
  );
}