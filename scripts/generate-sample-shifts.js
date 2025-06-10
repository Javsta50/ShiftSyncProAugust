const { addDays, startOfMonth, format } = require('date-fns');

// Start with the first of the current month
const startDate = startOfMonth(new Date());

// Generate shifts for 4 weeks (28 days)
const shifts = [];
let shiftId = 1;

// Pattern: 4 workdays (2 day shifts, 2 night shifts) followed by 3 rest days, repeating
for (let week = 0; week < 4; week++) {
  const weekStartDay = addDays(startDate, week * 7);
  
  // Monday - Day shift
  shifts.push({
    id: shiftId++,
    date: addDays(weekStartDay, 0),
    userId: 1, // Assuming user ID 1
    shiftType: "day",
    startTime: "06:00",
    endTime: "18:00",
    isProtected: false,
    notes: null
  });
  
  // Tuesday - Day shift
  shifts.push({
    id: shiftId++,
    date: addDays(weekStartDay, 1),
    userId: 1,
    shiftType: "day",
    startTime: "06:00",
    endTime: "18:00",
    isProtected: false,
    notes: null
  });
  
  // Wednesday - Night shift
  shifts.push({
    id: shiftId++,
    date: addDays(weekStartDay, 2),
    userId: 1,
    shiftType: "night",
    startTime: "18:00",
    endTime: "06:00",
    isProtected: false,
    notes: null
  });
  
  // Thursday - Night shift
  shifts.push({
    id: shiftId++,
    date: addDays(weekStartDay, 3),
    userId: 1,
    shiftType: "night",
    startTime: "18:00",
    endTime: "06:00",
    isProtected: false,
    notes: null
  });
  
  // Friday, Saturday, Sunday are rest days (no shifts)
  // We don't need to add anything for rest days
}

// Convert to JSON
console.log(JSON.stringify(shifts, null, 2));