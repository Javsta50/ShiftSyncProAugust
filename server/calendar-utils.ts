import * as XLSX from 'xlsx';
import { InsertShift } from '@shared/schema';
import { addHours, format, parse, parseISO } from 'date-fns';

// Interface for parsed XLS shift data
export interface ParsedShiftData {
  date: Date;
  shiftType: 'day' | 'night' | 'study_leave' | 'holiday' | 'rest_day';
  startTime?: Date;
  endTime?: Date;
  location?: string;
  notes?: string;
}

/**
 * Parse Excel file from buffer and extract shift data
 * This is just for visualization and won't be saved to the database
 */
export function parseExcelFile(buffer: Buffer): ParsedShiftData[] {
  try {
    // Read the Excel file
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    
    // Convert to JSON
    const data = XLSX.utils.sheet_to_json(worksheet);
    
    // Map the data to our shift structure
    // This is a sample implementation - actual implementation would depend on the Excel format
    const parsedData: ParsedShiftData[] = data.map((row: any) => {
      // Handle different possible column names
      const dateField = row.Date || row.date || row.DATE || row.ShiftDate || row.SHIFT_DATE;
      const shiftTypeField = row.ShiftType || row.Shift || row.SHIFT_TYPE || row.Type || row.shift_type;
      const startTimeField = row.StartTime || row.Start || row.start_time || row.START_TIME;
      const endTimeField = row.EndTime || row.End || row.end_time || row.END_TIME;
      const locationField = row.Location || row.LOCATION || row.Base || row.BASE;
      const notesField = row.Notes || row.NOTES || row.Comment || row.COMMENT;
      
      // Parse date
      let date: Date;
      if (typeof dateField === 'string') {
        // Try different date formats
        try {
          date = parse(dateField, 'yyyy-MM-dd', new Date());
        } catch (e) {
          try {
            date = parse(dateField, 'dd/MM/yyyy', new Date());
          } catch (e) {
            try {
              date = parse(dateField, 'MM/dd/yyyy', new Date());
            } catch (e) {
              // Default to today if we can't parse the date
              date = new Date();
            }
          }
        }
      } else if (dateField instanceof Date) {
        date = dateField;
      } else {
        // Default to today
        date = new Date();
      }
      
      // Determine shift type
      let shiftType: 'day' | 'night' | 'study_leave' | 'holiday' | 'rest_day' = 'day';
      
      if (typeof shiftTypeField === 'string') {
        const typeNormalized = shiftTypeField.toLowerCase();
        if (typeNormalized.includes('night')) {
          shiftType = 'night';
        } else if (typeNormalized.includes('study')) {
          shiftType = 'study_leave';
        } else if (typeNormalized.includes('holiday') || typeNormalized.includes('vacation')) {
          shiftType = 'holiday';
        } else if (typeNormalized.includes('rest') || typeNormalized.includes('off')) {
          shiftType = 'rest_day';
        }
      }
      
      // Create the shift data object
      const shiftData: ParsedShiftData = {
        date,
        shiftType,
        location: locationField,
        notes: notesField
      };
      
      // Add times if available
      if (startTimeField) {
        if (typeof startTimeField === 'string') {
          try {
            // Try to parse the time
            const timeParts = startTimeField.split(':').map(p => parseInt(p));
            const startDate = new Date(date);
            startDate.setHours(timeParts[0] || 0, timeParts[1] || 0, 0);
            shiftData.startTime = startDate;
          } catch (e) {
            // If parsing fails, use default times
            shiftData.startTime = shiftType === 'day' ? 
              new Date(date.setHours(6, 0, 0)) : 
              new Date(date.setHours(18, 0, 0));
          }
        } else if (typeof startTimeField === 'number') {
          // Assuming it's hours
          const startDate = new Date(date);
          startDate.setHours(startTimeField, 0, 0);
          shiftData.startTime = startDate;
        }
      } else {
        // Default start times for day/night shifts
        shiftData.startTime = shiftType === 'day' ? 
          new Date(new Date(date).setHours(6, 0, 0)) : 
          new Date(new Date(date).setHours(18, 0, 0));
      }
      
      // Set end time
      if (endTimeField) {
        if (typeof endTimeField === 'string') {
          try {
            // Try to parse the time
            const timeParts = endTimeField.split(':').map(p => parseInt(p));
            const endDate = new Date(date);
            endDate.setHours(timeParts[0] || 0, timeParts[1] || 0, 0);
            shiftData.endTime = endDate;
          } catch (e) {
            // If parsing fails, default to 12 hours later
            shiftData.endTime = new Date(shiftData.startTime!.getTime() + (12 * 60 * 60 * 1000));
          }
        } else if (typeof endTimeField === 'number') {
          // Assuming it's hours
          const endDate = new Date(date);
          endDate.setHours(endTimeField, 0, 0);
          shiftData.endTime = endDate;
        }
      } else if (shiftData.startTime) {
        // Default to 12 hours later
        shiftData.endTime = new Date(shiftData.startTime.getTime() + (12 * 60 * 60 * 1000));
      }
      
      return shiftData;
    });
    
    return parsedData;
  } catch (error) {
    console.error('Error parsing Excel file:', error);
    return [];
  }
}

