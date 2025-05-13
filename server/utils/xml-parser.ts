import { parseString } from 'xml2js';
import { InsertShift, shiftTypeEnum } from '@shared/schema';

/**
 * Parses XML data containing shift information.
 * @param xmlData The XML data as a string
 * @returns A promise that resolves to an array of shifts
 */
export function parseXMLShifts(xmlData: string): Promise<InsertShift[]> {
  return new Promise((resolve, reject) => {
    parseString(xmlData, { explicitArray: false }, (err, result) => {
      if (err) {
        reject(new Error(`Failed to parse XML: ${err.message}`));
        return;
      }

      try {
        const shifts: InsertShift[] = [];
        
        // Check if the schedule data exists and has entries
        if (!result.schedule || !result.schedule.entry) {
          resolve([]);
          return;
        }

        // Handle both single entry and arrays of entries
        const entries = Array.isArray(result.schedule.entry) 
          ? result.schedule.entry 
          : [result.schedule.entry];

        // Process each entry and extract shift information
        for (const entry of entries) {
          if (!entry.date || !entry.shift) continue;

          const date = new Date(entry.date);
          
          // Skip invalid dates
          if (isNaN(date.getTime())) continue;

          const formattedDate = date.toISOString().split('T')[0];

          // Process different shift types
          if (entry.shift === 'REST' || entry.shift === 'OFF') {
            // Add rest day
            shifts.push({
              userId: 0, // Will be set by the caller
              date: formattedDate,
              shiftType: 'rest_day',
              startTime: null,
              endTime: null,
              isProtected: false
            });
          } else if (entry.shift === 'ANNUAL LEAVE' || entry.shift === 'A/L') {
            // Add annual leave
            shifts.push({
              userId: 0, // Will be set by the caller
              date: formattedDate,
              shiftType: 'annual_leave',
              startTime: null,
              endTime: null,
              isProtected: false
            });
          // Study leave has been removed as requested
          } else {
            // Parse shift times - assuming format like "07:00-19:00" or similar
            let startTime = null;
            let endTime = null;
            let shiftType: typeof shiftTypeEnum.enumValues[number] = 'day';
            
            // Try to extract start and end times
            const timeParts = entry.shift.split('-');
            if (timeParts.length === 2) {
              startTime = timeParts[0].trim();
              endTime = timeParts[1].trim();
              
              // Determine if it's a day or night shift based on start time
              const startHour = parseInt(startTime.split(':')[0], 10);
              if (startHour >= 19 || startHour < 7) {
                shiftType = 'night';
              }
            }
            
            shifts.push({
              userId: 0, // Will be set by the caller
              date: formattedDate,
              shiftType,
              startTime,
              endTime,
              isProtected: false
            });
          }
        }
        
        resolve(shifts);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        reject(new Error(`Error processing XML data: ${errorMessage}`));
      }
    });
  });
}