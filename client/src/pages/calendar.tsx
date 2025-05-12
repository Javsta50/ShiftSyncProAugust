import { CalendarProvider } from "@/hooks/use-calendar";
import { SwapProvider } from "@/hooks/use-swaps";
import { EditableCalendarView } from "@/components/calendar/editable-calendar-view";
import { useAuth } from "@/hooks/use-auth";
import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Info, FileUp, AlertCircle, CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FileUpload } from "@/components/calendar/file-upload";
import { ImportedShiftsDisplay } from "@/components/calendar/imported-shifts-display";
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
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [importedShifts, setImportedShifts] = useState<any[]>([]);
  const [importInfo, setImportInfo] = useState<{fileName: string, fileType: string} | null>(null);

  const handleFileProcessed = (data: any) => {
    if (data && data.shifts) {
      setImportedShifts(data.shifts);
      setImportInfo({
        fileName: data.fileName,
        fileType: data.fileType
      });
      setShowImportDialog(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>ShiftSync - Schedule</title>
        <meta name="description" content="View and manage your paramedic shifts calendar. Request swaps, mark availability, and import your schedule from PDF or Excel." />
      </Helmet>

      <div className="container mx-auto px-4 py-6">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Your Schedule</h1>
            <p className="text-gray-600">Manage your shifts and availability</p>
          </div>
          
          <Dialog open={showImportDialog} onOpenChange={setShowImportDialog}>
            <DialogTrigger asChild>
              <Button className="flex items-center">
                <FileUp className="mr-2 h-4 w-4" />
                Import Schedule
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Import Schedule File</DialogTitle>
                <DialogDescription>
                  Upload your Excel or PDF schedule to view it alongside your calendar.
                  This will not modify your actual shifts or calendar data.
                </DialogDescription>
              </DialogHeader>
              <Alert className="my-3 border-amber-200 bg-amber-50 text-amber-800">
                <AlertCircle className="h-4 w-4 text-amber-600" />
                <AlertTitle>Preview Only</AlertTitle>
                <AlertDescription>
                  Imported schedules are for viewing only and won't modify your calendar.
                </AlertDescription>
              </Alert>
              <FileUpload 
                onFileProcessed={handleFileProcessed}
                allowedFileTypes={['.xlsx', '.xls', '.pdf']}
                endpoint="/api/calendar/upload"
                showPreview={false}
                title="Upload Schedule File"
                description="Upload Excel or PDF files to view your schedule"
              />
            </DialogContent>
          </Dialog>
        </div>
        
        {importInfo && importedShifts.length > 0 && (
          <div className="mb-6">
            <Alert className="mb-4 border-green-200 bg-green-50 text-green-800">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertTitle>Import Successful</AlertTitle>
              <AlertDescription>
                Loaded {importedShifts.length} shifts from {importInfo.fileName} for preview only.
                Your actual calendar shifts have not been modified.
              </AlertDescription>
            </Alert>
            
            <ImportedShiftsDisplay 
              shifts={importedShifts}
              fileName={importInfo.fileName}
              fileType={importInfo.fileType}
              onClear={() => {
                setImportedShifts([]);
                setImportInfo(null);
              }}
            />
          </div>
        )}

        <div className="mb-6">
          <Card className="bg-primary-50 border-primary-200">
            <CardContent className="p-4">
              <div className="flex items-start space-x-2">
                <Info className="h-5 w-5 text-primary-600 mt-0.5" />
                <div>
                  <p className="text-sm text-primary-700">
                    <span className="font-medium">Tip:</span> Rest days are automatically identified and can be marked as available for swaps.
                    Protected days like holidays and study leave cannot be swapped.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="calendar" className="mb-6">
          <TabsList>
            <TabsTrigger value="calendar">Calendar</TabsTrigger>
            <TabsTrigger value="availability">Availability</TabsTrigger>
            <TabsTrigger value="protected-dates">Protected Dates</TabsTrigger>
          </TabsList>
          <TabsContent value="calendar" className="mt-4">
            <EditableCalendarView />
          </TabsContent>
          <TabsContent value="availability" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Availability Settings</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-600 mb-4">
                  Set which rest days you're willing to work for shift swaps.
                </p>
                <div className="bg-white p-6 rounded-lg border text-center">
                  <p className="text-gray-500">Switch to the Calendar view and click on rest days to toggle availability.</p>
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
                  Protected dates cannot be used for shift swaps.
                </p>
                <div className="overflow-hidden rounded-lg border">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {/* Example protected dates - this would be populated from the API */}
                      <tr>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">May 17, 2024</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <span className="px-2 py-1 text-xs rounded-full bg-yellow-100 text-yellow-800">Study Leave</span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">Annual training course</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}
