import { CalendarProvider } from "@/hooks/use-calendar";
import { SwapProvider } from "@/hooks/use-swaps";
import { EditableCalendarView } from "@/components/calendar/editable-calendar-view";
import { FileImport } from "@/components/calendar/file-import";
import { useAuth } from "@/hooks/use-auth";
import { useCalendar } from "@/hooks/use-calendar";
import { Helmet } from "react-helmet-async";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Info, 
  CalendarIcon, 
  Upload, 
  Trash2, 
  CalendarDays, 
  AlertTriangle 
} from "lucide-react";
import { 
  Alert, 
  AlertDescription, 
  AlertTitle 
} from "@/components/ui/alert";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

export default function Calendar() {
  return (
    <CalendarProvider>
      <SwapProvider>
        <CalendarPage />
      </SwapProvider>
    </CalendarProvider>
  );
}

// Calendar Clear Buttons Component
function CalendarClearButtons() {
  const [isMonthDialogOpen, setIsMonthDialogOpen] = useState(false);
  const [isYearDialogOpen, setIsYearDialogOpen] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const { toast } = useToast();
  const { currentDate, refreshCalendar } = useCalendar();
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth() + 1; // JavaScript months are 0-indexed
  
  // Format month name for display
  const monthName = new Intl.DateTimeFormat('en-US', { month: 'long' }).format(currentDate);
  
  const handleClearMonth = async () => {
    setIsClearing(true);
    try {
      const response = await apiRequest(
        'DELETE', 
        `/api/shifts/clear/month/${currentYear}/${currentMonth}`,
        undefined
      );
      
      if (response.ok) {
        const result = await response.json();
        toast({
          title: "Calendar cleared",
          description: `Successfully cleared ${result.deletedCount} shifts for ${monthName} ${currentYear}`,
        });
        // Refresh the calendar to show the changes
        await refreshCalendar();
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to clear shifts");
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to clear calendar",
        description: error instanceof Error ? error.message : "An error occurred",
      });
    } finally {
      setIsClearing(false);
      setIsMonthDialogOpen(false);
    }
  };
  
  const handleClearYear = async () => {
    setIsClearing(true);
    try {
      const response = await apiRequest(
        'DELETE', 
        `/api/shifts/clear/year/${currentYear}`,
        undefined
      );
      
      if (response.ok) {
        const result = await response.json();
        toast({
          title: "Calendar cleared",
          description: `Successfully cleared ${result.deletedCount} shifts for ${currentYear}`,
        });
        // Refresh the calendar to show the changes
        await refreshCalendar();
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to clear shifts");
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to clear calendar",
        description: error instanceof Error ? error.message : "An error occurred",
      });
    } finally {
      setIsClearing(false);
      setIsYearDialogOpen(false);
    }
  };
  
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="flex items-center">
            <Trash2 className="mr-2 h-4 w-4" />
            Clear Calendar
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={() => setIsMonthDialogOpen(true)}>
            Clear Current Month
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setIsYearDialogOpen(true)}>
            Clear Current Year
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      
      {/* Clear Month Dialog */}
      <AlertDialog open={isMonthDialogOpen} onOpenChange={setIsMonthDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear Calendar for {monthName} {currentYear}</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to clear all shifts for {monthName} {currentYear}? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isClearing}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleClearMonth} 
              disabled={isClearing} 
              className="bg-red-600 hover:bg-red-700"
            >
              {isClearing ? "Clearing..." : "Clear Month"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      {/* Clear Year Dialog */}
      <AlertDialog open={isYearDialogOpen} onOpenChange={setIsYearDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear Calendar for {currentYear}</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to clear all shifts for the entire year {currentYear}? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isClearing}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleClearYear} 
              disabled={isClearing} 
              className="bg-red-600 hover:bg-red-700"
            >
              {isClearing ? "Clearing..." : "Clear Year"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function CalendarPage() {
  const { user } = useAuth();

  return (
    <>
      <Helmet>
        <title>ShiftSync - Schedule</title>
        <meta name="description" content="View and manage your paramedic shifts calendar. Add shifts manually, request swaps, and mark your availability for shift exchanges." />
      </Helmet>

      <div className="container mx-auto px-4 py-6">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Your Schedule</h1>
            <p className="text-gray-600">Manage your shifts and availability</p>
          </div>
          
          <div className="flex space-x-2">
            <Button className="flex items-center" onClick={() => window.scrollTo(0, document.querySelector('.calendar-grid')?.getBoundingClientRect().top || 0)}>
              <CalendarIcon className="mr-2 h-4 w-4" />
              Manage Schedule
            </Button>
            <CalendarClearButtons />
          </div>
        </div>


        <div className="mb-6">
          <Card className="bg-primary-50 border-primary-200">
            <CardContent className="p-4">
              <div className="flex items-start space-x-2">
                <Info className="h-5 w-5 text-primary-600 mt-0.5" />
                <div>
                  <p className="text-sm text-primary-700">
                    <span className="font-medium">Tip:</span> Use the "+" button on any day to manually add shifts to your calendar.
                    Set rest days as available for swapping or mark specific days as protected.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="calendar" className="mb-6">
          <TabsList>
            <TabsTrigger value="calendar">Calendar</TabsTrigger>
            <TabsTrigger value="import">Import Excel</TabsTrigger>
            <TabsTrigger value="availability">Availability</TabsTrigger>
            <TabsTrigger value="protected-dates">Protected Dates</TabsTrigger>
          </TabsList>
          <TabsContent value="calendar" className="mt-4">
            <EditableCalendarView />
          </TabsContent>
          <TabsContent value="import" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Import Excel Shifts</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-600 mb-4">
                  Import your shifts from Excel files (.xls/.xlsx) exported from your scheduling system. 
                  The system will automatically extract shift times from the "Shift" column and add them to your calendar.
                </p>
                <FileImport />
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="availability" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Availability Settings</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-600 mb-4">
                  Indicate which days you're available to work for shift swaps.
                </p>
                <div className="bg-white p-6 rounded-lg border text-center">
                  <p className="text-gray-500">Switch to the Calendar view and click on any day cell to toggle availability or add new shifts.</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="protected-dates" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Protected Dates</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-600 mb-4">
                  Mark specific dates as protected to prevent them from being available for shift swaps.
                </p>
                <div className="bg-white p-6 rounded-lg border text-center">
                  <p className="text-gray-500">
                    To mark days as protected, add a shift using the Calendar view and check the "Protected Date" option.
                    Protected days include study leave, holidays, and other important dates.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2 justify-center">
                    <span className="px-2 py-1 text-xs rounded-full bg-purple-100 text-purple-800">Study Leave</span>
                    <span className="px-2 py-1 text-xs rounded-full bg-pink-100 text-pink-800">Holiday</span>
                    <span className="px-2 py-1 text-xs rounded-full bg-yellow-100 text-yellow-800">Annual Leave</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}
