import * as XLSX from 'xlsx';
import { InsertShift } from '@shared/schema';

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
    for (const row of data) {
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
      
      const formattedDate = date.toISOString().split('T')[0];
      const shiftValue = String(row['Shift']).trim().toUpperCase();
      
      // Process different shift types
      if (shiftValue === 'REST' || shiftValue === 'OFF' || shiftValue === 'REST DAY') {
        // Add rest day
        shifts.push({
          userId: 0, // Will be set by the API handler
          date: formattedDate,
          shiftType: 'rest_day',
          startTime: null,
          endTime: null,
          isProtected: false
        });
      } else if (shiftValue === 'ANNUAL LEAVE' || shiftValue === 'A/L' || shiftValue === 'AL') {
        // Add annual leave
        shifts.push({
          userId: 0,
          date: formattedDate,
          shiftType: 'annual_leave',
          startTime: null,
          endTime: null,
          isProtected: false
        });
      } else if (shiftValue === 'STUDY' || shiftValue === 'STUDY LEAVE' || shiftValue === 'SL') {
        // Add study leave
        shifts.push({
          userId: 0,
          date: formattedDate,
          shiftType: 'study_leave',
          startTime: null,
          endTime: null,
          isProtected: false
        });
      } else if (shiftValue === 'HOLIDAY' || shiftValue === 'HOL') {
        // Add holiday
        shifts.push({
          userId: 0,
          date: formattedDate,
          shiftType: 'holiday',
          startTime: null,
          endTime: null,
          isProtected: false
        });
      } else {
        // Parse shift times - common formats like "07:00-19:00" or "D" for day, "N" for night
        let startTime: string | null = null;
        let endTime: string | null = null;
        let shiftType: 'day' | 'night' = 'day';
        
        // Process specific shorthand notations
        if (shiftValue === 'D' || shiftValue === 'DAY') {
          startTime = '07:00';
          endTime = '19:00';
          shiftType = 'day';
        } else if (shiftValue === 'N' || shiftValue === 'NIGHT') {
          startTime = '19:00';
          endTime = '07:00';
          shiftType = 'night';
        } else {
          // Try to extract start and end times (format like "07:00-19:00")
          const timeParts = shiftValue.split('-');
          if (timeParts.length === 2) {
            // Format times to ensure they have proper formatting (HH:MM)
            const formatTime = (time: string): string => {
              const parts = time.trim().split(':');
              if (parts.length === 1) {
                // If only hours are provided, add minutes
                return `${parts[0].padStart(2, '0')}:00`;
              }
              return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
            };
            
            startTime = formatTime(timeParts[0]);
            endTime = formatTime(timeParts[1]);
            
            // Determine if it's a day or night shift based on start time
            const startHour = parseInt(startTime.split(':')[0], 10);
            if (startHour >= 19 || startHour < 7) {
              shiftType = 'night';
            }
          }
        }
        
        shifts.push({
          userId: 0,
          date: formattedDate,
          shiftType,
          startTime,
          endTime,
          isProtected: false
        });
      }
    }
    
    return shifts;
  } catch (error) {
    console.error('Error parsing Excel file:', error);
    return [];
  }
}