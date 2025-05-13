import * as XLSX from 'xlsx';
import { InsertShift, shiftTypeEnum } from '@shared/schema';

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
    const data = XLSX.utils.sheet_to_json(worksheet);
    
    // Array to store shifts
    const shifts: InsertShift[] = [];
    
    // Process each row
    for (const row of data as any[]) {
      // Skip rows without date or shift
      if (!row['Date'] || !row['Shift']) continue;
      
      // Parse the date
      let dateStr: string;
      if (typeof row['Date'] === 'string') {
        // Try to parse date string
        dateStr = row['Date'];
      } else if (typeof row['Date'] === 'number') {
        // Excel date (number of days since 1/1/1900)
        const date = XLSX.SSF.parse_date_code(row['Date']);
        dateStr = `${date.y}-${String(date.m).padStart(2, '0')}-${String(date.d).padStart(2, '0')}`;
      } else {
        continue; // Skip invalid date
      }
      
      // Ensure the date is in YYYY-MM-DD format
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) continue; // Skip invalid dates
      
      // Use the Date object directly
      const shiftValue = String(row['Shift']).trim().toUpperCase();
      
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