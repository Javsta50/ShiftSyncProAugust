import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle, 
  CardDescription, 
  CardFooter 
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  Sun, 
  Moon, 
  BookOpen, 
  Palmtree, 
  Coffee, 
  Building, 
  Info, 
  AlertCircle, 
  ChevronLeft, 
  ChevronRight, 
  FileText, 
  Calendar, 
  X 
} from "lucide-react";
import { format } from "date-fns";

interface ImportedShift {
  date: string;
  shiftType: 'day' | 'night' | 'study_leave' | 'holiday' | 'rest_day';
  startTime?: string;
  endTime?: string;
  location?: string;
  notes?: string;
}

interface ImportedShiftsDisplayProps {
  shifts: ImportedShift[];
  fileName: string;
  fileType: string;
  onClear: () => void;
}

export function ImportedShiftsDisplay({
  shifts,
  fileName,
  fileType,
  onClear
}: ImportedShiftsDisplayProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const shiftsPerPage = 7;

  // Calculate pagination
  const indexOfLastShift = currentPage * shiftsPerPage;
  const indexOfFirstShift = indexOfLastShift - shiftsPerPage;
  const currentShifts = shifts.slice(indexOfFirstShift, indexOfLastShift);
  const totalPages = Math.ceil(shifts.length / shiftsPerPage);

  // Handle pagination
  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  // Get icon based on shift type
  const getShiftIcon = (shiftType: string) => {
    switch (shiftType) {
      case 'day':
        return <Sun className="h-5 w-5 text-green-500" />;
      case 'night':
        return <Moon className="h-5 w-5 text-red-500" />;
      case 'study_leave':
        return <BookOpen className="h-5 w-5 text-purple-500" />;
      case 'holiday':
        return <Palmtree className="h-5 w-5 text-pink-500" />;
      case 'annual_leave':
        return <Palmtree className="h-5 w-5 text-yellow-500" />;
      case 'rest_day':
        return <Coffee className="h-5 w-5 text-blue-400" />;
      default:
        return <Calendar className="h-5 w-5 text-gray-500" />;
    }
  };

  // Format date for display
  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return format(date, 'EEE, d MMM yyyy');
    } catch (error) {
      return dateString;
    }
  };

  // Format time for display
  const formatTime = (timeString?: string) => {
    if (!timeString) return '-';
    try {
      const date = new Date(timeString);
      return format(date, 'HH:mm');
    } catch (error) {
      return timeString;
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <FileText className="h-5 w-5 text-primary-600" />
            <div>
              <CardTitle className="text-lg">Imported Schedule (Preview Only)</CardTitle>
              <CardDescription>
                From {fileName} ({fileType.toUpperCase()})
              </CardDescription>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onClear}>
            <X className="h-4 w-4 mr-1" /> Clear
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="bg-amber-50 border border-amber-200 rounded-md p-3 mb-4">
          <div className="flex items-start space-x-2">
            <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
            <div>
              <p className="text-sm text-amber-800 font-medium">Preview Only</p>
              <p className="text-xs text-amber-700">
                This is only displaying the imported schedule for viewing. No changes have been made to your actual calendar data.
              </p>
            </div>
          </div>
        </div>

        <div className="border rounded-md overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[180px]">Date</TableHead>
                <TableHead>Shift Type</TableHead>
                <TableHead>Time</TableHead>
                <TableHead className="hidden md:table-cell">Location</TableHead>
                <TableHead className="hidden md:table-cell">Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {currentShifts.map((shift, index) => (
                <TableRow key={index}>
                  <TableCell className="font-medium">
                    {formatDate(shift.date)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-2">
                      {getShiftIcon(shift.shiftType)}
                      <span className="capitalize">
                        {shift.shiftType.replace('_', ' ')}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {shift.startTime && shift.endTime 
                      ? `${formatTime(shift.startTime)} - ${formatTime(shift.endTime)}`
                      : '-'}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {shift.location ? (
                      <div className="flex items-center space-x-1">
                        <Building className="h-4 w-4 text-gray-500" />
                        <span>{shift.location}</span>
                      </div>
                    ) : '-'}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {shift.notes || '-'}
                  </TableCell>
                </TableRow>
              ))}

              {currentShifts.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-gray-500">
                    No shifts found in the imported file
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      {totalPages > 1 && (
        <CardFooter className="flex justify-between items-center pt-2">
          <p className="text-sm text-gray-500">
            Page {currentPage} of {totalPages}
          </p>
          <div className="flex space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrevPage}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="h-4 w-4 mr-1" /> Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleNextPage}
              disabled={currentPage === totalPages}
            >
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </CardFooter>
      )}
    </Card>
  );
}