import { CalendarProvider } from "@/hooks/use-calendar";
import { SwapProvider } from "@/hooks/use-swaps";
import { EditableCalendarView } from "@/components/calendar/editable-calendar-view";
import { FileImport } from "@/components/calendar/file-import";
import { useAuth } from "@/hooks/use-auth";
import { Helmet } from "react-helmet-async";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Info, CalendarIcon, Upload } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function Calendar() {
  return (
    <CalendarProvider>
      <SwapProvider>
        <CalendarPage />
      </SwapProvider>
    </CalendarProvider>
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
