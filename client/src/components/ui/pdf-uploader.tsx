import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { useCalendar } from "@/hooks/use-calendar";
import { Label } from "@/components/ui/label";
import { FileUp, AlertTriangle, FileText, CheckCircle, X } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface PDFUploaderProps {
  onSuccess?: () => void;
}

export default function PDFUploader({ onSuccess }: PDFUploaderProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [processingStatus, setProcessingStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const { refreshCalendar } = useCalendar();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (selectedFile.type !== 'application/pdf') {
        toast({
          variant: "destructive",
          title: "Invalid file type",
          description: "Please select a PDF file."
        });
        return;
      }
      
      if (selectedFile.size > 10 * 1024 * 1024) { // 10MB limit
        toast({
          variant: "destructive",
          title: "File too large",
          description: "PDF file must be less than 10MB."
        });
        return;
      }
      
      setFile(selectedFile);
      setProcessingStatus('idle');
    }
  };
  
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };
  
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      if (droppedFile.type !== 'application/pdf') {
        toast({
          variant: "destructive",
          title: "Invalid file type",
          description: "Please select a PDF file."
        });
        return;
      }
      
      if (droppedFile.size > 10 * 1024 * 1024) { // 10MB limit
        toast({
          variant: "destructive",
          title: "File too large",
          description: "PDF file must be less than 10MB."
        });
        return;
      }
      
      setFile(droppedFile);
      setProcessingStatus('idle');
    }
  };
  
  const handleUpload = async () => {
    if (!file) return;
    
    try {
      setIsUploading(true);
      setUploadProgress(0);
      
      // Simulate upload progress
      const interval = setInterval(() => {
        setUploadProgress(prev => {
          if (prev >= 95) {
            clearInterval(interval);
            return 95;
          }
          return prev + 5;
        });
      }, 100);
      
      // Create form data
      const formData = new FormData();
      formData.append('pdfFile', file);
      
      // Upload the file
      // In a real implementation, you would use the actual API endpoint
      setProcessingStatus('processing');
      
      // Simulate processing time
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Simulate API request (mock implementation for now)
      // const response = await apiRequest('POST', '/api/import-pdf', formData);
      
      clearInterval(interval);
      setUploadProgress(100);
      setProcessingStatus('success');
      
      toast({
        title: "PDF processed successfully",
        description: "Your schedule has been imported and processed."
      });
      
      // Refresh calendar to show newly imported shifts
      await refreshCalendar();
      
      if (onSuccess) {
        setTimeout(() => {
          onSuccess();
        }, 1500);
      }
    } catch (error) {
      setProcessingStatus('error');
      toast({
        variant: "destructive",
        title: "Upload failed",
        description: "There was a problem uploading your PDF. Please try again."
      });
    } finally {
      setIsUploading(false);
    }
  };
  
  const resetUpload = () => {
    setFile(null);
    setUploadProgress(0);
    setProcessingStatus('idle');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4 py-4">
      {!file ? (
        <div 
          className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:bg-gray-50 transition-colors"
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <FileUp className="h-10 w-10 text-gray-400 mx-auto mb-3" />
          <h3 className="text-sm font-medium text-gray-900">Drag & drop your PDF file here</h3>
          <p className="text-xs text-gray-500 mt-1">or click to browse your files</p>
          <p className="text-xs text-gray-500 mt-3">PDF files only, max 10MB</p>
          <input 
            type="file" 
            ref={fileInputRef}
            onChange={handleFileChange} 
            accept=".pdf" 
            className="hidden" 
          />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-gray-50 p-4 rounded-lg flex items-start">
            <div className="bg-white rounded-md p-2 mr-3">
              <FileText className="h-8 w-8 text-primary-500" />
            </div>
            <div className="flex-grow">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-medium text-sm truncate" title={file.name}>
                    {file.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {(file.size / 1024).toFixed(0)} KB
                  </p>
                </div>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={resetUpload}
                  disabled={isUploading}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              
              {isUploading && (
                <div className="mt-2">
                  <Progress value={uploadProgress} className="h-2" />
                  <p className="text-xs text-gray-500 mt-1">
                    {uploadProgress < 100 ? "Uploading..." : "Processing..."}
                  </p>
                </div>
              )}
              
              {processingStatus === 'processing' && (
                <div className="bg-blue-50 p-2 rounded-md mt-2 flex items-center text-xs text-blue-800">
                  <FileText className="h-3 w-3 mr-1 text-blue-500 animate-pulse" />
                  Analyzing PDF and extracting your schedule...
                </div>
              )}
              
              {processingStatus === 'success' && (
                <div className="bg-green-50 p-2 rounded-md mt-2 flex items-center text-xs text-green-800">
                  <CheckCircle className="h-3 w-3 mr-1 text-green-500" />
                  Schedule successfully imported!
                </div>
              )}
              
              {processingStatus === 'error' && (
                <div className="bg-red-50 p-2 rounded-md mt-2 flex items-center text-xs text-red-800">
                  <AlertTriangle className="h-3 w-3 mr-1 text-red-500" />
                  Error processing PDF. Please check the file and try again.
                </div>
              )}
            </div>
          </div>
          
          <div className="bg-yellow-50 p-3 rounded-md">
            <div className="flex">
              <AlertTriangle className="h-5 w-5 text-yellow-500 mr-2 flex-shrink-0" />
              <div>
                <h4 className="text-sm font-medium text-yellow-800">Important note</h4>
                <p className="text-xs text-yellow-700 mt-1">
                  The system will attempt to identify your shifts, rest days and protected dates.
                  Please review the imported schedule for accuracy.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
      
      <div className="pt-2 flex justify-end">
        {file && (
          <Button 
            onClick={handleUpload} 
            disabled={isUploading || processingStatus === 'processing' || processingStatus === 'success'}
          >
            {isUploading || processingStatus === 'processing' 
              ? "Processing..." 
              : processingStatus === 'success'
              ? "Processed"
              : "Upload & Process"
            }
          </Button>
        )}
      </div>
    </div>
  );
}
