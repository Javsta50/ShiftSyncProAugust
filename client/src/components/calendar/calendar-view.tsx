import { useState, useEffect } from "react";
import { format, addMonths, subMonths, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isToday, getDay } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useCalendar } from "@/hooks/use-calendar";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, ChevronRight, Calendar, Filter, Settings, FileUp, CircleAlert } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ShiftCard from "@/components/calendar/shift-card";

export default function CalendarView() {
  const { 
    currentDate, 
    shifts, 
    availabilities, 
    isLoading, 
    setCurrentDate,
    getShiftsByDay,
    getAvailabilityForDay,
    isRestDay
  } = useCalendar();
  
  const goToNextMonth = () => {
    setCurrentDate(addMonths(currentDate, 1));
  };
  
  const goToPreviousMonth = () => {
    setCurrentDate(subMonths(currentDate, 1));
  };
  
  const goToToday = () => {
    setCurrentDate(new Date());
  };
  
  // Get days for the current month view
  const getCalendarDays = () => {
    const start = startOfMonth(currentDate);
    const end = endOfMonth(currentDate);
    
    // Get all days in the current month
    const days = eachDayOfInterval({ start, end });
    
    // Get the day of the week for the first day (0 = Sunday, 1 = Monday, etc.)
    const startDay = getDay(start);
    
    // Calculate the previous month's days to fill in the first row
    const prevMonthDays = [];
    if (startDay !== 1) { // If month doesn't start on Monday
      const prevMonth = subMonths(start, 1);
      const prevMonthEnd = endOfMonth(prevMonth);
      
      // Calculate how many days from previous month to show
      const daysToShow = startDay === 0 ? 6 : startDay - 1; // Adjust for Monday start
      
      for (let i = daysToShow - 1; i >= 0; i--) {
        const date = new Date(prevMonthEnd);
        date.setDate(prevMonthEnd.getDate() - i);
        prevMonthDays.push(date);
      }
    }
    
    // Calculate the next month's days to fill in the last row
    const nextMonthDays = [];
    const lastDay = getDay(end);
    
    if (lastDay !== 0) { // If month doesn't end on Sunday
      const daysToShow = 7 - lastDay;
      
      for (let i = 1; i <= daysToShow; i++) {
        const date = new Date(end);
        date.setDate(end.getDate() + i);
        nextMonthDays.push(date);
      }
    }
    
    return [...prevMonthDays, ...days, ...nextMonthDays];
  };
  
  const days = getCalendarDays();
  
  if (isLoading) {
    return (
      <Card className="rounded-lg shadow overflow-hidden">
        <CardHeader className="px-6 py-4 border-b border-gray-200 bg-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Skeleton className="h-6 w-24" />
              <div className="flex space-x-2">
                <Skeleton className="h-8 w-8 rounded-md" />
                <Skeleton className="h-8 w-8 rounded-md" />
              </div>
              <Skeleton className="h-8 w-16 rounded-md" />
            </div>
            <div className="flex space-x-2">
              <Skeleton className="h-8 w-24 rounded-md" />
              <Skeleton className="h-8 w-24 rounded-md" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="grid grid-cols-7 gap-px bg-gray-200">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="bg-gray-50 py-2 text-center">
                <Skeleton className="h-4 w-8 mx-auto" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 grid-rows-5 gap-px bg-gray-200">
            {Array.from({ length: 35 }).map((_, i) => (
              <div key={i} className="bg-white min-h-[100px] p-2">
                <Skeleton className="h-4 w-4 mb-2" />
                <Skeleton className="h-8 w-full rounded-md" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }
  
  return (
    <Card className="rounded-lg shadow overflow-hidden">
      <CardHeader className="px-6 py-4 border-b border-gray-200 bg-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <CardTitle className="text-lg font-medium text-gray-900">{format(currentDate, 'MMMM yyyy')}</CardTitle>
            <div className="flex space-x-2">
              <Button size="icon" variant="outline" onClick={goToPreviousMonth}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="outline" onClick={goToNextMonth}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <Button variant="outline" size="sm" onClick={goToToday}>
              Today
            </Button>
            <div className="border-l border-gray-300 h-6 mx-2"></div>
            <Tabs defaultValue="month">
              <TabsList>
                <TabsTrigger value="month">Month</TabsTrigger>
                <TabsTrigger value="week">Week</TabsTrigger>
                <TabsTrigger value="day">Day</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          <div className="flex space-x-2">
            <Button variant="outline" size="sm">
              <Filter className="h-4 w-4 mr-1" />
              Filters
            </Button>
            <Button variant="outline" size="sm">
              <Settings className="h-4 w-4 mr-1" />
              Settings
            </Button>
            <Button size="sm">
              <FileUp className="h-4 w-4 mr-1" />
              Import Schedule
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="grid grid-cols-7 gap-px bg-gray-200">
          <div className="bg-gray-50 py-2 text-center text-sm font-medium text-gray-500">Mon</div>
          <div className="bg-gray-50 py-2 text-center text-sm font-medium text-gray-500">Tue</div>
          <div className="bg-gray-50 py-2 text-center text-sm font-medium text-gray-500">Wed</div>
          <div className="bg-gray-50 py-2 text-center text-sm font-medium text-gray-500">Thu</div>
          <div className="bg-gray-50 py-2 text-center text-sm font-medium text-gray-500">Fri</div>
          <div className="bg-gray-50 py-2 text-center text-sm font-medium text-gray-500">Sat</div>
          <div className="bg-gray-50 py-2 text-center text-sm font-medium text-gray-500">Sun</div>
        </div>
        
        <div className="grid grid-cols-7 grid-rows-6 gap-px bg-gray-200">
          {days.map((day, index) => {
            const isCurrentMonth = isSameMonth(day, currentDate);
            const isCurrentDay = isToday(day);
            const dayShifts = getShiftsByDay(day);
            const availability = getAvailabilityForDay(day);
            const isRest = isRestDay(day);
            
            return (
              <div
                key={index}
                className={`min-h-[100px] p-2 ${isCurrentMonth ? 'bg-white' : 'bg-gray-50'} ${
                  isCurrentDay ? 'ring-2 ring-primary-500 ring-inset' : ''
                }`}
              >
                <div className={`text-sm font-medium ${isCurrentMonth ? 'text-gray-700' : 'text-gray-400'}`}>
                  {format(day, 'd')}
                </div>
                
                {dayShifts.map((shift) => (
                  <ShiftCard key={shift.id} shift={shift} />
                ))}
                
                {isRest && isCurrentMonth && (
                  <div className="mt-1 bg-blue-100 text-blue-800 text-xs p-1 rounded flex items-center">
                    <span className="w-2 h-2 rounded-full bg-blue-500 mr-1"></span>
                    <span>Rest Day</span>
                    {availability?.status === "available" && <span className="ml-1">(Available)</span>}
                  </div>
                )}
                
                {dayShifts.some(s => s.isProtected) && (
                  <div className="mt-1 bg-yellow-100 text-yellow-800 text-xs p-1 rounded flex items-center">
                    <CircleAlert className="h-3 w-3 text-yellow-500 mr-1" />
                    <span>Protected</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
