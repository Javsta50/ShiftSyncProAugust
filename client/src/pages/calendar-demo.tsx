import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Info, FileUp, AlertCircle, CheckCircle2, Calendar } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FileUpload } from "@/components/calendar/file-upload";
import { ImportedShiftsDisplay } from "@/components/calendar/imported-shifts-display";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function CalendarDemo() {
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
        <title>ShiftSync - Calendar Demo</title>
        <meta name="description" content="Demo of the file import functionality for ShiftSync's calendar." />
      </Helmet>

      <div className="container mx-auto px-4 py-6">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              <Calendar className="inline mr-2 h-6 w-6 text-primary-600" />
              Calendar Import Demo
            </h1>
            <p className="text-gray-600">
              Try importing an Excel or PDF file to view schedule data
            </p>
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
                  Upload your Excel or PDF schedule to view it.
                  This will not modify any calendar data.
                </DialogDescription>
              </DialogHeader>
              <Alert variant="warning" className="my-3">
                <AlertCircle className="h-4 w-4" />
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
                    <span className="font-medium">Demo Mode:</span> This is a demonstration of 
                    the file import feature that allows viewing Excel and PDF schedule files without 
                    modifying your actual calendar data.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {!importedShifts.length && (
          <Card className="border-dashed border-2 border-gray-300">
            <CardContent className="p-10 text-center">
              <FileUp className="h-12 w-12 text-gray-400 mx-auto mb-3" />
              <h3 className="text-lg font-medium text-gray-900 mb-1">No schedule data</h3>
              <p className="text-gray-500 mb-4">
                Click the "Import Schedule" button above to upload and view your schedule file.
              </p>
              <Button 
                variant="outline" 
                onClick={() => setShowImportDialog(true)}
              >
                <FileUp className="h-4 w-4 mr-2" />
                Import Schedule
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}