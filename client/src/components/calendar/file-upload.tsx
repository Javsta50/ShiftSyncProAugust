import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { FileUp, X, FileText, CheckCircle2, AlertCircle } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

interface FileUploadProps {
  onFileProcessed: (data: any) => void;
  allowedFileTypes: string[];
  endpoint: string;
  showPreview?: boolean;
  title?: string;
  description?: string;
}

export function FileUpload({
  onFileProcessed,
  allowedFileTypes,
  endpoint,
  showPreview = true,
  title = "Upload File",
  description = "Drag and drop a file here, or click to select a file"
}: FileUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Check if file type is allowed
  const isFileTypeAllowed = (file: File) => {
    const extension = "." + file.name.split(".").pop()?.toLowerCase();
    return allowedFileTypes.includes(extension);
  };

  const uploadMutation = useMutation({
    mutationFn: async (fileToUpload: File) => {
      const formData = new FormData();
      formData.append("file", fileToUpload);

      // Create a simulated upload progress
      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 200);

      try {
        const response = await fetch(endpoint, {
          method: "POST",
          body: formData,
        });

        clearInterval(progressInterval);
        setUploadProgress(100);

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(errorText || "Failed to upload file");
        }

        return await response.json();
      } catch (error) {
        clearInterval(progressInterval);
        setUploadProgress(0);
        throw error;
      }
    },
    onSuccess: (data) => {
      toast({
        title: "File uploaded successfully",
        description: `${file?.name} has been processed.`,
        variant: "default",
      });
      
      // After a short delay to show 100% progress, reset the state
      setTimeout(() => {
        setFile(null);
        setUploadProgress(0);
        onFileProcessed(data);
      }, 1000);
    },
    onError: (error: Error) => {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
      setFile(null);
      setUploadProgress(0);
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (isFileTypeAllowed(selectedFile)) {
        setFile(selectedFile);
      } else {
        toast({
          title: "Invalid file type",
          description: `Please upload one of the following: ${allowedFileTypes.join(", ")}`,
          variant: "destructive",
        });
      }
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);

    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      if (isFileTypeAllowed(droppedFile)) {
        setFile(droppedFile);
      } else {
        toast({
          title: "Invalid file type",
          description: `Please upload one of the following: ${allowedFileTypes.join(", ")}`,
          variant: "destructive",
        });
      }
    }
  };

  const handleUpload = () => {
    if (file) {
      uploadMutation.mutate(file);
    }
  };

  const handleCancelUpload = () => {
    setFile(null);
    setUploadProgress(0);
  };

  return (
    <div className="w-full">
      {!file && (
        <div
          className={`border-2 border-dashed rounded-md p-6 text-center cursor-pointer transition-colors ${
            isDragging
              ? "border-primary bg-primary-50"
              : "border-gray-300 hover:border-primary-300 hover:bg-gray-50"
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <FileUp className="h-10 w-10 mx-auto text-gray-400 mb-3" />
          <h3 className="text-lg font-medium text-gray-900">{title}</h3>
          <p className="text-sm text-gray-500 mt-1">{description}</p>
          <p className="text-xs text-gray-400 mt-3">
            Supported file types: {allowedFileTypes.join(", ")}
          </p>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
            accept={allowedFileTypes.join(",")}
          />
        </div>
      )}

      {file && (
        <Card className="border border-gray-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-3">
                <FileText className="h-8 w-8 text-primary-600" />
                <div>
                  <p className="font-medium text-sm">{file.name}</p>
                  <p className="text-xs text-gray-500">
                    {(file.size / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>
              {!uploadMutation.isPending && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleCancelUpload}
                  className="h-8 w-8"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>

            {uploadMutation.isPending ? (
              <div className="space-y-2">
                <Progress value={uploadProgress} className="h-2" />
                <p className="text-xs text-gray-500 text-right">
                  {uploadProgress}%
                </p>
              </div>
            ) : uploadMutation.isSuccess ? (
              <div className="flex items-center text-sm text-green-600">
                <CheckCircle2 className="h-4 w-4 mr-1" />
                <span>Upload complete</span>
              </div>
            ) : uploadMutation.isError ? (
              <div className="flex items-center text-sm text-red-600">
                <AlertCircle className="h-4 w-4 mr-1" />
                <span>Upload failed</span>
              </div>
            ) : (
              <Button
                onClick={handleUpload}
                className="w-full mt-2"
                size="sm"
              >
                Upload File
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}