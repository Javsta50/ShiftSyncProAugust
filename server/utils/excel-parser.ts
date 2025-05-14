import * as XLSX from 'xlsx';
import { InsertShift } from '@shared/schema';

/**
 * Simplified Excel parser that specifically targets the "IndividualDuties.xls" format
 * and extracts shifts based on the "Shift Date" and "Shift" columns.
 * 
 * @param buffer The Excel file buffer
 * @returns An array of shifts
 */
export function parseExcelShifts(buffer: Buffer): InsertShift[] {
  try {
    console.log("Starting Excel file parsing...");
    
    // Read the Excel file
    const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
    
    // Get the first worksheet
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    
    // Convert to JSON
    const data = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
    
    console.log(`Loaded Excel file. Found ${data.length} rows`);
    if (data.length > 0) {
      console.log("First row:", JSON.stringify(data[0]));
    }
    
    // Array to store shifts
    const shifts: InsertShift[] = [];
    
    // Find the date column (should be "Shift Date") and shift column (could be nested in __EMPTY* fields)
    let dateColumn: string | null = null;
    let shiftColumn: string | null = null;
    
    // Look at column names in the first row
    if (data.length > 0) {
      const firstRow = data[0] as Record<string, any>;
      console.log("Available columns:", Object.keys(firstRow).join(", "));
      
      // Check for date column
      if ("Shift Date" in firstRow) {
        dateColumn = "Shift Date";
      }
      
      // Look for shift column - in your file, it might be one of the __EMPTY* columns
      // Based on the logs, we see that the shift info might be in __EMPTY_2
      
      // First check if there's a column explicitly named "Shift"
      if ("Shift" in firstRow) {
        shiftColumn = "Shift";
      } else {
        // Otherwise, look at the headers of the empty columns to find one containing "Shift"
        for (const key of Object.keys(firstRow)) {
          if (key.startsWith("__EMPTY") && firstRow[key] && String(firstRow[key]).includes("Shift")) {
            // Found a column with "Shift" in its header
            shiftColumn = key;
            break;
          }
        }
      }
      
      // If we still don't have a shift column, it might be the 5th column (__EMPTY_2)
      // based on your file structure
      if (!shiftColumn && "__EMPTY_2" in firstRow) {
        shiftColumn = "__EMPTY_2";
      }
    }
    
    console.log(`Using columns - Date: "${dateColumn}", Shift: "${shiftColumn}"`);
    
    // Skip the header row
    const dataRows = data.slice(1);
    
    if (!dateColumn || !shiftColumn) {
      console.error("Could not find required 'Shift Date' and 'Shift' columns");
      
      // Check for specific structure - if we have __EMPTY_2 we'll try that as a fallback for shift data
      if (data.length > 1) {
        dateColumn = "Shift Date";
        shiftColumn = "__EMPTY_2";
        console.log("Attempting to use fallback columns:", dateColumn, shiftColumn);
      } else {
        return [];
      }
    }
    
    // Process each row, skipping the header
    for (const row of dataRows) {
      const rowData = row as Record<string, any>;
      
      // Skip rows without date
      if (!rowData[dateColumn]) {
        continue;
      }
      
      // Parse the date
      let date: Date;
      const rawDate = rowData[dateColumn];
      
      if (rawDate instanceof Date) {
        date = rawDate;
      } else if (typeof rawDate === 'string') {
        // Try to parse the date string
        date = new Date(rawDate);
      } else if (typeof rawDate === 'number') {
        // Excel date (number of days since 1/1/1900)
        const dateInfo = XLSX.SSF.parse_date_code(rawDate);
        date = new Date(dateInfo.y, dateInfo.m - 1, dateInfo.d);
      } else {
        continue; // Skip invalid date
      }
      
      // Validate the date
      if (isNaN(date.getTime())) {
        continue; // Skip invalid date
      }
      
      // Get shift value
      const shiftValue = String(rowData[shiftColumn] || "").trim();
      
      // Skip empty shifts
      if (!shiftValue) {
        continue;
      }
      
      console.log(`Processing row - Date: ${date.toISOString().split('T')[0]}, Shift: "${shiftValue}"`);
      
      // Check for Rest Day
      if (shiftValue.toUpperCase().includes("REST") || 
          shiftValue.toUpperCase() === "OFF" || 
          shiftValue.toUpperCase() === "R/O" ||
          shiftValue.toUpperCase() === "R/D") {
        shifts.push({
          userId: 0,
          date: date,
          shiftType: 'rest_day',
          startTime: null,
          endTime: null,
          isProtected: false
        });
        continue;
      }
      
      // Check for Annual Leave
      if (shiftValue.toUpperCase().includes("ANNUAL") || 
          shiftValue.toUpperCase() === "A/L" || 
          shiftValue.toUpperCase() === "AL") {
        shifts.push({
          userId: 0,
          date: date,
          shiftType: 'annual_leave',
          startTime: null,
          endTime: null,
          isProtected: true
        });
        continue;
      }
      
      // Check for Holiday
      if (shiftValue.toUpperCase().includes("HOLIDAY") || 
          shiftValue.toUpperCase() === "HOL") {
        shifts.push({
          userId: 0,
          date: date,
          shiftType: 'holiday',
          startTime: null,
          endTime: null,
          isProtected: true
        });
        continue;
      }
      
      // Check for Study Leave
      if (shiftValue.toUpperCase().includes("STUDY") || 
          shiftValue.toUpperCase().includes("TRAIN") ||
          shiftValue.toUpperCase() === "SL") {
        shifts.push({
          userId: 0,
          date: date,
          shiftType: 'study_leave',
          startTime: null,
          endTime: null,
          isProtected: false
        });
        continue;
      }
      
      // Skip R0 or R12 which are unrostered shifts
      if (shiftValue === 'R0' || shiftValue === 'R12') {
        console.log(`Skipping unrostered shift: ${shiftValue}`);
        continue;
      }
      
      // Check for time patterns (e.g., 0730-1930, 07:30-19:30)
      const timePattern = /(\d{1,2})[:.h]?(\d{0,2})\s*(?:-|to|–|—)\s*(\d{1,2})[:.h]?(\d{0,2})/i;
      const matches = shiftValue.match(timePattern);
      
      if (matches) {
        // Extract hours and minutes
        const startHour = parseInt(matches[1], 10);
        const startMinute = matches[2] ? parseInt(matches[2], 10) : 0;
        const endHour = parseInt(matches[3], 10);
        const endMinute = matches[4] ? parseInt(matches[4], 10) : 0;
        
        // Format times properly (HH:MM)
        const startTime = `${startHour.toString().padStart(2, '0')}:${startMinute.toString().padStart(2, '0')}`;
        const endTime = `${endHour.toString().padStart(2, '0')}:${endMinute.toString().padStart(2, '0')}`;
        
        // Determine if it's a day or night shift based on start time
        // Day shifts typically start early morning (04:00-11:59)
        // Night shifts typically start evening/afternoon (12:00-23:59)
        let shiftType: 'day' | 'night';
        
        if (startHour >= 4 && startHour < 12) {
          // Morning start = day shift (e.g., 06:00, 07:00)
          shiftType = 'day';
          console.log(`Identified as day shift (morning start): ${startTime}-${endTime}`);
        } else if (startHour >= 12 && startHour < 24) {
          // Afternoon/evening start = night shift (e.g., 17:30, 18:30)
          shiftType = 'night';
          console.log(`Identified as night shift (evening start): ${startTime}-${endTime}`);
        } else {
          // Very early morning (00:00-03:59) - assume night
          shiftType = 'night';
          console.log(`Identified as night shift (early hours): ${startTime}-${endTime}`);
        }
        
        shifts.push({
          userId: 0,
          date: date,
          shiftType,
          startTime,
          endTime,
          isProtected: false
        });
        continue;
      }
      
      // Try to extract single time (e.g., "0730", "07:30")
      const singleTimePattern = /(\d{1,2})[:.h]?(\d{0,2})/;
      const singleTimeMatch = shiftValue.match(singleTimePattern);
      
      if (singleTimeMatch) {
        const hour = parseInt(singleTimeMatch[1], 10);
        const minute = singleTimeMatch[2] ? parseInt(singleTimeMatch[2], 10) : 0;
        
        // Format start time
        const startTime = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        
        // Calculate end time (12 hours later)
        const endHour = (hour + 12) % 24;
        const endTime = `${endHour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        
        // Determine if it's a day or night shift
        let shiftType: 'day' | 'night';
        
        if (hour >= 4 && hour < 12) {
          // Morning hours = day shift
          shiftType = 'day';
          console.log(`Identified as day shift (morning hour): ${startTime}`);
        } else if (hour >= 12 && hour < 24) {
          // Afternoon/evening = night shift
          shiftType = 'night';
          console.log(`Identified as night shift (evening hour): ${startTime}`);
        } else {
          // Very early morning (00:00-03:59) - assume night
          shiftType = 'night';
          console.log(`Identified as night shift (early hour): ${startTime}`);
        }
        
        shifts.push({
          userId: 0,
          date: date,
          shiftType,
          startTime,
          endTime,
          isProtected: false
        });
        continue;
      }
      
      // Check for explicit day/night markers
      if (shiftValue.toUpperCase().includes("DAY") || 
          shiftValue.toUpperCase() === "D" ||
          shiftValue.toUpperCase() === "DAYS") {
        // Default day shift
        shifts.push({
          userId: 0,
          date: date,
          shiftType: 'day',
          startTime: '07:30',
          endTime: '19:30',
          isProtected: false
        });
      } else if (shiftValue.toUpperCase().includes("NIGHT") || 
                shiftValue.toUpperCase() === "N" ||
                shiftValue.toUpperCase() === "NIGHTS") {
        // Default night shift
        shifts.push({
          userId: 0,
          date: date,
          shiftType: 'night',
          startTime: '19:30',
          endTime: '07:30',
          isProtected: false
        });
      }
    }
    
    console.log(`Successfully processed ${shifts.length} shifts`);
    return shifts;
  } catch (error) {
    console.error('Error parsing Excel file:', error);
    return [];
  }
}