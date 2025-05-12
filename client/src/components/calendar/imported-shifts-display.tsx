import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { X, Calendar, Info, Eye, EyeOff } from "lucide-react";
import { format, parseISO } from "date-fns";

interface ImportedShift {
  date: string;
  shiftType: string;
  startTime: string | null;
  endTime: string | null;
  location: string;
  notes: string;
  isPreview: boolean;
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
  const [isExpanded, setIsExpanded] = useState(false);
  
  // Group shifts by date for easier display
  const shiftsByDate = shifts.reduce((acc: Record<string, ImportedShift[]>, shift) => {
    const dateKey = shift.date;
    if (!acc[dateKey]) {
      acc[dateKey] = [];
    }
    acc[dateKey].push(shift);
    return acc;
  }, {});
  
  const fileTypeIcon = fileType.includes('pdf') ? 
    <span className="text-red-500 font-semibold">PDF</span> : 
    <span className="text-green-500 font-semibold">Excel</span>;
    
  // Show only the first 3 dates unless expanded
  const dates = Object.keys(shiftsByDate).sort();
  const displayDates = isExpanded ? dates : dates.slice(0, 3);
  
  return (
    <Card className="border-green-200 bg-green-50">
      <CardHeader className="pb-2">
        <div className="flex justify-between items-center">
          <CardTitle className="text-lg flex items-center">
            <Calendar className="h-5 w-5 mr-2 text-green-600" /> 
            Imported Schedule {fileTypeIcon}
          </CardTitle>
          <Button variant="ghost" size="sm" onClick={onClear} className="h-8 w-8 p-0">
            <X className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-gray-600 mb-3">
          Viewing imported schedule from <span className="font-medium">{fileName}</span>. 
          These shifts are for reference only and don't affect your actual calendar.
        </p>
        
        <div className="space-y-4">
          {displayDates.map(dateStr => (
            <div key={dateStr} className="border-l-4 border-green-400 pl-3 py-1">
              <h4 className="font-medium mb-2">{format(parseISO(dateStr), 'EEEE, MMMM d, yyyy')}</h4>
              <div className="space-y-2">
                {shiftsByDate[dateStr].map((shift, idx) => (
                  <div key={idx} className="bg-white p-2 rounded border border-gray-200 text-sm">
                    <div className="flex justify-between">
                      <div>
                        <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
                          shift.shiftType === 'day' ? 'bg-green-100 text-green-800' : 
                          shift.shiftType === 'night' ? 'bg-purple-100 text-purple-800' :
                          shift.shiftType === 'rest_day' ? 'bg-blue-100 text-blue-800' :
                          shift.shiftType === 'study_leave' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {shift.shiftType.replace('_', ' ')}
                        </span>
                      </div>
                      {(shift.startTime && shift.endTime) && (
                        <div className="text-gray-600 text-xs">
                          {shift.startTime} - {shift.endTime}
                        </div>
                      )}
                    </div>
                    {shift.location && <div className="mt-1 text-gray-700">Location: {shift.location}</div>}
                    {shift.notes && <div className="mt-1 text-gray-600 text-xs">{shift.notes}</div>}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        
        {dates.length > 3 && (
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => setIsExpanded(!isExpanded)} 
            className="mt-3 w-full text-xs"
          >
            {isExpanded ? (
              <>
                <EyeOff className="h-3 w-3 mr-1" /> Show Less
              </>
            ) : (
              <>
                <Eye className="h-3 w-3 mr-1" /> Show {dates.length - 3} More Days
              </>
            )}
          </Button>
        )}
        
        <div className="flex items-center mt-4 bg-green-100 p-2 rounded text-xs text-green-700">
          <Info className="h-3 w-3 mr-1 flex-shrink-0" />
          <span>
            To modify your actual shifts, use the shift editor in the Calendar view. 
            This imported data is for reference only.
          </span>
        </div>
      </CardContent>
    </Card>
  );
}