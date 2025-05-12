import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import { Progress } from '@/components/ui/progress';
import { FileUp, Upload, AlertCircle, CheckCircle2, FileText, File } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';

interface FileUploadProps {
  onFileProcessed?: (data: any) => void;
  allowedFileTypes?: string[];
  title?: string;
  description?: string;
  endpoint?: string;
  showPreview?: boolean;
}

export function FileUpload({ 
  onFileProcessed,
  allowedFileTypes = ['.xlsx', '.xls', '.pdf'],
  title = 'Upload Calendar File',
  description = 'Upload your schedule file to view (will not modify your calendar)',
  endpoint = '/api/calendar/upload',
  showPreview = false
}: FileUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0] || null;
    
    if (!selectedFile) {
      return;
    }
    
    // Check file type
    const fileExtension = selectedFile.name.split('.').pop()?.toLowerCase();
    const isAllowedType = allowedFileTypes.some(type => 
      type.includes(fileExtension || '')
    );
    
    if (!isAllowedType) {
      toast({
        title: 'Invalid file type',
        description: `Please upload one of the following: ${allowedFileTypes.join(', ')}`,
        variant: 'destructive'
      });
      return;
    }

    setFile(selectedFile);
    
    // Create preview for PDF
    if (selectedFile.type === 'application/pdf' && showPreview) {
      const url = URL.createObjectURL(selectedFile);
      setPreviewUrl(url);
    } else {
      setPreviewUrl(null);
    }

    toast({
      title: 'File selected',
      description: `Ready to upload: ${selectedFile.name}`,
    });
  };

  const handleUpload = async () => {
    if (!file) {
      toast({
        title: 'No file selected',
        description: 'Please select a file first',
        variant: 'destructive'
      });
      return;
    }
    
    setIsUploading(true);
    setProgress(10);
    
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      // Simulate progress for better UX
      const progressInterval = setInterval(() => {
        setProgress(prev => {
          const newProgress = prev + 10;
          return newProgress > 90 ? 90 : newProgress;
        });
      }, 500);
      
      const response = await fetch(endpoint, {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });
      
      clearInterval(progressInterval);
      
      if (!response.ok) {
        throw new Error(`Upload failed: ${response.statusText}`);
      }
      
      setProgress(100);
      
      const data = await response.json();
      
      toast({
        title: 'Upload successful',
        description: 'Your file has been processed successfully.',
      });
      
      if (onFileProcessed) {
        onFileProcessed(data);
      }
    } catch (error: any) {
      console.error('Upload error:', error);
      toast({
        title: 'Upload failed',
        description: error.message || 'Something went wrong during upload',
        variant: 'destructive'
      });
    } finally {
      setIsUploading(false);
      // Reset progress after a short delay for animation
      setTimeout(() => setProgress(0), 1000);
    }
  };

  const handleButtonClick = () => {
    fileInputRef.current?.click();
  };

  const getFileIcon = () => {
    if (!file) return <Upload className="w-12 h-12 text-gray-400" />;
    
    if (file.type.includes('pdf')) {
      return <FileText className="w-12 h-12 text-red-500" />;
    } else if (file.type.includes('sheet') || file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
      return <FileText className="w-12 h-12 text-green-500" />;
    }
    
    return <File className="w-12 h-12 text-blue-500" />;
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center p-4 border-2 border-dashed rounded-lg border-gray-300 bg-gray-50 hover:bg-gray-100 transition">
          <input 
            type="file" 
            ref={fileInputRef}
            className="hidden" 
            onChange={handleFileChange}
            accept={allowedFileTypes.join(',')}
          />
          
          <div className="flex flex-col items-center justify-center py-5 text-center">
            <div className="mb-4">
              {getFileIcon()}
            </div>
            
            {file ? (
              <div className="mb-4 text-center">
                <p className="font-medium">{file.name}</p>
                <p className="text-sm text-gray-500">
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                </p>
              </div>
            ) : (
              <div className="mb-4 text-center">
                <p className="text-gray-500">{description}</p>
                <p className="text-xs text-gray-400 mt-1">
                  Supported formats: {allowedFileTypes.join(', ')}
                </p>
              </div>
            )}
            
            {!isUploading ? (
              <div className="flex gap-2">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={handleButtonClick}
                >
                  <FileUp className="mr-2 h-4 w-4" />
                  {file ? 'Choose another file' : 'Select file'}
                </Button>
                
                {file && (
                  <Button 
                    type="button" 
                    onClick={handleUpload}
                  >
                    <Upload className="mr-2 h-4 w-4" />
                    Upload file
                  </Button>
                )}
              </div>
            ) : (
              <div className="w-full max-w-xs">
                <Progress value={progress} className="h-2" />
                <p className="text-sm text-center mt-2">Uploading... {progress}%</p>
              </div>
            )}
          </div>
        </div>
        
        {previewUrl && showPreview && (
          <div className="mt-4">
            <h3 className="mb-2 font-medium">Preview:</h3>
            <div className="max-h-60 overflow-y-auto border rounded">
              <object 
                data={previewUrl} 
                type="application/pdf" 
                width="100%" 
                height="200px"
              >
                <p>Unable to display PDF preview</p>
              </object>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}