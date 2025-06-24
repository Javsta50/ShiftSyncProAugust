import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Upload, X, FileText, CheckCircle, AlertTriangle } from "lucide-react";
import { useCalendar } from "@/hooks/use-calendar";
import { apiRequest, queryClient } from "@/lib/queryClient";

export function FileImport() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<'initial' | 'success' | 'error'>('initial');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [importedCount, setImportedCount] = useState(0);
  
  const { toast } = useToast();
  const { refreshCalendar } = useCalendar();
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selectedFile = e.target.files[0];
      
      // Check file type
      const extension = selectedFile.name.split('.').pop()?.toLowerCase();
      if (!['xlsx', 'xls'].includes(extension || '')) {
        toast({
          title: "Invalid file type",
          description: "Please upload an Excel file (.xlsx, .xls)",
          variant: "destructive"
        });
        e.target.value = ''; // Clear the input
        return;
      }
      
      // Check file size (5MB limit)
      if (selectedFile.size > 5 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: "Maximum file size is 5MB",
          variant: "destructive"
        });
        e.target.value = ''; // Clear the input
        return;
      }
      
      setFile(selectedFile);
      setUploadStatus('initial');
      setErrorMessage(null);
    }
  };
  
  const clearFileSelection = () => {
    setFile(null);
    setUploadStatus('initial');
    setErrorMessage(null);
    setImportedCount(0);
  };
  
  const handleUpload = async () => {
    if (!file) return;
    
    setIsUploading(true);
    setUploadProgress(0);
    
    try {
      // Create a FormData instance
      const formData = new FormData();
      formData.append('file', file);
      
      // Simulate progress for better UX (since fetch doesn't report upload progress easily)
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => {
          const newProgress = prev + (100 - prev) * 0.1;
          return newProgress > 90 ? 90 : newProgress;
        });
      }, 200);
      
      // Upload the file
      const response = await apiRequest('POST', '/api/shifts/import', formData);
      const result = await response.json();
      
      clearInterval(progressInterval);
      setUploadProgress(100);
      
      if (response.ok) {
        setUploadStatus('success');
        setImportedCount(result.shifts.length);
        toast({
          title: "Import successful",
          description: `Successfully imported ${result.shifts.length} shifts`,
          variant: "default",
        });
        
        // Refresh calendar to show new shifts
        await refreshCalendar();
        
        // Also invalidate user availability sidebar cache
        queryClient.invalidateQueries({ queryKey: ['/api/shifts', 'user-availability'] });
      } else {
        setUploadStatus('error');
        setErrorMessage(result.error || 'Failed to import shifts');
        toast({
          title: "Import failed",
          description: result.error || 'Failed to import shifts',
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error uploading file:", error);
      setUploadStatus('error');
      
      // Check if it's an authentication error
      if (error instanceof Error && error.message.includes('401')) {
        setErrorMessage('Session expired. Please refresh the page and log in again.');
        toast({
          title: "Authentication Required",
          description: "Your session has expired. Please refresh the page and log in again.",
          variant: "destructive",
        });
      } else {
        setErrorMessage(error instanceof Error ? error.message : 'Failed to import shifts');
        toast({
          title: "Import failed",
          description: "An error occurred while uploading the file",
          variant: "destructive",
        });
      }
    } finally {
      setIsUploading(false);
    }
  };
  
  return (
    <Card className="p-6">
      <div className="space-y-6">
        <div className="flex flex-col items-center gap-2">
          <h2 className="text-lg font-semibold">Import Excel Shifts</h2>
          <p className="text-sm text-muted-foreground text-center">
            Import your shifts from GRS in the top right of Individual duties shifts &gt; Actions &gt; Export to XLS 
            (of the specified date ranges you wish to import to ShiftSync). ShiftSync will automatically extract and 
            add them to your calendar.
          </p>
        </div>
        
        {!file ? (
          <div 
            className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center cursor-pointer hover:bg-gray-50 transition-colors"
            onClick={() => document.getElementById('file-upload')?.click()}
          >
            <input
              id="file-upload"
              type="file"
              className="hidden"
              accept=".xlsx,.xls"
              onChange={handleFileChange}
            />
            <Upload className="h-10 w-10 text-gray-400 mx-auto mb-4" />
            <p className="text-sm font-medium">Click to upload or drag and drop</p>
            <p className="text-xs text-gray-500 mt-1">Excel files only (.xls/.xlsx) from GRS (max 5MB)</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center gap-3">
                <FileText className="h-8 w-8 text-blue-500" />
                <div>
                  <p className="text-sm font-medium truncate max-w-[200px]">{file.name}</p>
                  <p className="text-xs text-gray-500">{(file.size / 1024).toFixed(1)} KB</p>
                </div>
              </div>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={clearFileSelection}
                disabled={isUploading}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            
            {uploadStatus === 'success' ? (
              <div className="bg-green-50 p-3 rounded-lg flex items-center gap-3">
                <CheckCircle className="h-6 w-6 text-green-500" />
                <div>
                  <p className="text-sm font-medium">Import successful</p>
                  <p className="text-xs text-gray-600">Imported {importedCount} shifts</p>
                </div>
              </div>
            ) : uploadStatus === 'error' ? (
              <div className="bg-red-50 p-3 rounded-lg flex items-center gap-3">
                <AlertTriangle className="h-6 w-6 text-red-500" />
                <div>
                  <p className="text-sm font-medium">Import failed</p>
                  <p className="text-xs text-gray-600">{errorMessage}</p>
                </div>
              </div>
            ) : null}
            
            {isUploading && (
              <div className="space-y-2">
                <Progress value={uploadProgress} className="h-2" />
                <p className="text-xs text-center text-gray-500">Uploading... {Math.round(uploadProgress)}%</p>
              </div>
            )}
            
            <div className="flex justify-end gap-2">
              <Button 
                variant="outline" 
                onClick={clearFileSelection}
                disabled={isUploading}
              >
                Cancel
              </Button>
              <Button 
                onClick={handleUpload} 
                disabled={isUploading || uploadStatus === 'success'}
              >
                {isUploading ? 'Uploading...' : 'Import Shifts'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}