import * as XLSX from 'xlsx';
import { InsertShift, shiftTypeEnum } from '@shared/schema';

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
    const workbook = XLSX.read(buffer);
    
    // Get the first worksheet
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    
    // Convert to JSON
    const data = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
    
    console.log("Excel data loaded. Inspecting first row:", 
      data.length > 0 ? JSON.stringify(data[0]) : "No rows found");
    
    // Get the actual column names from the first row
    const sampleRow = data.length > 0 ? data[0] as Record<string, any> : {};
    console.log("Available columns:", Object.keys(sampleRow));
    
    // Identify the date and shift columns with expanded options for column names
    const dateColumn = findColumnName(sampleRow, [
      'Date', 'date', 'DATE', 'Duty Date', 'DUTY DATE', 'duty date', 'ShiftDate', 
      'Shift Date', 'shift date', 'SHIFT DATE', 'Day', 'day', 'DAY', 'WorkDate', 
      'work date', 'WORK DATE', 'Calendar Date', 'calendar date', 'CALENDAR DATE'
    ]);
    
    const shiftColumn = findColumnName(sampleRow, [
      'Shift', 'shift', 'SHIFT', 'ShiftTime', 'Shift Time', 'shift time', 'SHIFT TIME', 
      'Duty', 'DUTY', 'duty', 'Time', 'time', 'TIME', 'Hours', 'hours', 'HOURS', 
      'Shift Hours', 'shift hours', 'SHIFT HOURS', 'Working Hours', 'working hours', 
      'WORKING HOURS', 'Schedule', 'schedule', 'SCHEDULE', 'Rota', 'rota', 'ROTA',
      'Allocated Hours', 'allocated hours', 'Allocation'
    ]);
    
    console.log(`Using columns - Date: "${dateColumn}", Shift: "${shiftColumn}"`);
    
    if (!dateColumn || !shiftColumn) {
      console.error("Could not find required columns (Date and Shift) in the Excel file");
      return [];
    }
    
    // Array to store shifts
    const shifts: InsertShift[] = [];
    
    // Process each row
    for (const row of data as any[]) {
      // Skip rows without date or shift
      if (!row[dateColumn] || !row[shiftColumn]) {
        console.log("Skipping row with missing date or shift:", JSON.stringify(row));
        continue;
      }
      
      // Parse the date using the identified date column
      let date: Date;
      const rawDateValue = row[dateColumn];
      
      console.log(`Processing date value: ${rawDateValue}, type: ${typeof rawDateValue}`);
      
      if (typeof rawDateValue === 'string') {
        // Try to parse string date in various formats
        try {
          // Replace any non-standard date separators with standard ones
          const normalizedDateStr = String(rawDateValue).replace(/[./\\-]/g, '/');
          date = new Date(normalizedDateStr);
          console.log(`Parsed string date: ${normalizedDateStr} -> ${date.toISOString()}`);
        } catch (error) {
          console.log(`Error parsing string date: ${error}`);
          continue; // Skip if date parsing fails
        }
      } else if (rawDateValue instanceof Date) {
        // Use the Date object directly
        date = rawDateValue;
        console.log(`Using Date object: ${date.toISOString()}`);
      } else if (typeof rawDateValue === 'number') {
        // Excel date (number of days since 1/1/1900)
        try {
          const dateInfo = XLSX.SSF.parse_date_code(rawDateValue);
          date = new Date(Date.UTC(dateInfo.y, dateInfo.m - 1, dateInfo.d));
          console.log(`Parsed Excel date number: ${rawDateValue} -> ${date.toISOString()}`);
        } catch (error) {
          console.log(`Error parsing Excel date number: ${error}`);
          continue; // Skip if date parsing fails
        }
      } else {
        console.log(`Unhandled date type: ${typeof rawDateValue}`);
        continue; // Skip unhandled date types
      }
      
      // Final validation of the date
      if (!date || isNaN(date.getTime())) {
        console.log(`Invalid date: ${rawDateValue}`);
        continue; // Skip invalid dates
      }
      
      // Get shift value using the identified shift column
      const shiftValue = String(row[shiftColumn]).trim().toUpperCase();
      
      // Process different shift types
      if (shiftValue === 'REST' || shiftValue === 'OFF' || shiftValue === 'REST DAY') {
        // Add rest day
        shifts.push({
          userId: 0, // Will be set by the API handler
          date: date,
          shiftType: 'rest_day',
          startTime: null,
          endTime: null,
          isProtected: false
        });
      } else if (shiftValue === 'ANNUAL LEAVE' || shiftValue === 'A/L' || shiftValue === 'AL') {
        // Add annual leave
        shifts.push({
          userId: 0,
          date: date,
          shiftType: 'annual_leave',
          startTime: null,
          endTime: null,
          isProtected: false
        });
      // Study leave has been removed as requested
      } else if (shiftValue === 'HOLIDAY' || shiftValue === 'HOL') {
        // Add holiday
        shifts.push({
          userId: 0,
          date: date,
          shiftType: 'holiday',
          startTime: null,
          endTime: null,
          isProtected: false
        });
      } else {
        // Parse shift times from the Shift column with improved pattern recognition
        let startTime: string | null = null;
        let endTime: string | null = null;
        let shiftType: typeof shiftTypeEnum.enumValues[number] = 'day';
        
        // Format times to ensure they have proper formatting (HH:MM)
        const formatTime = (time: string): string => {
          // Remove any non-numeric characters except colon
          const cleanTime = time.trim().replace(/[^\d:]/g, '');
          const parts = cleanTime.split(':');
          
          // Handle different time formats
          if (parts.length === 1) {
            // If only hours are provided, add minutes
            const hours = parseInt(parts[0], 10);
            // Ensure valid hours (0-23)
            const validHours = Math.min(Math.max(hours, 0), 23);
            return `${validHours.toString().padStart(2, '0')}:00`;
          }
          
          // Extract hours and minutes
          const hours = parseInt(parts[0], 10);
          const minutes = parseInt(parts[1], 10);
          
          // Ensure valid hours and minutes
          const validHours = Math.min(Math.max(hours, 0), 23);
          const validMinutes = Math.min(Math.max(minutes, 0), 59);
          
          // Round minutes to the nearest 15-minute increment (0, 15, 30, 45)
          const roundedMinutes = Math.round(validMinutes / 15) * 15;
          const finalMinutes = roundedMinutes === 60 ? 0 : roundedMinutes;
          
          return `${validHours.toString().padStart(2, '0')}:${finalMinutes.toString().padStart(2, '0')}`;
        };
        
        // Process common shift patterns
        if (shiftValue === 'D' || shiftValue === 'DAY') {
          // Standard day shift
          startTime = '07:00';
          endTime = '19:00';
          shiftType = 'day';
        } else if (shiftValue === 'N' || shiftValue === 'NIGHT') {
          // Standard night shift
          startTime = '19:00';
          endTime = '07:00';
          shiftType = 'night';
        } else if (shiftValue.includes('-')) {
          // Format: "07:00-19:00" or "7-19" or various other time range formats
          const timeParts = shiftValue.split('-');
          if (timeParts.length === 2) {
            startTime = formatTime(timeParts[0]);
            endTime = formatTime(timeParts[1]);
            
            // Determine if it's a day or night shift based on start time
            const startHour = parseInt(startTime.split(':')[0], 10);
            if (startHour >= 19 || startHour < 7) {
              shiftType = 'night';
            }
          }
        } else if (shiftValue.match(/\d+:\d+\s*to\s*\d+:\d+/i)) {
          // Format: "07:00 to 19:00"
          const timeParts = shiftValue.split(/\s*to\s*/i);
          if (timeParts.length === 2) {
            startTime = formatTime(timeParts[0]);
            endTime = formatTime(timeParts[1]);
            
            // Determine if it's a day or night shift based on start time
            const startHour = parseInt(startTime.split(':')[0], 10);
            if (startHour >= 19 || startHour < 7) {
              shiftType = 'night';
            }
          }
        } else {
          // Try to extract any time-like patterns
          const timePattern = /(\d{1,2})[:.h]?(\d{0,2})\s*(?:-|to|–|—)\s*(\d{1,2})[:.h]?(\d{0,2})/i;
          const matches = shiftValue.match(timePattern);
          
          if (matches && matches.length >= 5) {
            // Extract hours and minutes from the matches
            const startHour = parseInt(matches[1], 10);
            const startMinutes = matches[2] ? parseInt(matches[2], 10) : 0;
            const endHour = parseInt(matches[3], 10);
            const endMinutes = matches[4] ? parseInt(matches[4], 10) : 0;
            
            // Create properly formatted times
            startTime = `${startHour.toString().padStart(2, '0')}:${startMinutes.toString().padStart(2, '0')}`;
            endTime = `${endHour.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}`;
            
            // Determine if it's a day or night shift based on start time
            if (startHour >= 19 || startHour < 7) {
              shiftType = 'night';
            }
          } else {
            // Default to standard 12-hour day shift if no time pattern is found
            console.log(`Could not parse shift time from: ${shiftValue}. Using default day shift.`);
            startTime = '07:00';
            endTime = '19:00';
          }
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
    
    return shifts;
  } catch (error) {
    console.error('Error parsing Excel file:', error instanceof Error ? error.message : String(error));
    return [];
  }
}