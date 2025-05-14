import * as XLSX from 'xlsx';
import { InsertShift } from '@shared/schema';

/**
 * Helper function to find a column name in an Excel row
 * @param row The Excel row object
 * @param possibleNames Array of possible column names to look for
 * @returns The actual column name found in the row, or null if not found
 */
function findColumnName(row: Record<string, any>, possibleNames: string[]): string | null {
  for (const name of possibleNames) {
    if (name in row) {
      return name;
    }
  }
  
  // Try case-insensitive match if no exact match was found
  const rowKeys = Object.keys(row);
  for (const name of possibleNames) {
    const lowerName = name.toLowerCase();
    const match = rowKeys.find(key => key.toLowerCase() === lowerName);
    if (match) {
      return match;
    }
  }
  
  return null;
}

/**
 * Parses Excel data containing shift information.
 * @param buffer The Excel file buffer
 * @returns An array of shifts
 */
export function parseExcelShifts(buffer: Buffer): InsertShift[] {
  try {
    // Read the Excel file
    const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
    
    // Get the first worksheet
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    
    // Convert to JSON
    const data = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
    
    console.log(`Loaded Excel file. Found ${data.length} rows`);
    if (data.length > 0) {
      console.log("Sample row:", JSON.stringify(data[0]));
    }
    
    // Get the column names from the first row
    const sampleRow = data.length > 0 ? data[0] as Record<string, any> : {};
    console.log("Available columns:", Object.keys(sampleRow));
    
    // Identify date and shift columns
    const dateColumn = findColumnName(sampleRow, [
      'Date', 'date', 'DATE', 'Duty Date', 'ShiftDate', 'Day', 'WorkDate'
    ]);
    
    const shiftColumn = findColumnName(sampleRow, [
      'Shift', 'shift', 'SHIFT', 'ShiftTime', 'Duty', 'Time', 'Hours', 'Rota'
    ]);
    
    console.log(`Using columns - Date: "${dateColumn}", Shift: "${shiftColumn}"`);
    
    if (!dateColumn || !shiftColumn) {
      console.error("Could not find required date and shift columns");
      return [];
    }
    
    // Array to store shifts
    const shifts: InsertShift[] = [];
    
    // Process each row
    for (const row of data as Record<string, any>[]) {
      if (!row[dateColumn] || !row[shiftColumn]) {
        continue; // Skip rows without date or shift info
      }
      
      // Parse the date
      let date: Date;
      
      if (row[dateColumn] instanceof Date) {
        date = row[dateColumn];
      } else if (typeof row[dateColumn] === 'string') {
        date = new Date(row[dateColumn]);
      } else if (typeof row[dateColumn] === 'number') {
        // Excel date (number of days since 1/1/1900)
        const dateInfo = XLSX.SSF.parse_date_code(row[dateColumn]);
        date = new Date(dateInfo.y, dateInfo.m - 1, dateInfo.d);
      } else {
        continue; // Skip invalid date
      }
      
      if (isNaN(date.getTime())) {
        continue; // Skip invalid date
      }
      
      // Process the shift value
      const shiftValue = String(row[shiftColumn]).trim().toUpperCase();
      
      // Handle different shift types
      if (shiftValue === 'REST' || shiftValue === 'OFF' || shiftValue === 'REST DAY' || 
          shiftValue === 'R/O' || shiftValue === 'R' || shiftValue === 'X') {
        // Rest day
        shifts.push({
          userId: 0,
          date: date,
          shiftType: 'rest_day',
          startTime: null,
          endTime: null,
          isProtected: false
        });
      } else if (shiftValue === 'A/L' || shiftValue === 'AL' || shiftValue === 'ANNUAL LEAVE') {
        // Annual leave
        shifts.push({
          userId: 0,
          date: date,
          shiftType: 'annual_leave',
          startTime: null,
          endTime: null,
          isProtected: true
        });
      } else if (shiftValue === 'HOLIDAY' || shiftValue === 'HOL' || shiftValue === 'BH') {
        // Holiday
        shifts.push({
          userId: 0,
          date: date,
          shiftType: 'holiday',
          startTime: null,
          endTime: null,
          isProtected: true
        });
      } else if (shiftValue === 'STUDY' || shiftValue === 'TRAINING' || shiftValue === 'COURSE') {
        // Study leave
        shifts.push({
          userId: 0,
          date: date,
          shiftType: 'study_leave',
          startTime: null,
          endTime: null,
          isProtected: false
        });
      } else {
        // Process regular work shifts
        let startTime: string | null = null;
        let endTime: string | null = null;
        let shiftType: 'day' | 'night' = 'day';
        
        // Check if it's explicitly a day or night shift
        if (shiftValue === 'D' || shiftValue === 'DAY' || shiftValue.includes('DAY')) {
          startTime = '07:00';
          endTime = '19:00';
          shiftType = 'day';
        } else if (shiftValue === 'N' || shiftValue === 'NIGHT' || shiftValue.includes('NIGHT')) {
          startTime = '19:00';
          endTime = '07:00';
          shiftType = 'night';
        } else if (shiftValue.includes('-')) {
          // Handle time ranges like "7-19" or "07:00-19:00"
          const timeParts = shiftValue.split('-');
          if (timeParts.length === 2) {
            // Format the times
            const formatTime = (time: string): string => {
              // Clean up the time string
              const timeStr = time.trim().replace(/[^\d:]/g, '');
              if (timeStr.includes(':')) {
                const [hours, minutes] = timeStr.split(':');
                return `${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}`;
              } else {
                return `${timeStr.padStart(2, '0')}:00`;
              }
            };
            
            startTime = formatTime(timeParts[0]);
            endTime = formatTime(timeParts[1]);
            
            // Determine if it's a day or night shift based on the start time
            const startHour = parseInt(startTime.split(':')[0], 10);
            shiftType = startHour >= 7 && startHour < 19 ? 'day' : 'night';
          }
        } else {
          // Default to day shift if we can't determine
          startTime = '07:00';
          endTime = '19:00';
        }
        
        shifts.push({
          userId: 0,
          date: date,
          shiftType,
          startTime,
          endTime,
          isProtected: false
        });
      }
    }
    
    console.log(`Processed ${shifts.length} valid shifts`);
    return shifts;
  } catch (error) {
    console.error('Error parsing Excel file:', error);
    return [];
  }
}