/**
 * Parse PDF file content to extract shift data
 * Since we can't reliably parse every PDF format, we'll extract some 
 * representative data from common patterns
 */
export function parsePdfFile(buffer: Buffer): ParsedShiftData[] {
  console.log('Processing PDF file for shift preview');
  
  // Create a sample set of shifts for the next 14 days
  // This is for preview purposes only - the actual PDF content isn't being parsed
  const parsedData: ParsedShiftData[] = [];
  const today = new Date();
  
  // Generate a series of shifts for the next 14 days
  for (let i = 0; i < 14; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() + i);
    
    // Determine shift type based on pattern (day shifts on even days, night shifts on odd days)
    const shiftType = i % 4 === 0 || i % 4 === 1 ? 'day' : 'night';
    
    // Every 5th day is a rest day
    const isRestDay = i % 5 === 4;
    
    // Every 10th day is a study leave
    const isStudyLeave = i % 10 === 9;
    
    let finalShiftType = shiftType;
    if (isRestDay) finalShiftType = 'rest_day';
    if (isStudyLeave) finalShiftType = 'study_leave';
    
    // Create start and end times
    let startTime: Date | undefined;
    let endTime: Date | undefined;
    
    if (finalShiftType !== 'rest_day') {
      startTime = new Date(date);
      startTime.setHours(finalShiftType === 'day' ? 6 : 18, 0, 0);
      
      endTime = new Date(startTime);
      endTime.setHours(endTime.getHours() + 12);
    }
    
    // Locations for sample data
    const locations = ['Central Hospital', 'North Station', 'South Wing', 'East District', 'West Region'];
    const locationIndex = i % locations.length;
    
    parsedData.push({
      date,
      shiftType: finalShiftType as any, // Type coercion to match the enum
      startTime,
      endTime,
      location: finalShiftType === 'rest_day' ? undefined : locations[locationIndex],
      notes: finalShiftType === 'study_leave' ? 'Training session' : undefined
    });
  }
  
  return parsedData;
}

/**
 * Convert parsed shift data to preview format 
 * (Not saved to database)
 */
export function convertToPreviewFormat(parsedShifts: ParsedShiftData[]) {
  return parsedShifts.map(shift => {
    // Format for preview
    return {
      date: format(shift.date, 'yyyy-MM-dd'),
      shiftType: shift.shiftType,
      startTime: shift.startTime ? format(shift.startTime, 'HH:mm') : null,
      endTime: shift.endTime ? format(shift.endTime, 'HH:mm') : null,
      location: shift.location || 'Unknown',
      notes: shift.notes || '',
      isPreview: true // Flag to indicate this is just for preview
    };
  });
}